# -*- coding: utf-8 -*-
"""ESP32 语音播报 worker（stdin/stdout JSON Lines）。

请求：{"id": 1, "text": "你好", "voice": "zh-CN-XiaoxiaoNeural"}
响应：{"id": 1, "ok": true, "pcm": "<base64 int16le 16k mono>"} 或 error
"""
import sys
import os
import json
import base64

try:
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
except Exception:
    pass

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tts_lib import synthesize  # noqa: E402


def main():
    print(json.dumps({"ready": True}), flush=True)
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            req = json.loads(line)
            pcm = synthesize(req.get("text") or "", voice=req.get("voice") or None)
            if not pcm:
                print(json.dumps({"id": req.get("id"), "ok": False,
                                  "error": "TTS 合成失败（检查网络与 edge-tts）"},
                                 ensure_ascii=False), flush=True)
                continue
            print(json.dumps({"id": req.get("id"), "ok": True,
                              "pcm": base64.b64encode(pcm).decode("ascii")},
                             ensure_ascii=False), flush=True)
        except Exception as e:
            print(json.dumps({"id": req.get("id"), "ok": False,
                              "error": str(e)[:300]}, ensure_ascii=False), flush=True)


if __name__ == "__main__":
    main()
