// Boot, rendering, camera, touch controls and all the menus.
import * as THREE from 'three';
import { W, initWorld, updateWorld, whereAmI, cell, BOUNDS, coverAt, inCrown } from './world.js';
import { TOTAL, HINTS } from './things.js';
import { isDriver } from './driving.js';
import { easeKid, stateKey } from './ease.js';
import { initCab } from './cab.js';
import { PLACES } from './destinations.js';
import { initTrails } from './trail.js';
import { initSpotReal } from './spotreal.js';
import { trailBook, TRAILS } from './trails.js';
import { prepRoutes } from './roads.js';
import { initIndoor, mapAt, standAtDoor } from './indoor.js';
import { initDive, updateDive } from './dive.js';
import { initEvening } from './evening.js';
import { initFireworks, isNewYear, isMidnight } from './fireworks.js';
import { thingsDone, G, initGame, updateGame, onNet, setLook, setItem, emote, teleport, currentAction, summonCab, EMOTES, ITEMS, DISCOVERIES, FIND_GROUPS, note } from './game.js';
import { initTreasures } from './treasures.js';
import { RUN_DELAY } from './sprint.js';
import { initBirdBook, NATURE_BOX } from './birdbook.js';
import { initMirror, MIRROR_SPOT } from './mirror.js';
const BOOK_SPOT = { kind: 'book', icon: '📖', label: 'Bird book', group: 'adventure', x: NATURE_BOX.x, z: NATURE_BOX.z };
const MIRROR_MAP = { kind: 'mirror', icon: '🪞', label: 'Mirror Lake', group: 'adventure', x: MIRROR_SPOT.x, z: MIRROR_SPOT.z };
import { initBuilder } from './builder.js';
import { initBoards, boardProgress, BOARDS } from './boards.js';
import { initScrapbook } from './scrapbook.js';
import { playSpots, adventureSpots } from './poi.js';
import { SKIN, HAIR, SHIRT, PANTS, HATS } from './models.js';
import { explorerLook, initOutfit, previewCamera } from './outfit.js';
import { Net } from './net.js';
import { NearbyNet, nearbyAvailable } from './nearby.js';
import { randomName, nameOk } from './names.js';
import { initThumbTaps } from './thumb.js';
import { initSums } from './sums.js';
import { initFossils } from './fossils.js';
import { hyp, clamp, angDiff } from './util.js';
import { initAtlas } from './atlas.js';
import { defaultUnits, getUnits, setUnits } from './units.js';
import { initUpdate, takeResume } from './update.js';

const $ = id => document.getElementById(id);
const touch = matchMedia('(pointer: coarse)').matches;
const store = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)); } catch { return null; } };

