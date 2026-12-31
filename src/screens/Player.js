import Slider from '@react-native-community/slider';
import { useState } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useClock, useStore } from '../store';
import { artId } from '../shared';
import { droid, wide as isWide } from '../theme';
import { HERE, Cover, DownloadMark, Icon, IconButton, T, mb, mmss } from '../ui';

export default function Player({ close, inset }) {
  const { c, now, queue, toggle, skip, seek, likes, like, stateOf, offline, download, undownload, saved, canSave, setAdding } = useStore();
  const k = useClock();
  const [drag, setDrag] = useState(null);
  const { width, height } = useWindowDimensions();
  if (!now) return null;
  const wide = isWide(width);
  const art = wide ? Math.min(width * 0.42, height - 140) : Math.min(width, height * 0.47), is = stateOf(now).is, liked = !!likes[now.key];
  const total = k.duration || now.seconds || 1, at = Math.min(drag ?? k.time, total);
  const last = queue.index >= queue.list.length - 1;
  return <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={[{ flexGrow: 1 }, wide && { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 48, padding: 40 }]} bounces={false}>
    <View style={{ alignItems: 'center' }}><Cover id={artId(now)} size={art} round={wide ? 24 : 0} style={!wide && art < width ? { width } : null} /></View>
    <IconButton label="Close player" onPress={close} size={46} style={{ position: 'absolute', left: 16, top: inset.top + 8, borderRadius: droid ? 16 : 23, backgroundColor: c.card }}><Icon name="down" color={c.ink} /></IconButton>
    <View style={{ ...(wide ? { width: 440 } : { flex: 1 }), justifyContent: 'space-between', gap: 16, paddingHorizontal: 24, paddingTop: 22, paddingBottom: inset.bottom + 20 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <View style={{ flex: 1 }}><T kind="h" size={28} numberOfLines={2} accessibilityRole="header">{now.title}</T><T size={17} color={c.mute} numberOfLines={1}>{now.artist}</T></View>
        <IconButton label="Add to a playlist" onPress={() => setAdding(now)}><Icon name="list" size={27} color={c.ink} /></IconButton>
        <IconButton label="Like this song" selected={liked} onPress={() => like(now)}><Icon name="heart" size={29} color={liked ? c.acc : c.ink} fill={liked ? c.acc : 'none'} /></IconButton>
      </View>
      <View>
        <Slider accessibilityLabel="Position in song" style={{ height: 40, marginHorizontal: droid ? -12 : 0 }} minimumValue={0} maximumValue={total} value={at} minimumTrackTintColor={c.acc} maximumTrackTintColor={c.mute} thumbTintColor={c.acc}
          onSlidingStart={setDrag} onValueChange={(v) => drag !== null && setDrag(v)} onSlidingComplete={(v) => { seek(v); setDrag(null); }} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T size={14} color={c.mute}>{mmss(at)}</T><T size={14} color={c.mute}>{k.buffering && k.playing ? 'Loading' : mmss(total)}</T></View>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 28 }}>
        <IconButton label="Previous song" size={60} onPress={() => skip(-1)}><Icon name="prev" size={36} color={c.ink} solid /></IconButton>
        <IconButton label={k.playing ? 'Pause' : 'Play'} size={84} onPress={toggle} style={{ borderRadius: droid ? 28 : 42, backgroundColor: c.acc }}><Icon name={k.playing ? 'pause' : 'play'} size={42} color={c.onAcc} solid /></IconButton>
        <IconButton label="Next song" size={60} disabled={last} onPress={() => skip(1)}><Icon name="next" size={36} color={last ? c.line : c.ink} solid /></IconButton>
      </View>
      {canSave && now.streamOnly ? <T size={15} color={c.mute} style={{ textAlign: 'center' }}>{`Streaming only. ${now.artist} hasn't turned on downloads for this song.`}</T> : null}
      {canSave && !now.streamOnly ? <Pressable accessibilityRole="button" disabled={offline && is === 'none'} onPress={() => (is === 'none' ? download([now]) : undownload([now]))}
        style={{ minHeight: 60, borderRadius: 18, backgroundColor: c.chip, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <DownloadMark track={now} /><T kind="s" style={{ flex: 1 }}>{is === 'saved' ? `On ${HERE}` : is === 'waiting' ? 'Downloading' : offline ? `Not on ${HERE}` : 'Download song'}</T>
        <T size={14} color={c.mute}>{mb(saved[now.key]?.bytes || now.size)}</T>
      </Pressable> : null}
    </View>
  </ScrollView>;
}
