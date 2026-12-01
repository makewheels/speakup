// 浏览器端转码：把 MediaRecorder 产出的 webm/m4a 转成 16k / 单声道 / 16bit PCM WAV。
// 目的：服务端（尤其云函数）不再依赖 ffmpeg，只负责把音频转发给 ASR。

const TARGET_RATE = 16000;

function encodeWav(float32, sampleRate) {
  const samples = float32.length;
  const buffer = new ArrayBuffer(44 + samples * 2);
  const view = new DataView(buffer);
  const writeString = (offset, str) => {
    for (let i = 0; i < str.length; i += 1) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + samples * 2, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);        // PCM 头长度
  view.setUint16(20, 1, true);         // PCM
  view.setUint16(22, 1, true);         // 单声道
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byteRate
  view.setUint16(32, 2, true);         // blockAlign
  view.setUint16(34, 16, true);        // 16bit
  writeString(36, "data");
  view.setUint32(40, samples * 2, true);

  let offset = 44;
  for (let i = 0; i < samples; i += 1) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buffer], { type: "audio/wav" });
}

/**
 * 任意浏览器录音 → 16k 单声道 WAV。
 * 失败时抛错，调用方决定是否回退原始录音。
 */
export async function toWav16kMono(blob) {
  const arrayBuffer = await blob.arrayBuffer();
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const ctx = new AudioCtx();
  let decoded;
  try {
    decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
  } finally {
    ctx.close?.();
  }

  // 用 OfflineAudioContext 一次性重采样到 16k 单声道
  const frames = Math.max(1, Math.ceil(decoded.duration * TARGET_RATE));
  const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const offline = new OfflineCtx(1, frames, TARGET_RATE);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start(0);
  const rendered = await offline.startRendering();
  return encodeWav(rendered.getChannelData(0), TARGET_RATE);
}

export default toWav16kMono;