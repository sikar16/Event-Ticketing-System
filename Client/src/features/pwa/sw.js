/*
 * GatePass's service worker: the app opens fast, and without a connection.
 * The build fills in the two placeholders (see `serviceWorker` in vite.config.ts).
 * It never stores API answers. Saved tickets live in src/lib/savedSession.ts.
 */
const CACHE = 'gatepass-__VERSION__';
const FILES = __FILES__;
// Scripts are asked for with an Origin header, the saved copies were not. They are the same.
const ANY_ORIGIN = { ignoreVary: true };

self.addEventListener('install', (event) => {
  // No skipWaiting: the page offers the update, so a reload never interrupts a form.
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const old = (await caches.keys()).filter((k) => k.startsWith('gatepass-') && k !== CACHE);
      await Promise.all(old.map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

/** The network first, so an update shows at once. The saved page when it is slow or away. */
async function openPage(request) {
  const saved = await caches.match('/', { cacheName: CACHE, ...ANY_ORIGIN });
  if (!saved) return fetch(request);
  try {
    const response = await fetch(request, { signal: AbortSignal.timeout(4000) });
    return response.status >= 500 ? saved : response;
  } catch {
    return saved;
  }
}

async function openFile(request) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(request, ANY_ORIGIN);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;
  if (request.mode === 'navigate') event.respondWith(openPage(request));
  else if (/^\/(assets|icons)\/|^\/logo\.|^\/manifest/.test(url.pathname)) {
    event.respondWith(openFile(request));
  }
});
