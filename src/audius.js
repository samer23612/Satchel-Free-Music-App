// Finds single songs on Audius, where artists around the world share music under the Open Music License.
// Songs always stream. They can be saved only when the artist has turned downloads on.
import { hasAll, plain, songFits, words } from './query';
import { BLOCKED, artOf, setArt } from './shared';

const API = 'https://api.audius.co/v1';
// Works without a key while testing. Before launch, get a free key at api.audius.co/plans and put it here.
const KEY = '';
export const isAudius = (id) => String(id).startsWith('audius:');

const GENRES = { electronic: 'Electronic', rock: 'Rock', metal: 'Metal', alternative: 'Alternative', 'hip hop': 'Hip-Hop/Rap', rap: 'Hip-Hop/Rap', experimental: 'Experimental', punk: 'Punk', folk: 'Folk', pop: 'Pop', ambient: 'Ambient', soundtrack: 'Soundtrack', world: 'World', jazz: 'Jazz', acoustic: 'Acoustic', funk: 'Funk', classical: 'Classical', reggae: 'Reggae', country: 'Country', blues: 'Blues', latin: 'Latin', 'lo fi': 'Lo-Fi', house: 'House', techno: 'Techno', trap: 'Trap', dubstep: 'Dubstep', trance: 'Trance', soul: 'R&B/Soul', rnb: 'R&B/Soul', 'drum and bass': 'Drum & Bass' };

async function get(path, params, signal) {
  const p = Object.entries({ ...params, app_name: 'Satchel' }).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
  const res = await fetch(`${API}${path}?${p}`, { signal, headers: KEY ? { 'x-api-key': KEY } : undefined });
  if (!res.ok) throw new Error(`Audius answered ${res.status}`);
  return (await res.json()).data || [];
}

export function toTrack(t) {
  const u = t.user;
  if (!t.id || !u || !t.title || t.is_stream_gated || t.is_delete || t.is_unlisted || t.is_streamable === false || t.access?.stream === false) return null;
  // Titles that carry a web address are nearly always copies taken from other sites.
  if (BLOCKED.test(`${t.title} ${u.name}`) || /www\.|https?:/i.test(t.title)) return null;
  const albumId = `audius:${u.id}`, artId = `audius:t:${t.id}`;
  const face = u.profile_picture?.['480x480'];
  if (face) setArt(albumId, face);
  if (t.artwork?.['480x480']) setArt(artId, t.artwork['480x480']);
  return {
    key: `audius/${t.id}`, albumId, artId, art: artOf(artId) || artOf(albumId) || '', album: '', artist: u.name, title: t.title,
    no: 0, order: 0, seconds: t.duration || 0, size: 0, genre: t.genre || '', year: Number(String(t.release_date || '').match(/\d{4}/)?.[0]) || 0,
    streamOnly: !(t.is_downloadable && !t.is_download_gated && t.access?.download !== false),
    released: Date.parse(t.release_date || t.created_at || '') || 0, licence: '', page: `https://audius.co${encodeURI(decodeURI(t.permalink || ''))}`, url: `${API}/tracks/${encodeURIComponent(t.id)}/stream?app_name=Satchel`,
  };
}
const clean = (list) => list.map((t) => { try { return toTrack(t); } catch { return null; } }).filter(Boolean);

/** Album, label and new-release filters exist only on the Archive, so those searches skip Audius. */
export const audiusCan = (q) => !q.album && !q.label && !q.isNew;

export async function findAudius(q, page, signal) {
  if (!audiusCan(q)) return [];
  const genre = q.genre ? GENRES[words(q.genre).join(' ')] : '';
  if (q.genre && !genre) return [];
  const text = [q.free, q.track, q.artist].filter(Boolean).join(' ');
  const extra = { limit: 30, offset: (page - 1) * 30, ...(genre ? { genre } : null) };
  let list;
  if (!text && q.language) {
    // Audius doesn't label languages, so look for songs that name theirs, in English or in the language itself.
    const both = await Promise.all([...new Set([q.language.own, q.language.name])].map((x) => get('/tracks/search', { query: x, ...extra }, signal)));
    // Whole words only: a search for Hindi also brings up a band called Hindia.
    const names = [q.language.own, q.language.name].map(plain);
    list = both.flat().filter((t) => names.some((n) => ` ${plain(`${t.title} ${t.tags || ''} ${t.description || ''}`)} `.includes(` ${n} `)));
  } else if (text) list = await get('/tracks/search', { query: q.language ? `${text} ${q.language.name}` : text, ...extra }, signal);
  else if (genre) list = page > 1 ? [] : await get('/tracks/trending', { genre, limit: 50 }, signal);
  else return [];
  return clean(list).filter((t) => (!genre || t.genre === genre) && (!q.year || (t.year >= +q.year[0] && t.year <= +q.year[1]))
    && (!q.artist || hasAll(t.artist, words(q.artist))) && (!q.track || songFits(t, { ...q, free: '', artist: '' })));
}

export const trending = async (signal) => clean(await get('/tracks/trending', { time: 'week', limit: 30 }, signal)).slice(0, 30);

export async function getArtist(id, signal) {
  const tracks = clean(await get(`/users/${encodeURIComponent(id.slice(7))}/tracks`, { limit: 50, sort: 'plays' }, signal));
  return { id, title: tracks[0]?.artist || '', artist: 'Artist on Audius', licence: '', page: tracks[0]?.page.split('/').slice(0, 4).join('/'), tracks };
}