// ---------- renderer, sky, light ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.domElement.id = 'game'; document.body.prepend(renderer.domElement);
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcdeaff, 200, 600);
const camera = new THREE.PerspectiveCamera(50, 1, 1, 3200);
const sunDir = new THREE.Vector3(0.45, 0.78, 0.43).normalize();
const sun = new THREE.DirectionalLight(0xffecc8, 2.5); sun.shadow.radius = 3;
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 500 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.4;
const ambient = new THREE.HemisphereLight(0xd6e4ff, 0xb4d89a, 1.5);
scene.add(sun, sun.target, ambient);
const sky = new THREE.Mesh(new THREE.SphereGeometry(2900, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uT: { value: 0 } },
  vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec3 vDir; uniform float uT; uniform vec3 uSunset;
    float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
    float fb(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a*n2(p); p = p*2.03 + 7.; a *= .5; } return s; }
    void main(){ vec3 d = normalize(vDir); float h = max(d.y, 0.0);
      vec3 col = mix(vec3(0.80, 0.92, 1.0), vec3(0.25, 0.60, 0.98), pow(h, 0.55));
      vec2 uv = d.xz / (d.y + 0.18) * 0.8 + uT * 0.003;
      float c = smoothstep(0.60, 0.64, fb(uv)) * smoothstep(0.02, 0.16, d.y);
      float shade = smoothstep(0.64, 0.80, fb(uv + vec2(0.05, 0.08)));
      if (uSunset.y > 0.) {
        float r = length(d - uSunset);
        col = mix(vec3(1., .48, .23), vec3(.93, .19, .32), smoothstep(.0, .09, h));
        col = mix(col, vec3(.31, .16, .59), smoothstep(.06, .17, h));
        col = mix(col, vec3(.055, .065, .26), smoothstep(.17, .68, h));
        col = mix(col, mix(vec3(1., .59, .36), vec3(.55, .23, .50), shade), c);
        col += vec3(.55, .34, .02) * (1. - smoothstep(.0, .25, r));
        col = mix(col, vec3(1., .98, .58), 1. - smoothstep(.023, .025, r));
      } else {
        col = mix(col, mix(vec3(1.0), vec3(0.86, 0.92, 1.0), shade), c);
      }
      gl_FragColor = vec4(col, 1.0);
#include <colorspace_fragment>
    }` }));
scene.add(sky);
// Three rows of far hills give the flat map a horizon. They belong to the sky, so they hide with it indoors and under water.
const hills = new THREE.Group(); sky.add(hills);
for (const [radius, height, color, seed] of [[2700, 250, 0xc3e4ee, 1], [2300, 165, 0xa9d9cf, 2.2], [1900, 90, 0x8ccba2, 4]]) {
  const n = 120, p = [], idx = [];
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, y = height * (.55 + .25 * Math.sin(a * 3 + seed) + .14 * Math.sin(a * 7 + seed * 2.3) + .06 * Math.sin(a * 17 + seed));
    p.push(Math.cos(a) * radius, -20, Math.sin(a) * radius, Math.cos(a) * radius, y, Math.sin(a) * radius); if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx);
  hills.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, fog: false, side: THREE.DoubleSide })));
}
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let updateEvening, updateFireworks;
// Add ?fireworks to the address to see the New Year's show on any day.
const fireworksOn = date => (isNewYear(date) || new URLSearchParams(location.search).has('fireworks')) && !reducedMotion.matches;

// ---------- graphics quality ----------
const QUALITY = { low: { pr: 1, shadow: 0, radius: 1, tufts: 0, label: 'Fast' }, medium: { pr: 1.5, shadow: 0, radius: 2, tufts: 2500, label: 'Balanced' }, high: { pr: 2, shadow: 0, radius: 2, tufts: 6000, label: 'Pretty' } };
let qName = store('bca_quality') || (touch ? 'medium' : 'high'), qManual = !!store('bca_quality');
function applyQuality(name) {
  const q = QUALITY[name] || QUALITY.medium; qName = name;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, q.pr)); renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = !!q.shadow; sun.castShadow = !!q.shadow; if (q.shadow) { sun.shadow.mapSize.set(q.shadow, q.shadow); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  W.quality.radius = q.radius; W.quality.tufts = q.tufts;
  const far = (q.radius + .5) * W.CH; scene.fog.near = far * .42; scene.fog.far = far; camera.far = 3200;
  scene.traverse(o => { if (o.material && (o.material.isMeshLambertMaterial || o.material.isMeshToonMaterial)) o.material.needsUpdate = true; });
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  for (const b of $('qual').children) b.classList.toggle('on', b.dataset.q === name);
}
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

// ---------- sound (tiny synth, no audio files) ----------
// Phones only allow sound after a tap, and iPhones also mute web sound when the ring switch is off unless the page
// says it is playing media. So: start (or wake) the sound engine on every kind of tap, and ask for "playback".
let actx = null, master = null, noiseBuf = null, silent = null, eng = null, soundOn = store('bca_sound') !== false;
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
function silentWav() { const n = 2205, b = new Uint8Array(44 + n), v = new DataView(b.buffer), w = (o, t) => { for (let k = 0; k < t.length; k++) b[o + k] = t.charCodeAt(k); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 22050, true); v.setUint32(28, 22050, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true); b.fill(128, 44);
  return URL.createObjectURL(new Blob([b], { type: 'audio/wav' })); }
function wakeSound() {
  if (!soundOn) return;
  try {
    if (!actx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; actx = new AC();
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
      master = actx.createGain(); master.gain.value = 1; const comp = actx.createDynamicsCompressor(); master.connect(comp); comp.connect(actx.destination);
      const len = Math.floor(actx.sampleRate * .3); noiseBuf = actx.createBuffer(1, len, actx.sampleRate); const d = noiseBuf.getChannelData(0); for (let k = 0; k < len; k++) d[k] = Math.random() * 2 - 1; }
    if (actx.state !== 'running') { actx.resume(); const b = actx.createBufferSource(); b.buffer = actx.createBuffer(1, 1, 22050); b.connect(actx.destination); b.start(0); }
    if (IOS && !navigator.audioSession) { if (!silent) { silent = new Audio(silentWav()); silent.loop = true; silent.setAttribute('playsinline', ''); } if (silent.paused) silent.play().catch(() => {}); }
  } catch {}
}
for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(ev, wakeSound, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (silent) silent.pause(); if (eng) eng.g.gain.value = 0; } });
const SFX = { pop: [520, 760, .09, 'sine'], blip: [660, 880, .1, 'triangle'], jump: [330, 560, .12, 'triangle'], kick: [300, 150, .1, 'square'], plop: [520, 220, .16, 'sine'], bite: [880, 1320, .22, 'square'], win: [660, 1320, .3, 'triangle'], dig: [260, 150, .25, 'sawtooth'], bell: [1568, 1540, .7, 'sine'], horn: [392, 370, .4, 'sawtooth'], do: [523, 523, .18, 'triangle'], re: [587, 587, .18, 'triangle'], mi: [659, 659, .18, 'triangle'], sol: [784, 784, .18, 'triangle'], la: [880, 880, .18, 'triangle'], chirp: [2700, 3700, .07, 'sine'] };
const NOISE = { step: [1400, .05, .1], bump: [500, .2, .7], splash: [2400, .3, .3] };          // filter, length, loudness
G.sfx = (name, vol = 1) => { if (!soundOn || !actx || actx.state !== 'running') return; const t = actx.currentTime, g = actx.createGain(); g.connect(master);
  const nz = NOISE[name]; if (nz) { const src = actx.createBufferSource(), f = actx.createBiquadFilter(); src.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.value = nz[0]; g.gain.setValueAtTime(nz[2] * vol, t); g.gain.exponentialRampToValueAtTime(.001, t + nz[1]); src.connect(f); f.connect(g); src.start(t, Math.random() * .2, nz[1] + .02); if (name !== 'bump') return; }
  const s = nz ? [190, 80, .16, 'triangle'] : SFX[name]; if (!s) return; const o = actx.createOscillator(), og = nz ? actx.createGain() : g; if (nz) og.connect(master); const k = (s[3] === 'sine' || s[3] === 'triangle' ? .3 : .16) * vol;
  o.type = s[3]; o.frequency.setValueAtTime(s[0], t); o.frequency.exponentialRampToValueAtTime(s[1], t + s[2]); og.gain.setValueAtTime(k, t); og.gain.exponentialRampToValueAtTime(.001, t + s[2] + .05); o.connect(og); o.start(t); o.stop(t + s[2] + .06); };
// the soft whirr of an electric car, steps on the path and birds in the trees
function hum(v, on) { if (!actx || actx.state !== 'running') return; if (!eng) { if (!on) return; const g = actx.createGain(), a = actx.createOscillator(), b = actx.createOscillator(), f = actx.createBiquadFilter(); g.gain.value = 0; a.type = 'sawtooth'; b.type = 'sine'; f.type = 'lowpass'; f.frequency.value = 900; a.connect(f); b.connect(f); f.connect(g); g.connect(master); a.start(); b.start(); eng = { g, a, b }; }
  const t = actx.currentTime, sp = Math.min(1, Math.abs(v) / 20); eng.g.gain.setTargetAtTime(on && soundOn ? .025 + sp * .06 : 0, t, .12); eng.a.frequency.setTargetAtTime(110 + sp * 170, t, .1); eng.b.frequency.setTargetAtTime(420 + sp * 900, t, .1); }
let stepT = 0, birdT = 6;
function ambience(dt) { const me = G.me, drive = !!(me.veh && (me.veh.type === 'car' || me.veh.type === 'cab' || me.veh.type === 'cart' || me.veh.type === 'bus' || me.veh.type === 'firetruck')); hum(me.auto ? me.auto.v : me.speed, playing && drive);
  if (!playing) return; if (!me.veh && !me.sit && me.speed > 1.5 && (me.lift ?? 0) < .3 && cell(me.x, me.z) !== 2) { stepT -= dt * me.speed / 6.2; if (stepT <= 0) { stepT = .3; G.sfx('step'); } }
  birdT -= dt; if (birdT <= 0) { birdT = 5 + Math.random() * 9; const n = 2 + Math.floor(Math.random() * 3); for (let k = 0; k < n; k++) setTimeout(() => G.sfx('chirp', .35), k * 120); } }

// ---------- toasts ----------
G.toast = text => { const d = document.createElement('div'); d.className = 'toast'; d.textContent = text; const box = $('toasts'); box.append(d); while (box.children.length > 3) box.firstChild.remove(); setTimeout(() => d.remove(), 3800); };

// ---------- lobby ----------
let trails, boards, birdBook, mirror, spotReal, spots = [];
const parts = { skin: SKIN, hair: HAIR, shirt: SHIRT, pants: PANTS, hat: HATS };
const look = explorerLook(store('bca_look'), parts);
const portrait = previewCamera(camera);
let playing = false, online = false, nearbyMode = false;
const savedName = store('bca_name');
$('nameIn').value = typeof savedName === 'string' ? savedName.slice(0, 12) : '';
initOutfit(look, parts, () => {
  store('bca_look', look);
  if (G.me) setLook({ ...look });
});
$('btnRandom').onclick = () => { $('nameIn').value = randomName(); $('err').textContent = ''; };
const net = new Net(m => { if (m.t === 'closed' && playing && online) retry(); onNet(m); });
// The nickname from the start screen, or null (with a note) if it can't be used.
function lobbyName() {
  const name = ($('nameIn').value || '').trim() || randomName(); $('err').textContent = '';
  if (!nameOk(name)) { $('err').textContent = 'Please pick a different name. Try “Surprise me”!'; return null; }
  store('bca_name', name);
  return name;
}
// viaNearby: a function that joins or starts a game with friends nearby (iPhone and iPad app only, see nearby.js).
async function start(wantOnline, viaNearby) {
  const name = lobbyName(); if (!name) return;
  let joined = false;
  if (viaNearby) {
    const r = await viaNearby({ t: 'join', name, look });
    if (r.t === 'err') { nearby.close(); return r; }
    joined = nearbyMode = true;
  } else if (wantOnline) {
    if (navigator.onLine === false) { $('err').textContent = NEEDS_NET; return; }
    $('btnSolo').disabled = $('btnOnline').disabled = true;
    const slow = setTimeout(() => { $('err').textContent = 'Waking up the online world. This can take a minute…'; }, 2500);
    const r = await net.connect({ t: 'join', name, look }); clearTimeout(slow); $('err').textContent = '';
    $('btnSolo').disabled = $('btnOnline').disabled = false;
    if (r.t === 'err') { net.close(); $('err').textContent = r.m === 'offline' ? "Can't reach the online world right now. You can still play alone." : r.m; return; }
    joined = true;
  }
  portrait.finish();
  $('nearbyPanel').hidden = true;
  online = joined; G.net = joined ? (nearbyMode ? nearby : net) : null; G.me.name = name; playing = true; $('lobby').hidden = true; $('hud').hidden = false; G.onPlayers();
  G.toast(nearbyMode ? (nearby.room ? 'Your game has started. Friends nearby can join it now!' : 'You joined the game. Say hi with the Say button!') : joined ? 'You are in the online world. Say hi with the Say button!' : 'You are exploring on your own.');
  if (fireworksOn(new Date())) G.toast('Happy New Year! Look up over the lake to see the fireworks.');
  G.toast(touch ? 'Move with the arrows. Hold ↑ to run. Drag elsewhere to look.' : 'Move with WASD or arrows. Hold W or ↑ to run. Drag to look. E = action, Space = jump.');
}
let retries = 0;
const NEEDS_NET = 'Playing with everyone needs the internet. You can still play alone!';
let gaveUp = false;
// When the internet comes back: clear that note, and rejoin the online world if we had stopped trying.
addEventListener('online', () => {
  if ($('err').textContent === NEEDS_NET) $('err').textContent = '';
  if (playing && online && !net.open && gaveUp) { gaveUp = false; retries = 0; retry(); }
});
// Try again soon, then less often (1, 2, 4, 8, then every 10 seconds) for several minutes. The key lets the server give you back your place.
function retry() { gaveUp = false; if (retries > 40) { retries = 0; gaveUp = true; return onNet({ t: 'gone' }); } const wait = Math.min(10000, 1000 * 2 ** Math.min(retries++, 4));
  setTimeout(async () => { if (!playing || !online || G.online) return; const r = await net.connect({ t: 'join', name: G.me.name, look, re: 1, key: G.netKey });
    if (r.t === 'joined') { retries = 0; G.toast('Back online!'); } else if (r.m === 'offline') retry(); else { retries = 0; gaveUp = true; onNet({ t: 'gone', m: r.m }); } }, wait); }
$('btnSolo').onclick = () => start(false); $('btnOnline').onclick = () => start(true);
// ---------- play with a friend nearby (iPhone and iPad app only) ----------
const nearby = new NearbyNet(m => { if (m.t === 'gone') { online = false; G.net = null; nearby.close(); } onNet(m); });
function nearbyGames(list) {
  const box = $('nearbyList'); box.textContent = '';
  for (const g of list) {
    const b = document.createElement('button'); b.textContent = `Join ${g.name}'s game`;
    b.onclick = async () => {
      for (const x of box.children) x.disabled = true; $('nearbyHost').disabled = true; $('nearbyMsg').textContent = `Asking ${g.name}…`;
      const r = await start(true, first => nearby.join(g.id, first));
      if (r?.t === 'err') { $('nearbyMsg').textContent = r.m === 'offline' ? `Couldn't reach ${g.name}'s game. Try again, or start a game here.` : r.m; $('nearbyHost').disabled = false; nearby.look(($('nameIn').value || '').trim() || 'Explorer', nearbyGames); }
    };
    box.append(b);
  }
  if (!box.textContent && !$('nearbyMsg').textContent.startsWith('Ask')) $('nearbyMsg').textContent = 'Looking for games nearby…';
  else if (list.length) $('nearbyMsg').textContent = '';
}
$('btnNearby').onclick = async () => {
  const name = lobbyName(); if (!name) return;
  $('nearbyPanel').hidden = false; $('nearbyHost').disabled = false; $('nearbyMsg').textContent = '';
  nearbyGames([]);
  try { await nearby.look(name, nearbyGames); } catch { $('nearbyMsg').textContent = "Couldn't look for games nearby. Check that Bluetooth and Wi‑Fi are on."; }
};
$('nearbyHost').onclick = () => start(true, first => nearby.startGame(first));
$('nearbyBack').onclick = () => { $('nearbyPanel').hidden = true; nearby.close(); };
initUpdate(() => playing ? (online ? 'online' : 'solo') : null);   // the "new version" bubble (update.js)

