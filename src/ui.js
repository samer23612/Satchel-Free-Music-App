import { useState } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { artId, byLine } from './shared';
import { useStore } from './store';
import { font, radius } from './theme';

export const HERE = Platform.OS === 'web' ? 'this device' : 'this phone';
export const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const mb = (b) => (!b ? '' : b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : b < 1e7 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.round(b / 1e6)} MB`);

const D = {
  home: 'M4 11l8-7 8 7v9h-5.5v-6h-5v6H4z', search: 'M4 11a7 7 0 1 0 14 0a7 7 0 1 0-14 0M16.500 16.500L21 21',
  library: 'M5 4v16M10 4v16M14.500 5l5 15', right: 'M9 5l7 7-7 7', down: 'M5 9l7 7 7-7',
  backIos: 'M15 4l-8 8 8 8', backDroid: 'M20 12H5M11 5l-7 7 7 7', close: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14', list: 'M4 7h11M4 12h11M4 17h7M18 13v7M14.500 16.500h7',
  wifi: 'M2 9a15 15 0 0 1 20 0M6 13.500a9 9 0 0 1 12 0M10 18a3.500 3.500 0 0 1 4 0', slash: 'M4 3l16 18',
  mic: 'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3',
  heart: 'M12 20.500C5 15.500 3 12 3 8.700A4.700 4.700 0 0 1 12 6.800A4.700 4.700 0 0 1 21 8.700C21 12 19 15.500 12 20.500z',
  play: 'M7 4.500v15l12.500-7.500z', pause: 'M6 5h4v14H6zM14 5h4v14h-4z',
  prev: 'M5 5h3v14H5zM20 5v14L9 12z', next: 'M16 5h3v14h-3zM4 5v14l11-7z',
};
export function Icon({ name, size = 24, color, solid, fill = 'none', extra }) {
  const p = solid ? { fill: color } : { fill, stroke: color, strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' };
  return <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={D[name]} {...p} />{extra ? <Path d={D[extra]} {...p} /> : null}</Svg>;
}

export function T({ kind = 'r', size = 16, color, style, ...rest }) {
  const { c } = useStore();
  return <Text maxFontSizeMultiplier={1.4} {...rest} style={[{ textAlign: 'left', fontFamily: Platform.OS === 'web' ? `${font[kind]}, system-ui, sans-serif` : font[kind], fontSize: size, color: color || c.ink }, style]} />;
}

export function IconButton({ label, onPress, size = 48, children, style, disabled, selected }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled, selected }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [{ width: size, height: size, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 }, style]}>{children}</Pressable>;
}

export function Button({ title, onPress, primary, disabled, style }) {
  const { c } = useStore();
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [{ minHeight: 52, paddingHorizontal: 18, borderRadius: radius, alignItems: 'center', justifyContent: 'center', backgroundColor: primary ? c.acc : c.chip, opacity: pressed ? 0.75 : 1 }, style]}>
    <T kind="b" size={16} color={primary ? c.onAcc : disabled ? c.mute : c.ink}>{title}</T></Pressable>;
}

const TINTS = ['#1F4BD8', '#F2542D', '#0E6E6E', '#A81E42', '#4B2FA8', '#0F5C4A'];
export function Cover({ id, size, round = 12, style }) {
  const { coverOf } = useStore();
  const uri = coverOf(id);
  const [bad, setBad] = useState(null);
  const tint = TINTS[[...id].reduce((n, x) => n + x.charCodeAt(0), 0) % TINTS.length];
  return <View style={[{ width: size, height: size, borderRadius: round, overflow: 'hidden', backgroundColor: tint, alignItems: 'center', justifyContent: 'center' }, style]}>
    {bad === uri || !uri
      ? <Svg width="60%" height="60%" viewBox="0 0 100 100"><Circle cx="50" cy="50" r="42" fill="#FFC931" /><Circle cx="50" cy="50" r="14" fill={tint} /></Svg>
      : <Image source={{ uri }} onError={() => setBad(uri)} resizeMode="cover" style={StyleSheet.absoluteFill} />}
  </View>;
}

export function DownloadMark({ track, size = 30 }) {
  const { c, stateOf } = useStore();
  const s = stateOf(track), saved = s.is === 'saved', wait = s.is === 'waiting';
  return <Svg width={size} height={size} viewBox="0 0 30 30">
    <Circle cx="15" cy="15" r="12.5" fill={saved ? c.acc : 'none'} stroke={saved ? c.acc : wait ? c.line : c.mute} strokeWidth="2.5" />
    {wait && s.p > 0 ? <Circle cx="15" cy="15" r="12.5" fill="none" stroke={c.acc} strokeWidth="3" strokeDasharray={[s.p * 78.5, 200]} transform="rotate(-90 15 15)" /> : null}
    <Path d={saved ? 'M9.500 15.500l4 4 7.500-8.500' : wait ? 'M12 12h6v6h-6z' : 'M15 9v11M10.500 15.500L15 20l4.500-4.500'}
      fill="none" stroke={saved ? c.onAcc : c.mute} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>;
}

export function TrackRow({ track, list, n, sub, badge, onRemove }) {
  const { c, now, play, offline, stateOf, download, undownload, canSave, setAdding } = useStore();
  const is = stateOf(track).is, blocked = offline && is !== 'saved';
  const color = blocked ? c.mute : now?.key === track.key ? c.acc : c.ink;
  return <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 62 }}>
    <Pressable accessibilityRole="button" accessibilityLabel={`Play ${track.title}`} disabled={blocked} onPress={() => play(list, track)}
      style={({ pressed }) => ({ flex: 1, minWidth: 0, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.6 : 1 })}>
      <T kind="s" color={color} style={{ minWidth: 24 }}>{n}</T>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T kind="s" size={17} color={color} numberOfLines={1}>{track.title}</T>
        <T size={14} color={c.mute} numberOfLines={1}>{blocked ? `Not on ${HERE}` : sub || byLine(track)}</T>
        {badge ? <T kind="s" size={13} color={c.acc}>{badge}</T> : null}
      </View>
    </Pressable>
    {onRemove ? <IconButton size={44} label={`Remove ${track.title} from playlist`} onPress={onRemove}><Icon name="close" size={20} color={c.mute} /></IconButton>
      : <IconButton size={44} label={`Add ${track.title} to a playlist`} onPress={() => setAdding(track)}><Icon name="plus" size={22} color={c.mute} /></IconButton>}
    {canSave && track.streamOnly ? <View style={{ width: 39 }} /> : canSave ? <IconButton label={is === 'saved' ? `Remove ${track.title} from ${HERE}` : is === 'waiting' ? `Cancel download of ${track.title}` : `Download ${track.title}`}
      disabled={offline && is === 'none'} onPress={() => (is === 'none' ? download([track]) : undownload([track]))} style={{ marginRight: -9 }}>
      <DownloadMark track={track} />
    </IconButton> : null}
  </View>;
}

export function VideoRow({ video, onPress }) {
  const { c } = useStore();
  return <Pressable accessibilityRole="button" accessibilityLabel={`Play video ${video.title}`} onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 84, opacity: pressed ? 0.6 : 1 })}>
    <Image source={{ uri: video.image }} accessibilityIgnoresInvertColors style={{ width: 112, height: 63, borderRadius: 8, backgroundColor: c.chip }} />
    <View style={{ flex: 1, minWidth: 0 }}><T kind="s" size={16} numberOfLines={2}>{video.title}</T><T size={14} color={c.mute} numberOfLines={1}>{video.channel}</T></View>
  </Pressable>;
}

export function AlbumRow({ album, sub, onPress }) {
  const { c } = useStore();
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 76, opacity: pressed ? 0.6 : 1 })}>
    <Cover id={album.art || album.id} size={60} />
    <View style={{ flex: 1, minWidth: 0 }}><T kind="s" size={17} numberOfLines={1}>{album.title}</T><T size={14} color={c.mute} numberOfLines={1}>{sub || album.artist}</T></View>
    <Icon name="right" size={20} color={c.mute} />
  </Pressable>;
}

export function Problem({ text, retry }) {
  const { c } = useStore();
  return <View style={{ gap: 14, paddingVertical: 24 }}><T color={c.mute}>{text}</T>{retry ? <Button title="Try again" onPress={retry} style={{ alignSelf: 'flex-start' }} /> : null}</View>;
}

/** Groups saved songs into albums. */
export function savedAlbums(list) {
  const m = new Map();
  for (const t of list) {
    const a = m.get(t.albumId) || { id: t.albumId, title: t.album || t.artist, artist: t.album ? t.artist : 'Artist on Audius', art: t.album ? null : artId(t), licence: t.licence, bytes: 0, tracks: [] };
    if (t.album && a.artist !== t.artist) a.artist = 'Various artists';
    a.bytes += t.bytes; a.tracks.push(t); m.set(t.albumId, a);
  }
  const all = [...m.values()];
  all.forEach((a) => a.tracks.sort((x, y) => (x.no || x.order) - (y.no || y.order)));
  return all;
}
export const songs = (n) => `${n} ${n === 1 ? 'song' : 'songs'}`;

export function Chips({ label, children }) {
  const { c } = useStore();
  return <View style={{ gap: 6 }}>{label ? <T kind="s" size={14} color={c.mute}>{label}</T> : null}
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>{children}</ScrollView></View>;
}
export function Chip({ text, label, on, onPress, tab }) {
  const { c } = useStore();
  return <Pressable accessibilityRole={tab ? 'tab' : 'button'} accessibilityLabel={label} accessibilityState={{ selected: !!on }} onPress={onPress}
    style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 22, justifyContent: 'center', backgroundColor: on ? c.acc : c.chip }}><T kind="s" size={15} color={on ? c.onAcc : c.ink}>{text}</T></Pressable>;
}

