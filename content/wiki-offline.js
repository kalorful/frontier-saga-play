// Run on the game and in the self-contained player wiki. Only wiki/ is controlled.
(() => {
  const article = document.querySelector('meta[name="frontier-build"]');
  function status(text) {
    if (!article) return;
    const label = document.querySelector('#wikiStatus');
    if (label) label.textContent = text;
  }
  if (location.protocol === 'file:') {
    status('Offline copy included with this game');
    return;
  }
  if (!isSecureContext || !('serviceWorker' in navigator)) {
    status('Offline storage unavailable in this browser');
    return;
  }
  const sw = navigator.serviceWorker;
  const url = new URL(article ? './sw.js' : 'wiki/sw.js', location.href);
  if (article) {
    status('Preparing offline wiki…');
    const check = () => sw.controller?.postMessage('wiki-status');
    sw.addEventListener('message', event => {
      if (event.source !== sw.controller || event.data?.type !== 'wiki-status') return;
      if (event.data.ready && event.data.build !== article.content) {
        // Keep the article fragment. Never reload the game or access its save.
        location.reload();
        return;
      }
      status(event.data.ready ? 'Available offline' : 'Offline copy unavailable');
    });
    sw.addEventListener('controllerchange', check);
    check();
  }
  if (!article) {
    // A visit to the game should also prepare the wiki without opening a tab.
    for (const link of document.querySelectorAll('a[href="wiki/index.html"]')) {
      link.href = 'wiki/';
    }
  }
  async function refresh() {
    if (!navigator.onLine) return;
    try {
      const existing = await sw.getRegistration(url);
      const registration = existing?.scope === new URL('.', url).href && existing.active?.scriptURL === url.href
        ? await existing.update()
        : await sw.register(url, {updateViaCache: 'none'});
      const installing = registration.installing;
      installing?.addEventListener('statechange', () => {
        if (installing.state === 'redundant' && !sw.controller) status('Offline copy unavailable');
      });
    } catch {
      if (!sw.controller) status('Offline copy unavailable');
    }
  }
  refresh();
  window.addEventListener('online', refresh);
  // Recheck long-running sessions when the player returns, at most once per hour.
  let last = Date.now();
  function checkWhenDue() {
    if (!document.hidden && Date.now() - last >= 3600000) {
      last = Date.now();
      refresh();
    }
  }
  document.addEventListener('visibilitychange', checkWhenDue);
  setInterval(checkWhenDue, 3600000);
})();
