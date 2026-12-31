import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, TextInput, View } from 'react-native';
import { api, count } from '../api';
import { findAlbums, findSongs } from '../archive';
import { findAudius } from '../audius';
import { LANGUAGES } from '../languages';
import Listen from '../ListenSheet';
import { SINGERS } from '../singers';
import { hasAll, lyricsFit, parse, rank, songFits, words } from '../query';
import { artId } from '../shared';
import { useStore } from '../store';
import { font, radius } from '../theme';
import { HERE, AlbumRow, Button, Chip, Chips, Icon, IconButton, Problem, T, TrackRow, VideoRow, songs } from '../ui';

const GENRES = [['Ambient', '#BCD3FF', '#101A45'], ['Electronic', '#FF6B9D', '#2B0616'], ['Experimental', '#FFD9CC', '#3A1206'], ['Hip-Hop', '#4B2FA8', '#FFFFFF'], ['Jazz', '#FF8A3D', '#2B1000'], ['Rock', '#A81E42', '#FFFFFF'], ['Techno', '#101A45', '#FFFFFF'], ['Dub', '#0F5C4A', '#FFFFFF'], ['Folk', '#FFC931', '#111A33'], ['Classical', '#D9D2F5', '#1B1440']];
const TAGS = [['Song', 'track:'], ['Artist', 'artist:'], ['Album', 'album:'], ['Year', 'year:'], ['Genre', 'genre:'], ['Language', 'language:'], ['Label', 'label:'], ['New releases', 'tag:new ']];
const VIEWS = ['All', 'Songs', 'Videos', 'Albums', 'Concerts', 'Artists', 'Playlists', 'Lyrics'];
const NONE = { loose: false, albums: [], concerts: [], songs: [], more: false, busy: false, digging: false, error: false };

