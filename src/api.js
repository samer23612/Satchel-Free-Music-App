import { API } from './config';
/** Calls the app's own server without an account. Errors carry setup: true when a service isn't switched on. */
export async function api(path, body) {
  let res;
  try {
    res = await fetch(`${API}/api/${path}`, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : undefined);
  } catch { throw new Error("Can't connect. Check your internet and try again."); }
  return answer(res);
}
export async function answer(res) {
  const data = await res.json().catch(() => null);
  if (!data) throw Object.assign(new Error("This isn't switched on yet."), { setup: true });
  if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong. Try again.'), { setup: !!data.setup });
  return data;
}
/** Adds one to a shared count. Nothing about the person is sent. */
export const count = (kind, text) => { if (text) api('count', { kind, text: String(text).slice(0, 120) }).catch(() => {}); };
