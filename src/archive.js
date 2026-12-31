// Finds music in three Internet Archive collections:
//   netlabels and Jamendo albums, only where the release carries a Creative Commons licence, and
//   the Live Music Archive, concerts whose artists allow free, non-commercial sharing.
//   Concerts marked stream_only are left out, because their artists don't want them downloaded.
import { getArtist, isAudius } from './audius';
import { BLOCKED, artOf } from './shared';
import { conditions, parse, songFits } from './query';

const ROOT = 'https://archive.org';
const ALBUMS = 'collection:(netlabels OR jamendo-albums) AND format:"VBR MP3" AND licenseurl:*creativecommons.org*';
const CONCERTS = 'collection:etree AND format:"VBR MP3" AND NOT collection:stream_only';

const one = (v) => (Array.isArray(v) ? v[0] : v) || '';
const names = (v) => (Array.isArray(v) ? v.join(', ') : v) || '';

export const coverUrl = (id) => isAudius(id) ? artOf(id) : `${ROOT}/services/img/${encodeURIComponent(id)}`;
export const pageUrl = (id) => `${ROOT}/details/${encodeURIComponent(id)}`;

export function licenceName(url) {
  const m = /creativecommons\.org\/(licenses|publicdomain)\/([a-z+-]+)(?:\/([\d.]+))?/i.exec(url || '');
  if (!m) return '';
  if (m[1].toLowerCase() === 'publicdomain') return m[2].toLowerCase() === 'zero' ? 'CC0' : 'Public domain';
  return `CC ${m[2].toUpperCase()}${m[3] ? ' ' + m[3] : ''}`;
}

export function toAlbum(d) {
  const licence = one(d.licenseurl);
  if (BLOCKED.test(`${one(d.title)} ${names(d.creator)}`)) return null;
  const sets = [].concat(d.collection || []);
  const live = !!d.live || (sets.includes('etree') && !sets.includes('stream_only'));
  if (!d.identifier || (!live && !licenceName(licence))) return null;
  const artist = names(d.creator) || names(d.artist) || 'Unknown artist';
  let title = one(d.title) || d.identifier;
  // "Artist - Album" and "Artist Live at Place" repeat the artist, which is shown anyway.
  if (title.toLowerCase().startsWith(artist.toLowerCase())) title = title.slice(artist.length).replace(/^\s*[-–:]\s*/, '').trim() || title;
  return { id: d.identifier, title, artist, licence, live };
}

export const buildQuery = (q, live, loose) => [live ? CONCERTS : ALBUMS, ...(q ? conditions(q, new Date(), loose) : [])].join(' AND ');

async function getJson(url, signal) {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Archive answered ${res.status}`);
  return res.json();
}

export async function findAlbums({ q, live = false, loose = false, sort = 'week desc', page = 1, rows = 24, signal } = {}) {
  // fl[] and sort[] must be written encoded: iPhones garble an address that has raw brackets in it.
  const url = `${ROOT}/advancedsearch.php?q=${encodeURIComponent(buildQuery(q, live, loose))}&fl%5B%5D=identifier,title,creator,licenseurl` +
    `${sort ? `&sort%5B%5D=${encodeURIComponent(sort)}` : ''}&rows=${rows}&page=${page}&output=json`;
  const { response } = await getJson(url, signal);
  if (!response) throw new Error('The search was refused');
  return { total: response.numFound, more: page * rows < response.numFound, albums: response.docs.map((d) => toAlbum({ ...d, live })).filter(Boolean) };
}

export function seconds(v) {
  if (!v) return 0;
  const parts = String(v).split(':').map(Number);
  if (parts.some(Number.isNaN)) return 0;
  return Math.round(parts.reduce((n, x) => n * 60 + x, 0));
}

export function toTracks(album, files) {
  const mp3 = files.filter((f) => /\.mp3$/i.test(f.name) && f.private !== 'true');
  const best = mp3.filter((f) => f.format === 'VBR MP3');
  const list = (best.length ? best : mp3).map((f, i) => ({
    key: `${album.id}/${f.name}`,
    albumId: album.id,
    album: album.title,
    title: one(f.title) || f.name.split('/').pop().replace(/\.mp3$/i, '').replace(/_/g, ' '),
    artist: names(f.artist) || names(f.creator) || album.artist,
    no: parseInt(f.track, 10) || 0,
    order: i,
    seconds: seconds(f.length),
    size: Number(f.size) || 0,
    licence: album.licence,
    live: album.live,
    url: `${ROOT}/download/${encodeURIComponent(album.id)}/${f.name.split('/').map(encodeURIComponent).join('/')}`,
  }));
  // Two-disc releases repeat track numbers; those keep file order.
  const nos = list.map((t) => t.no);
  if (nos.every(Boolean) && new Set(nos).size === nos.length) list.sort((a, b) => a.no - b.no);
  return list;
}

const seen = new Map();
export async function getAlbum(id, signal) {
  if (seen.has(id)) return seen.get(id);
  if (isAudius(id)) { const a = await getArtist(id, signal); seen.set(id, a); return a; }
  const d = await getJson(`${ROOT}/metadata/${encodeURIComponent(id)}`, signal);
  const album = d.metadata && toAlbum({ ...d.metadata, identifier: id });
  if (!album) throw new Error('This release is no longer available');
  const full = { ...album, tracks: toTracks(album, d.files || []) };
  if (seen.size > 200) seen.delete(seen.keys().next().value);
  seen.set(id, full);
  return full;
}

/** The Archive finds releases, not songs, so open the best releases and look through their songs. */
export async function findSongs(albums, q, signal, onFound, most = 24) {
  const line = albums.slice(0, most);
  const next = async () => {
    for (let a = line.shift(); a && !signal?.aborted; a = line.shift()) {
      try {
        const hits = (await getAlbum(a.id, signal)).tracks.filter((t) => songFits(t, q));
        if (hits.length && !signal?.aborted) onFound(hits);
      } catch { /* one missing release should not stop the search */ }
    }
  };
  await Promise.all([next(), next(), next(), next(), next(), next()]);
}
export { parse };