export default function Search({ open, find, setFind }) {
  const { c, offline, savedList, playlists, likes, lyrics, follows, follow, unfollow } = useStore();
  const [ears, setEars] = useState(false);
  const [vids, setVids] = useState({ for: '', list: [], busy: false, bad: '' });
  const [view, setView] = useState('All');
  const [res, setRes] = useState(NONE);
  const [step, setStep] = useState({ page: 1, again: 0 });
  const box = useRef(null);
  const q = useMemo(() => parse(find), [find]);
  const id = JSON.stringify(q);

  useEffect(() => { setRes(NONE); setStep((s) => ({ ...s, page: 1 })); }, [id]);
  useEffect(() => {
    if (q.empty || offline) { setRes(NONE); return; }
    const ctl = new AbortController();
    let live = true;
    const put = (f) => live && setRes(f);
    put((r) => ({ ...r, busy: true, error: false, digging: false }));
    // Wait for a pause in typing. Plain text is sorted by best match, tags by popularity.
    const timer = setTimeout(async () => {
      // The two libraries answer on their own, so one being slow or down doesn't hide the other.
      const songsDone = findAudius(q, step.page, ctl.signal).then((hits) => { put((r) => ({ ...r, songs: merge(r.songs, hits, 'key'), moreSongs: hits.length > 5 })); return true; }, () => false);
      try {
        const text = words(q.free).length || q.track, sort = text ? '' : q.isNew ? 'publicdate desc' : 'downloads desc';
        const look = (live, loose) => findAlbums({ q, live, loose, sort, page: step.page, signal: ctl.signal });
        // Concerts carry no language or label. If they fail, the albums still show.
        const none = { albums: [], more: false };
        const concerts = q.language || q.label ? Promise.resolve(none) : look(true).catch(() => none);
        let [d, live] = await Promise.all([look(false), concerts]), loose = false;
        if (text && step.page === 1 && !d.albums.length && !live.albums.length && words(`${q.free} ${q.track}`).length > 1) {
          await songsDone;
          d = await look(false, true); loose = d.albums.length > 0;
        }
        put((r) => ({ ...r, loose, albums: merge(r.albums, d.albums, 'id'), concerts: merge(r.concerts, live.albums, 'id'), more: d.more || live.more, busy: false, digging: true }));
        // Look inside both kinds in turn, best match first.
        const both = d.albums.flatMap((a, i) => [a, live.albums[i]]).concat(live.albums.slice(d.albums.length)).filter(Boolean);
        if (text && !loose) await findSongs(both, q, ctl.signal, (hits) => put((r) => ({ ...r, songs: merge(r.songs, hits, 'key') })));
        await songsDone;
        put((r) => ({ ...r, digging: false }));
      } catch { const ok = await songsDone; put((r) => ({ ...r, busy: false, digging: false, error: !ok || !r.songs.length })); }
    }, step.page === 1 ? 500 : 0);
    return () => { live = false; clearTimeout(timer); ctl.abort(); };
  }, [id, offline, step]);

  // YouTube allows few searches a day, so it is asked only when the person asks for it: Enter, the button or a singer.
  const plainText = (p) => [p.said || p.free, p.track, p.artist, p.album].filter(Boolean).join(' ').trim();
  const wantVideos = async (text = plainText(q)) => {
    if (!text || offline || (vids.for === text && !vids.bad)) return;
    setVids({ for: text, list: [], busy: true, bad: '' });
    const put = (x) => setVids((v) => (v.for === text ? { ...v, busy: false, ...x } : v));
    try { put({ list: (await api(`videos?q=${encodeURIComponent(text)}`)).videos }); } catch (e) { put({ bad: e.message }); }
  };
  const said = plainText(q), videos = vids.for === said && said ? vids : null;
  const singer = (name) => { set(name); wantVideos(name); };

  // Tell the owner which searches find nothing, once the person has stopped typing.
  const empty = !q.empty && !offline && !q.tagged && !res.busy && !res.digging && !res.error && said.length > 2 && !res.songs.length && !res.albums.length && !res.concerts.length;
  useEffect(() => { if (!empty) return; const t = setTimeout(() => count('miss', said), 2500); return () => clearTimeout(t); }, [empty, said]);

  // Things the user already has are found at once, also with no connection.
  const mine = useMemo(() => {
    if (q.empty) return { songs: [], lists: [], lyrics: [] };
    const known = merge(merge(savedList, Object.values(likes), 'key'), playlists.flatMap((p) => p.tracks), 'key');
    const checkable = !q.year && !q.genre && !q.label && !q.isNew && !q.language;
    return {
      songs: checkable ? known.filter((t) => (q.free || q.track ? songFits(t, q) : (q.artist || q.album) && songFits(t, { ...q, track: t.title }))) : [],
      lists: q.tagged ? [] : playlists.filter((p) => hasAll(p.name, words(q.free))),
      lyrics: Object.values(lyrics).filter((l) => lyricsFit(l.x, q)).map((l) => l.t),
    };
  }, [id, savedList, likes, playlists, lyrics]);

  const lyric = new Set(mine.lyrics.map((t) => t.key));
  const found = merge(mine.songs, res.songs, 'key').filter((t) => !lyric.has(t.key))
    .map((t) => [rank(t, q), t]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
  const artistWords = words(q.artist || q.free);
  const artists = artistWords.length ? [...new Set([...res.albums, ...res.concerts, ...res.songs].map((a) => a.artist))].filter((n) => n !== 'Unknown artist' && hasAll(n, artistWords)) : [];
  const show = (v) => view === 'All' || view === v;
  const cut = (list, n) => (view === 'All' ? list.slice(0, n) : list);
  const nothing = !(show('Lyrics') && lyric.size) && !(show('Songs') && found.length) && !(show('Artists') && artists.length) && !(show('Playlists') && mine.lists.length) && !(show('Albums') && res.albums.length) && !(show('Concerts') && res.concerts.length) && !(show('Videos') && videos);
  const insert = (tag) => { setFind(`${find.trim()} ${tag}`.trimStart()); box.current?.focus(); };
  const set = (t) => { setFind(t); setView('All'); };

  return <View style={{ gap: 18 }}>
    <T kind="h" size={34} accessibilityRole="header">Search</T>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.card, borderWidth: 2, borderColor: c.line, borderRadius: radius, paddingLeft: 16, paddingRight: 4 }}>
      <Icon name="search" size={20} color={c.ink} />
      <TextInput ref={box} value={find} onChangeText={setFind} placeholder="Songs, artists, albums, lyrics" placeholderTextColor={c.mute} accessibilityLabel="Search songs, artists, albums, playlists or lyrics"
        autoCorrect={false} autoCapitalize="none" returnKeyType="search" onSubmitEditing={() => wantVideos()} style={{ flex: 1, minWidth: 0, minHeight: 50, fontFamily: font.r, fontSize: 17, color: c.ink }} />
      {find ? <IconButton label="Clear search" size={44} onPress={() => set('')}><Icon name="close" size={20} color={c.ink} /></IconButton> : <IconButton label="Name a song that is playing" size={48} disabled={offline} onPress={() => setEars(true)}><Icon name="mic" size={24} color={offline ? c.mute : c.ink} /></IconButton>}
    </View>
    {ears ? <Listen close={() => setEars(false)} found={(t) => { setEars(false); singer(t); }} /> : null}
    <Chips label="Narrow by">{TAGS.map(([name, tag]) => <Chip key={tag} text={name} label={`Add ${tag.trim()} to the search`} onPress={() => insert(tag)} />)}</Chips>
    {q.problem ? <T color={c.mute}>{q.problem}</T> : null}
    {q.empty ? <>
      <T size={15} color={c.mute}>{'Search in any language or script. Combine filters, like language:Spanish genre:rock. For lyrics, type at least 3 words in a row from a song you have played, liked or saved.'}</T>
      {offline ? null : SINGERS.map(([label, names]) => <Chips key={label} label={label}>{names.map((n) => <Chip key={n} text={n} label={`Find ${n}`} onPress={() => singer(n)} />)}</Chips>)}
      {offline ? null : <Chips label="Browse by language">{LANGUAGES.map(([name, own]) => <Chip key={name} text={own} label={`${name} music`} onPress={() => set(`language:${name} `)} />)}</Chips>}
      {offline ? <T color={c.mute}>{`You're offline, so search covers what is on ${HERE}.`}</T>
        : <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{GENRES.map(([name, bg, fg]) => <Pressable key={name} accessibilityRole="button" onPress={() => set(`genre:${name}`)}
          style={{ flexGrow: 1, flexBasis: '45%', height: 92, borderRadius: 18, backgroundColor: bg, padding: 14 }}><T kind="h2" size={19} color={fg}>{name}</T></Pressable>)}</View>}
    </> : <>
      <Chips>{VIEWS.map((v) => <Chip key={v} text={v} on={view === v} onPress={() => setView(v)} />)}</Chips>
      {!offline && show('Videos') && said ? videos ? <Group title="Videos from YouTube">
        {videos.busy ? <ActivityIndicator color={c.acc} style={{ alignSelf: 'flex-start', marginVertical: 16 }} /> : null}
        {videos.bad ? <T color={c.mute} style={{ paddingVertical: 8 }}>{`${videos.bad} You can still open YouTube with the button at the bottom of this page.`}</T> : null}
        {!videos.busy && !videos.bad && !videos.list.length ? <T color={c.mute}>YouTube has no music videos for that.</T> : null}
        {cut(videos.list, 5).map((v) => <VideoRow key={v.id} video={v} onPress={() => open({ video: v, list: videos.list })} />)}
        {view === 'All' && videos.list.length > 5 ? <Button title={`Show all ${videos.list.length} videos`} onPress={() => setView('Videos')} style={{ alignSelf: 'flex-start', marginTop: 8 }} /> : null}
      </Group> : <Button primary title="Find videos on YouTube" onPress={() => wantVideos()} /> : null}
      {show('Lyrics') && mine.lyrics.length ? <Group title="Lyrics">{cut(mine.lyrics, 4).map((t, i) => <TrackRow key={t.key} track={t} list={mine.lyrics} n={i + 1} badge="Lyrics match" />)}</Group> : null}
      {show('Songs') && found.length ? <Group title="Songs">{cut(found, 6).map((t, i) => <TrackRow key={t.key} track={t} list={found} n={i + 1} />)}
        {view === 'All' && found.length > 6 ? <Button title={`Show all ${songs(found.length)}`} onPress={() => setView('Songs')} style={{ alignSelf: 'flex-start', marginTop: 8 }} /> : null}</Group> : null}
      {show('Artists') && artists.length ? <Group title="Artists">{cut(artists, 3).map((n) => <Pressable key={n} accessibilityRole="button" onPress={() => set(`artist:"${n.replace(/"/g, '')}"`)} style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center' }}>
        <T kind="s" size={17} style={{ flex: 1 }} numberOfLines={1}>{n}</T><Icon name="right" size={20} color={c.mute} /></Pressable>)}</Group> : null}
      {show('Playlists') && mine.lists.length ? <Group title="Playlists">{mine.lists.map((p) => <AlbumRow key={p.id} album={{ id: artId(p.tracks[0]) || p.id, title: p.name }} sub={songs(p.tracks.length)} onPress={() => open({ playlist: p.id })} />)}</Group> : null}
      {show('Albums') && res.albums.length ? <Group title={res.loose ? 'Albums that partly match' : 'Albums'}>{cut(res.albums, 6).map((a) => <AlbumRow key={a.id} album={a} onPress={() => open(a)} />)}</Group> : null}
      {show('Concerts') && res.concerts.length ? <Group title="Live concerts">{cut(res.concerts, 6).map((a) => <AlbumRow key={a.id} album={a} sub={`${a.artist}, live`} onPress={() => open(a)} />)}</Group> : null}
      {res.error ? <Problem text="The search didn't go through." retry={() => setStep((s) => ({ ...s, again: s.again + 1 }))} /> : null}
      {res.busy || (res.digging && show('Songs')) ? <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><ActivityIndicator color={c.acc} /><T color={c.mute}>{res.busy ? 'Searching' : 'Looking through the songs on these releases'}</T></View> : null}
      {nothing && !res.busy && !res.digging && !res.error ? <T color={c.mute}>{offline ? `No match on ${HERE}.` : view === 'Lyrics' ? 'No lyrics match. Lyrics search covers songs you have played, liked or saved, and needs at least 3 words in a row.' : 'Nothing matches that. Try fewer words, or check the filters.'}</T> : null}
      {!res.busy && !res.error && (res.more || res.moreSongs) && (show('Albums') || view === 'Songs' || view === 'Concerts') ? <Button title="Show more" onPress={() => { if (view === 'All') setView('Albums'); setStep((s) => ({ ...s, page: s.page + 1 })); }} /> : null}
      {!offline && !res.busy && said ? <View style={{ gap: 8 }}>
        <T size={15} color={c.mute}>{`Follow this search to hear when new free music for ${said} turns up. Satchel checks when you open it.`}</T>
        <Button title={follows.some((f) => f.text === said) ? 'Following' : 'Follow this search'} onPress={() => (follows.some((f) => f.text === said) ? unfollow(said) : follow(said))} style={{ alignSelf: 'flex-start' }} /></View> : null}
      {!offline && !res.busy && words(`${q.free} ${q.track} ${q.artist}`).length ? <Elsewhere text={[q.said || q.free, q.track, q.artist].filter(Boolean).join(' ')} /> : null}
    </>}
  </View>;
}

const merge = (a, b, key) => { const seen = new Set(a.map((x) => x[key])); return [...a, ...b.filter((x) => !seen.has(x[key]) && seen.add(x[key]))]; };

function Group({ title, children }) { return <View><T kind="h2" size={20} accessibilityRole="header">{title}</T>{children}</View>; }
function Elsewhere({ text }) {
  const { c } = useStore();
  const w = encodeURIComponent(text);
  return <View style={{ gap: 10, borderTopWidth: 1, borderColor: c.line, paddingTop: 16 }}>
    <T kind="h2" size={18}>Not the song you wanted?</T>
    <T size={15} color={c.mute}>Look for it in another app:</T>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{[['YouTube', `https://www.youtube.com/results?search_query=${w}`], ['Spotify', `https://open.spotify.com/search/${w}`], ['Apple Music', `https://music.apple.com/search?term=${w}`]].map(([name, url]) =>
      <Pressable key={name} accessibilityRole="link" accessibilityLabel={`Search ${name}`} onPress={() => Linking.openURL(url)} style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 22, justifyContent: 'center', backgroundColor: c.chip }}><T kind="s" size={15}>{name}</T></Pressable>)}</View>
  </View>;
}