// ---------- panels ----------
function openPanel(id) { resetControls(); for (const p of ['codePanel', 'mapPanel', 'settings']) $(p).hidden = p !== id; $('emoteMenu').hidden = $('packMenu').hidden = true; if (id === 'mapPanel') { trails?.listOnMap($('trailsGoing'), () => { $('mapPanel').hidden = true; }); drawBigMap(true); } if (id === 'codePanel') G.onPlayers(); }
for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => { b.closest('.overlay').hidden = true; };
$('friendsPill').onclick = () => openPanel('codePanel'); $('map').onclick = () => openPanel('mapPanel'); $('gear').onclick = () => openPanel('settings');
$('map').tabIndex = 0;
$('map').setAttribute('role', 'button');
$('map').onkeydown = e => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault(); e.stopPropagation();
  if (!e.repeat) openPanel('mapPanel');
};
G.onPlayers = () => { const n = G.others.size, where = nearbyMode ? 'Nearby' : 'Online'; $('friendsPill').textContent = !online ? 'Playing alone' : n ? `${where} · ${n} other${n > 1 ? 's' : ''}` : `${where} · just you`; $('whoMsg').textContent = nearbyMode && online ? 'Only the players in this game can see you.' : online ? 'Everyone playing online shares this world.': 'You are playing alone. Leave this world from Settings to go online.'; const who = $('who'); who.textContent = ''; for (const nm of [G.me.name + ' (you)', ...[...G.others.values()].map(o => o.name)]) { const s = document.createElement('span'); s.textContent = nm; who.append(s); } };
initBuilder(resetControls, G.sfx);
initTreasures(G, DISCOVERIES, ITEMS, i => $('items').children[i].click(), () => openPanel('mapPanel'));
const scrapbook = initScrapbook({ game: G, groups: FIND_GROUPS, hints: HINTS, parkNames: () => new Set([...(W.M.parks || []).map(p => p.n), ...(W.M.labels || []).filter(l => l.k === 'park').map(l => l.n)].filter(Boolean)), thingsDone,
  hunts: () => trailBook(G.journal), boards: () => boardProgress(G.journal, DISCOVERIES), openBoard: id => G.openBoard?.(id), resetControls,
  realHere: () => spotReal?.list() });
