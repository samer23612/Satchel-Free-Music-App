import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, View } from 'react-native';
import { canListen, identify, listen } from './hear';
import { useStore } from './store';
import { Button, Icon, T } from './ui';

const SECONDS = 9;
/** Hears a few seconds of music and names it. */
export default function Listen({ close, found }) {
  const { c, stopAll } = useStore();
  const [s, setS] = useState({ at: 'ready' }), [left, setLeft] = useState(SECONDS);
  const ctl = useRef(null);
  useEffect(() => () => ctl.current?.abort(), []);
  const go = async () => {
    const mine = ctl.current = new AbortController();
    if (!canListen()) return setS({ at: 'bad', text: "This browser can't use the microphone." });
    stopAll();
    setS({ at: 'hearing' }); setLeft(SECONDS);
    const tick = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    try {
      const clip = await listen(SECONDS, mine.signal);
      if (!clip || mine.signal.aborted) return;
      setS({ at: 'checking' });
      const { song } = await identify(clip);
      if (!mine.signal.aborted) setS(song ? { at: 'found', song } : { at: 'none' });
    } catch (e) { if (!mine.signal.aborted) setS({ at: 'bad', text: e.message }); } finally { clearInterval(tick); }
  };
  const text = { ready: 'Name a song', hearing: 'Listening', checking: 'Looking it up', found: s.song?.title, none: 'No match this time', bad: "That didn't work" }[s.at];
  const note = { ready: 'Play the song near the microphone. Satchel records nine seconds and sends the clip to AudD to find the name.', hearing: `Hold still, ${left} seconds left`, found: s.song?.artist, none: 'Move closer to the music and try a part with singing. Live versions and humming often fail.', bad: s.text }[s.at];
  return <Modal visible transparent animationType="fade" onRequestClose={close}>
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: 'rgba(8,14,40,0.6)' }}>
      <View accessibilityViewIsModal style={{ width: '100%', maxWidth: 420, borderRadius: 28, backgroundColor: c.bg, padding: 24, gap: 18 }}>
        <View style={{ width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: s.at === 'hearing' ? c.acc : c.chip }}>
          {s.at === 'checking' ? <ActivityIndicator color={c.acc} /> : <Icon name="mic" size={34} color={s.at === 'hearing' ? c.onAcc : c.ink} />}</View>
        <View accessibilityLiveRegion="polite" style={{ gap: 6 }}><T kind="h" size={28}>{text}</T>{note ? <T color={c.mute}>{note}</T> : null}</View>
        {s.at === 'found' ? <Button primary title="Find this song" onPress={() => found(`${s.song.title} ${s.song.artist}`)} /> : null}
        {['ready', 'found', 'none', 'bad'].includes(s.at) ? <Button primary={s.at !== 'found'} title={s.at === 'ready' ? 'Start listening' : 'Listen again'} onPress={go} /> : null}
        <Button title="Close" onPress={close} />
      </View>
    </View>
  </Modal>;
}
