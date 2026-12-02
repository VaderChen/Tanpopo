"""以同一組未參與訓練的提示測量目前 8080 的草稿。"""

import argparse
import hashlib
import json
import time
import urllib.request

cases = {
    "zh-plan": "用繁體中文說明如何設計可靠的郵件重送流程，並舉出一個重複寄送的情境。回答：",
    "zh-index": "使用繁體中文向新進工程師解釋資料庫索引如何加快查詢，再舉一個索引反而讓寫入變慢的實例。\n回答：",
    "en": "Explain when to compact an append-only event log and how to keep readers consistent.\nAnswer:",
    "typescript": "Implement a TypeScript function that merges a list of date intervals, including overlapping and touching intervals. Explain its complexity and show one test case.\nAnswer:",
    "json": "Return a JSON array of 20 inventory records starting at 1, each with sequential integer id, name Item_N, state ready and quantity equal to N. Output the array only.\n[",
    "edit": "Return the whole module below replacing only the string open with ready.\n"
    + "\n".join(
        f'export const item{i} = {{ id: {i}, state: "open", owner: "queue" }};'
        for i in range(26)
    )
    + "\nReturn the complete revised module.\n",
}


def run(prompt, n, temp=0):
    req = urllib.request.Request(
        "http://127.0.0.1:8080/completion",
        json.dumps(
            {
                "prompt": prompt,
                "n_predict": n,
                "temperature": temp,
                "seed": 42,
                "cache_prompt": False,
                "ignore_eos": True,
                "return_tokens": True,
            }
        ).encode(),
        {"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=180) as resp:
        return json.load(resp)


def check_cache_and_chat():
    url = "http://127.0.0.1:8080"

    def request(path, body):
        return urllib.request.urlopen(
            urllib.request.Request(
                url + path,
                json.dumps(body).encode(),
                {"Content-Type": "application/json"},
            ),
            timeout=180,
        )

    prefix = "".join(f"紀錄 {i}：讀取完成，校驗成功。\n" for i in range(350))
    result = {}
    for label, suffix in [
        ("cold", "請用一句話概括操作結果。"),
        ("warm", "請說明這批紀錄有沒有錯誤。"),
    ]:
        started = time.monotonic()
        first = None
        output = ""
        with request(
            "/completion",
            {
                "prompt": prefix + suffix,
                "n_predict": 20,
                "stream": True,
                "cache_prompt": True,
                "temperature": 0,
                "seed": 42,
            },
        ) as resp:
            for line in resp:
                if not line.startswith(b"data: ") or line.startswith(b"data: [DONE]"):
                    continue
                token = json.loads(line[6:])
                if token.get("content"):
                    if first is None:
                        first = time.monotonic() - started
                    output += token["content"]
                if token.get("stop"):
                    t = token["timings"]
        assert output and first is not None
        result[label] = {
            k: t[k] for k in ["cache_n", "prompt_n", "prompt_ms", "predicted_n"]
        }
        result[label]["first_text_s"] = first
    assert result["warm"]["cache_n"] > 1000
    with request(
        "/v1/chat/completions",
        {
            "model": "Inkling-2-Mini-UD-Q4_K_XL.gguf",
            "messages": [
                {
                    "role": "user",
                    "content": "Return JSON with exactly one key status and value ready.",
                }
            ],
            "response_format": {
                "type": "json_schema",
                "json_schema": {
                    "name": "probe",
                    "schema": {
                        "type": "object",
                        "properties": {"status": {"type": "string", "enum": ["ready"]}},
                        "required": ["status"],
                        "additionalProperties": False,
                    },
                },
            },
            "temperature": 0,
            "max_tokens": 256,
        },
    ) as resp:
        data = json.load(resp)
    content = data["choices"][0]["message"]["content"]
    assert json.loads(content) == {"status": "ready"}, repr(content)
    result["chat_json"] = True
    print(json.dumps(result))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--check-cache",
        action="store_true",
        help="驗證長提示串流、重複前綴與結構化聊天",
    )
    if parser.parse_args().check_cache:
        check_cache_and_chat()
        return
    run("warmup", 8)
    for label, prompt in cases.items():
        r = run(prompt, 96)
        times = r["timings"]
        out = {
            "task": label,
            "tg": times["predicted_per_second"],
            "count": times["predicted_n"],
            "drafted": times.get("draft_n"),
            "accepted": times.get("draft_n_accepted"),
            "text_sha256": hashlib.sha256(r["content"].encode()).hexdigest(),
            "preview": r["content"][:50],
        }
        assert len(r["content"]) and out["count"] == 96
        print(json.dumps(out, ensure_ascii=False), flush=True)
    r = run("Explain why snow looks white.", 16, 0.7)
    assert r["content"]
    print(json.dumps({"sampling": True, "n": r["timings"]["predicted_n"]}), flush=True)


if __name__ == "__main__":
    main()