$('scrapBtn').addEventListener('click', () => { $('packMenu').hidden = true; });
EMOTES.forEach((e, i) => { const b = document.createElement('button'); b.innerHTML = `<b>${e.icon}</b>`; b.append(e.label); b.onclick = () => { emote(i); $('emoteMenu').hidden = true; }; $('emoteMenu').append(b); });
$('callCab').onclick = () => { $('packMenu').hidden = true; summonCab(); };
const itemHints = {
  1: 'Run or ride to make your kite climb!',
  2: 'Stand by the water and tap “Cast line”.',
  6: 'Stand on the grass and tap “Catch a bug”.',
  7: 'Look for birds outside. Different ones live by the water.',
  8: 'Draw anywhere. Pavement works best.',
  14: 'Jump and throw to fly farther!',
};
ITEMS.forEach((it, i) => {
  const b = document.createElement('button'), icon = document.createElement('b');
  icon.textContent = it.icon;
  b.append(icon, it.label);
  if (!i) b.classList.add('on');
  b.onclick = () => {
    setItem(i);
    // A quick tap or E press must use the new tool even before the next HUD update.
    refreshAction();
    for (const c of $('items').children) c.classList.toggle('on', c === b);
    $('packMenu').hidden = true;
    if (itemHints[i]) G.toast(itemHints[i]);
  };
  $('items').append(b);
});
$('emoteBtn').onclick = () => { $('packMenu').hidden = true; $('emoteMenu').hidden = !$('emoteMenu').hidden; };
$('packBtn').onclick = () => {
  $('emoteMenu').hidden = true;
  const menu = $('packMenu');
  menu.hidden = !menu.hidden;
  if (menu.hidden) return;
  menu.scrollTop = 0;
  $('saveHint').hidden = G.progress.canSave;
};
for (const [n, q] of Object.entries(QUALITY)) { const b = document.createElement('button'); b.textContent = q.label; b.dataset.q = n; b.onclick = () => { qManual = true; store('bca_quality', n); applyQuality(n); }; $('qual').append(b); }
for (const on of [true, false]) { const b = document.createElement('button'); b.textContent = on ? 'On' : 'Off'; if (on === soundOn) b.classList.add('on'); b.onclick = () => { soundOn = on; store('bca_sound', on); for (const c of $('snd').children) c.classList.toggle('on', c === b); if (on) { wakeSound(); setTimeout(() => G.sfx('win'), 80); } else if (silent) silent.pause(); }; $('snd').append(b); }
// Keep game shortcuts (especially Space to jump) out of the settings buttons.
$('settings').addEventListener('keydown', event => {
  // Done can still have focus for a frame after the panel closes.
  if (!event.currentTarget.hidden) event.stopPropagation();
});
let sunsetOn = store('bca_sunset') === true;
function selectSky(enabled) {
  sunsetOn = enabled;
  for (const button of $('skyMode').children) {
    const selected = (button.dataset.sky === 'sunset') === enabled;
    button.classList.toggle('on', selected);
    button.setAttribute('aria-pressed', String(selected));
  }
}
for (const button of $('skyMode').children) button.onclick = () => {
  selectSky(button.dataset.sky === 'sunset');
  store('bca_sunset', sunsetOn);
};
selectSky(sunsetOn);
// Miles or kilometres: the player's choice, or a guess from the browser's country until they choose.
function selectUnits(units) {
  setUnits(units);
  for (const button of $('units').children) {
    const selected = button.dataset.units === getUnits();
    button.classList.toggle('on', selected);
    button.setAttribute('aria-pressed', String(selected));
  }
}
for (const button of $('units').children) button.onclick = () => { selectUnits(button.dataset.units); store('bca_units', getUnits()); };
selectUnits(store('bca_units') || defaultUnits(navigator.language));
$('unstuck').onclick = () => { teleport(W.spawn.x, W.spawn.z); $('settings').hidden = true; };
$('leave').onclick = () => location.reload();
// tap the big map to drop a pin, then "Go to my pin" takes you there
let pin = null;
// Indoor rooms sit beyond the outdoor map. Never draw or travel to their raw coordinates.
function onMap(x, z, margin = 0) {
  return Number.isFinite(x) && Number.isFinite(z) && x >= BOUNDS[0] + margin && x <= BOUNDS[2] - margin
    && z >= BOUNDS[1] + margin && z <= BOUNDS[3] - margin;
}
// Tapping the map canvas can leave focus on the page body.
document.addEventListener('keydown', e => {
  if ($('mapPanel').hidden || document.querySelector('dialog[open]')) return;
  e.stopPropagation();
  if (e.key === 'Escape') {
    $('mapPanel').hidden = true;
    $('map').focus();
  }
});
const paintMap = initAtlas($('bigMap'), W, mapAt,
  () => [...G.others.values()].filter(o => o.has && onMap(o.x, o.z)),
  point => {
    if (!onMap(point.x, point.z, 10)) return G.toast('That spot is outside the play area.');
    pin = point;
    G.sfx('pop');
    drawBigMap();
  },
  () => [...adventureSpots(BOARDS, TRAILS, G.journal), BOOK_SPOT, MIRROR_MAP, ...spots]);
