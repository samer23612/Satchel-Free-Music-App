import { View } from 'react-native';
import { artId } from '../shared';
import { useStore } from '../store';
import { droid } from '../theme';
import { Button, Cover, Icon, IconButton, T, TrackRow, songs } from '../ui';

export default function Playlist({ id, back }) {
  const { c, playlists, play, download, takeFrom, dropPlaylist, canSave, saved, offline } = useStore();
  const p = playlists.find((x) => x.id === id);
  if (!p) return null;
  const all = p.tracks.every((t) => t.streamOnly || saved[t.key]), some = p.tracks.some((t) => saved[t.key]);
  return <View style={{ gap: 18 }}>
    <IconButton label="Back" onPress={back} size={44} style={{ marginLeft: -10 }}><Icon name={droid ? 'backDroid' : 'backIos'} size={26} color={c.ink} /></IconButton>
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 16 }}>
      <Cover id={artId(p.tracks[0]) || p.id} size={140} round={18} />
      <View style={{ flex: 1, gap: 5 }}><T kind="h" size={27} numberOfLines={4} accessibilityRole="header">{p.name}</T><T color={c.mute}>{`Playlist, ${songs(p.tracks.length)}`}</T></View>
    </View>
    {p.tracks.length ? <View style={{ flexDirection: 'row', gap: 10 }}>
      <Button primary title="Play" disabled={offline && !some} onPress={() => play(p.tracks)} style={{ flex: 1 }} />
      {canSave ? <Button title={all && !some ? 'Streaming only' : all ? 'Downloaded' : 'Download all'} disabled={all || offline} onPress={() => download(p.tracks)} style={{ flex: 1.4 }} /> : null}
    </View> : <T color={c.mute}>Nothing here yet. Tap the plus next to any song to add it.</T>}
    <View>{p.tracks.map((t, i) => <TrackRow key={t.key} track={t} list={p.tracks} n={i + 1} onRemove={() => takeFrom(p.id, t)} />)}</View>
    <Button title="Delete playlist" onPress={() => { back(); dropPlaylist(p.id); }} style={{ alignSelf: 'flex-start' }} />
  </View>;
}
