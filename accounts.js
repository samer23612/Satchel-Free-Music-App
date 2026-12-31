// Accounts and usage counts, kept in a small database on Cloudflare.
// Stored: email, a scrambled password, sign-up date, and the days the app was used.
// Song plays and empty searches are only counted; the counts don't say who.
import { DurableObject } from 'cloudflare:workers';

const DAY = 864e5;
const day = (t) => new Date(t).toISOString().slice(0, 10);
const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const random = (n) => b64(crypto.getRandomValues(new Uint8Array(n))).replace(/[+/=]/g, (c) => ({ '+': '-', '/': '_', '=': '' })[c]);
const enc = new TextEncoder();
const sha = async (s) => b64(await crypto.subtle.digest('SHA-256', enc.encode(s)));

// Slow on purpose, so stolen data can't be guessed quickly. Cloudflare allows 100,000 rounds a call, so six calls are chained.
async function scramble(password, salt) {
  let bits = enc.encode(password.normalize('NFKC'));
  for (let i = 0; i < 6; i++) {
    const key = await crypto.subtle.importKey('raw', bits, 'PBKDF2', false, ['deriveBits']);
    bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(`${salt}:${i}`), iterations: 100000 }, key, 256));
  }
  return b64(bits);
}
function same(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
class Stop extends Error { constructor(status, message, setup = false) { super(message); this.status = status; this.setup = setup; } }

export class Accounts extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL, created INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user INTEGER NOT NULL, used INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS visits (day TEXT NOT NULL, who TEXT NOT NULL, PRIMARY KEY (day, who));
      CREATE TABLE IF NOT EXISTS tries (what TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS resets (user INTEGER PRIMARY KEY, code TEXT NOT NULL, until INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS counts (day TEXT NOT NULL, kind TEXT NOT NULL, text TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, kind, text));
      CREATE TABLE IF NOT EXISTS videos (q TEXT PRIMARY KEY, at INTEGER NOT NULL, data TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS tries_what ON tries (what, at);`);
  }
  one(q, ...a) { return this.sql.exec(q, ...a).toArray()[0]; }

  // Counts tries first, so many at once can't slip past.
  limit(what, max, minutes) {
    const now = Date.now();
    this.sql.exec('DELETE FROM tries WHERE at < ?', now - DAY);
    if (this.one('SELECT COUNT(*) n FROM tries WHERE what = ? AND at > ?', what, now - minutes * 6e4).n >= max) throw new Stop(429, 'Too many tries. Wait a few minutes and try again.');
    this.sql.exec('INSERT INTO tries VALUES (?, ?)', what, now);
  }
  owner(id) { return this.one('SELECT MIN(id) id FROM users').id === id; }
  view(u) { return { email: u.email, owner: this.owner(u.id) }; }
  async open(user) {
    const token = random(32);
    this.sql.exec('INSERT INTO sessions VALUES (?, ?, ?)', await sha(token), user, Date.now());
    return token;
  }
  async who(request) {
    const token = /^Bearer (\S+)$/.exec(request.headers.get('authorization') || '')?.[1];
    if (!token) return null;
    const key = await sha(token);
    const s = this.one('SELECT user, used FROM sessions WHERE token = ?', key);
    if (!s || s.used < Date.now() - 180 * DAY) return null;
    if (s.used < Date.now() - DAY) this.sql.exec('UPDATE sessions SET used = ? WHERE token = ?', Date.now(), key);
    return { ...this.one('SELECT * FROM users WHERE id = ?', s.user), key };
  }
  async guest(device) { return typeof device === 'string' && /^[a-z0-9]{16,40}$/.test(device) ? 'g' + (await sha(device)).slice(0, 22) : null; }
  async visit(user, device) {
    const today = day(Date.now()), g = await this.guest(device);
    // Someone who signs in today was counted as a guest a moment ago; count them once.
    if (user && g) this.sql.exec('DELETE FROM visits WHERE day = ? AND who = ?', today, g);
    const who = user ? 'u' + user.id : g;
    if (who) this.sql.exec('INSERT OR IGNORE INTO visits VALUES (?, ?)', today, who);
    this.sql.exec('DELETE FROM visits WHERE day < ?', day(Date.now() - 90 * DAY));
  }

  // Searches YouTube. A free key allows 100 searches a day, so answers are kept a week and shared by everyone.
  // YouTube's rules don't allow keeping them longer than 30 days.
  async videos(text, ip) {
    const q = text.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 120);
    if (!q) throw new Stop(400, 'Type something to search for.');
    this.sql.exec('DELETE FROM videos WHERE at < ?', Date.now() - 28 * DAY);
    const kept = this.one('SELECT * FROM videos WHERE q = ?', q);
    if (kept && kept.at > Date.now() - 7 * DAY) return { videos: JSON.parse(kept.data) };
    if (!this.env.YOUTUBE_KEY) throw new Stop(503, "Videos aren't switched on yet.", true);
    let list;
    try {
      this.limit(`video:${ip}`, 25, 1440);
      const p = new URLSearchParams({ part: 'snippet', type: 'video', videoCategoryId: '10', videoEmbeddable: 'true', videoSyndicated: 'true', safeSearch: 'moderate', maxResults: '25', q, key: this.env.YOUTUBE_KEY });
      const res = await fetch(`https://www.googleapis.com/youtube/v3/search?${p}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const why = data.error?.errors?.[0]?.reason || '';
        console.error('YouTube', res.status, why);
        throw /quota|rateLimit/i.test(why) || res.status === 429 ? new Stop(429, "Today's YouTube searches are used up. They come back tomorrow.") : new Stop(502, "YouTube didn't accept the search. The owner should check the YouTube key.");
      }
      const text = (s) => String(s || '').replace(/&(amp|lt|gt|quot|#39);/g, (m, x) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[x]);
      list = (data.items || []).filter((v) => /^[\w-]{11}$/.test(v.id?.videoId || '')).map((v) => ({ id: v.id.videoId, title: text(v.snippet.title), channel: text(v.snippet.channelTitle), image: v.snippet.thumbnails?.medium?.url || '' }));
    } catch (e) {
      if (kept) return { videos: JSON.parse(kept.data) }; // a week-old answer beats none
      throw e;
    }
    this.sql.exec('INSERT OR REPLACE INTO videos VALUES (?, ?, ?)', q, Date.now(), JSON.stringify(list));
    return { videos: list };
  }

  // Sends a short clip to AudD, which names the song. The clip isn't kept.
  async identify(request, ip) {
    if (!this.env.AUDD_TOKEN) throw new Stop(503, "Naming songs isn't switched on yet.", true);
    if (Number(request.headers.get('content-length')) > 2e6) throw new Stop(413, 'That clip is too long.');
    const clip = await request.arrayBuffer();
    if (clip.byteLength < 2000 || clip.byteLength > 2e6) throw new Stop(400, "That clip didn't record properly. Try again.");
    // AudD charges for each try, so there is a limit for each person and one for everybody.
    this.limit(`listen:${ip}`, 15, 1440); this.limit('listen', Number(this.env.LISTENS_A_DAY) || 100, 1440);
    const wav = /wav/.test(request.headers.get('content-type') || ''), form = new FormData();
    form.set('api_token', this.env.AUDD_TOKEN);
    form.set('file', new Blob([clip], { type: wav ? 'audio/wav' : 'audio/mp4' }), wav ? 'clip.wav' : 'clip.m4a');
    const data = await (await fetch('https://api.audd.io/', { method: 'POST', body: form })).json().catch(() => null);
    if (data?.status !== 'success') { console.error('AudD', data?.error?.error_code); throw new Stop(502, "The song service didn't answer. The owner should check the AudD account."); }
    const r = data.result;
    return { song: r ? { title: String(r.title || ''), artist: String(r.artist || ''), album: String(r.album || '') } : null };
  }

  async fetch(request) {
    const reply = (data, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
    try {
      const at = `${request.method} ${new URL(request.url).pathname}`;
      const ip = request.headers.get('cf-connecting-ip') || 'local';
      if (at === 'GET /api/videos') return reply(await this.videos(new URL(request.url).searchParams.get('q') || '', ip));
      if (at === 'POST /api/identify') return reply(await this.identify(request, ip));
      let body = {};
      if (request.method === 'POST') {
        const text = await request.text();
        if (text.length > 4000) throw new Stop(413, 'Too long.');
        try { body = JSON.parse(text || '{}') || {}; } catch { throw new Stop(400, 'Not understood.'); }
      }
      const email = String(body.email || '').trim().toLowerCase(), password = String(body.password || '');
      const strong = () => { if (password.length < 8 || password.length > 200) throw new Stop(400, 'Use a password with at least 8 characters.'); };

      if (at === 'POST /api/signup') {
        if (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Stop(400, 'Check the email address.');
        strong();
        this.limit(`signup:${ip}`, 10, 60);
        const salt = random(16), hash = await scramble(password, salt);
        if (this.one('SELECT id FROM users WHERE email = ?', email)) throw new Stop(409, 'That email already has an account. Log in instead.');
        this.sql.exec('INSERT INTO users (email, salt, hash, created) VALUES (?, ?, ?, ?)', email, salt, hash, Date.now());
        const u = this.one('SELECT * FROM users WHERE email = ?', email);
        await this.visit(u, body.device);
        return reply({ token: await this.open(u.id), user: this.view(u) });
      }
      if (at === 'POST /api/login') {
        this.limit(`login:${ip}`, 40, 15); this.limit(`login:${email.slice(0, 200)}`, 10, 15);
        const u = this.one('SELECT * FROM users WHERE email = ?', email);
        // Unknown emails take just as long, so the timing doesn't reveal who has an account.
        const hash = await scramble(password.slice(0, 200), u?.salt || 'none');
        if (!u || !same(hash, u.hash)) throw new Stop(401, "That email and password don't match.");
        this.sql.exec('DELETE FROM tries WHERE what = ?', `login:${email}`);
        await this.visit(u, body.device);
        return reply({ token: await this.open(u.id), user: this.view(u) });
      }
      if (at === 'POST /api/reset') {
        strong();
        this.limit(`reset:${ip}`, 10, 60); this.limit(`reset:${email.slice(0, 200)}`, 5, 60);
        const u = this.one('SELECT * FROM users WHERE email = ?', email);
        const r = u && this.one('SELECT * FROM resets WHERE user = ? AND until > ?', u.id, Date.now());
        if (!r || !same(await sha(String(body.code || '').trim().toUpperCase()), r.code)) throw new Stop(401, 'That code is wrong or has expired.');
        this.sql.exec('DELETE FROM resets WHERE user = ?', u.id);
        const salt = random(16), hash = await scramble(password, salt);
        this.sql.exec('UPDATE users SET salt = ?, hash = ? WHERE id = ?', salt, hash, u.id);
        this.sql.exec('DELETE FROM sessions WHERE user = ?', u.id);
        return reply({ token: await this.open(u.id), user: this.view(u) });
      }

      if (at === 'POST /api/count') {
        const text = String(body.text || '').replace(/\s+/g, ' ').trim().slice(0, 120);
        if (!['play', 'video', 'miss'].includes(body.kind) || !text) throw new Stop(400, 'Not understood.');
        this.limit(`count:${ip}`, 300, 60);
        this.sql.exec('INSERT INTO counts VALUES (?, ?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1', day(Date.now()), body.kind, body.kind === 'miss' ? text.toLowerCase() : text);
        this.sql.exec('DELETE FROM counts WHERE day < ?', day(Date.now() - 90 * DAY));
        return reply({});
      }

      const me = await this.who(request);
      if (at === 'POST /api/ping') {
        if (!me) this.limit(`ping:${ip}`, 200, 60);
        await this.visit(me, body.device);
        return reply({ user: me ? this.view(me) : null });
      }
      if (!me) throw new Stop(401, 'Log in first.');
      if (at === 'POST /api/logout') { this.sql.exec('DELETE FROM sessions WHERE token = ?', me.key); return reply({}); }
      if (at === 'POST /api/delete') {
        this.limit(`delete:${me.id}`, 5, 15);
        if (!same(await scramble(password.slice(0, 200), me.salt), me.hash)) throw new Stop(401, 'That password is wrong.');
        if (this.owner(me.id) && this.one('SELECT COUNT(*) n FROM users').n > 1) throw new Stop(400, "The owner's account can't be deleted while other people have accounts.");
        for (const t of ['sessions', 'resets']) this.sql.exec(`DELETE FROM ${t} WHERE user = ?`, me.id);
        this.sql.exec('DELETE FROM visits WHERE who = ?', 'u' + me.id);
        this.sql.exec('DELETE FROM users WHERE id = ?', me.id);
        return reply({});
      }
      if (!this.owner(me.id)) throw new Stop(403, 'Only the owner can see this.');
      if (at === 'GET /api/stats') {
        const now = Date.now(), n = (q, ...a) => this.one(q, ...a).n;
        const active = (days) => { const from = day(now - (days - 1) * DAY); return { users: n("SELECT COUNT(DISTINCT who) n FROM visits WHERE day >= ? AND who LIKE 'u%'", from), guests: n("SELECT COUNT(DISTINCT who) n FROM visits WHERE day >= ? AND who LIKE 'g%'", from) }; };
        const per = Object.fromEntries(this.sql.exec('SELECT day, COUNT(*) n FROM visits WHERE day >= ? GROUP BY day', day(now - 13 * DAY)).toArray().map((r) => [r.day, r.n]));
        const most = (...kinds) => this.sql.exec(`SELECT text, SUM(n) n FROM counts WHERE day >= ? AND kind IN (${kinds.map(() => '?').join()}) GROUP BY text ORDER BY n DESC, text LIMIT 10`, day(now - 29 * DAY), ...kinds).toArray();
        return reply({ plays: most('play', 'video'), misses: most('miss'), accounts: n('SELECT COUNT(*) n FROM users'), newWeek: n('SELECT COUNT(*) n FROM users WHERE created > ?', now - 7 * DAY), today: active(1), week: active(7), month: active(30),
          days: Array.from({ length: 14 }, (_, i) => { const d = day(now - (13 - i) * DAY); return { day: d, n: per[d] || 0 }; }) });
      }
      if (at === 'POST /api/reset-code') {
        const u = this.one('SELECT id FROM users WHERE email = ?', email);
        if (!u) throw new Stop(404, 'No account uses that email.');
        const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        const code = [...crypto.getRandomValues(new Uint8Array(10))].map((x) => letters[x % 32]).join('');
        this.sql.exec('INSERT OR REPLACE INTO resets VALUES (?, ?, ?)', u.id, await sha(code), Date.now() + DAY);
        return reply({ code });
      }
      throw new Stop(404, 'Not found.');
    } catch (e) {
      if (e instanceof Stop) return reply({ error: e.message, setup: e.setup || undefined }, e.status);
      console.error(e);
      return reply({ error: 'Something went wrong. Try again.' }, 500);
    }
  }
}