function visit(point) {
  const d = W.doors.get(point.n);
  teleport(d ? d[0] : point.x, d ? d[1] : point.z);
  // Generic travel keeps clear of buildings. For a known entrance, finish
  // on the outdoor step so the next action is Go inside.
  const door = W.entries.find(e => e.n === point.n);
  if (door && onMap(door.ox, door.oz) && [0, 3].includes(cell(door.ox, door.oz))) standAtDoor(door, true);
  $('mapPanel').hidden = true;
  G.toast(point.n ? 'Welcome to ' + point.n + '!' : point.spot ? point.spot + ': have fun!' : 'Here you are!');
}
function drawBigMap(reset = false) {
  $('mapPanel').querySelector('.side').scrollTop = 0;
  const pl = $('places');
  const go = document.createElement('button');
  go.className = 'pin';
  go.textContent = pin?.spot ? '📍 Go to ' + pin.spot : pin ? '📍 Go to my pin' : '📍 Tap a spot or name to pin it';
  const compass = document.createElement('span');
  if (pin) go.append(compass);
  paintMap(pin, reset, compass);
  go.disabled = !pin;
  go.onclick = () => { visit(pin); pin = null; };
  pl.replaceChildren(go);
  for (const name of PLACES) {
    const point = W.labels.find(l => l.n === name);
    if (!point) continue;
    const button = document.createElement('button');
    button.textContent = name;
    button.onclick = () => visit(point);
    pl.append(button);
  }
  const fl = $('friendList'); fl.textContent = ''; if (!G.others.size) { const p = document.createElement('p'); p.className = 'muted'; p.textContent = online ? 'Nobody else is online right now.' : 'You are playing alone.'; fl.append(p); }
  for (const o of G.others.values()) {
    const b = document.createElement('button'); b.textContent = o.name;
    b.onclick = () => {
      $('mapPanel').hidden = true;
      if (G.others.get(o.id) !== o) return G.toast('Your friend has left the game.');
      // Check the latest position when tapped. Allow for the 2 m offset and teleport's 70 m search for open ground.
      if (!o.has || !onMap(o.tx, o.tz, 80)) return G.toast('Try meeting outside, away from the edge of the map.');
      teleport(o.tx + 2, o.tz + 2);
    };
    fl.append(b);
  }
}

// Scale the dock label in screen pixels so it is readable from the path
// but never fills the view when a child stands beside the bag.
const tagPosition = new THREE.Vector3();
function showGearTag() {
  const tag = G.gearTag;
  const away = hyp(G.me.x - G.gearAt.x, G.me.z - G.gearAt.z);
  tag.visible = playing && !G.gear && camera.position.y > 0 && away > 2.8 && away < 75;
  if (!tag.visible) return;
  camera.updateMatrixWorld();
  const depth = -tag.getWorldPosition(tagPosition).applyMatrix4(camera.matrixWorldInverse).z;
  if (depth <= camera.near) { tag.visible = false; return; }
  const height = 26 * 2 * depth / (innerHeight * camera.projectionMatrix.elements[5]);
  tag.scale.set(height * tag.userData.aspect, height, 1);
}

// North stays up. The translucent wedge follows the camera even when
// the explorer is standing still and looking over a shoulder.
let nearSpots = [], nearAt = -1;
function drawMinimap(c, me, at) {
  if (G.t - nearAt > .5 || G.t < nearAt) {
    nearAt = G.t;
    const reach = (me.veh || me.ride ? 210 : 90) * 1.5;
    nearSpots = [...adventureSpots(BOARDS, TRAILS, G.journal), BOOK_SPOT, MIRROR_MAP, ...spots].filter(s => Math.abs(s.x - at.x) < reach && Math.abs(s.z - at.z) < reach);
  }
  const mm = W.minimap, radius = me.veh || me.ride ? 210 : 90, R = radius * mm.MS;
  c.fillStyle = '#b5dbae'; c.fillRect(0, 0, 300, 300);
  c.drawImage(mm.canvas, mm.X(at.x) - R, mm.Z(at.z) - R, R * 2, R * 2, 0, 0, 300, 300);
  c.save();
  c.translate(150, 150);
  c.rotate(-G.cam.yaw);
  const spread = Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect);
  c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 112, -Math.PI / 2 - spread, -Math.PI / 2 + spread); c.closePath();
  c.fillStyle = 'rgba(20,69,98,.24)'; c.fill();
  c.restore();
  // Places to play close by, so you can spot them on the way.
  c.font = '24px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const spot of nearSpots) {
    const x = 150 + (spot.x - at.x) * 150 / radius, y = 150 + (spot.z - at.z) * 150 / radius;
    if (x < 14 || y < 14 || x > 286 || y > 286 || (x < 70 && y < 70)) continue;   // keep clear of the N
    c.fillStyle = spot.group === 'adventure' ? '#ffe7a3' : '#fffdf6'; c.strokeStyle = '#17384a'; c.lineWidth = 3;
    c.beginPath(); c.arc(x, y, 17, 0, 2 * Math.PI); c.fill(); c.stroke();
    c.fillStyle = '#000'; c.fillText(spot.icon, x, y + 1);
  }
  c.textAlign = 'start'; c.textBaseline = 'alphabetic';
  for (const o of G.others.values()) if (o.has && onMap(o.x, o.z)) {
    const dx = o.x - at.x, dz = o.z - at.z, k = Math.min(150 / radius, 130 / hyp(dx, dz));
    c.fillStyle = '#6240b2'; c.strokeStyle = '#fff'; c.lineWidth = 5;
    c.beginPath(); c.arc(150 + dx * k, 150 + dz * k, 13, 0, 2 * Math.PI); c.fill(); c.stroke();
  }
  c.save(); c.translate(150, 150); c.rotate(Math.PI - me.h);
  c.lineJoin = 'round'; c.beginPath(); c.moveTo(0, -25); c.lineTo(18, 18); c.lineTo(0, 10); c.lineTo(-18, 18); c.closePath();
  c.strokeStyle = '#17384a'; c.lineWidth = 13; c.stroke();
  c.strokeStyle = '#fff'; c.lineWidth = 7; c.stroke(); c.fillStyle = '#ef451c'; c.fill();
  c.restore();
  c.fillStyle = '#17384a'; c.beginPath(); c.arc(42, 42, 23, 0, 2 * Math.PI); c.fill();
  c.fillStyle = '#fff'; c.font = 'bold 31px system-ui'; c.textAlign = 'center'; c.fillText('N', 42, 53);
}

