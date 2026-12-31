import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlaylist, setAudioModeAsync } from 'expo-audio';
import * as Network from 'expo-network';
import { Platform } from 'react-native';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { coverUrl } from './archive';
import { count } from './api';
import * as files from './files';
import { lookFor } from './follow';
import { fetchLyrics } from './lyrics';
import { artId, setArt } from './shared';
import { dark, light } from './theme';

const Store = createContext(null);
const Clock = createContext(null);
export const useStore = () => useContext(Store);
export const useClock = () => useContext(Clock);

const SAVE = 'satchel.v1';
const IDLE = { playing: false, buffering: false, time: 0, duration: 0 };

// A short, file-safe name that is unique per song.
function fileName(key) {
  let h = 5381;
  for (let i = 0; i < key.length; i++) h = ((h * 33) ^ key.charCodeAt(i)) >>> 0;
  return `${key.replace(/[^a-z0-9]+/gi, '_').slice(-60)}_${h.toString(36)}`;
}
const coverName = (id) => `cover_${fileName(id)}.jpg`;

export function StoreProvider({ children }) {
  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState({});      // key -> track with file, bytes, cover
  const [likes, setLikes] = useState({});      // key -> track
  const [playlists, setPlaylists] = useState([]); // { id, name, tracks }
  const [lyrics, setLyrics] = useState({});    // key -> { t: track, x: searchable text }
  const [history, setHistory] = useState([]);  // { at, t: track } or { at, v: video }, newest first
  const [follows, setFollows] = useState([]);  // { text, at, known: keys, fresh: keys }
  const [adding, setAdding] = useState(null);  // song waiting to be put in a playlist
  const [wifiOnly, setWifiOnly] = useState(true);
  const [manualOffline, setManualOffline] = useState(false);
  const [waiting, setWaiting] = useState([]);  // songs to download, first is active
  const [progress, setProgress] = useState(0);
  const [notice, setNotice] = useState('');
  const [queue, setQueue] = useState({ list: [], index: 0 });
  const [clock, setClock] = useState(IDLE);
  const net = Network.useNetworkState();

  const noSignal = net.isConnected === false;
  const offline = manualOffline || noSignal;
  const onWifi = net.type === Network.NetworkStateType.WIFI || net.type === Network.NetworkStateType.ETHERNET;
  const web = Platform.OS === 'web'; // browsers don't say which kind of connection they use
  const mayDownload = !offline && (web || !wifiOnly || onWifi);

  // Load and save what the user keeps.
  useEffect(() => {
    files.init().catch(() => {}).then(() => AsyncStorage.getItem(SAVE)).then((raw) => {
      const d = raw ? JSON.parse(raw) : {};
      // Drop songs whose file is gone, as when a browser clears its storage.
      setSaved(Object.fromEntries(Object.entries(d.saved || {}).filter(([, t]) => files.has(t.file))));
      [...Object.values(d.saved || {}), ...Object.values(d.likes || {}), ...(d.playlists || []).flatMap((p) => p.tracks)].forEach((t) => { if (t.artId) setArt(t.artId, t.art); });
      (d.history || []).forEach((h) => { if (h.t?.artId) setArt(h.t.artId, h.t.art); });
      // YouTube's rules allow keeping video details for up to 30 days.
      setHistory((d.history || []).filter((h) => h.t || h.at > Date.now() - 29 * 864e5)); setFollows(d.follows || []);
      setPlaylists(d.playlists || []); setLyrics(d.lyrics || {}); setLikes(d.likes || {}); setWaiting(d.waiting || []);
      setWifiOnly(d.wifiOnly !== false); setManualOffline(!!d.manualOffline);
    }).catch(() => {}).finally(() => setReady(true));
    setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'doNotMix' }).catch(() => {});
  }, []);
  useEffect(() => {
    if (ready) AsyncStorage.setItem(SAVE, JSON.stringify({ saved, likes, playlists, lyrics, history, follows, waiting, wifiOnly, manualOffline })).catch(() => {});
  }, [ready, saved, likes, playlists, lyrics, history, follows, waiting, wifiOnly, manualOffline]);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(''), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  useEffect(() => setNotice(''), [wifiOnly, offline]);

  // Downloads run one at a time.
  const job = useRef(null);
  const can = useRef(mayDownload);
  can.current = mayDownload;
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    const t = waiting[0];
    if (!ready || !t || !mayDownload || job.current) return;
    const mine = { key: t.key, cancel: null, dropped: false };
    job.current = mine;
    setProgress(0);
    let shown = 0;
    (async () => {
      try {
        const file = fileName(t.key) + '.mp3';
        const bytes = await files.download(t.url, file, (p) => {
          if (p - shown > 0.03 || p === 1) { shown = p; setProgress(p); }
        }, (cancel) => { mine.cancel = cancel; if (mine.dropped) cancel(); });
        if (mine.dropped && bytes !== null) files.remove(file);
        if (!mine.dropped && bytes !== null) {
          const cover = coverName(artId(t));
          const gotCover = await files.download(coverUrl(artId(t)), cover).then(() => true, () => false);
          setSaved((s) => ({ ...s, [t.key]: { ...t, file, bytes, cover: gotCover ? cover : null } }));
          setWaiting((w) => w.filter((x) => x.key !== t.key));
        }
      } catch {
        // Lost signal: stay in line and try again later. Anything else: say so and move on.
        const now = await Network.getNetworkStateAsync().catch(() => ({}));
        if (can.current && now.isConnected !== false && !mine.dropped) {
          setWaiting((w) => w.filter((x) => x.key !== t.key));
          setNotice(`Couldn't download ${t.title}. Try again.`);
        }
      } finally {
        job.current = null;
        setTurn((n) => n + 1);
      }
    })();
  }, [ready, waiting, mayDownload, turn]);
  // Stop at once when mobile data or offline mode takes over.
  useEffect(() => { if (!mayDownload) job.current?.cancel?.(); }, [mayDownload]);

  const download = useCallback((tracks) => {
    const fresh = tracks.filter((t) => !t.streamOnly && !saved[t.key] && !waiting.some((w) => w.key === t.key));
    if (!fresh.length) return;
    setWaiting((w) => [...w, ...fresh]);
    if (!web && !offline && wifiOnly && !onWifi) setNotice('Waiting for Wi-Fi. You can change this in Library.');
  }, [saved, waiting, offline, wifiOnly, onWifi]);

  const undownload = useCallback((tracks) => {
    const keys = new Set(tracks.map((t) => t.key));
    if (job.current && keys.has(job.current.key)) { job.current.dropped = true; job.current.cancel?.(); }
    setWaiting((w) => w.filter((t) => !keys.has(t.key)));
    const next = { ...saved };
    for (const k of keys) if (next[k]) { files.remove(next[k].file); delete next[k]; }
    for (const id of new Set(tracks.map(artId))) {
      if (!Object.values(next).some((t) => artId(t) === id)) files.remove(coverName(id));
    }
    setSaved(next);
  }, [saved]);

  const coverOf = useCallback((id) => {
    const t = Object.values(saved).find((x) => artId(x) === id && x.cover);
    return (t && files.uriOf(t.cover)) || coverUrl(id);
  }, [saved]);

  // Playback. The native playlist moves to the next song by itself, also with the screen locked.
  const player = useRef(null);
  const meta = (t) => ({ title: t.title, artist: t.artist, albumTitle: t.album, artworkUrl: coverOf(artId(t)) });
  const stop = () => {
    const p = player.current;
    if (!p) return;
    player.current = null;
    p.clearLockScreenControls?.();
    p.pause();
    p.destroy();
  };
  useEffect(() => stop, []);

  const [plays, setPlays] = useState(0);
  const remember = (x) => setHistory((h) => { const k = x.t?.key || x.v.id; return [{ at: Date.now(), ...x }, ...h.filter((y) => (y.t?.key || y.v?.id) !== k)].slice(0, 100); });
  const watched = (v) => { stopAll(); remember({ v }); count('video', `${v.title}, ${v.channel}`); };
  const stopAll = () => { stop(); setQueue({ list: [], index: 0 }); setClock(IDLE); };

  // Songs and singers to watch for. Checked when the app opens, at most twice a day.
  const follow = async (text) => {
    if (follows.some((f) => f.text === text)) return;
    setFollows((l) => [{ text, at: 0, known: [], fresh: [] }, ...l].slice(0, 30));
    const known = await lookFor(text).catch(() => null);
    if (known) setFollows((l) => l.map((f) => (f.text === text ? { ...f, at: Date.now(), known } : f)));
  };
  const unfollow = (text) => setFollows((l) => l.filter((f) => f.text !== text));
  const seenFollow = (text) => setFollows((l) => l.map((f) => (f.text === text ? { ...f, known: [...f.known, ...f.fresh], fresh: [] } : f)));
  const checking = useRef(false);
  useEffect(() => {
    if (!ready || offline) return;
    const check = async () => {
      if (checking.current) return;
      checking.current = true;
      for (const f of followsNow.current.filter((x) => x.at < Date.now() - 12 * 36e5)) {
        const got = await lookFor(f.text, f.at).catch(() => null);
        if (!got) continue;
        // The first successful look only learns what is already there.
        const fresh = f.at ? got.filter((k) => !f.known.includes(k)) : [];
        setFollows((l) => l.map((x) => (x.text === f.text ? { ...x, at: Date.now(), known: f.at ? x.known : got, fresh: [...new Set([...x.fresh, ...fresh])] } : x)));
        if (fresh.length) setNotice(`New music for ${f.text}. See Following in Library.`);
      }
      checking.current = false;
    };
    check();
    const t = setInterval(check, 36e5);
    return () => clearInterval(t);
  }, [ready, offline]);
  const followsNow = useRef(follows);
  followsNow.current = follows;

  const play = (tracks, start) => {
    setPlays((n) => n + 1);
    const list = offline ? tracks.filter((t) => saved[t.key]) : tracks;
    const index = Math.max(0, list.findIndex((t) => t.key === start?.key));
    if (!list.length) return;
    stop();
    const p = createAudioPlaylist({
      sources: list.map((t) => ({ uri: saved[t.key] ? files.uriOf(saved[t.key].file) : t.url, name: t.title })),
      updateInterval: 500, loop: 'none',
    });
    player.current = p;
    p.addListener('trackChanged', ({ currentIndex }) => {
      if (player.current !== p || !list[currentIndex]) return;
      setQueue({ list, index: currentIndex });
      p.updateLockScreenMetadata?.(meta(list[currentIndex]));
    });
    p.addListener('playlistStatusUpdate', (s) => {
      if (player.current === p) setClock({ playing: s.playing, buffering: s.isBuffering, time: s.currentTime || 0, duration: s.duration || 0 });
    });
    setQueue({ list, index });
    setClock({ ...IDLE, playing: true, buffering: true });
    if (index) p.skipTo(index);
    p.play();
    p.setActiveForLockScreen?.(true, meta(list[index]), { showNextTrack: true, showPreviousTrack: true });
  };
  const toggle = () => {
    const p = player.current;
    if (!p) return;
    const playing = p.playing;
    if (playing) p.pause(); else p.play();
    setClock((c) => ({ ...c, playing: !playing }));
  };
  const skip = (n) => {
    const p = player.current;
    if (!p) return;
    if (n < 0 && (clock.time > 4 || queue.index === 0)) return void p.seekTo(0);
    const to = queue.index + n;
    if (to >= queue.list.length) return;
    p.skipTo(to);
    p.play();
    setQueue((q) => ({ ...q, index: to }));
  };
  const seek = (s) => { player.current?.seekTo(s); setClock((c) => ({ ...c, time: s })); };

  const like = useCallback((t) => setLikes((l) => {
    const n = { ...l };
    if (n[t.key]) delete n[t.key]; else n[t.key] = t;
    return n;
  }), []);

  // Remember the lyrics of songs the user cares about, so three words can find them later.
  const asked = useRef(new Set());
  const learn = useCallback(async (tracks) => {
    for (const t of tracks) {
      if (offline || lyrics[t.key] || asked.current.has(t.key)) continue;
      asked.current.add(t.key);
      const x = await fetchLyrics(t);
      if (x) setLyrics((l) => ({ ...l, [t.key]: { t, x } }));
      if (x === null) asked.current.delete(t.key);
    }
  }, [offline, lyrics]);
  const current = queue.list[queue.index];
  useEffect(() => { if (ready && current) learn([current]); }, [ready, current?.key]);
  // Every new song goes into the person's own history and adds one to the shared count.
  useEffect(() => { if (ready && current) { remember({ t: current }); if (!offline) count('play', `${current.title}, ${current.artist}`); } }, [current?.key, plays]);
  useEffect(() => { if (ready) learn([...Object.values(likes), ...Object.values(saved), ...playlists.flatMap((p) => p.tracks)]); }, [ready, likes, saved, playlists]);

  const newPlaylist = (name, track) => setPlaylists((l) => [{ id: `p${Date.now()}`, name: name.trim().slice(0, 80), tracks: track ? [track] : [] }, ...l]);
  const addTo = (id, track) => setPlaylists((l) => l.map((p) => (p.id === id && !p.tracks.some((t) => t.key === track.key) ? { ...p, tracks: [...p.tracks, track] } : p)));
  const takeFrom = (id, track) => setPlaylists((l) => l.map((p) => (p.id === id ? { ...p, tracks: p.tracks.filter((t) => t.key !== track.key) } : p)));
  const dropPlaylist = (id) => setPlaylists((l) => l.filter((p) => p.id !== id));

  const stateOf = (t) => {
    if (saved[t.key]) return { is: 'saved', p: 1 };
    const i = waiting.findIndex((w) => w.key === t.key);
    if (i < 0) return { is: 'none', p: 0 };
    return { is: 'waiting', p: job.current?.key === t.key ? progress : 0 };
  };

  const value = {
    ready, c: offline ? dark : light, offline, noSignal, manualOffline, setManualOffline, wifiOnly, setWifiOnly,
    saved, savedList: useMemo(() => Object.values(saved), [saved]), likes, like, waiting, mayDownload,
    playlists, newPlaylist, addTo, takeFrom, dropPlaylist, adding, setAdding, lyrics, canSave: files.canSave(), web,
    download, undownload, stateOf, coverOf, notice,
    history, clearHistory: () => setHistory([]), watched, stopAll, follows, follow, unfollow, seenFollow,
    now: queue.list[queue.index] || null, queue, play, toggle, skip, seek,
  };
  return <Store.Provider value={value}><Clock.Provider value={clock}>{children}</Clock.Provider></Store.Provider>;
}
