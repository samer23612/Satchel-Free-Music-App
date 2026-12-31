import { API } from './config';
import { answer } from './api';
// Records from the microphone and turns the clip into a small WAV file, which every service can read.
export const canListen = () => !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
export async function listen(seconds, signal) {
  let mic;
  try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } }); }
  catch { throw new Error('Allow the microphone for this site, then try again.'); }
  try {
    const rec = new MediaRecorder(mic), parts = [];
    rec.ondataavailable = (e) => parts.push(e.data);
    const done = new Promise((ok) => { rec.onstop = ok; });
    rec.start();
    await new Promise((ok) => { const t = setTimeout(ok, seconds * 1000); signal.addEventListener('abort', () => { clearTimeout(t); ok(); }); });
    rec.stop(); await done;
    if (signal.aborted) return null;
    const ctx = new AudioContext();
    const sound = await ctx.decodeAudioData(await new Blob(parts, { type: rec.mimeType }).arrayBuffer());
    ctx.close();
    const rate = 16000, off = new OfflineAudioContext(1, Math.ceil(sound.duration * rate), rate), src = off.createBufferSource();
    src.buffer = sound; src.connect(off.destination); src.start();
    return wav((await off.startRendering()).getChannelData(0), rate);
  } finally { mic.getTracks().forEach((t) => t.stop()); }
}
function wav(x, rate) {
  const v = new DataView(new ArrayBuffer(44 + x.length * 2)), text = (at, s) => [...s].forEach((ch, i) => v.setUint8(at + i, ch.charCodeAt(0)));
  text(0, 'RIFF'); v.setUint32(4, 36 + x.length * 2, true); text(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); text(36, 'data'); v.setUint32(40, x.length * 2, true);
  for (let i = 0; i < x.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i])) * 32767, true);
  return new Blob([v.buffer], { type: 'audio/wav' });
}
export const identify = async (clip) => answer(await fetch(`${API}/api/identify`, { method: 'POST', headers: { 'content-type': 'audio/wav' }, body: clip }));
