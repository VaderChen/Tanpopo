"""以站台 GGUF 重播 Inkling 的原生 DSpark，離線訓練並輸出兩組對照草稿。"""

import argparse
import hashlib
import json
import os
import struct
from functools import partial
from pathlib import Path

import gguf
import numpy as np
import torch
from torch import nn
from torch.nn import functional as F


def norm(x, weight):
    return F.rms_norm(x, (x.shape[-1],), weight, eps=1e-6)


def rope(x, positions):
    dim = x.shape[-1]
    angles = positions[..., None] * (1_000_000 ** (-torch.arange(0, dim, 2) / dim))
    c, s = angles.cos().unsqueeze(-2), angles.sin().unsqueeze(-2)
    left, right = x.chunk(2, dim=-1)
    return torch.cat((left * c - right * s, right * c + left * s), dim=-1)


def tensor(source, rows=None):
    data = source.data if rows is None else source.data[rows]
    return torch.from_numpy(
        gguf.dequantize(data, source.tensor_type).astype(np.float32, copy=True)
    )


def trace(path):
    with path.open("rb") as f:
        magic, prompt, width, taps, k = struct.unpack("<5I", f.read(20))
        if (magic, width, taps, k) != (0x31504E49, 2304, 4, 32):
            raise ValueError("不相容的特徵檔")
        dtype = np.dtype(
            [
                ("id", "<i4"),
                ("features", "<f4", (taps, width)),
                ("ids", "<i4", (k,)),
                ("scores", "<f4", (k,)),
            ]
        )
        if (path.stat().st_size - 20) % dtype.itemsize:
            raise ValueError("特徵檔長度不完整")
        rows = np.fromfile(f, dtype)
    if not 0 < prompt <= len(rows):
        raise ValueError("提示長度超出教師序列")
    return prompt, {k: torch.from_numpy(rows[k].copy()) for k in rows.dtype.names}


class Bridge(nn.Module):
    def __init__(self, width, rank):
        super().__init__()
        self.norm = nn.Parameter(torch.ones(width))
        self.down = nn.Linear(width, rank, bias=False)
        self.up = nn.Linear(rank, width, bias=False)
        nn.init.zeros_(self.up.weight)

    def forward(self, x, offset):
        src = x[:, :-1] if offset else x[:, 1:]
        delta = self.up(F.silu(self.down(norm(src, self.norm))))
        return torch.cat((x[:, :1], x[:, 1:] + delta), 1)


