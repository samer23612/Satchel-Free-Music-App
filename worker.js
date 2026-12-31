// Runs on Cloudflare Workers: saving songs (/media/), accounts (/api/), and the website itself.
import { Accounts } from './accounts.js';
import { relay } from './relay.js';
export { Accounts };

export default {
  async fetch(request, env) {
    const { pathname, host } = new URL(request.url);
    if (pathname.startsWith('/media/')) return relay(request);
    if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(request);

    // Only this website, the phone app (which sends no Origin) and the test page on the owner's computer may call.
    const origin = request.headers.get('origin');
    const test = origin === 'http://localhost:8081';
    if (origin && !test && new URL(origin === 'null' ? 'http://null' : origin).host !== host) return new Response('Not allowed', { status: 403 });
    const cors = test ? { 'access-control-allow-origin': origin, 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST' } : {};
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const res = await env.ACCOUNTS.get(env.ACCOUNTS.idFromName('main')).fetch(request);
    const headers = new Headers(res.headers);
    for (const [k, v] of Object.entries(cors)) headers.set(k, v);
    return new Response(res.body, { status: res.status, headers });
  },
};
