// Adaptateur Cloudflare Pages Functions pour les handlers Vercel (api/*.js, style req/res).
// Les handlers restent identiques : Vercel utilise api/, Cloudflare utilise functions/api/ qui les appelle via cet adaptateur.
// Nécessite le drapeau de compatibilité nodejs_compat (voir wrangler.toml) pour crypto et Buffer.

// GitHub refuse les requêtes sans User-Agent ; Node en envoie un, pas les Workers.
if (!globalThis.__cfFetchPatched) {
  globalThis.__cfFetchPatched = true;
  const orig = globalThis.fetch.bind(globalThis);
  globalThis.fetch = (input, init = {}) => {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    if (url.startsWith('https://api.github.com/')) {
      const h = new Headers(init.headers || {});
      if (!h.has('User-Agent')) h.set('User-Agent', 'toeic-dates-pages');
      init = { ...init, headers: h };
    }
    return orig(input, init);
  };
}

export function adapt(handler) {
  return async ({ request, env }) => {
    for (const k of Object.keys(env || {})) if (typeof env[k] === 'string') process.env[k] = env[k];

    const headers = {};
    request.headers.forEach((v, k) => { headers[k.toLowerCase()] = v; });
    let body = {};
    if (request.method !== 'GET' && request.method !== 'HEAD' && request.method !== 'OPTIONS') {
      const txt = await request.text();
      try { body = txt ? JSON.parse(txt) : {}; } catch (e) { body = {}; }
    }
    const req = {
      method: request.method, headers, body, url: request.url,
      query: Object.fromEntries(new URL(request.url).searchParams),
      socket: { remoteAddress: headers['cf-connecting-ip'] || '' }
    };

    let status = 200, payload = null;
    const out = new Headers();
    const res = {
      setHeader(k, v) { out.set(k, v); return res; },
      status(c) { status = c; return res; },
      json(o) { out.set('Content-Type', 'application/json'); payload = JSON.stringify(o); return res; },
      send(s) { payload = typeof s === 'string' ? s : JSON.stringify(s); return res; },
      end(s) { if (s !== undefined) payload = s; return res; }
    };
    try {
      await handler(req, res);
    } catch (e) {
      return new Response(JSON.stringify({ error: 'Server error.' }), { status: 500, headers: { 'Content-Type': 'application/json' } });
    }
    return new Response(payload, { status, headers: out });
  };
}
