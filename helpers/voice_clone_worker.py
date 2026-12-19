# -*- coding: utf-8 -*-
"""ZipVoice 零样本声音克隆 worker（JSON Lines stdin/stdout）。

用 Python 3.11 + sherpa-onnx 运行（独立虚拟环境）。
请求：{"id":1,"text":"要说的话","audio":"参考音频.wav","refText":"参考音频里说的文字","modelDir":"模型目录"}
响应：{"id":1,"ok":true,"pcm":"<base64 int16le 16k mono>","duration":4.2,"elapsed":3.1}
"""
import base64
import json
import os
import sys
import time

try:
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
except Exception:
    pass

import numpy as np
import soundfile as sf
import sherpa_onnx

_TTS = {}
_TTS_DIR = None


def _create_tts(model_dir):
    global _TTS_DIR
    if _TTS_DIR == model_dir and _TTS is not None:
        return _TTS
    cfg = sherpa_onnx.OfflineTtsConfig(
        model=sherpa_onnx.OfflineTtsModelConfig(
            zipvoice=sherpa_onnx.OfflineTtsZipvoiceModelConfig(
                tokens=os.path.join(model_dir, "tokens.txt"),
                encoder=os.path.join(model_dir, "encoder.int8.onnx"),
                decoder=os.path.join(model_dir, "decoder.int8.onnx"),
                lexicon=os.path.join(model_dir, "lexicon.txt") + "," + os.path.join(model_dir, "lexicon-en-us.txt"),
                vocoder=os.path.join(model_dir, "vocos_24khz.onnx"),
            ),
            debug=False,
            num_threads=4,
            provider="cpu",
        )
    )
    if not cfg.validate():
        raise RuntimeError("ZipVoice 模型配置无效（模型文件是否齐全？）")
    _TTS = sherpa_onnx.OfflineTts(cfg)
    _TTS_DIR = model_dir
    return _TTS


def _resample(audio, src_sr, dst_sr=16000):
    if src_sr == dst_sr or len(audio) < 2:
        return audio.astype(np.float32)
    n_out = max(1, int(round(len(audio) * dst_sr / src_sr)))
    x_old = np.linspace(0, 1, len(audio), endpoint=False)
    x_new = np.linspace(0, 1, n_out, endpoint=False)
    return np.interp(x_new, x_old, audio).astype(np.float32)


def _synth(req):
    t0 = time.time()
    model_dir = req.get("modelDir") or ""
    text = (req.get("text") or "").strip()
    audio_path = req.get("audio") or ""
    ref_text = (req.get("refText") or "").strip()
    if not text:
        raise ValueError("text 为空")
    if not kind_ok(audio_path):
        raise ValueError("参考音频不存在：" + audio_path)
    if not ref_text:
        raise ValueError("缺少参考文字（refText）")
    tts = _create_tts(model_dir)
    ref_audio, sr = sf.read(audio_path, dtype="float32")
    if getattr(ref_audio, "ndim", 1) > 1:
        ref_audio = ref_audio[:, 0]
    # 参考音频太长时只取开头（ZipVoice 推荐 6~15 秒）
    max_len = int(sr * 20)
    if len(ref_audio) > max_len:
        ref_audio = ref_audio[:max_len]

    gen = sherpa_onnx.GenerationConfig()
    gen.reference_audio = ref_audio
    gen.reference_sample_rate = int(sr)
    gen.reference_text = ref_text
    gen.num_steps = 4
    gen.extra["min_char_in_sentence"] = "30"

    audio = tts.generate(text, gen)
    samples = np.asarray(audio.samples, dtype=np.float32)
    if samples.size == 0:
        raise RuntimeError("模型没有生成音频")
    out_sr = int(getattr(audio, "sample_rate", 24000) or 24000)
    samples = _resample(samples, out_sr, 16000)
    peak = float(np.abs(samples).max())
    if peak > 1e-6:
        samples = samples / peak * 0.85
    pcm = (samples * 32767.0).clip(-32768, 32767).astype(np.int16).tobytes()
    return {
        "ok": True,
        "pcm": base64.b64encode(pcm).decode("ascii"),
        "duration": round(len(pcm) / 2 / 16000, 2),
        "elapsed": round(time.time() - t0, 2),
    }


def kind_ok(path):
    return bool(path) and os.path.isfile(path)


def main():
    print(json.dumps({"ready": True, "engine": "zipvoice"}), flush=True)
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        req = {}
        try:
            req = json.loads(line)
            r = _synth(req)
            r["id"] = req.get("id")
            print(json.dumps(r, ensure_ascii=False), flush=True)
        except Exception as e:
            print(json.dumps({"id": req.get("id"), "ok": False, "error": str(e)[:400]}, ensure_ascii=False), flush=True)


if __name__ == "__main__":
    main()
