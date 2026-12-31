// Watches for songs and singers that weren't found, by repeating the search in the free libraries.
import { findAlbums, findSongs } from './archive';
import { findAudius } from './audius';
import { hasAll, parse, words } from './query';

/** Names of what matches now. With `since`, songs on Audius count only if they came out after it. */
export async function lookFor(text, since = 0) {
  const q = parse(text), w = words(`${q.free} ${q.track} ${q.artist}`);
  if (!w.length) return [];
  // Newest first, so an older release moving up the list never looks new.
  const sort = 'publicdate desc';
  const got = await Promise.allSettled([findAudius(q, 1), findAlbums({ q, sort }), findAlbums({ q, live: true, sort })]);
  if (got.some((x) => x.status === 'rejected')) throw new Error('No answer');
  const [songs, { albums }, { albums: concerts }] = got.map((x) => x.value);
  // Only things whose own name or artist matches; a mention in the notes isn't enough to raise an alert.
  const named = (x) => hasAll(`${x.title} ${x.artist}`, w), all = [...albums, ...concerts];
  const keys = [...songs.filter((t) => named(t) && t.released > since - 7 * 864e5).map((t) => t.key), ...all.filter(named).map((a) => a.id)];
  // The rest may still hold the song itself.
  const rest = [...albums.slice(0, 6), ...concerts.slice(0, 6)].filter((a) => !named(a));
  await findSongs(rest, q, null, (hits) => keys.push(hits[0].albumId), 12);
  return [...new Set(keys)];
}