// ---------- controls ----------
const keys = {}, joy = { x: 0, y: 0, id: null }, joyEl = $('joy'), knob = $('knob');
addEventListener('keydown', e => {
  // A disabled button can move focus to the body while a dialog is still open.
  if (e.target.tagName === 'INPUT' || document.querySelector('dialog[open]')) return;
  keys[e.code] = true;
  if (!playing) return;
  if (e.code === 'Space') { if (!e.repeat || !G.me.veh) G.input.jump = true; e.preventDefault(); }
  if (e.code === 'KeyE' && !e.repeat) doAction();
  if (e.code === 'KeyM' && !e.repeat) openPanel('mapPanel');
});
addEventListener('keyup', e => { keys[e.code] = false; });
// Grab anywhere on the thumb pad without drifting. Press a rim arrow for
// immediate movement. Only the finger that started the drag can steer or stop.
function steer(e) {
  if (e.pointerId !== joy.id) return;
  const dx = e.clientX - joy.cx, dy = e.clientY - joy.cy, distance = hyp(dx, dy);
  const speed = clamp((distance - 5) / (joy.radius * .7 - 5), 0, 1);
  joy.x = speed * dx / (distance || 1); joy.y = speed * dy / (distance || 1);
  knob.style.transform = `translate(${joy.x * joy.travel}px,${joy.y * joy.travel}px)`;
}
function releaseStick() {
  joy.id = null; joy.x = joy.y = 0;
  joyEl.classList.remove('held'); knob.style.transform = '';
}
joyEl.addEventListener('pointerdown', e => {
  e.preventDefault();
  if (joy.id !== null) return;
  const r = joyEl.getBoundingClientRect(), pad = knob.offsetWidth / 2;
  joyEl.setPointerCapture(e.pointerId); joy.id = e.pointerId;
  joy.radius = r.width / 2; joy.travel = joy.radius - pad - 3;
  joy.cx = r.left + joy.radius; joy.cy = r.top + joy.radius;
  if (hyp(e.clientX - joy.cx, e.clientY - joy.cy) <= pad) {
    joy.cx = e.clientX; joy.cy = e.clientY;
  }
  joyEl.classList.add('held'); steer(e);
});
joyEl.addEventListener('pointermove', steer);
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
  joyEl.addEventListener(type, e => { if (e.pointerId === joy.id) releaseStick(); });
const cv = renderer.domElement, ptrs = new Map(); let lastDrag = -9, pinch = 0;
cv.addEventListener('pointerdown', e => { ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); cv.setPointerCapture(e.pointerId); $('emoteMenu').hidden = $('packMenu').hidden = true; });
cv.addEventListener('pointermove', e => { const p = ptrs.get(e.pointerId); if (!p || !playing) return;
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; p.x = e.clientX; p.y = e.clientY; const d = hyp(a.x - b.x, a.y - b.y); if (pinch) G.cam.dist = clamp(G.cam.dist * pinch / d, 4.5, 18); pinch = d; return; }
  G.cam.yaw -= (e.clientX - p.x) * .006; G.cam.pitch = clamp(G.cam.pitch + (e.clientY - p.y) * .004, .06, 1.25); p.x = e.clientX; p.y = e.clientY; lastDrag = G.t; });
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
  cv.addEventListener(type, e => { ptrs.delete(e.pointerId); pinch = 0; });
const cancelThumbTap = initThumbTaps(document, () => joy.id !== null);
// The pocket can open while the first thumb is still pressing an arrow.
$('pocket').addEventListener('click', resetControls);
function resetControls() {
  cancelThumbTap();
  releaseStick(); ptrs.clear(); pinch = 0;
  for (const key in keys) keys[key] = false;
  G.input.x = G.input.y = 0; G.input.jump = false;
  if (G.me) G.me.runTime = 0;
}
addEventListener('blur', resetControls);
addEventListener('pagehide', resetControls);
document.addEventListener('visibilitychange', () => { if (document.hidden) resetControls(); });
matchMedia('(orientation: portrait)').addEventListener('change', resetControls);
cv.addEventListener('wheel', e => { G.cam.dist = clamp(G.cam.dist * (1 + Math.sign(e.deltaY) * .08), 4.5, 18); e.preventDefault(); }, { passive: false });
document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('contextmenu', e => e.preventDefault());
G.solveSum = initSums(resetControls, G.sfx);
initFossils(G, note, () => $('items').children[3].click(), resetControls);
let camDist = 8.5, camLift = 0, camTurn = 0, action = null; const camHit = {};
function refreshAction() {
  action = currentAction();
  const button = $('act');
  const cue = action.cue || 'nearby', icon = action.icon || '⭐';
  // Timed actions (Reel in!, Throw!, Hit!) light up without changing their name.
  button.classList.toggle('hot', !!action.hot);
  const changed = button.textContent !== action.label || button.dataset.action !== cue || button.dataset.icon !== icon;
  const statusChanged = (button.dataset.sportStatus || '') !== (action.status || '');
  if (!changed && !statusChanged) return;
  if (action.status) button.dataset.sportStatus = action.status;
  else delete button.dataset.sportStatus;
  button.setAttribute('aria-label', action.status ? action.label + ' ' + action.status : action.label);
  if (!changed) return;
  button.textContent = action.label;
  button.dataset.action = cue;
  button.dataset.icon = icon;
  button.toggleAttribute('data-passenger', !!action.passenger);
  // One brief ring on a change. Never move the tap target under a thumb.
  if (!reducedMotion.matches) button.animate([
    { boxShadow: '0 4px 0 #0003, 0 0 0 0 #fff' },
    { boxShadow: '0 4px 0 #0003, 0 0 0 9px #fff0' },
  ], 380);
}
function doAction() {
  // The action button refreshes every eight frames. A friend may have
  // taken the ride, or we may already have walked past it.
  if (!action) return;
  const shown = action.label;
  refreshAction();
  // A first tug can arrive just before a tap on Stop fishing.
  if (action.label !== shown && !(shown === 'Stop fishing' && G.me.fish?.state === 'bite')) return;
  action.fn();
  refreshAction();
}
const tap = (el, fn) => el.addEventListener('pointerdown', e => { e.preventDefault(); fn(); });
tap($('act'), doAction); tap($('jump'), () => { G.input.jump = true; });

