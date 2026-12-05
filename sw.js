/* © 2026 Dongwook Kim <myami011@gmail.com> (GitHub: myami011). All rights reserved. */
const VER = 'harujang-v100002';
const ST = 'harujang-state', STK = './__state';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];
const getSt = async () => {
  try { const r = await (await caches.open(ST)).match(STK); return r ? await r.json() : null; } catch (_) { return null; }
};
const putSt = async (s) => {
  await (await caches.open(ST)).put(STK, new Response(JSON.stringify(s), { headers: { 'Content-Type': 'application/json' } }));
};
const cacheShell = async () => {
  const c = await caches.open(VER);
  await c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })));
};
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const st = await getSt();
    if (!st) {
      await cacheShell();
      const olds = (await caches.keys()).filter((k) => k.indexOf('harujang-v') === 0 && k !== VER).sort();
      await putSt({ cur: VER, prev: olds.length ? olds[olds.length - 1] : null, pol: 'notify' });
    }
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil(self.clients.claim()); 
});
const SHARE = 'harujang-share';
const takeShare = async (req) => {
  try {
    const fd = await req.formData();
    const files = fd.getAll('photos').filter((f) => f && f.size && /^image\//.test(f.type)).slice(0, 20);
    await caches.delete(SHARE);
    const c = await caches.open(SHARE);
    for (let i = 0; i < files.length; i++) await c.put('./__share/' + i, new Response(files[i], { headers: { 'Content-Type': files[i].type } }));
    const meta = { title: String(fd.get('title') || ''), text: String(fd.get('text') || ''), url: String(fd.get('url') || ''), n: files.length };
    await c.put('./__share/meta', new Response(JSON.stringify(meta), { headers: { 'Content-Type': 'application/json' } }));
  } catch (_) {}
  return Response.redirect(new URL('./index.html?share=1', self.registration.scope).href, 303);
};
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method === 'POST' && url.origin === self.location.origin && url.pathname.endsWith('/share-target')) { e.respondWith(takeShare(req)); return; }
  if (req.method !== 'GET') return;
  if (url.origin !== self.location.origin) return;
  if (url.searchParams.has('u')) return; 
  e.respondWith((async () => {
    const st = await getSt();
    let name = null;
    for (const n of [st && st.cur, st && st.prev, VER]) { if (n && (await caches.has(n))) { name = n; break; } }
    if (name) {
      const cache = await caches.open(name);
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
    }
    try { return await fetch(req); } catch (_) {
      if (req.mode === 'navigate' && name) {
        const c = await caches.open(name);
        return (await c.match('./index.html')) || (await c.match('./')) || Response.error();
      }
      return Response.error();
    }
  })());
});
