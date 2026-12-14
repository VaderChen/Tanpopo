"""Compare a running local OpenAI-compatible endpoint using two different prompts."""
import argparse
import json
import time
import urllib.request

PROMPTS = ("用一句話解釋什麼是 MoE", "用繁體中文列出 MoE 模型的三個特點。")


def measure(port, model, prompt, limit):
    payload = {
        "model": model, "temperature": 0, "max_tokens": limit,
        "stream": True, "stream_options": {"include_usage": True},
        "messages": [{"role": "user", "content": prompt}],
        "chat_template_kwargs": {"enable_thinking": False},
    }
    req = urllib.request.Request(
        f"http://127.0.0.1:{port}/v1/chat/completions",
        data=json.dumps(payload).encode(), headers={"Content-Type": "application/json"},
    )
    start = time.monotonic()
    first = None
    count = None
    with urllib.request.urlopen(req, timeout=300) as response:
        for line in response:
            if not line.startswith(b"data: "):
                continue
            data = line[6:].strip()
            if data == b"[DONE]":
                break
            event = json.loads(data)
            if event.get("error"):
                raise RuntimeError(event["error"])
            if event.get("usage"):
                count = event["usage"].get("completion_tokens")
            for choice in event.get("choices") or []:
                delta = choice.get("delta") or {}
                if first is None and any(delta.get(k) for k in ("content", "reasoning", "reasoning_content")):
                    first = time.monotonic()
    end = time.monotonic()
    if not count or first is None:
        raise RuntimeError("缺少串流輸出或 completion_tokens，無法計算速度")
    return {
        "tokens": count, "first_chunk_s": round(first - start, 3),
        "total_s": round(end - start, 3), "end_to_end_tps": round(count / (end - start), 3),
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("model", help="服務接受的模型名稱")
    parser.add_argument("--port", type=int, default=18083)
    parser.add_argument("--tokens", type=int, default=48)
    args = parser.parse_args()
    for index, prompt in enumerate(PROMPTS, 1):
        print(index, measure(args.port, args.model, prompt, args.tokens), flush=True)
