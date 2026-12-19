# -*- coding: utf-8 -*-
"""ESP32 语音 → 文本 worker（stdin/stdout JSON Lines）。

请求：{"id": 1, "pcm": "<base64 int16le 16k mono>"}
响应：{"id": 1, "ok": true, "text": "..."}  或 {"id": 1, "ok": false, "error": "..."}
启动后先输出 {"ready": true}（模型加载后）。
"""
import sys
import json
import base64
import os

try:
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
except Exception:
    pass

os.environ.setdefault("HF_ENDPOINT", "https://hf-mirror.com")
import numpy as np

_model = None
_ASR_FIX = [
    ("再跑什么", "在跑什么"),
    ("再干什么", "在干什么"),
    ("再做什么", "在做什么"),
    ("跑了多少", "花了多少"),
    ("多少前", "多少钱"),
    ("你会神么", "你会什么"),
    ("叫我小名", "叫我小明"),
]


def log(msg):
    sys.stderr.write("[asr_worker] %s\n" % msg)
    sys.stderr.flush()


def get_model():
    global _model
    if _model is None:
        from faster_whisper import WhisperModel
        log("loading whisper small ...")
        _model = WhisperModel("small", device="cpu", compute_type="int8")
        log("model ready")
    return _model


def correct(t):
    t = t or ""
    for a, b in _ASR_FIX:
        if a in t and a != b:
            t = t.replace(a, b)
    return t


def transcribe(pcm):
    audio = np.frombuffer(pcm, dtype=np.int16).astype(np.float32) / 32768.0
    if len(audio):
        audio = audio - float(audio.mean())
        try:
            from scipy import signal as _sig
            b, a = _sig.butter(4, [80.0 / 8000.0, 3400.0 / 8000.0], btype="band")
            audio = _sig.lfilter(b, a, audio).astype(np.float32)
            audio = _sig.lfilter([1.0, -0.95], [1.0], audio).astype(np.float32)
        except Exception:
            pass
        peak = float(np.abs(audio).max()) if len(audio) else 0.0
        if peak > 1e-6:
            audio = (audio / peak * 0.95).astype(np.float32)
        rms = float(np.sqrt((audio ** 2).mean()))
        if rms < 0.02:
            return ""
    m = get_model()
    segs, info = m.transcribe(
        audio, language="zh",
        beam_size=5,
        vad_filter=False,
        initial_prompt="",
        condition_on_previous_text=False,
        no_speech_threshold=0.6,
        log_prob_threshold=-1.0,
        compression_ratio_threshold=2.4,
    )
    parts = []
    for s in segs:
        t = (s.text or "").strip()
        if not t:
            continue
        try:
            if getattr(s, "no_speech_prob", 0) > 0.6:
                continue
            if getattr(s, "avg_logprob", 0) < -1.0:
                continue
        except Exception:
            pass
        if len(t) >= 4 and len(set(t)) <= 2:
            continue
        parts.append(t)
    return correct("".join(parts))


def main():
    # 模型在第一条请求到来时加载（懒加载，避免 DSH 启动就吃内存）
    print(json.dumps({"ready": True}), flush=True)
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            req = json.loads(line)
            pcm = base64.b64decode(req.get("pcm") or "")
            text = transcribe(pcm)
            print(json.dumps({"id": req.get("id"), "ok": True, "text": text},
                             ensure_ascii=False), flush=True)
        except Exception as e:
            print(json.dumps({"id": req.get("id"), "ok": False, "error": str(e)[:300]},
                             ensure_ascii=False), flush=True)


if __name__ == "__main__":
    main()
