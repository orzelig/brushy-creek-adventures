// Treasure hunts in the world: the chest a child finds, the flag, raft or gold chest a
// clue leads to, the clue card and the compass pill. The hunts themselves are data in trails.js.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { G, ITEMS, note } from './game.js';
import { cell } from './world.js';
import { Acc, C, appendExtrude, box, cyl } from './geo.js';
import { SCAN } from './optics.js';
import { TRAILS, bearing, distance, quest } from './trails.js';
import { howFar } from './units.js';

const paint = new THREE.MeshLambertMaterial({ vertexColors: true });
// Reusable meshes. No physics and no network entity: you can walk through them.
function makeChest(body = 0xd34821) {
  const a = new Acc(), gold = C(0xffc928), wood = C(body), ink = C(0x612533);
  function panel(x, y, width, height, depth, radius, color) {
    const shape = new RoundedBoxGeometry(width, height, depth, 1, radius);
    appendExtrude(a, shape.translate(x, y, 0).rotateX(Math.PI / 2), color);
  }
  panel(0, .43, 1.9, .84, 1.28, .08, wood);
  panel(0, .97, 1.9, .64, 1.28, .26, wood);
  for (const x of [-.72, .72]) panel(x, .65, .18, 1.3, 1.35, .04, gold);
  for (const y of [.12, .78]) panel(0, y, 1.96, .14, 1.38, .04, ink);
  panel(0, .78, .44, .48, 1.44, .06, gold);
  panel(0, .78, .12, .2, 1.46, .03, ink);
  return a.mesh(paint);
}
function makeGem() {
  const a = new Acc();
  cyl(a, 0, 0, 0, 0, .52, .7, C(0xffc928), 5);
  cyl(a, 0, .7, 0, .52, .25, .35, C(0xffef72), 5);
  return a.mesh(paint);
}
function makeFlag() {
  const a = new Acc();
  cyl(a, 0, 0, 0, .09, .07, 2.6, C(0x8a6238), 6);
  box(a, .55, 2.2, 0, 1, .6, .06, 0, C(0xffc928));
  box(a, .55, 2.2, 0, .5, .12, .08, 0, C(0x612533));
  cyl(a, 0, 2.6, 0, .16, 0, .3, C(0xd34821), 6);
  return a.mesh(paint);
}
function makeRaft() {
  const a = new Acc(), log = C(0xb9824a);
  for (let i = -2; i <= 2; i++) box(a, i * .5, .12, 0, .44, .3, 2.6, 0, i % 2 ? C(0xa06d3a) : log);
  cyl(a, 0, .25, 0, .06, .06, 2.8, C(0x8a6238), 6);
  box(a, .6, 2.65, 0, 1.2, .7, .06, 0, C(0xe5392f));
  cyl(a, -.7, .27, .5, .16, .16, .4, C(0x5fc99a), 8);
  cyl(a, -.7, .67, .5, .16, .06, .2, C(0x5fc99a), 8);
  cyl(a, -.7, .87, .5, .07, .07, .12, C(0xb9824a), 6);
  const m = a.mesh(paint); m.scale.setScalar(1.5);
  return m;
}

// A small parchment map: one stamp per clue along a winding path.
function art(n, solved) {
  const at = i => [34 + i * 292 / (n - 1), 72 + 30 * Math.sin(i * 2.2 + .6)];
  let path = '', stamps = '';
  for (let i = 0; i < n; i++) {
    const [x, y] = at(i), kind = i < solved ? ' found' : i === solved ? ' current' : '';
    path += (i ? 'L' : 'M') + x.toFixed(0) + ' ' + y.toFixed(0);
    stamps += `<g class="stamp${kind}" transform="translate(${x.toFixed(0)} ${y.toFixed(0)})"><circle r="15"/><text y="6">${i < solved ? '✓' : i === n - 1 ? '★' : i + 1}</text></g>`;
  }
  const tree = (x, y) => `<g transform="translate(${x} ${y})"><path d="M0 8V-3" stroke="#88502e" stroke-width="4"/><path d="M-9 1Q-13-11 0-21Q12-11 9 1Q0 7-9 1" fill="#3f9d57"/></g>`;
  return `<path fill="#f6e3b0" d="M0 0h360v144H0z"/><path fill="#8fd0e8" d="M-8 112Q50 100 84 150H-8Z"/><path fill="#d9c58a" d="M290 0h78v30Q320 40 290 0Z"/>`
    + tree(22, 24) + tree(318, 122) + tree(186, 20) + tree(120, 128)
    + `<path d="${path}" stroke="#9d4932" stroke-width="4" stroke-dasharray="4 9" stroke-linecap="round" stroke-linejoin="round" fill="none"/>` + stamps;
}

