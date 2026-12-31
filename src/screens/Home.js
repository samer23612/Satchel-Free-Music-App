import { ActivityIndicator, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { findAlbums } from '../archive';
import { trending } from '../audius';
import { useStore } from '../store';
import { HERE, AlbumRow, Cover, Icon, Problem, T, TrackRow, mb, savedAlbums, songs } from '../ui';
import { wide as isWide } from '../theme';
import { useLoad } from '../useLoad';

// Either shelf is worth showing when the other one fails.
const load = (signal) => Promise.allSettled([
  findAlbums({ sort: 'week desc', rows: 9, signal }), findAlbums({ sort: 'publicdate desc', rows: 14, signal }), trending(signal), findAlbums({ live: true, sort: 'week desc', rows: 14, signal }),
]).then(([a, b, t, l]) => {
  if (a.reason && b.reason && t.reason && l.reason) throw a.reason;
  return { top: a.value?.albums || [], fresh: b.value?.albums || [], songs: t.value || [], concerts: l.value?.albums || [] };
});

export default function Home({ open }) {
  const { c, offline, noSignal, manualOffline, setManualOffline, savedList } = useStore();
  const { data, error, busy, retry } = useLoad(load, [], !offline);
  const screen = useWindowDimensions().width, big = isWide(screen), width = big ? 260 : Math.min(screen, 900) - 40;
  const mine = savedAlbums(savedList);
  const list = mine.flatMap((a) => a.tracks);
  return <View style={{ gap: 26 }}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
      <T kind="h" size={34} accessibilityRole="header">{offline ? 'Offline' : 'Listen'}</T>
      <Pressable accessibilityRole="switch" accessibilityLabel="Offline mode" accessibilityState={{ checked: offline, disabled: noSignal && !manualOffline }} disabled={noSignal && !manualOffline} onPress={() => setManualOffline(!manualOffline)}
        style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: c.chip, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="wifi" size={18} color={c.ink} extra={offline ? 'slash' : null} />
        <T kind="s" size={15}>{manualOffline ? 'Go online' : noSignal ? 'No signal' : 'Online'}</T>
      </Pressable>
    </View>
    {offline ? <View style={{ marginTop: -14 }}>
      <T size={18} color={c.mute} style={{ marginBottom: 10 }}>{list.length ? `${songs(list.length)} on ${HERE}, ready to play.` : `No songs on ${HERE} yet. Download some next time you are online.`}</T>
      {list.map((t, i) => <TrackRow key={t.key} track={t} list={list} n={i + 1} />)}
    </View> : <>
      {error && !data ? <Problem text={`Couldn't load the music library. Check your connection and try again. Details: ${error.message || error}`} retry={retry} /> : null}
      {busy && !data ? <ActivityIndicator color={c.acc} size="large" style={{ marginVertical: 60 }} /> : null}
      {data?.top[0] ? <Pressable accessibilityRole="button" onPress={() => open(data.top[0])} style={{ borderRadius: 24, overflow: 'hidden', backgroundColor: c.card, flexDirection: big ? 'row' : 'column', alignItems: big ? 'center' : 'stretch' }}>
        <View style={{ height: big ? 260 : 190, overflow: 'hidden', justifyContent: 'center' }}><Cover id={data.top[0].id} size={width} round={0} /></View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: big ? 1 : undefined, paddingHorizontal: big ? 32 : 18, paddingVertical: 14 }}>
          <View style={{ flex: 1 }}><T kind="h2" size={big ? 34 : 21} numberOfLines={2}>{data.top[0].title}</T><T size={15} color={c.mute} numberOfLines={1}>{`Most popular this week, by ${data.top[0].artist}`}</T></View>
          <T kind="b" color={c.acc}>Open</T>
        </View>
      </Pressable> : null}
      {data?.songs.length ? <View><T kind="h2" size={22} accessibilityRole="header">Trending songs</T>{data.songs.slice(0, 6).map((t, i) => <TrackRow key={t.key} track={t} list={data.songs} n={i + 1} />)}</View> : null}
      {data ? <Shelf title="New albums" albums={data.fresh} open={open} /> : null}
      {data ? <Shelf title="Live concerts" albums={data.concerts} open={open} /> : null}
      {data ? <Shelf title="Popular albums this week" albums={data.top.slice(1)} open={open} /> : null}
      {mine.length ? <View><T kind="h2" size={22} accessibilityRole="header">{`Already on ${HERE}`}</T>
        {mine.map((a) => <AlbumRow key={a.id} album={a} sub={`${a.artist}, ${songs(a.tracks.length)}, ${mb(a.bytes)}`} onPress={() => open(a)} />)}</View> : null}
    </>}
  </View>;
}

function Shelf({ title, albums, open }) {
  const { c } = useStore();
  if (!albums.length) return null;
  return <View style={{ gap: 14 }}>
    <T kind="h2" size={22} accessibilityRole="header">{title}</T>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 14, paddingHorizontal: 20 }}>
      {albums.map((a) => <Pressable key={a.id} accessibilityRole="button" onPress={() => open(a)} style={{ width: 138 }}>
        <Cover id={a.id} size={138} round={14} style={{ marginBottom: 8 }} />
        <T kind="s" numberOfLines={1}>{a.title}</T><T size={14} color={c.mute} numberOfLines={1}>{a.artist}</T>
      </Pressable>)}
    </ScrollView>
  </View>;
}