// ---------- main loop ----------
// add ?fps to the address to see the frame rate, for speed tests on a real device
const fpsBox = /[?&]fps\b/.test(location.search) ? document.body.appendChild(Object.assign(document.createElement('div'), { textContent: '… fps', style: 'position:fixed;left:50%;top:env(safe-area-inset-top,0);transform:translateX(-50%);z-index:99;padding:4px 10px;border-radius:0 0 10px 10px;background:#000a;color:#fff;font:700 16px system-ui;pointer-events:none' })) : null;
// A pale veil that clears after a walk through a door.
const veil = document.body.appendChild(Object.assign(document.createElement('div'), { style: 'position:fixed;inset:0;z-index:5;background:#f4f1e6;opacity:0;pointer-events:none' })); let wasIn = false, diveK = 0;
G.veil = () => { veil.style.transition = 'none'; veil.style.opacity = 1; requestAnimationFrame(() => { veil.style.transition = 'opacity .45s'; veil.style.opacity = 0; }); };
const clock = new THREE.Clock(); let frame = 0, lastPlace = '', fpsT = 0, fpsN = 0, slow = 0, worst = 0; const seen = new Set(), mctx = $('map').getContext('2d');
const ZERO3 = [0, 0, 0];
function loop() {
  const dt = Math.min(.1, clock.getDelta()), me = G.me; frame++;
  if (playing) { G.input.x = clamp(joy.x + (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), -1, 1); G.input.y = clamp(-joy.y + (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), -1, 1); } else G.input.x = G.input.y = 0;
  updateGame(dt); const at = mapAt(); updateWorld(at.x, at.z, G.t, !!G.forceWorld); G.forceWorld = false; ambience(dt);
  sky.material.uniforms.uT.value = G.t; sky.position.copy(camera.position);
  // camera
  if (!playing) portrait.frame(me);
  else { const mag = hyp(G.input.x, G.input.y), cam = G.cam;
    // The camera swings round behind you as you go, so the way you are heading is always "up".
    // On foot that happens with the keyboard only: under a thumb, the stick's directions stay still.
    // A driver steers independently of the view, even while backing up.
    if (G.t - lastDrag > 1.5 && !ptrs.size) {
      const dy = angDiff(me.h + Math.PI, cam.yaw);
      if (isDriver(me.veh?.type)) cam.yaw += dy * Math.min(1, dt * 3);
      else if (me.veh && !me.auto && me.veh.type !== 'cab' && mag > .2 && Math.abs(dy) < 2.6) cam.yaw += dy * Math.min(1, dt * 2);       // bikes, scooters, boards, kayaks
      else if (!me.veh && !me.ride && joy.id === null && mag > .2 && Math.abs(dy) < 2.6) cam.yaw += dy * Math.min(1, dt * (me.speed > 7 ? 2 : 1.1));      // a runner covers ground fast, so the view keeps up
    }
    if (me.auto && G.t - lastDrag > 1.5 && !ptrs.size) { cam.yaw += angDiff(me.h + Math.PI, cam.yaw) * Math.min(1, dt * 1.6); cam.pitch += (.34 - cam.pitch) * Math.min(1, dt * .8); }   // the camera rides along behind the cab
    const ride = me.veh?.type || me.ride?.type;
    const extra = ride === 'bus' || ride === 'firetruck' ? 11 : ride === 'car' || ride === 'cab' ? 5.5 : ride ? 2.5 : 0;
    // A wall, a roof or the leaves of a tree: the camera comes in front of it. free distance along the camera line at one pitch:
    // soft: the thing in the way is leaves, not a wall. Then the camera comes near more slowly, without a jump.
    let soft = false;
    // kroof: the kid is below a roof on posts. Then the camera stays lower than that roof, also outside its edge.
    const kroof0 = G.in ? 0 : coverAt(me.x, me.z), kroof = kroof0 && me.y < kroof0 ? kroof0 : 0;
    const want = cam.dist + extra, sy0 = Math.sin(cam.yaw), cy0 = Math.cos(cam.yaw), sy = sy0, cy = cy0, reach = (pt, yo = 0) => { soft = false; const cp = Math.cos(pt), sp = Math.sin(pt), sy = yo ? Math.sin(cam.yaw + yo) : sy0, cy = yo ? Math.cos(cam.yaw + yo) : cy0; for (let d = .8; d <= want; d += .5) { const qx = me.x + sy * cp * d, qz = me.z + cy * cp * d, qy = me.y + 1.6 + sp * d, roof = coverAt(qx, qz); if (kroof && qy > kroof - .4) return d - .8; if (!G.in && (cell(qx, qz) === 1 && qy < 12 || d > 1.4 && qy < 6.5 && W.wall(qx, qz, .55, camHit).hit) || roof && qy > roof - .5 && me.y < roof) return d - .8; if (!G.in && inCrown(qx, qy, qz, d > want - 1.3 ? .8 : 0)) return soft = true, d - (d > want - 1.3 ? 1.6 : .4); } return want; };
    // Outdoors at a wall, the camera first goes up (a steeper view from above) and only then comes near: the kid stays in full view.
    let free = reach(cam.pitch), lift = 0, soft0 = soft; if (!G.in && free < Math.min(want, 4.5) && !diveK) { let best = free, easy = false; for (let k = 1; k <= 7; k++) { const pt = Math.min(1.5, cam.pitch + k * .2), f = reach(pt); if (f > best + .3) { best = f; lift = pt - cam.pitch; } if (f >= Math.min(want, 4.5)) { easy = k <= 3 && f >= Math.min(want, 7); break; } if (pt >= 1.5) break; }
      // A small lift is not sufficient (a wall or a roof behind the kid): with the stick released, the camera turns slowly to the nearest open side.
      if (!easy && joy.id === null && !ptrs.size && G.t - lastDrag > 1.5 && !me.veh && !me.ride && !me.auto) { let dir = 0; for (const yo of [.5, 1, 1.5, 2.2, 3]) { const T = Math.min(want, 7), open = y => reach(cam.pitch, y) >= T || reach(.14, y) >= T, a = open(yo * (camTurn || 1)), b = open(-yo * (camTurn || 1)); if (a || b) { dir = a ? (camTurn || 1) : -(camTurn || 1); break; } } camTurn = dir; cam.yaw += dir * dt * 1.6; } else if (easy) camTurn = 0;
      // Leaves above a steep view: no way up, thus the camera comes down below the leaves.
      if (best < Math.min(want, 4.5)) for (let k = 1; k <= 6; k++) { const pt = Math.max(.14, cam.pitch - k * .2), f = reach(pt); if (f > best + .3) { best = f; lift = pt - cam.pitch; } if (f >= Math.min(want, 4.5) || pt <= .14) break; } }
    if (free >= Math.min(want, 4.5)) camTurn = 0;
    camLift += (lift - camLift) * Math.min(1, dt * (lift > camLift ? 7 : 2.5)); if (Math.abs(camLift) > .01) { free = reach(cam.pitch + camLift); soft0 = soft; }
    const cp = Math.cos(cam.pitch + camLift), sp = Math.sin(cam.pitch + camLift);
    camDist += (Math.max(1.1, free) - camDist) * Math.min(1, dt * (free < camDist ? soft0 ? 9 : 30 : 4)); const aim = G.camAim || ZERO3, px = me.x + aim[0] + sy * cp * camDist, pz = me.z + aim[2] + cy * cp * camDist, py = me.y + aim[1] + 1.6 + sp * camDist + (G.in ? 0 : Math.max(0, 2.6 - camDist) * 1.15);      // aim: in an activity of a room, the view moves from the head to the hands (indoor.js)      // still pushed near: the camera goes up over the head, not into it
    const dv = me.depth > .6;                                 // diving: the camera comes under the water with you
    diveK += ((dv ? 1 : 0) - diveK) * Math.min(1, dt * 5);          // the camera sinks and rises with the diver; it does not jump
    camera.position.set(px, diveK < .5 ? THREE.MathUtils.lerp(Math.max(.6, py), .6, diveK * 2) : THREE.MathUtils.lerp(-.3, clamp(py, me.y + .2, -.5), diveK * 2 - 1), pz);      // down to the surface, then through it in one step: the camera is never in the thin layer between the water and the lake bed
    // On short portrait phones, keep the explorer's feet above the controls.
    const target = innerWidth < 560 && innerWidth < innerHeight && !me.veh && !me.ride
      ? clamp((innerHeight - 440) / 175, .55, 1.7) : 1.7;
    camera.lookAt(me.x + aim[0], me.y + aim[1] + THREE.MathUtils.lerp(target, .6, diveK), me.z + aim[2]); }
  updateDive(G.t, me, camera);
  hills.visible = !sunsetOn;
  updateEvening(sunsetOn, me, reducedMotion.matches ? 0 : G.t, renderer.getPixelRatio());
  { const date = new Date(); updateFireworks(fireworksOn(date), me, +date, renderer.getPixelRatio(), isMidnight(date)); }
  showGearTag();
  // Like the wall itself, the doorway sign is visible only from inside.
  if (G.in) G.in.K.exitSign.visible = camera.position.z < G.in.oz + G.in.K.exitSign.position.z;
  sun.target.position.set(me.x, 0, me.z); sun.position.set(me.x, 0, me.z).addScaledVector(sunDir, 220);
  joyEl.classList.toggle('sprinting', me.runTime === RUN_DELAY && me.speed > 7);
  // HUD
  if (playing) {
    if (frame % 8 === 0 || action?.status) refreshAction();
    const gear = isDriver(me.veh?.type) ? (me.reversing ? 'BACK' : me.speed > 0 ? 'GO' : 'STOP') : '';
    if (knob.textContent !== gear) knob.textContent = gear;
    const label = G.jumpLabel || 'Jump', button = $('jump');
    const visibility = G.inCab || me.ride ? 'hidden' : '';
    if (button.style.visibility !== visibility) button.style.visibility = visibility;
    if (button.textContent !== label) button.textContent = label;
  }
  if (playing && (!lastPlace || frame % 30 === 0)) { const p = G.in ? G.in.name : whereAmI(me.x, me.z); if (p !== lastPlace) { lastPlace = p; $('place').textContent = p; }
    if (!G.in && (me.x < BOUNDS[0] + 12 || me.x > BOUNDS[2] - 12 || me.z < BOUNDS[1] + 12 || me.z > BOUNDS[3] - 12)) G.toast('This is the edge of the map. Turn around to keep exploring.'); }
  if (playing && frame % 3 === 0) { trails.update(); boards.update(); birdBook.update(); mirror.update(); spotReal.update(); drawMinimap(mctx, me, at); }
  // Blend each player from the pose that was shown last, so a change of state is never a jump.
  if (playing) { easeKid(G.me, stateKey(G.me), G.t); for (const o of G.others.values()) if (o.has && o.model) easeKid(o, stateKey(o), G.t); }
  if (!!G.in !== wasIn) { wasIn = !!G.in; veil.style.transition = 'none'; veil.style.opacity = 1; requestAnimationFrame(() => { veil.style.transition = 'opacity .45s'; veil.style.opacity = 0; }); }
  renderer.render(scene, camera);
  G.shutter?.(renderer.domElement);
  // step graphics down automatically on slower tablets
  fpsT += dt; fpsN++; worst = Math.max(worst, dt); if (fpsT > 3) { const fps = fpsN / fpsT; fpsT = fpsN = 0; if (fpsBox) fpsBox.textContent = `${fps.toFixed(0)} fps · slowest frame ${(worst * 1000).toFixed(0)} ms · ${qName}`; worst = 0; if (playing && !qManual && fps < 24 && qName !== 'low') { if (++slow >= 2) { slow = 0; applyQuality(qName === 'high' ? 'medium' : 'low'); G.toast('Graphics set to ' + QUALITY[qName].label + ' so the game runs smoothly.'); } } else slow = 0; }
}

