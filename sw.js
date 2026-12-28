// Cube Lab service worker: keeps the app on the device so it opens with no internet.
// The saved page opens right away. The newest page downloads in the background, and the
// worker tells the page which build it got, so the page can offer a one-tap update.
const CACHE = 'cube-lab-v2';
// Everything the app needs is on this site (the 3D library and fonts too), so all of it can be saved at install
const LOCAL = ['/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png',
  '/icons/maskable-192.png', '/icons/maskable-512.png', '/icons/apple-touch-icon.png',
  '/fonts/familjen-grotesk.woff2', '/fonts/jetbrains-mono.woff2', '/vendor/three-r128.min.js'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(LOCAL.map(u => new Request(u, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

// Download the newest page into the cache and read its build stamp (data-build on <html>)
async function download() {
  try {
    const r = await fetch(new Request('/', { cache: 'no-cache' }));
    if (!r.ok) return null;
    // the stamp is at the very top, so read only the start
    const rd = r.clone().body.getReader(), dec = new TextDecoder(); let head = '';
    while (head.length < 4000) { const { done, value } = await rd.read(); if (done) break; head += dec.decode(value, { stream: true }); }
    rd.cancel().catch(() => {});
    await (await caches.open(CACHE)).put('/', r.clone());
    const m = head.slice(0, 4000).match(/data-build="([^"]*)"/);
    return { res: r, build: m ? m[1] : null };
  } catch (err) { return null; }
}
// Asking while a download is already running shares it; otherwise every ask looks again
let running = null, lastAt = 0;
function refreshPage() {
  if (!running) { lastAt = Date.now(); running = download().finally(() => { running = null; }); }
  return running;
}
const wait = ms => new Promise(res => setTimeout(res, ms));

// Tell every open copy of the app which build is now saved
async function announce(got) {
  if (!got || !got.build) return;
  for (const c of await self.clients.matchAll({ type: 'window' })) c.postMessage({ type: 'build', build: got.build });
}

// The page asks for a check when it opens, comes back to the front, or taps Check for updates
self.addEventListener('message', e => {
  if (!e.data || e.data.type !== 'check') return;
  const port = e.ports && e.ports[0];
  e.waitUntil(refreshPage().then(got => { if (port) port.postMessage({ build: got ? got.build : null }); }));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // The page itself: open the saved copy right away, refresh it in the background
  if (req.mode === 'navigate' && url.origin === location.origin) {
    e.respondWith((async () => {
      const cached = await caches.match('/');
      // the download waits, so opening the app isn't slowed down by it. The page asks on its own too; this is in case it can't
      if (cached) { const at = Date.now(); e.waitUntil(wait(6000).then(() => lastAt >= at ? null : refreshPage()).then(announce)); return cached; }
      const got = await refreshPage();
      return (got && got.res && got.res.clone()) || new Response('Cube Lab is offline and has not been saved on this device yet. Open it once with internet first.',
        { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    })());
    return;
  }

  // Icons, manifest, 3D library, fonts: saved copy first, network to fill in anything missing.
  // Only this site's own files are kept; anything else (short backup codes) always goes to the network.
  if (url.origin === location.origin) {
    e.respondWith((async () => {
      const cached = await caches.match(req);
      if (cached) return cached;
      try {
        const r = await fetch(req);
        if (r.ok && r.type === 'basic') (await caches.open(CACHE)).put(req, r.clone());
        return r;
      } catch (err) { return Response.error(); }
    })());
  }
});
