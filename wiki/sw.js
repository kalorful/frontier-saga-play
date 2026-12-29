// Generated for this wiki only. A new edition is activated after all its bytes are verified.
const scope = self.registration.scope;
const page = new URL('index.html', scope).href;
const prefix = 'frontier-wiki:' + scope + ':';
const digest = '7a18d55ead2e117e0b683e4d08e6c8b98ec22d943bfc6d1a398e1215e5e337cb';
const name = prefix + digest;
const build = '17532670e862999b878f777f7a85c491961402946dfd19755aad3cb636c1f93b';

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