// ---------- go ----------
(async () => {
  applyQuality(qName);
  try {
    await initWorld(scene, msg => { $('loadmsg').textContent = msg; });
    $('loadmsg').textContent = 'Teaching the cabs the streets…'; await new Promise(r => setTimeout(r, 30)); prepRoutes(W.M);
    initGame(scene); initDive(scene, sky); initIndoor(scene, sky); setLook({ ...look }); updateWorld(G.me.x, G.me.z, 0, true);
    $('loadmsg').textContent = window.BCA_APP ? 'Pick your explorer, then play alone, online, or with a friend nearby.' : 'Pick your explorer, then play alone or with everyone online.'; $('btnSolo').disabled = $('btnOnline').disabled = $('btnNearby').disabled = false;
    $('btnNearby').hidden = !nearbyAvailable();
    updateEvening = initEvening({ scene, sky, sun, sunDir, ambient, world: W });
    updateFireworks = initFireworks({ scene, sky, world: W, sound: (name, vol) => G.sfx(name, vol) });
    initCab({ W, places: PLACES, getPin: () => pin });
    trails = initTrails(scene, resetControls, i => $('items').children[i].click());
    spots = playSpots(W);
    birdBook = initBirdBook({ game: G, scene, note, resetControls });
    mirror = initMirror({ game: G, scene, sound: G.sfx, resetControls, note });
    boards = initBoards(G, scene, DISCOVERIES, ITEMS, resetControls, i => $('items').children[i].click());
    spotReal = initSpotReal(scene, G, W);   // the "Real things here" card in named parks
    window.BCA = { G, W, teleport, renderer, scene, camera, updateGame, updateWorld, trails, spotReal };
    $('loadmsg').hidden = true; $('turn').hidden = false;
    renderer.setAnimationLoop(loop);
    const again = takeResume(); if (again) start(again === 'online');   // straight back in after tapping Refresh
  } catch (err) { console.error(err); $('loadmsg').textContent = "The map didn't load. Check the connection and reload the page."; }
})();
