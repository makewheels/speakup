"""WAV 处理：不依赖 ffmpeg。

设计前提：**转码在浏览器完成**（16k / 单声道 / 16bit PCM WAV），服务端只做两件事：
  1. 拆掉 WAV 头拿裸 PCM（火山 ASR 要裸流）；
  2. 按时间切片（发音评测取片段）。
"""

from __future__ import annotations

import struct
from dataclasses import dataclass

HEADER_SIZE = 44  # 标准 PCM WAV 头：RIFF(12) + fmt(24) + data(8)


class WavError(ValueError):
    """不是合法的 16bit PCM WAV。"""


@dataclass
class WavInfo:
    sample_rate: int
    channels: int
    bits: int
    data: bytes

    @property
    def frame_size(self) -> int:
        return self.channels * self.bits // 8

    @property
    def duration(self) -> float:
        return len(self.data) / (self.sample_rate * self.frame_size) if self.sample_rate else 0.0


def parse(wav: bytes) -> WavInfo:
    """解析 PCM WAV；只接受 16bit PCM（前端固定产出这种）。"""
    if len(wav) < HEADER_SIZE or wav[:4] not in (b"RIFF", b"RF64") or wav[8:12] != b"WAVE":
        raise WavError("not a RIFF/WAVE file")

    sample_rate = channels = bits = 0
    offset = 12
    data = b""
    while offset + 8 <= len(wav):
        chunk_id = wav[offset:offset + 4]
        (chunk_size,) = struct.unpack("<I", wav[offset + 4:offset + 8])
        body = wav[offset + 8:offset + 8 + chunk_size]
        if chunk_id == b"fmt " and len(body) >= 16:
            _, channels, sample_rate, _, _, bits = struct.unpack("<HHIIHH", body[:16])
        elif chunk_id == b"data":
            data = body
            break
        offset += 8 + chunk_size + (chunk_size & 1)  # chunk 按偶数字节对齐

    if not sample_rate or not channels or bits != 16:
        raise WavError(f"unsupported wav: rate={sample_rate} channels={channels} bits={bits}")
    if not data:
        raise WavError("empty wav data")
    return WavInfo(sample_rate=sample_rate, channels=channels, bits=bits, data=data)


def to_pcm(wav: bytes) -> bytes:
    """WAV → 裸 PCM（火山 ASR 要求 raw 16bit 流）。"""
    return parse(wav).data


def slice_ms(wav: bytes, start_ms: int, end_ms: int) -> bytes:
    """按毫秒切片，返回新的完整 WAV（不重新编码）。"""
    info = parse(wav)
    frame = info.frame_size
    total = len(info.data) // frame
    start = max(0, min(total, int(info.sample_rate * max(0, start_ms) / 1000)))
    end = max(start + 1, min(total, int(info.sample_rate * max(0, end_ms) / 1000)))
    body = info.data[start * frame:end * frame]
    return build(info.sample_rate, info.channels, body)


def build(sample_rate: int, channels: int, pcm: bytes) -> bytes:
    """把裸 PCM 包成标准 44 字节头的 WAV。"""
    byte_rate = sample_rate * channels * 2
    block_align = channels * 2
    header = b"RIFF" + struct.pack("<I", 36 + len(pcm)) + b"WAVE"
    header += b"fmt " + struct.pack("<IHHIIHH", 16, 1, channels, sample_rate,
                                     byte_rate, block_align, 16)
    header += b"data" + struct.pack("<I", len(pcm))
    return header + pcm