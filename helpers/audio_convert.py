# -*- coding: utf-8 -*-
"""把上传的音频（wav / mp3 / m4a / ogg 等，PyAV 能解的）转成 16kHz 单声道 PCM16 WAV。
用法：python audio_convert.py <src> <dst>
"""
import io
import sys
import wave

import av
import numpy as np


def convert(src, dst, target_sr=16000):
    container = av.open(src)
    try:
        stream = container.streams.audio[0]
        src_sr = stream.cctx.rate or 48000
        chunks = []
        total = 0
        for frame in container.decode(audio=0):
            arr = frame.to_ndarray()
            if arr.ndim == 2:
                arr = arr.astype(np.float32).mean(axis=0)
            else:
                arr = arr.astype(np.float32)
            chunks.append(arr)
            total += len(arr)
    finally:
        container.close()
    if not chunks:
        raise RuntimeError("没有解出音频")
    audio = np.concatenate(chunks).astype(np.float32)
    if src_sr != target_sr and len(audio) > 1:
        n_out = max(1, int(round(len(audio) * target_sr / src_sr)))
        x_old = np.linspace(0, 1, len(audio), endpoint=False)
        x_new = np.linspace(0, 1, n_out, endpoint=False)
        audio = np.interp(x_new, x_old, audio).astype(np.float32)
    peak = float(np.abs(audio).max())
    if peak > 1e-6:
        audio = audio / peak * 0.85
    pcm = (audio * 32767).clip(-32768, 32767).astype(np.int16).tobytes()
    with wave.open(dst, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(target_sr)
        w.writeframes(pcm)
    return len(pcm) / 2 / target_sr


if __name__ == "__main__":
    if len(sys.argv) < 3:
        sys.exit(2)
    try:
        d = convert(sys.argv[1], sys.argv[2])
        print("ok %.2f" % d)
    except Exception as e:
        sys.stderr.write(str(e) + "\n")
        sys.exit(1)
