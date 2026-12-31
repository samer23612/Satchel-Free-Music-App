// Lets the website save songs, which browsers can't read from the Archive directly.
// It passes on only MP3 files and cover pictures from archive.org, and only to this site's own pages.
export async function relay(request) {
  const path = new URL(request.url).pathname.slice('/media/'.length);
  if (path === 'ping') return new Response('satchel', { headers: { 'cache-control': 'no-store' } });
  if (request.method !== 'GET') return new Response('Not allowed', { status: 405 });
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return new Response('Not allowed', { status: 403 });
  const parts = path.split('/').map((p) => { try { return decodeURIComponent(p); } catch { return ''; } });
  const song = parts[0] === 'download' && parts.length > 2 && /\.mp3$/i.test(parts[parts.length - 1]);
  const cover = parts[0] === 'services' && parts[1] === 'img' && parts.length === 3;
  if ((!song && !cover) || parts.some((p) => !p || p === '.' || p === '..' || /[\\/]/.test(p))) return new Response('Not found', { status: 404 });
  const res = await fetch('https://archive.org/' + parts.map(encodeURIComponent).join('/'));
  const headers = new Headers({ 'cache-control': 'public, max-age=86400', 'x-content-type-options': 'nosniff' });
  for (const h of ['content-type', 'content-length']) if (res.headers.get(h)) headers.set(h, res.headers.get(h));
  return new Response(res.body, { status: res.status, headers });
}
