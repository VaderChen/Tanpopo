"""從已套用 Tanpopo 跨層權重的 Inkling DSpark GGUF 匯出小型 MLX 投影檔。"""

import argparse
import os
import tempfile
from pathlib import Path

import gguf
import numpy as np
from safetensors.numpy import save


def export(source: Path, destination: Path):
    reader = gguf.GGUFReader(source)

    def field(name):
        if name not in reader.fields:
            raise ValueError(f"缺少 GGUF 欄位 {name}")
        return reader.fields[name].contents()

    if field("general.architecture") != "dflash":
        raise ValueError("來源必須是 Inkling DSpark 跨層草稿")
    layers = int(field("dflash.block_count"))
    width = int(field("dflash.embedding_length"))
    rank = int(field("dflash.spine.rank"))
    offset = int(field("dflash.spine.source_offset"))
    if layers < 2 or width < 1 or rank < 1 or offset not in (0, 1):
        raise ValueError("草稿層數、投影維度或來源位置無效")
    tensors = {tensor.name: tensor for tensor in reader.tensors}
    if "dspark_fuse.weight" not in tensors or "markov_w1.weight" not in tensors:
        raise ValueError("來源缺少 Inkling DSpark 的融合層或循環輸出頭")
    result = {}
    for i in range(1, layers):
        for key, shape in (("norm", (width,)), ("down", (rank, width)), ("up", (width, rank))):
            name = f"blk.{i}.spine_{key}.weight"
            tensor = tensors.get(name)
            if tensor is None or tensor.data.shape != shape or tensor.data.dtype not in (np.float16, np.float32):
                raise ValueError(f"草稿投影 {name} 缺少或格式不符")
            result[name] = np.ascontiguousarray(tensor.data)
    metadata = {
        "format": "tanpopo-inkling-spine-v1",
        "rank": str(rank),
        "source_offset": str(offset),
        "training_target_gguf_sha256": str(field("dflash.spine.target_sha256")),
        "training_base_gguf_sha256": str(field("dflash.spine.base_sha256")),
    }
    with tempfile.NamedTemporaryFile(dir=destination.parent) as temp:
        temp.write(save(result, metadata=metadata))
        temp.flush()
        os.link(temp.name, destination)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="含跨層投影的 DSpark GGUF")
    parser.add_argument("destination", type=Path, help="目標草稿目錄中的 spine.safetensors")
    args = parser.parse_args()
    export(args.source, args.destination)
