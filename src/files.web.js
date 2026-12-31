// Website: songs are kept in the browser's own database (IndexedDB).
// Browsers may only read the Archive's files through the site's relay, worker.js.
const urls = new Map();
let relay = false;
let db;
const wrap = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const store = (mode) => db.transaction('files', mode).objectStore('files');

export async function init() {
  const open = indexedDB.open('satchel', 1);
  open.onupgradeneeded = () => open.result.createObjectStore('files');
  db = await wrap(open);
  const [keys, blobs] = await Promise.all([wrap(store('readonly').getAllKeys()), wrap(store('readonly').getAll())]);
  keys.forEach((k, i) => urls.set(k, URL.createObjectURL(blobs[i])));
  // Without a connection the relay can't answer, but it was there if songs were saved.
  relay = await fetch('/media/ping').then(async (r) => r.ok && (await r.text()) === 'satchel', () => keys.length > 0);
  if (relay) navigator.storage?.persist?.().catch(() => {});
}
export const canSave = () => relay;
export const has = (name) => urls.has(name);
export const uriOf = (name) => urls.get(name) || '';
export function remove(name) {
  if (urls.has(name)) URL.revokeObjectURL(urls.get(name));
  urls.delete(name);
  if (db) store('readwrite').delete(name);
}
export async function download(url, name, onProgress, onTask) {
  const ctl = new AbortController();
  onTask?.(() => ctl.abort());
  try {
    const res = await fetch(url.replace('https://archive.org/', '/media/'), { signal: ctl.signal });
    if (!res.ok) throw new Error(String(res.status));
    const total = Number(res.headers.get('content-length')) || 0;
    const reader = res.body.getReader(), parts = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value); got += value.length;
      if (total) onProgress?.(Math.min(1, got / total));
    }
    const blob = new Blob(parts, { type: res.headers.get('content-type') || 'audio/mpeg' });
    await wrap(store('readwrite').put(blob, name));
    urls.set(name, URL.createObjectURL(blob));
    return blob.size;
  } catch (e) {
    if (ctl.signal.aborted) return null;
    throw e;
  }
}
