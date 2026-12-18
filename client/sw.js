// Keeps a copy of the game on this device, so it opens with no internet after the first visit.
// When the site is published, tools/offline-files.js fills in the next line (see .github/workflows/pages.yml):
// BUILD is the version, and FILES lists every file in client/ with a fingerprint of what is in it,
// like { 'js/main.js': '3f9a…' }. Run with `npm start`, FILES is empty and this file stays out of
// the way, so a file you change shows up on the next reload.
const BUILD = 'dev', FILES = null;

const CACHE = 'bca-offline', HOME = new URL('./', location.href);
// Each file is kept under its fingerprint, so two versions can sit side by side without mixing.
const keep = path => new URL(`${path}?is=${FILES[path]}`, HOME).href;

async function fingerprint(res) {
  const hash = await crypto.subtle.digest('SHA-256', await res.clone().arrayBuffer());
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
}

// Fetch only the files that changed, and check each one really belongs to this version.
// If one doesn't (a newer version went out in the meantime), stop: the version already here
// stays in use and the browser tries again later.
async function download() {
  const cache = await caches.open(CACHE);
  await Promise.all(Object.keys(FILES).map(async path => {
    if (await cache.match(keep(path))) return;
    const res = await fetch(new URL(`${path}?v=${BUILD}`, HOME), { cache: 'no-cache' });
    if (!res.ok || await fingerprint(res) !== FILES[path]) throw new Error(`${path} is not from version ${BUILD}`);
    await cache.put(keep(path), res);
  }));
}

// Once this version is the one in use, drop the files only older versions needed.
async function tidy() {
  if (!FILES) return caches.delete(CACHE);
  const cache = await caches.open(CACHE), wanted = new Set(Object.keys(FILES).map(keep));
  await Promise.all((await cache.keys()).map(req => wanted.has(req.url) || cache.delete(req)));
}

self.addEventListener('install', e => { if (FILES) e.waitUntil(download()); });
self.addEventListener('activate', e => e.waitUntil(tidy()));
// A new version waits until every game on the old one is closed, or until the page says "use".
self.addEventListener('message', e => { if (e.data === 'use') self.skipWaiting(); });

// Game files come from the copy on this device. Everything else (the online world's server,
// other websites) is left alone and goes to the network as usual.
if (FILES) self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== HOME.origin || !url.pathname.startsWith(HOME.pathname)) return;
  const path = url.pathname.slice(HOME.pathname.length) || 'index.html';
  if (!Object.hasOwn(FILES, path)) return;
  e.respondWith(caches.open(CACHE).then(cache => cache.match(keep(path))).then(hit => hit || fetch(e.request)));
});
