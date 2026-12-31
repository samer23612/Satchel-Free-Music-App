import { ActivityIndicator, Linking, Pressable, View } from 'react-native';
import { getAlbum, licenceName, pageUrl } from '../archive';
import { isAudius } from '../audius';
import { useStore } from '../store';
import { droid } from '../theme';
import { Button, Cover, Icon, IconButton, Problem, T, TrackRow, mb, mmss, savedAlbums, songs } from '../ui';
import { useLoad } from '../useLoad';

export default function Album({ album, back }) {
  const { c, offline, savedList, play, stateOf, download, undownload, canSave } = useStore();
  const { data, error, busy, retry } = useLoad((s) => getAlbum(album.id, s), [album.id], !offline);
  const kept = savedAlbums(savedList.filter((t) => t.albumId === album.id))[0];
  const tracks = data?.tracks || kept?.tracks || [];
  const audius = isAudius(album.id), keep = tracks.filter((t) => !t.streamOnly);
  const st = keep.map(stateOf), got = st.filter((x) => x.is === 'saved').length, wait = st.some((x) => x.is === 'waiting');
  const full = keep.length > 0 && got === keep.length;
  const pct = keep.length ? (100 * st.reduce((n, x) => n + x.p, 0)) / keep.length : 0;
  const licence = data?.licence || album.licence;
  const act = () => {
    if (full) undownload(keep);
    else if (wait) undownload(keep.filter((_, i) => st[i].is === 'waiting'));
    else download(keep);
  };
  return <View style={{ gap: 18 }}>
    <IconButton label="Back" onPress={back} size={44} style={{ marginLeft: -10 }}><Icon name={droid ? 'backDroid' : 'backIos'} size={26} color={c.ink} /></IconButton>
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 16 }}>
      <Cover id={album.art || album.id} size={140} round={18} />
      <View style={{ flex: 1, gap: 5 }}>
        <T kind="h" size={album.title.length > 28 ? 21 : 27} numberOfLines={4} accessibilityRole="header">{album.title}</T>
        <T kind="s" numberOfLines={2}>{album.artist}</T>
        {tracks.length ? <T size={14} color={c.mute}>{[songs(tracks.length), mb(tracks.reduce((n, t) => n + (t.bytes || t.size), 0))].filter(Boolean).join(', ')}</T> : null}
      </View>
    </View>
    {tracks.length ? <>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button primary title="Play" disabled={offline && !got} onPress={() => play(tracks)} style={{ flex: 1 }} />
        {canSave && keep.length ? <Button title={full ? 'Remove download' : wait ? 'Stop download' : 'Download all'} disabled={offline && !full && !wait} onPress={act} style={{ flex: 1.4 }} /> : null}
      </View>
      {canSave && keep.length ? <View style={{ height: 6, borderRadius: 3, backgroundColor: c.chip, overflow: 'hidden' }}><View style={{ height: 6, width: `${pct}%`, borderRadius: 3, backgroundColor: c.acc }} /></View> : null}
      <View>{tracks.map((t, i) => <TrackRow key={t.key} track={t} list={tracks} n={i + 1} sub={[t.seconds ? mmss(t.seconds) : '', !audius && t.artist !== album.artist ? t.artist : '', audius && canSave && t.streamOnly ? 'Streaming only' : ''].filter(Boolean).join(', ') || t.artist} />)}</View>
    </> : null}
    {error && !tracks.length ? <Problem text="Couldn't open this. Check your connection." retry={retry} /> : null}
    {busy && !tracks.length ? <ActivityIndicator color={c.acc} style={{ margin: 30 }} /> : null}
    {data && !tracks.length ? <T color={c.mute}>This release has no playable songs.</T> : null}
    {offline && !tracks.length ? <T color={c.mute}>Go online to open this album.</T> : null}
    {audius ? <View style={{ borderTopWidth: 1, borderColor: c.line, paddingTop: 10 }}><T size={14} color={c.mute}>Shared by the artist on Audius under the Open Music License. Songs can be saved when the artist allows it.</T>
      <Link text="Artist's page on Audius" url={data?.page || 'https://audius.co'} /></View> : null}
    {!licence && (data?.live || album.live || kept?.tracks[0]?.live) ? <View style={{ borderTopWidth: 1, borderColor: c.line, paddingTop: 10 }}><T size={14} color={c.mute}>{`Live recording from the Live Music Archive. ${album.artist} holds the copyright and allows free, non-commercial sharing.`}</T>
      <Link text="Source on Internet Archive" url={pageUrl(album.id)} /></View> : null}
    {licence ? <View style={{ borderTopWidth: 1, borderColor: c.line, paddingTop: 10 }}>
      <T size={14} color={c.mute}>{`Music by ${album.artist}, shared under a Creative Commons license.`}</T>
      <View style={{ flexDirection: 'row', gap: 22, flexWrap: 'wrap' }}>
        <Link text={licenceName(licence)} url={licence} /><Link text="Source on Internet Archive" url={pageUrl(album.id)} />
      </View></View> : null}
  </View>;
}
function Link({ text, url }) {
  const { c } = useStore();
  return <Pressable accessibilityRole="link" onPress={() => Linking.openURL(url.replace(/^http:/, 'https:'))} style={{ minHeight: 44, justifyContent: 'center' }}><T kind="s" size={15} color={c.acc}>{text}</T></Pressable>;
}