class FrozenDraft:
    def __init__(self, draft, target):
        self.target = {t.name: t for t in target.tensors}
        self.blocks = int(draft.fields["dflash.block_size"].contents())
        self.layers = int(draft.fields["dflash.block_count"].contents())
        if (self.blocks, self.layers) != (8, 3) or "dflash.spine.rank" in draft.fields:
            raise ValueError("需要原版 Inkling 三層 DSpark 草稿")
        self.width = int(draft.fields["dflash.embedding_length"].contents())
        self.q_heads = int(draft.fields["dflash.attention.head_count"].contents())
        self.kv_heads = int(draft.fields["dflash.attention.head_count_kv"].contents())
        self.head_dim = int(draft.fields["dflash.attention.key_length"].contents())
        self.markov_rank = int(draft.fields["dflash.dspark.markov_rank"].contents())
        self.window = int(draft.fields["dflash.attention.sliding_window"].contents())
        self.cap = float(draft.fields["dflash.final_logit_softcapping"].contents())
        if (
            draft.fields["dflash.target_layers"].contents() != [5, 23, 41, 48]
            or self.width != 2304
            or self.q_heads % self.kv_heads
            or self.cap <= 0
            or draft.fields["dflash.attention.causal"].contents()
            or draft.fields["dflash.rope.freq_base"].contents() != 1_000_000
            or draft.fields["dflash.rope.dimension_count"].contents() != self.head_dim
            or "dspark_fuse.weight" not in {t.name for t in draft.tensors}
        ):
            raise ValueError("草稿與 Inkling 教師特徵或注意力布局不相容")
        self.w = {t.name: tensor(t) for t in draft.tensors}

    def w_layer(self, i, key):
        return self.w[f"blk.{i}.{key}.weight"]

    @torch.no_grad()
    def prepare(self, example):
        prompt, data = example
        tokens = data["id"].long()
        value = data["features"]
        mixes = torch.einsum(
            "lk,tkd->ltd", self.w["dspark_fuse.weight"].softmax(-1), value
        )
        pos = torch.arange(len(tokens))
        caches = []
        for i in range(self.layers):
            w = partial(self.w_layer, i)
            h = norm(mixes[i], w("dflare_norm"))
            k = F.linear(h, w("attn_k_ctx")).reshape(-1, self.kv_heads, self.head_dim)
            v = F.linear(h, w("attn_v_ctx")).reshape(-1, self.kv_heads, self.head_dim)
            caches.append((rope(norm(k, w("attn_k_ctx_norm")), pos), v))
        emb = tensor(self.target["token_embd.weight"], tokens.numpy())
        emb = norm(emb, tensor(self.target["token_embd_norm.weight"]))
        return prompt, data, emb, norm(mixes[-1], self.w["dspark_norm.weight"]), caches

    def loss(self, record, anchors, bridges, offset):
        _, data, emb, context, caches = record
        batch = len(anchors)
        pos = anchors[:, None] + torch.arange(self.blocks)
        x = torch.cat(
            (
                emb[anchors, None],
                self.w["mask_embd.weight"].expand(batch, self.blocks - 1, -1),
            ),
            1,
        )
        for i, (keys, values) in enumerate(caches):
            w = partial(self.w_layer, i)
            if i:
                x = bridges[i - 1](x, offset)
            h = norm(x, w("attn_norm"))

            def heads(key, n, hidden=h, weight=w):
                return F.linear(hidden, weight(key)).reshape(
                    batch, self.blocks, n, self.head_dim
                )

            q = rope(norm(heads("attn_q", self.q_heads), w("attn_q_norm")), pos)
            k = rope(norm(heads("attn_k", self.kv_heads), w("attn_k_norm")), pos)
            # 訓練提示皆短於最小滑動視窗。每個錨點僅能讀它之前的主模型 K/V。
            k = torch.cat((keys.expand(batch, -1, -1, -1), k), 1).repeat_interleave(
                self.q_heads // self.kv_heads, 2
            )
            v = torch.cat(
                (values.expand(batch, -1, -1, -1), heads("attn_v", self.kv_heads)), 1
            ).repeat_interleave(self.q_heads // self.kv_heads, 2)
            mask = torch.cat(
                (
                    torch.arange(len(keys)) < anchors[:, None],
                    torch.ones(batch, self.blocks, dtype=torch.bool),
                ),
                1,
            )
            attn = F.scaled_dot_product_attention(
                q.transpose(1, 2),
                k.transpose(1, 2),
                v.transpose(1, 2),
                attn_mask=mask[:, None, None, :],
            )
            x = x + F.linear(
                attn.transpose(1, 2).reshape(batch, self.blocks, -1), w("attn_output")
            )
            h = norm(x, w("ffn_norm"))
            x = x + F.linear(
                F.silu(F.linear(h, w("ffn_gate"))) * F.linear(h, w("ffn_up")),
                w("ffn_down"),
            )
        hidden = norm(x, self.w["output_norm.weight"])
        # 蒸餾主模型前 32 名在這批候選聯集上的近似分布。完整詞表留給原生驗收。
        rows = pos[:, :-1]
        ids, inverse = torch.unique(data["ids"][rows].long(), return_inverse=True)
        head = tensor(self.target["output.weight"], ids.numpy())
        teacher = data["scores"][rows].softmax(-1)
        state = torch.zeros(batch, self.markov_rank)
        predictions = []
        for j in range(1, self.blocks):
            prev = data["id"][pos[:, j - 1]].long()
            h = hidden[:, j]
            joint = torch.cat(
                (state, self.w["markov_w1.weight"][prev], h, context[anchors - 1]), -1
            )
            gate, candidate, latent = F.linear(
                joint, self.w["joint_proj.weight"], self.w["joint_proj.bias"]
            ).chunk(3, -1)
            state = torch.lerp(candidate.tanh(), state, gate.sigmoid())
            corrected = h + F.linear(
                latent.tanh(),
                self.w["dspark_hidden_out.weight"],
                self.w["dspark_hidden_out.bias"],
            )
            predictions.append(self.cap * (F.linear(corrected, head) / self.cap).tanh())
        logp = torch.stack(predictions, 1).log_softmax(-1)
        return -(logp.gather(-1, inverse) * teacher).sum(-1).mean()


def export(reader, bridges, offset, dest, target_sha, draft_sha):
    temp = dest.with_suffix(".partial")
    if dest.exists() or temp.exists():
        raise FileExistsError(dest)
    writer = gguf.GGUFWriter(temp, "dflash", endianess=reader.endianess)
    try:
        for name, field in reader.fields.items():
            if name.startswith("GGUF.") or name == "general.architecture":
                continue
            kind = field.types[0]
            writer.add_key_value(
                name,
                field.contents(),
                kind,
                sub_type=field.types[-1] if kind == gguf.GGUFValueType.ARRAY else None,
            )
        writer.add_uint32("dflash.spine.rank", bridges[0].down.out_features)
        writer.add_uint32("dflash.spine.source_offset", offset)
        writer.add_string("dflash.spine.target_sha256", target_sha)
        writer.add_string("dflash.spine.base_sha256", draft_sha)
        for t in reader.tensors:
            writer.add_tensor_info(
                t.name, t.data.shape, t.data.dtype, t.data.nbytes, t.tensor_type
            )
        extra = []
        for i, b in enumerate(bridges, 1):
            for key, value in [
                ("norm", b.norm),
                ("down", b.down.weight),
                ("up", b.up.weight),
            ]:
                a = (
                    value.detach()
                    .numpy()
                    .astype(np.float32 if key == "norm" else np.float16)
                )
                writer.add_tensor_info(
                    f"blk.{i}.spine_{key}.weight", a.shape, a.dtype, a.nbytes
                )
                extra.append(a)
        writer.write_header_to_file()
        writer.write_kv_data_to_file()
        writer.write_ti_data_to_file()
        for t in reader.tensors:
            writer.write_tensor_data(t.data)
        for a in extra:
            writer.write_tensor_data(a)
        writer.close()
        os.replace(temp, dest)
    finally:
        if temp.exists():
            writer.close()
            temp.unlink()


def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ["target", "draft", "traces", "output"]:
        parser.add_argument(name, type=Path)
    parser.add_argument("--steps", type=int, default=120)
    parser.add_argument("--threads", type=int, default=10)
    args = parser.parse_args()
    if args.steps < 1 or args.threads < 1:
        parser.error("步數與執行緒數必須是正整數")
    args.output.mkdir(exist_ok=False)
    torch.set_num_threads(args.threads)
    draft = gguf.GGUFReader(args.draft)
    backbone = FrozenDraft(draft, gguf.GGUFReader(args.target))
    records = []
    for f in sorted(args.traces.glob("*.bin")):
        prompt, data = trace(f)
        if len(data["id"]) > backbone.window:
            raise ValueError("教師序列超過草稿的滑動視窗")
        if len(data["id"]) >= prompt + 8:
            records.append(backbone.prepare((prompt, data)))
    if not records:
        raise ValueError("沒有可用的教師序列")
    target_sha, draft_sha = digest(args.target), digest(args.draft)
    for offset, name in [(0, "self"), (1, "adjacent")]:
        torch.manual_seed(20261202)
        rng = np.random.default_rng(20261202)
        bridges = nn.ModuleList(
            [Bridge(backbone.width, 64) for _ in range(backbone.layers - 1)]
        )
        opt = torch.optim.AdamW(bridges.parameters(), lr=0.0002)
        history = []
        for step in range(args.steps):
            record = records[int(rng.integers(len(records)))]
            anchors = torch.tensor(
                rng.integers(record[0], len(record[1]["id"]) - 7, size=4)
            )
            opt.zero_grad()
            loss = backbone.loss(record, anchors, bridges, offset)
            if not torch.isfinite(loss):
                raise ValueError("蒸餾損失非有限值")
            loss.backward()
            nn.utils.clip_grad_norm_(bridges.parameters(), 1.0, error_if_nonfinite=True)
            opt.step()
            history.append(loss.item())
            if step % 20 == 0:
                print(name, step, history[-1], flush=True)
        export(
            draft,
            bridges,
            offset,
            args.output / (name + ".gguf"),
            target_sha,
            draft_sha,
        )
        (args.output / (name + ".json")).write_text(
            json.dumps(
                {
                    "steps": args.steps,
                    "examples": len(records),
                    "loss": history,
                    "target_sha256": target_sha,
                    "draft_sha256": draft_sha,
                }
            )
        )


if __name__ == "__main__":
    main()
