# -*- coding: utf-8 -*-
"""TTS 模块：文字 → 16k/16bit 单声道 PCM。

流程：edge-tts 合成 MP3 → PyAV 解码 → 重采样到 16kHz → int16 PCM。
"""
import asyncio
import io
import os
import tempfile

import numpy as np

try:
    import edge_tts
except Exception:
    edge_tts = None

try:
    import av
except Exception:
    av = None


DEFAULT_VOICE = "zh-CN-XiaoxiaoNeural"     # 晓晓，女声，自然


def _mp3_to_pcm(mp3_bytes, target_sr=16000):
    """MP3 → 16bit 单声道 PCM。"""
    if av is None:
        raise RuntimeError("缺少 PyAV，无法解码 MP3")

    container = av.open(io.BytesIO(mp3_bytes))
    try:
        stream = container.streams.audio[0]
        src_sr = stream.cctx.rate
        chunks = []
        for frame in container.decode(audio=0):
            arr = frame.to_ndarray()          # shape (ch, samples) 或 (samples,)
            if arr.ndim == 2:
                arr = arr.mean(axis=0)        # 混成单声道
            chunks.append(arr.astype(np.float32))
    finally:
        container.close()

    if not chunks:
        return b""

    audio = np.concatenate(chunks)
    # 重采样到 16kHz（线性插值，语音够用）
    if src_sr != target_sr and len(audio) > 1:
        n_out = int(round(len(audio) * target_sr / src_sr))
        x_old = np.linspace(0, 1, len(audio), endpoint=False)
        x_new = np.linspace(0, 1, n_out, endpoint=False)
        audio = np.interp(x_new, x_old, audio).astype(np.float32)

    # 归一化并转 int16
    peak = float(np.abs(audio).max())
    if peak > 1e-6:
        audio = audio / peak * 0.85
    pcm = (audio * 32767).clip(-32768, 32767).astype(np.int16)
    return pcm.tobytes()


async def _synth_async(text, voice):
    communicate = edge_tts.Communicate(text, voice)
    buf = bytearray()
    async for chunk in communicate.stream():
        if chunk["type"] == "audio":
            buf.extend(chunk["data"])
    return bytes(buf)


def synthesize(text, voice=None, sr=16000):
    """文字 → PCM bytes（16kHz/16bit/单声道）。失败返回 b''。"""
    text = (text or "").strip()
    if not text:
        return b""
    if edge_tts is None:
        return b""
    voice = voice or DEFAULT_VOICE
    mp3 = b""
    # edge-tts 偶发 1006（服务端断连/限流），重试 3 次
    for attempt in range(3):
        try:
            mp3 = asyncio.run(_synth_async(text, voice))
        except RuntimeError:
            # 已有事件循环（在 async 环境里调用）时退回到新线程
            import concurrent.futures
            with concurrent.futures.ThreadPoolExecutor(1) as ex:
                mp3 = ex.submit(lambda: asyncio.run(_synth_async(text, voice))).result()
        except Exception:
            mp3 = b""
        if mp3:
            break
        import time as _time
        _time.sleep(1.5 * (attempt + 1))
    if not mp3:
        return b""
    try:
        return _mp3_to_pcm(mp3, target_sr=sr)
    except Exception:
        return b""


def synthesize_to_file(text, path, voice=None, sr=16000):
    """合成并写到 wav 文件（调试用）。"""
    import wave
    pcm = synthesize(text, voice=voice, sr=sr)
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm)
    return len(pcm)


if __name__ == "__main__":
    import sys
    t = sys.argv[1] if len(sys.argv) > 1 else "主播，本轮完成，调用了两次工具"
    out = sys.argv[2] if len(sys.argv) > 2 else "_tts_out.wav"
    n = synthesize_to_file(t, out)
    print("  合成 %d 字节 PCM -> %s" % (n, out))
    print("  时长 %.2f 秒" % (n / 2 / 16000))
