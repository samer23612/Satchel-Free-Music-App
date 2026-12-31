import { createRecordingOptions } from 'expo-audio/build/utils/options';
import { AudioModule, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync } from 'expo-audio';
import { fetch } from 'expo/fetch';
import { File } from 'expo-file-system';
import { API } from './config';
import { answer } from './api';
export const canListen = () => true;
const mode = (recording) => setAudioModeAsync({ playsInSilentMode: true, allowsRecording: recording, shouldPlayInBackground: !recording, interruptionMode: 'doNotMix' });
export async function listen(seconds, signal) {
  const { granted } = await requestRecordingPermissionsAsync();
  if (!granted) throw new Error("Allow the microphone for Satchel in your phone's settings, then try again.");
  const o = { ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1 };
  const rec = new AudioModule.AudioRecorder(createRecordingOptions(o));
  try {
    await mode(true);
    await rec.prepareToRecordAsync(o);
    rec.record();
    await new Promise((ok) => { const t = setTimeout(ok, seconds * 1000); signal.addEventListener('abort', () => { clearTimeout(t); ok(); }); });
    await rec.stop();
    if (signal.aborted || !rec.uri) return null;
    const f = new File(rec.uri), bytes = await f.bytes();
    f.delete();
    return bytes;
  } finally { await mode(false).catch(() => {}); }
}
export const identify = async (clip) => answer(await fetch(`${API}/api/identify`, { method: 'POST', headers: { 'content-type': 'audio/mp4' }, body: clip }));
