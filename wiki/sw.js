// Generated for this wiki only. A new edition is activated after all its bytes are verified.
const scope = self.registration.scope;
const page = new URL('index.html', scope).href;
const prefix = 'frontier-wiki:' + scope + ':';
const digest = '9567f391aae9b493e10baf2052b032dd3f24523186a90a08357ba6974aca7390';
const name = prefix + digest;
const build = '025e11648076884b792caff5eefbf4ea21106cd509c8d5d1fdb033b7bec17d35';

async function download() {
  const response = await fetch(page + '?edition=' + digest, {cache: 'no-store', redirect: 'error'});
  if (!response.ok || !response.headers.get('Content-Type')?.includes('text/html')) {
    throw Error('Wiki download unavailable');
  }
  const bytes = await response.clone().arrayBuffer();
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  const actual = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
  if (actual !== digest) throw Error('Wiki revision mismatch');
  const cache = await caches.open(name);
  await cache.put(page, response);
}

self.addEventListener('install', event => {
  event.waitUntil(download().then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await self.clients.claim();
    const old = (await caches.keys()).filter(key => key.startsWith(prefix) && key !== name);
    await Promise.all(old.map(key => caches.delete(key)));
  })());
});

self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET' || request.mode !== 'navigate') return;
  const url = new URL(request.url);
  url.search = url.hash = '';
  if (url.href !== scope && url.href !== page) return;
  event.respondWith((async () => {
    const stored = await caches.match(page, {cacheName: name});
    if (stored) return stored;
    // Storage can be evicted independently of the registration.
    try {
      await download();
      const restored = await caches.match(page, {cacheName: name});
      if (restored) return restored;
    } catch { /* Allow normal online navigation when storage is unavailable. */ }
    return fetch(request);
  })());
});

self.addEventListener('message', event => {
  if (event.data !== 'wiki-status') return;
  event.waitUntil(caches.match(page, {cacheName: name}).then(copy => {
    event.source?.postMessage({type: 'wiki-status', build, ready: Boolean(copy)});
  }));
});
