// The "new version" bubble. The game is updated often and a tab can stay open for days,
// so now and then the page asks its own site which build is live (version.json, written
// when the site is published). If it is not the build this page is running, a small bubble
// with a Refresh button appears at the top. The game never reloads by itself.
//
// Other code can show the same bubble:
//   import { showUpdate } from './update.js';  showUpdate();
//   or, with no import:  window.dispatchEvent(new Event('bca-update-ready'));
// The offline copy (offline.js and sw.js) is wired in here: its 'bca-offline-update' event shows the
// bubble, and refresh() below, the one place the page reloads, switches to its waiting copy first.

export const EVERY = 5 * 60e3;     // ask this often while the game is on screen
export const MIN_GAP = 60e3;       // and never more often than this, however the tab is used
export const FIRST = 20e3;         // the first look, once the game has finished loading
const RESUME = 'bca_resume';

// A build is named by the first letters of its commit, e.g. "b4919cbe".
export const cleanVersion = v => typeof v === 'string' && /^[0-9a-f]{7,40}$/.test(v) ? v : null;
// The publish step adds ?v=<build> to this file's address. At home (npm start) there is none.
export function ownVersion(url) { try { return cleanVersion(new URL(url).searchParams.get('v')); } catch { return null; } }
export function isNewer(mine, live) {
  mine = cleanVersion(mine); live = cleanVersion(live);
  return !!mine && !!live && mine !== live;
}
// Is this a polite moment to ask? s = { mine, found, hidden, online, last }, times in ms.
export function shouldCheck(now, s, gap = MIN_GAP) {
  if (!cleanVersion(s.mine) || s.found || s.hidden || s.online === false) return false;
  return s.last == null || now - s.last >= gap;
}
export const resumeMode = v => v === 'solo' || v === 'online' ? v : null;

const mine = ownVersion(import.meta.url);
let found = false, last = null, busy = false, box = null, playMode = () => null, timer = 0;

function ensureBox() {
  if (box || typeof document === 'undefined') return box;
  box = document.createElement('div');
  box.id = 'updateBubble'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite');
  document.body.append(box);                 // empty until needed, so screen readers hear the words arrive
  return box;
}

/** Show the bubble. Safe to call more than once. */
export function showUpdate() {
  if (!ensureBox() || box.firstChild) return;
  found = true; clearInterval(timer);
  const pill = document.createElement('div'), words = document.createElement('span'), btn = document.createElement('button');
  pill.className = 'pill'; words.textContent = 'A new version is ready!';
  btn.type = 'button'; btn.id = 'updateBtn'; btn.textContent = 'Refresh';
  btn.onclick = async () => {
    btn.disabled = true; btn.textContent = 'Refreshing…';
    if (await refresh()) return;
    words.textContent = 'Try again in a bit!'; btn.textContent = 'Refresh'; btn.disabled = false;
  };
  for (const ev of ['pointerdown', 'touchstart']) pill.addEventListener(ev, e => e.stopPropagation());   // a tap here is not a camera drag
  pill.append(words, btn); box.append(pill);
  document.body.classList.add('hasUpdate');
}

const within = (promise, ms) => Promise.race([promise, new Promise(r => setTimeout(r, ms))]);

// The game kept on this device for playing offline (sw.js) answers for index.html and the game files,
// so a reload only brings the new version once that copy has it. Fetch it now and switch to it.
async function offlineCopyReady() {
  const sw = navigator.serviceWorker;
  if (!sw) return;
  try {
    const reg = await within(sw.getRegistration(), 3000);
    if (reg && reg.active) {
      await within(reg.update(), 8000);
      const w = reg.installing;
      if (w) await within(new Promise(done => w.addEventListener('statechange', () => {
        if (w.state !== 'installing') done();                 // installed, or gave up: either way go on
      })), 30000);
    }
    if (window.BCA_offlineUpdateReady && window.BCA_useOfflineUpdate) await within(window.BCA_useOfflineUpdate(), 8000);
  } catch {}
}
const startOfflineDownload = () => { try { navigator.serviceWorker?.getRegistration().then(r => r?.active && r.update()).catch(() => {}); } catch {} };

/** The one place the page reloads. Only ever called from the Refresh button.
 *  Resolves false, and stays in the game, when the site can't be reached. */
export async function refresh() {
  await offlineCopyReady();
  // Fetch the page afresh first: the reload then cannot bring back the old copy the browser kept,
  // and with no connection the child stays in the game instead of landing on an error page.
  let ok = false;
  try { ok = (await within(fetch(location.href.split('#')[0], { cache: 'reload' }), 8000))?.ok; } catch {}
  if (!ok) return false;
  try { const m = resumeMode(playMode()); if (m) sessionStorage.setItem(RESUME, m); } catch {}
  location.reload();
  return true;
}

/** After a Refresh: how the child was playing ('solo' or 'online'), once; otherwise null. */
export function takeResume() {
  try { const m = resumeMode(sessionStorage.getItem(RESUME)); sessionStorage.removeItem(RESUME); return m; } catch { return null; }
}

async function check() {
  const state = { mine, found, hidden: document.hidden, online: navigator.onLine, last };
  if (busy || !shouldCheck(Date.now(), state)) return;
  busy = true; last = Date.now();
  try {
    const r = await fetch('version.json?t=' + last.toString(36), { cache: 'no-store' });
    if (r.ok && isNewer(mine, (await r.json()).v)) { startOfflineDownload(); showUpdate(); }
  } catch {}                                  // offline, or the site is busy: stay quiet and try later
  busy = false;
}

/** Start watching. mode() says how the child is playing now: 'solo', 'online' or null (start screen). */
export function initUpdate(mode) {
  if (typeof mode === 'function') playMode = mode;
  ensureBox();
  addEventListener('bca-update-ready', () => showUpdate());
  addEventListener('bca-offline-update', () => showUpdate());
  if (window.BCA_offlineUpdateReady) showUpdate();
  if (!mine) return;                          // no build stamp (npm start at home): nothing to compare
  setTimeout(check, FIRST);
  timer = setInterval(check, EVERY);
  document.addEventListener('visibilitychange', check);
  addEventListener('online', check);
}
