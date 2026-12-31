// Lyrics come from LRCLIB, a free community database that finds lyrics by song, not songs by lyrics.
// So the app looks up songs the user plays, likes, saves or adds to a playlist, and searches those here.
import { Platform } from 'react-native';
import { plain } from './query';

/** Resolves to plain search text, '' when LRCLIB has none, or null when the look-up failed. */
export async function fetchLyrics(t) {
  const p = new URLSearchParams({ track_name: t.title, artist_name: t.artist });
  if (t.seconds) p.set('duration', String(t.seconds));
  const headers = Platform.OS === 'web' ? undefined : { 'Lrclib-Client': 'Satchel 1.0' };
  try {
    const res = await fetch(`https://lrclib.net/api/get?${p}`, { headers });
    if (res.status === 404) return '';
    if (!res.ok) return null;
    return plain((await res.json()).plainLyrics || '');
  } catch { return null; }
}
