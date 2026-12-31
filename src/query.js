import { findLanguage } from './languages';

// Turns what people type into a search.  Example:  blue artist:"Artist Name" year:2010-2014 tag:new
const TAG = /(^|\s)(track|artist|album|year|genre|label|language|lang|tag):\s*/gi;

// Makes text comparable in any script: ignores case, Latin and Greek accents, Arabic and Hebrew vowel marks.
const fold = (s) => (s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u0591-\u05c7\u0640\u064b-\u0655\u0670'’ʼ]/g, '').normalize('NFC')
  .replace(/ß/g, 'ss').replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/đ/g, 'd').replace(/ı/g, 'i').replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ک/g, 'ك').replace(/ی/g, 'ي');
export const plain = (s) => fold(s).replace(/[^\p{L}\p{N}\p{M}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
export const words = (s) => plain(s).split(' ').filter(Boolean).slice(0, 10);
// These scripts don't put spaces between words, so a word can start anywhere.
const RUNS_ON = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
export const hasAll = (text, list) => { const t = ` ${plain(text)} `; return list.every((w) => t.includes(RUNS_ON.test(w) ? w : ` ${w}`)); };

export function parse(input) {
  const q = { free: '', track: '', artist: '', album: '', genre: '', label: '', year: null, isNew: false, language: null, problem: '' };
  const text = input.replace(/[“”]/g, '"');
  const marks = [...text.matchAll(TAG)];
  let free = marks.length ? text.slice(0, marks[0].index) : text;
  marks.forEach((m, i) => {
    let value = text.slice(m.index + m[0].length, marks[i + 1]?.index ?? text.length).trim();
    const key = m[2].toLowerCase().replace(/^lang$/, 'language');
    // A quoted value ends at its quote, a year or tag at its first word; the rest is ordinary text.
    const cut = /^"([^"]*)"?(.*)$/s.exec(value) || (key === 'year' || key === 'tag' ? /^(\S*)(.*)$/s.exec(value) : null);
    if (cut) { value = cut[1].trim(); free += ` ${cut[2]}`; }
    if (!value) return;
    if (key === 'year') {
      const y = /^(\d{4})(?:-(\d{4}))?$/.exec(value);
      if (y) q.year = [y[1], y[2] || y[1]].sort(); else q.problem = 'Write years like year:1969 or year:1990-1999.';
    } else if (key === 'tag') {
      if (value.toLowerCase() === 'new') q.isNew = true; else q.problem = 'The tag that works here is tag:new.';
    } else if (key === 'language') {
      q.language = findLanguage(value);
      if (!q.language) q.problem = 'That language filter isn\'t recognized. Try its English name, like language:Hindi.';
    } else q[key] = value;
  });
  q.free = free.replace(/\s+/g, ' ').trim();
  // People type "perfect by ed sheeran mp3"; those extra words are never part of the title.
  const kept = q.free.split(' ').filter((w) => !/^(by|mp3|lyrics|download|official|audio|video)$/i.test(w));
  if (!/"/.test(q.free) && kept.length > 1) { q.said = q.free; q.free = kept.join(' '); }
  q.tagged = !!(q.track || q.artist || q.album || q.genre || q.label || q.year || q.isNew || q.language);
  q.empty = !q.tagged && !words(q.free).length;
  return q;
}

// The Archive's index keeps apostrophes inside words.
const archiveWords = (s) => (s || '').toLowerCase().normalize('NFKC').replace(/’/g, "'").replace(/[^\p{L}\p{N}\p{M}\s']/gu, ' ').split(/\s+/).map((w) => w.replace(/^'+|'+$/g, '')).filter(Boolean).slice(0, 10);
// A word in the title or artist name counts five times as much as one in the notes.
const any = (fields, w) => `(${fields.map((f) => `${f}:"${w}"${/title|creator/.test(f) ? '^5' : ''}`).join(' OR ')})`;
const day = (d) => d.toISOString().slice(0, 10);

/** Extra conditions for the Archive's search. Release descriptions usually hold the track list. */
export function conditions(q, now = new Date(), loose = false) {
  const out = [];
  const add = (text, fields) => archiveWords(text).forEach((w) => out.push(any(fields, w)));
  if (loose) {
    // Nothing matched every word: take releases whose title or artist has any of the longer ones.
    const w = archiveWords(`${q.free} ${q.track}`).filter((x) => x.length > 2);
    if (w.length) out.push(`(${w.map((x) => any(['title', 'creator'], x)).join(' OR ')})`);
  } else add(q.free, ['title', 'creator', 'subject', 'description']);
  if (!loose) add(q.track, ['title', 'description']);
  add(q.artist, ['creator', 'title']);
  add(q.album, ['title']);
  if (words(q.genre).length) out.push(`subject:"${words(q.genre).join(' ')}"`);
  if (words(q.label).length) {
    const id = words(q.label).join('');
    out.push(`(publisher:"${words(q.label).join(' ')}" OR collection:${id}* OR collection:netlabel-${id}*)`);
  }
  if (q.year) out.push(q.year[0] === q.year[1] ? `year:${q.year[0]}` : `year:[${q.year[0]} TO ${q.year[1]}]`);
  if (q.language) out.push(`language:(${q.language.codes.join(' OR ')})`);
  if (q.isNew) out.push(`publicdate:[${day(new Date(now - 14 * 864e5))} TO ${day(now)}]`);
  return out;
}

/** True when a song, already known, fits everything that can be checked on the song itself. */
export function songFits(t, q) {
  if (q.track && !hasAll(t.title, words(q.track))) return false;
  if (q.artist && !hasAll(`${t.artist} ${t.album}`, words(q.artist))) return false;
  if (q.album && !hasAll(t.album, words(q.album))) return false;
  const f = words(q.free);
  if (!f.length) return !!q.track;
  return hasAll(`${t.title} ${t.artist} ${t.album}`, f) && f.some((w) => hasAll(t.title, [w]));
}

/** At least three words, in order, inside the lyrics. Scripts without spaces need six characters instead. */
export function lyricsFit(lyrics, q) {
  if (q.tagged) return false;
  const text = plain(lyrics), w = words(q.said || q.free), run = w.join('');
  if (RUNS_ON.test(run)) return [...run].length >= 6 && text.replace(/ /g, '').includes(run);
  return w.length >= 3 && ` ${text} `.includes(` ${w.join(' ')}`);
}

/** Best matches first: exact title, then title start, then title and artist together. */
export function rank(t, q) {
  const w = words(`${q.free} ${q.track}`), title = plain(t.title), all = plain(`${q.said || q.free} ${q.track}`);
  if (!w.length) return 0;
  const inTitle = w.filter((x) => hasAll(t.title, [x])).length;
  let n = (inTitle / w.length) * 40;
  if (title === all) n += 100; else if (title.startsWith(all)) n += 60; else if (` ${title} `.includes(` ${all} `)) n += 45;
  if (inTitle < w.length && inTitle && hasAll(`${t.title} ${t.artist}`, w)) n += 70;
  else if (hasAll(t.artist, w)) n += 50;
  return n - Math.min(title.length, 80) / 20;
}
