// Starts sw.js, which keeps the game on this device for playing with no internet.
// This is a plain script on purpose: it must still work if a game file is broken, so a fixed version can always get in.
// A new version downloads quietly while the old one keeps running, and is used once every game window
// on the old one is closed. Nothing here ever reloads the page by itself.
// For an update button: BCA_offlineUpdateReady turns true, and the 'bca-offline-update' event fires on window,
// when a new version is waiting, and BCA_useOfflineUpdate() switches to it and resolves once the next reload will get it.
(() => {
  const sw = navigator.serviceWorker;
  let waiting = null;
  window.BCA_useOfflineUpdate = () => new Promise(done => {
    if (!sw || !waiting) return done();
    sw.addEventListener('controllerchange', () => done(), { once: true });
    waiting.postMessage('use');
  });
  if (!sw) return;
  const ready = worker => { waiting = worker; window.BCA_offlineUpdateReady = true; dispatchEvent(new Event('bca-offline-update')); };
  const watch = worker => worker.addEventListener('statechange', () => {
    if (worker.state === 'installed' && sw.controller) ready(worker);   // no controller: the very first copy, nothing to swap
  });
  addEventListener('load', async () => {
    let reg;
    try { reg = await sw.register('sw.js'); } catch { return; }
    if (reg.waiting && sw.controller) ready(reg.waiting);
    if (reg.installing) watch(reg.installing);
    reg.addEventListener('updatefound', () => watch(reg.installing));
    // A game left open on the home screen for days still looks for a new version when it comes back.
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  });
})();