const ARROW = 'The arrow at the top now points the way.';
const PADS = [['●', 'jump'], ['▲', 'pop'], ['■', 'blip'], ['★', 'bell']];

export function initTrails(scene, resetControls, equip) {
  const $ = id => document.getElementById(id);
  const me = G.me, card = $('trailCard'), guide = $('trailGuide'), needle = $('trailNeedle'), meter = $('trailDistance');
  const quests = TRAILS.map(trail => {
    const q = quest(trail, G.journal, note);
    q.chest = makeChest(); q.gem = makeGem();
    q.chest.position.set(trail.x, 0, trail.z); q.chest.rotation.y = trail.turn || 0;
    scene.add(q.chest, q.gem);
    // A clue must never send a child into a wall or, on foot, into the water.
    for (const [i, s] of trail.steps.entries()) if (s.x !== undefined) {
      const c = cell(s.x, s.z), ok = s.by === 'water' ? c === 2 : s.item === 3 ? c === 0 : c !== 1 && c !== 2;
      if (!ok) console.warn(`Treasure hunt ${trail.id}: clue ${i + 1} is at a place you cannot stand (${c}).`);
    }
    return q;
  });
  const gold = new THREE.Group(), goldGem = makeGem();
  gold.add(makeChest(0xf2b33a), goldGem); goldGem.position.y = 1.8;
  const marks = { flag: makeFlag(), raft: makeRaft(), chest: gold };
  for (const m of Object.values(marks)) { m.visible = false; scene.add(m); }
  let active = quests.find(q => q.trail.id === G.progress.trail && !q.done) || null, shown = null, taps = [], timers = [];
  active?.start();
  const outside = () => !G.in && !me.ride && !me.dive;
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const quiet = () => { for (const t of timers) clearTimeout(t); timers = []; };
  const setActive = q => { active = q; G.progress.saveTrail(q ? q.trail.id : ''); for (const m of Object.values(marks)) m.visible = false; };

  // ----- the clue card -----
  function button(text, fn) {
    const b = document.createElement('button');
    b.textContent = text; b.onclick = fn;
    return b;
  }
  function playTune() {
    const pads = [...$('trailChoices').querySelectorAll('.pad')];
    quiet(); taps = [];
    for (const p of pads) p.disabled = true;
    shown.tune.forEach((k, i) => {
      later(() => { pads[k].classList.add('lit'); G.sfx(PADS[k][1]); }, 500 + i * 650);
      later(() => pads[k].classList.remove('lit'), 950 + i * 650);
    });
    later(() => { for (const p of pads) p.disabled = false; pads[0].focus(); }, 500 + shown.tune.length * 650);
  }
  function paintCard(say = '') {
    const q = shown, t = q.trail, s = q.step, n = t.steps.length, box = $('trailChoices'), hints = $('trailHints');
    quiet();
    $('trailTitle').textContent = t.name;
    $('trailArt').innerHTML = art(n, q.active ? q.count : q.saved);
    $('trailArt').setAttribute('aria-label', `${q.active ? q.count : q.saved} of ${n} clues solved`);
    $('trailSay').textContent = say; $('trailSay').hidden = !say;
    box.replaceChildren(); hints.replaceChildren();
    $('trailHint').hidden = $('trailPause').hidden = true;
    if (!q.active) {
      const won = q.done, going = !won && q.saved > 0;
      $('trailStep').textContent = won ? `${t.treasure.icon} ${t.treasure.name}` : going ? `Clue ${q.saved + 1} of ${n}` : 'You found a treasure hunt!';
      $('trailClue').textContent = won ? t.treasure.story : going ? s.clue : t.story;
      $('trailStart').textContent = won ? 'Hooray!' : going ? 'Keep hunting' : 'Start the hunt';
      $('trailPause').textContent = 'Play again'; $('trailPause').hidden = !won;
      return;
    }
    $('trailStep').textContent = `Clue ${q.count + 1} of ${n}`;
    $('trailClue').textContent = s.clue;
    for (const h of q.needle ? [...q.hints, ARROW] : q.hints) { const li = document.createElement('li'); li.textContent = h; hints.append(li); }
    $('trailStart').textContent = 'Keep hunting';
    $('trailHint').hidden = !q.moreHints; $('trailPause').hidden = false; $('trailPause').textContent = 'Stop for now';
    const here = q.here(me) && (s.x === undefined || outside());
    if (s.kind === 'ask') {
      const ask = document.createElement('p');
      ask.textContent = here ? s.q : 'Go there to answer.';
      box.append(ask);
      if (here) s.choices.forEach((text, i) => box.append(button(text, () => {
        const r = q.answer(i, me);
        if (r) return solved(q, r);
        G.sfx('pop'); paintCard('Not quite. Have another look.');
      })));
    } else if (s.kind === 'tune' && here) {
      PADS.forEach(([shape, sound], k) => {
        const pad = button(shape, () => {
          G.sfx(sound); taps.push(k);
          if (taps.length < q.tune.length) return;
          const length = q.tune.length, r = q.play(taps);
          if (r) return solved(q, r);
          $('trailSay').hidden = false;
          $('trailSay').textContent = q.tune.length < length ? 'Here is a shorter tune. Listen!' : 'Almost! Listen again.';
          playTune();
        });
        pad.className = 'pad'; pad.dataset.pad = k; pad.setAttribute('aria-label', ['Circle', 'Triangle', 'Square', 'Star'][k]);
        box.append(pad);
      });
      box.append(button('🔁 Listen again', playTune));
      playTune();
    }
  }
  function open(q, say) {
    resetControls();
    shown = q;
    paintCard(say);
    if (!card.open) card.showModal();
    $('trailStart').focus();
  }
  function solved(q, r) {
    const t = q.trail;
    G.sfx(r.won ? 'win' : 'blip');
    if (r.won) {
      setActive(null);
      G.toast(`${t.treasure.icon} ${t.treasure.name} added to your backpack!`);
      G.net?.send({ t: 'fx', k: 40, d: TRAILS.indexOf(t) });
    }
    open(q, r.step.win);
  }
  card.onkeydown = e => e.stopPropagation();
  card.addEventListener('close', () => { if (!card.open) quiet(); });   // the event comes later: the card may be open again
  guide.onkeydown = e => { if (e.key === ' ') e.stopPropagation(); };
  guide.onclick = () => active && open(active);
  $('trailClose').onclick = () => card.close();
  $('trailHint').onclick = () => { if (!shown) return; shown.hint(); paintCard(); $('trailStart').focus(); };
  function begin(q) {
    const story = q.done || !q.saved;
    if (active && active !== q) active.pause();
    q.start(); setActive(q);
    if (story) { paintCard(); $('trailStart').focus(); } else card.close();
  }
  $('trailPause').onclick = () => {
    const q = shown;
    if (!q) return card.close();
    if (!q.active) return begin(q);                 // "Play again" on a finished hunt
    q.pause(); setActive(null); card.close();
    G.toast(q.saved ? 'Your clues are saved. Open the map to go on with the hunt.' : 'Come back to the chest when you want to hunt.');
  };
  $('trailStart').onclick = () => !shown || shown.active || shown.done ? card.close() : begin(shown);

  // A real game in sports.js was played (a goal, a hit, a catch, a hopscotch).
  G.did = name => { const r = active?.did(name); if (r) solved(active, r); };

  // ----- the round action button -----
  const useTool = (q, s) => () => {
    if (me.busy > 0) return;
    me.busy = 1.2;
    me.emote = { fromTool: true, anim: s.item === 3 ? 8 : SCAN, until: G.t + me.busy };
    if (s.item === 3) G.sfx('dig');
    me.then = () => { const r = q.use(me); if (r) solved(q, r); };
  };
  G.trailAction = () => {
    if (!outside() || me.veh) return null;
    const q = active, s = q?.step;
    if (s && q.near(me)) {
      if (s.kind === 'use' && me.item === s.item) return { label: s.label, icon: ITEMS[s.item].icon, hot: true, fn: useTool(q, s) };
      if (s.kind === 'use' && !s.hidden) return { label: 'Take out ' + ITEMS[s.item].label.toLowerCase(), icon: ITEMS[s.item].icon, hot: true, fn: () => equip(s.item) };
      if (s.kind === 'ask') return { label: 'Answer the clue', icon: '❓', hot: true, fn: () => open(q) };
      if (s.kind === 'tune') return { label: 'Try the music lock', icon: '🎵', hot: true, fn: () => open(q) };
    }
    for (const c of quests) if (distance(me, c.trail) < 3.4)
      return { label: c.done ? 'Look in the chest' : c.active ? 'Read the clue' : 'Open the chest', icon: '🗝️', hot: !c.done && !c.active, fn: () => open(c) };
    return null;
  };

  // ----- hunts in progress, for the map -----
  function going() { return quests.filter(q => !q.done && (q.saved > 0 || q.active)); }
  function listOnMap(box, close) {
    box.replaceChildren(...going().map(q => {
      const b = button('', () => { close(); open(q); }), name = document.createElement('span'), small = document.createElement('small');
      name.textContent = '🧭 ' + q.trail.name; small.textContent = `Clue ${q.saved + 1} of ${q.trail.steps.length}`;
      name.append(small); b.append(name); b.className = 'trailBtn';
      return b;
    }));
  }

  let t0;
  function update() {
    t0 ??= G.t;                                   // let the first how-to-move messages be read
    for (const q of quests) {
      const d = distance(me, q.trail), show = d < 260 && !G.in;
      q.chest.visible = show; q.gem.visible = show && !q.done;
      if (q.gem.visible) { q.gem.position.set(q.trail.x, 1.8 + .12 * Math.sin(G.t * 2.4), q.trail.z); q.gem.rotation.y = G.t; }
      if (!q.met && !q.done && !q.saved && !q.active && d < 26 && outside() && G.t > t0 + 8) { q.met = true; G.toast('A treasure chest! Walk up to it and tap “Open the chest”.'); }
    }
    const q = active, s = q?.step, hide = !s || !outside();
    if (guide.hidden !== hide) guide.hidden = hide;
    if (!s) return;
    const busy = !!document.querySelector('dialog[open]');                           // e.g. the duckling sum: wait until it closes
    if (s.kind === 'do' && !busy) { const r = q.walk(me); if (r) return solved(q, r); }   // indoors too
    if (s.peek && !G.in && distance(me, s.peek) <= s.peek.r) q.seen = s;                // a hidden thing, once seen, stays
    const kind = s.mark || 'flag', d = s.x === undefined ? 0 : distance(me, s);
    for (const [k, m] of Object.entries(marks)) {
      m.visible = k === kind && !G.in && d < (s.see || 45) && (!s.peek || q.seen === s);
      if (m.visible) { m.position.set(s.x, k === 'raft' ? .04 * Math.sin(G.t * 1.7) : 0, s.z); if (k === 'chest') { goldGem.position.y = 1.8 + .12 * Math.sin(G.t * 2.4); goldGem.rotation.y = G.t; } }
    }
    if (hide || busy) return;
    const r = q.walk(me);
    if (r) return solved(q, r);
    const steps = s.from ? '👣 ' + Math.round(distance(me, s.from)) + ' steps' : `Clue ${q.count + 1} of ${q.trail.steps.length}`;
    const label = q.needle ? steps + ' · ' + howFar(d) : steps;
    if (meter.textContent !== label) meter.textContent = label;
    if (needle.hasAttribute('hidden') === q.needle) needle.toggleAttribute('hidden', !q.needle);
    // The arrow matches the camera-relative thumb stick, even after a turn.
    if (q.needle) needle.style.transform = 'rotate(' + (bearing(me, s) + G.cam.yaw) + 'rad)';
  }
  return { update, listOnMap, quests };
}
