import { useState } from 'react';
import { Pressable, Switch, TextInput, View } from 'react-native';
import { artId } from '../shared';
import { useAccount } from '../account';
import { useStore } from '../store';
import { font, radius } from '../theme';
import { HERE, AlbumRow, Button, Chip, Chips, T, TrackRow, VideoRow, mb, savedAlbums, songs } from '../ui';

const BAR = ['#2447F0', '#FFC931', '#0E8080', '#E0355E', '#FF8A3D', '#7B5CE0'];
const when = (t) => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
export default function Library({ open, search }) {
  const { c, savedList, likes, wifiOnly, setWifiOnly, waiting, mayDownload, playlists, newPlaylist, canSave, web, history, clearHistory, follows, unfollow, seenFollow, offline } = useStore();
  const { user } = useAccount();
  const [seg, setSeg] = useState(canSave ? 'phone' : 'lists');
  const [name, setName] = useState('');
  const make = () => { if (name.trim()) { newPlaylist(name); setName(''); } };
  const albums = savedAlbums(savedList), liked = Object.values(likes);
  return <View style={{ gap: 20 }}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><T kind="h" size={34} accessibilityRole="header">Library</T>
      <Pressable accessibilityRole="button" onPress={() => open({ account: true })} style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 22, justifyContent: 'center', backgroundColor: c.chip }}><T kind="s" size={15}>{user ? 'Account' : 'Log in'}</T></Pressable></View>
    <Chips>
      {[...(canSave ? [['phone', 'Downloads']] : []), ['lists', 'Playlists'], ['liked', 'Liked'], ['history', 'History'], ['following', follows.some((f) => f.fresh.length) ? 'Following, new' : 'Following']].map(([id, label]) => <Chip key={id} tab text={label} on={seg === id} onPress={() => setSeg(id)} />)}
    </Chips>
    {seg === 'phone' ? <>
      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}><T kind="h" size={42}>{mb(albums.reduce((n, a) => n + a.bytes, 0)) || '0 MB'}</T><T color={c.mute}>{`${songs(savedList.length)} on ${HERE}`}</T></View>
        <View style={{ flexDirection: 'row', gap: 3, height: 16, borderRadius: 8, overflow: 'hidden', backgroundColor: c.chip }}>{albums.map((a, i) => <View key={a.id} style={{ flex: Math.max(a.bytes, 1), backgroundColor: BAR[i % BAR.length] }} />)}</View>
        {waiting.length ? <T color={c.mute}>{mayDownload ? `Downloading, ${songs(waiting.length)} to go` : `${songs(waiting.length)} waiting for ${wifiOnly ? 'Wi-Fi' : 'a connection'}`}</T> : null}
      </View>
      {!web ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, borderTopWidth: 1, borderBottomWidth: 1, borderColor: c.line, minHeight: 66 }}>
        <View style={{ flex: 1 }}><T kind="s">Download on Wi-Fi only</T><T size={14} color={c.mute}>Saves your mobile data</T></View>
        <Switch accessibilityLabel="Download on Wi-Fi only" value={wifiOnly} onValueChange={setWifiOnly} trackColor={{ true: c.acc, false: c.mute }} thumbColor={wifiOnly ? c.onAcc : c.bg} />
      </View> : null}
      {albums.length ? <View>{albums.map((a) => <AlbumRow key={a.id} album={a} sub={`${a.artist}, ${songs(a.tracks.length)}, ${mb(a.bytes)}`} onPress={() => open(a)} />)}</View>
        : <T color={c.mute}>Songs you download show up here.</T>}
    </> : seg === 'lists' ? <>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <TextInput value={name} onChangeText={setName} onSubmitEditing={make} placeholder="New playlist name" placeholderTextColor={c.mute} accessibilityLabel="New playlist name" maxLength={80}
          style={{ flex: 1, minWidth: 0, minHeight: 52, paddingHorizontal: 18, borderRadius: radius, borderWidth: 2, borderColor: c.line, backgroundColor: c.card, fontFamily: font.r, fontSize: 17, color: c.ink }} />
        <Button primary title="Create" onPress={make} />
      </View>
      {playlists.length ? <View>{playlists.map((p) => <AlbumRow key={p.id} album={{ id: artId(p.tracks[0]) || p.id, title: p.name }} sub={songs(p.tracks.length)} onPress={() => open({ playlist: p.id })} />)}</View>
        : <T color={c.mute}>Name a playlist, then tap the plus next to any song to fill it.</T>}
    </> : seg === 'history' ? history.length ? <View>
      {history.map((h, i) => (h.v ? <VideoRow key={h.v.id} video={{ ...h.v, channel: `${h.v.channel}, YouTube, ${when(h.at)}` }} onPress={() => open({ video: h.v, list: [h.v] })} />
        : <TrackRow key={h.t.key} track={h.t} list={history.filter((x) => x.t).map((x) => x.t)} n={i + 1} badge={when(h.at)} />))}
      <Button title="Clear history" onPress={clearHistory} style={{ alignSelf: 'flex-start', marginTop: 12 }} /></View>
      : <T color={c.mute}>Songs and videos you play show up here.</T>
    : seg === 'following' ? follows.length ? <View style={{ gap: 4 }}>
      {follows.map((f) => <View key={f.text} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 68 }}>
        <Pressable accessibilityRole="button" disabled={offline} onPress={() => { seenFollow(f.text); search(f.text); }} style={{ flex: 1, minHeight: 56, justifyContent: 'center' }}><T kind="s" size={17} numberOfLines={1}>{f.text}</T>
          <T size={14} color={f.fresh.length ? c.acc : c.mute}>{f.fresh.length ? `${f.fresh.length} new since you last looked` : f.at ? `Nothing new, checked ${when(f.at)}` : 'Not checked yet'}</T></Pressable>
        <Button title="Stop" onPress={() => unfollow(f.text)} /></View>)}
      <T size={14} color={c.mute}>Satchel checks its free music when you open it, up to twice a day. YouTube isn't checked.</T></View>
      : <T color={c.mute}>Search for a song or singer, then tap Follow this search.</T>
    : liked.length ? <View>{liked.map((t, i) => <TrackRow key={t.key} track={t} list={liked} n={i + 1} />)}</View>
      : <T color={c.mute}>Tap the heart on a song to keep it here.</T>}
  </View>;
}
