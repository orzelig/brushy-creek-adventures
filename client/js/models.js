// Characters, vehicles and animals. Everything is built from simple rounded shapes – no downloaded art.
import * as THREE from 'three';
import { Acc, C, appendExtrude, blob, cyl, toon } from './geo.js';
import { FOOT } from './sprint.js';
import { poseStringToy } from './stringtoys.js';
import { makeSmallRide } from './smallrides.js';
import { fitMotor } from './motors.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const SKIN = [0xf5c49c, 0xe0a878, 0xb9794c, 0x8a5633, 0xffd9b8];
export const HAIR = [0x5a3418, 0x1c1c1c, 0xd9a441, 0xb5472a, 0x8a8a8a, 0xff7ab8, 0x3f8fe0];
export const SHIRT = [0x19a37a, 0x7d6fe0, 0xffc93c, 0xff5a4f, 0x3fa7f0, 0xff8ad0, 0xf4f4f4, 0xff8a3c];
export const PANTS = [0x3b5a9a, 0x8a5a3a, 0x444a52, 0xd8508a, 0x2f8f6a];
export const HATS = ['None', 'Cap', 'Sun hat', 'Bow'];

const mats = new Map();
export const lam = color => { let m = mats.get(color); if (!m) mats.set(color, m = toon({ color })); return m; };
const geos = new Map();
const geo = (key, make) => { let g = geos.get(key); if (!g) geos.set(key, g = make()); return g; };
const cap = (r, l) => geo(`c${r},${l}`, () => new THREE.CapsuleGeometry(r, l, 5, 10));
const sph = (r, w = 16, h = 12) => geo(`s${r},${w},${h}`, () => new THREE.SphereGeometry(r, w, h));
const bx = (x, y, z) => geo(`b${x},${y},${z}`, () => new THREE.BoxGeometry(x, y, z));
const cylg = (a, b, h, s = 12) => geo(`y${a},${b},${h},${s}`, () => new THREE.CylinderGeometry(a, b, h, s));
const tor = (r, t) => geo(`t${r},${t}`, () => new THREE.TorusGeometry(r, t, 8, 20));
const rbox = (x, y, z, r) => geo(`r${x},${y},${z},${r}`, () => new RoundedBoxGeometry(x, y, z, 3, r));
// A rounded box whose top is narrower and pulled back, for car bodies and glass cabins: f = how far the front top leans back, b = the back top leans forward, n = how much narrower the top is, d = how far the nose drops.
const shaped = (x, y, z, r, f, b, n, d = 0) => geo(`h${x},${y},${z},${r},${f},${b},${n},${d}`, () => { const q = new RoundedBoxGeometry(x, y, z, 4, r), P = q.attributes.position; for (let i = 0; i < P.count; i++) { const t = Math.max(0, P.getY(i) / y + .5), pz = P.getZ(i), e = Math.max(0, Math.abs(pz) / (z / 2) - .45) / .55; P.setXYZ(i, P.getX(i) * (1 - n * t), P.getY(i) - d * e * e * t * (pz > 0 ? 1 : .5), pz > 0 ? pz - f * t * (pz / (z / 2)) : pz - b * t * (pz / (z / 2))); } q.computeVertexNormals(); return q; });
// A soft round shadow on the ground below a person or a pet, in place of a sharp sun shadow.
let shadeM = null;
let carShade = null; const paints = new Map(), paint = c => { let m = paints.get(c); if (!m) paints.set(c, m = toon({ color: c })); return m; };      // car paint in two flat tones
function softShade(root, r) {
  root.traverse(o => { o.castShadow = false; });
  const o = new THREE.Mesh(geo('shade', () => new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2)), shadeM || (shadeM = new THREE.MeshBasicMaterial({ color: 0x17361f, transparent: true, opacity: .24, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
  o.scale.set(r, 1, r); o.position.y = .03; o.renderOrder = 1; root.add(o); return o;
}
function add(g, m, x, y, z, parent) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; }

// A little trail pack. Batch the straps, bedroll and compass patch into one
// shared mesh so a crowd still costs one backpack draw per explorer.
const packMaterial = toon({ vertexColors: true });
function trailPack() {
  const a = new Acc(), ink = C(0x163950), trim = C(0x244967), gold = C(0xffcd48);
  const part = (w, h, d, r, x, y, z, color) => {
    const shape = new RoundedBoxGeometry(w, h, d, 1, r);
    // appendExtrude reads its input in x, -z, up order.
    appendExtrude(a, shape.translate(x, y, z).rotateX(Math.PI / 2), color);
  };
  part(.44, .52, .26, .10, 0, .86, -.25, ink);
  part(.40, .47, .23, .09, 0, .87, -.29, C(0xff702f));
  part(.32, .21, .09, .04, 0, .77, -.40, C(0xe04a22));
  part(.32, .045, .04, .02, 0, .87, -.44, gold);
  part(.53, .15, .16, .07, 0, 1.10, -.27, gold);
  for (const side of [-1, 1]) {
    blob(a, .16 * side, .94, 0, .047, .235, .21, trim, 10);
    part(.05, .16, .17, .025, .15 * side, 1.10, -.27, trim);
  }
  blob(a, 0, .91, -.46, .115, .115, .032, ink, 12);
  const center = a.v(0, .91, -.50, 0, 0, -1, C(0xffffff));
  for (let i = 0; i <= 8; i++) {
    const t = i * Math.PI / 4, r = i % 2 ? .035 : .095;
    const v = a.v(Math.sin(t) * r, .91 + Math.cos(t) * r, -.50, 0, 0, -1, gold);
    if (i) a.idx.push(center, v - 1, v);
  }
  return a.geometry();
}

// ---------- kid ----------
export function makeKid(look = {}, grown = false) {
  const root = new THREE.Group(), g = new THREE.Group(); root.add(g); if (grown) root.scale.set(1.12, 1.3, 1.12);
  const skin = lam(SKIN[look.skin % SKIN.length || 0]), hair = lam(HAIR[look.hair % HAIR.length || 0]), shirt = lam(SHIRT[look.shirt % SHIRT.length || 0]), pants = lam(PANTS[look.pants % PANTS.length || 0]);
  const u = root.userData = { inner: g, legs: [], arms: [], look, skin };
  for (const s of [-1, 1]) {
    const pv = new THREE.Group(); pv.position.set(s * .13, .52, 0); add(cap(.08, .1), pants, 0, -.11, 0, pv); add(sph(.13, 12, 8), lam(0xffffff), 0, -.45, .05, pv).scale.set(1, .6, 1.5);
    const shin = new THREE.Group(); shin.position.y = -.24; add(cap(.074, .1), pants, 0, -.1, 0, shin); pv.add(shin); g.add(pv); u.legs.push(pv);      // the knee: the shin and the shoe bend below it (see bend)
    const av = new THREE.Group(); av.position.set(s * .256, 1.02, 0);
    add(sph(.116, 10, 8), shirt, 0, -.04, 0, av).scale.y = 1.2;
    add(cap(.064, .08), skin, 0, -.14, 0, av); const fore = new THREE.Group(); fore.position.y = -.24; add(cap(.06, .1), skin, 0, -.09, 0, fore); add(sph(.072, 8, 6), skin, 0, -.2, 0, fore); av.add(fore); av.rotation.z = s * .22; av.userData.side = s; g.add(av); u.arms.push(av);
  }
  add(cap(.23, .26), shirt, 0, .84, 0, g);
  const head = new THREE.Group(); head.position.y = 1.55; head.scale.setScalar(1.22); g.add(head); u.head = head;      // a large head and thin limbs read well from far away
  add(sph(.33, 24, 18), skin, 0, 0, 0, head);
  add(geo('hair', () => new THREE.SphereGeometry(.35, 24, 18, 0, 6.2832, 0, 1.85)), hair, 0, .04, -.03, head).rotation.x = -.3;
  { const style = ((look.hair || 0) + (look.skin || 0)) % 3;          // a tuft, a bun, or two puffs give each kid a clear outline
    if (style === 0) { if (!((look.hat || 0) % HATS.length)) for (const [x, z, t] of [[0, .12, 0], [-.13, .06, .5], [.13, .06, -.5]]) add(geo('tuft', () => new THREE.ConeGeometry(.1, .26, 6)), hair, x, .37, z, head).rotation.set(.5, 0, t); }
    else if (style === 1) add(sph(.17, 12, 8), hair, 0, .2, -.3, head);
    else for (const s of [-1, 1]) add(sph(.16, 12, 8), hair, s * .33, -.1, -.1, head).scale.set(.8, 1.15, .9); }
  for (const s of [-1, 1]) { add(sph(.045, 10, 8), lam(0x2a2019), s * .12, 0, .3, head).scale.z = .5; add(sph(.055, 10, 8), lam(0xf7a391), s * .2, -.09, .25, head).scale.set(1, .6, .4); }
  for (const e of [-1, 1]) add(sph(.016, 6, 5), basic(0xffffff), e * .12 + .014, .02, .322, head);
  add(geo('fringe', () => new THREE.SphereGeometry(.345, 20, 8, 0, 6.2832, 0, .95)), hair, 0, .035, .02, head).rotation.x = .22;
  add(geo('smile', () => new THREE.TorusGeometry(.07, .014, 6, 12, Math.PI)), lam(0x8a3a2a), 0, -.1, .305, head).rotation.z = Math.PI;
  { const mk = new THREE.Group(); mk.visible = false; head.add(mk); u.mask = mk;         // diving mask and snorkel: shown in the water once you have the gear
    add(sph(.1, 12, 8), lam(0x1f4f8f), 0, .01, .29, mk).scale.set(2.5, 1.05, .7); add(sph(.085, 12, 8), lam(0xa8e6ff), 0, .01, .33, mk).scale.set(2.5, .85, .5); add(cylg(.03, .03, .5, 8), lam(0xffd23f), .35, .22, .06, mk); add(sph(.045, 8, 6), lam(0xff7a2f), .35, .47, .06, mk); }
  const hat = (look.hat || 0) % HATS.length;
  if (hat === 1) { add(geo('capd', () => new THREE.SphereGeometry(.36, 20, 12, 0, 6.2832, 0, 1.3)), shirt, 0, .06, 0, head); add(cylg(.2, .2, .03, 14), shirt, 0, .13, .32, head).scale.set(1.2, 1, 1); }
  else if (hat === 2) { add(cylg(.55, .55, .03, 20), lam(0xf2dfa0), 0, .2, 0, head); add(geo('sunh', () => new THREE.SphereGeometry(.34, 20, 12, 0, 6.2832, 0, 1.4)), lam(0xf2dfa0), 0, .1, 0, head); }
  else if (hat === 3) { for (const s of [-1, 1]) add(sph(.11, 10, 8), lam(0xff5a8a), s * .12, .36, 0, head).scale.set(1.2, .8, .5); add(sph(.05, 8, 6), lam(0xffffff), 0, .36, 0, head); }
  add(geo('trailPack', trailPack), packMaterial, 0, 0, 0, g);
  root.userData.shade = softShade(root, .44);
  return root;
}
// anim: 0 walk/idle, 2 swim, 40 jump into the water, 41 climb out, 18 dive, 3 sit, 4 swing, 5 dance, 6 wave, 7 cheer, 8 dig, 9 ride, 10 paddle, 11 fish
export function poseKid(k, anim, t, speed = 0, onFoot = true) {
  const u = k.userData, amt = Math.min(1, speed / 4);
  // Accumulate extra strides instead of multiplying the clock by a changing speed.
  const run = onFoot && anim === 0 ? Math.max(0, Math.min(1, speed / FOOT - 1)) : 0;
  const elapsed = Math.max(0, Math.min(.1, t - (u.poseTime ?? t)));
  u.poseTime = t;
  if (u.animNow !== anim) { u.animNow = anim; u.animStart = t; }          // actions with a start and an end count from here
  u.extraStride = ((u.extraStride || 0) + elapsed * run * 5) % (2 * Math.PI);
  poseBody(u, anim, t, amt, run);
  if (u.palm) u.palm.visible = false;
  if (u.gesture) poseGesture(u, anim, t, amt);
}

// Bend one knee: the shin turns at the knee and the shoe follows its end.
function bend(leg, a) {
  const shoe = leg.children[1], shin = leg.children[2]; if (!shin) return;
  shin.rotation.x = a; shoe.rotation.x = a; shoe.position.set(0, -.24 - .21 * Math.cos(a) + .05 * Math.sin(a), -.21 * Math.sin(a) + .05 * Math.cos(a));
}
const free = arm => arm.children.length > 2 && arm.children.slice(3).every(c => !c.visible);      // nothing in this hand
function poseBody(u, anim, t, amt, run) {
  const g = u.inner, [l0, l1] = u.legs, [a0, a1] = u.arms;
  g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); l0.rotation.set(0, 0, 0); l1.rotation.set(0, 0, 0); a0.rotation.set(0, 0, -.22); a1.rotation.set(0, 0, .22); u.head.rotation.set(0, 0, 0);
  bend(l0, 0); bend(l1, 0); for (const a of u.arms) if (a.children[2]) a.children[2].rotation.x = 0;
  const ph = t * 9;
  switch (anim) {
    // swimming: flat on the water with head, back and backpack showing, arms pulling one after the other, legs kicking
    // swimming. Moving: a front crawl, flat at the surface. Each arm reaches forward, pulls down through the water and comes back over the top
    // with a bent elbow; the body rolls, the legs kick fast, the head turns to breathe. Still: upright to the shoulders, hands and legs treading water.
    case 2: { const w = Math.max(0, Math.min(1, (amt - .06) / .22)), m = (a, b) => a + (b - a) * w, c = t * 5.2, TAU = Math.PI * 2;
      g.rotation.x = m(.1, 1.32); g.position.y = m(-.84 + Math.sin(t * 2.2) * .04, -.28 + Math.sin(t * 2.4) * .02); g.rotation.z = m(0, Math.sin(c) * .34);
      [a0, a1].forEach((a, i) => { const ang = (c + i * Math.PI) % TAU, s = i ? 1 : -1, scull = Math.sin(t * 3.2 + i * 1.3);
        a.rotation.x = m(scull * .35 - .2, -Math.PI + ang); a.rotation.z = m(s * (1.3 + scull * .18), s * (.2 + (ang > Math.PI ? .55 * Math.sin(ang - Math.PI) : 0)));          // the arm swings wide of the head on its way back
        if (a.children[2]) a.children[2].rotation.x = m(-.5 - scull * .3, ang > Math.PI ? -.5 * Math.sin(ang - Math.PI) : 0); });
      [l0, l1].forEach((l, i) => { const s = i ? -1 : 1, kick = Math.sin(t * 11) * s, tread = Math.sin(t * 3.2) * s; l.rotation.x = m(tread * .45, kick * .32); bend(l, m(.5 + tread * .35, Math.max(0, kick) * .45)); });
      u.head.rotation.x = m(-.08, -1.2); u.head.rotation.z = m(0, Math.sin(c) * .22); break; }
    // a jump into the water: crouch with the arms back, push off into a star with the arms high, then pull the knees in for the splash
    case 40: { const k = Math.min(1, (t - (u.animStart ?? t)) / .8), sm = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
      const down = k < .25 ? Math.sin(k / .25 * Math.PI / 2) : 0, q = Math.max(0, (k - .25) / .75), tuck = sm((q - .42) / .3), star = k < .25 ? 0 : sm(q / .1) * (1 - tuck);
      g.position.y = -.26 * down + .22 * tuck; g.rotation.x = .38 * down - .12 * star - .28 * tuck;
      [l0, l1].forEach((l, i) => { l.rotation.x = -.75 * down + .3 * star - 1.75 * tuck; l.rotation.z = (i ? -1 : 1) * .32 * star; bend(l, 1.35 * down + .55 * star + 2 * tuck); });
      [a0, a1].forEach((a, i) => { a.rotation.x = 1 * down - 2.85 * star - 1.25 * tuck; a.rotation.z = (i ? 1 : -1) * (.22 + .6 * star + .1 * tuck); if (a.children[2]) a.children[2].rotation.x = -1.25 * tuck; });
      u.head.rotation.x = .2 * down - .2 * star; break; }
    // out of the water: turn upright at the edge with both hands on the land, pull up and lean over it, bring one knee up, then stand
    case 41: { const k = Math.min(1, (t - (u.animStart ?? t)) / 1.1), sm = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
      const A = sm(k / .22), P = sm((k - .24) / .28), Kn = Math.sin(Math.PI * Math.max(0, Math.min(1, (k - .48) / .4))), S = sm((k - .68) / .32);
      g.rotation.x = ((1.32 - 1.17 * A) + .8 * P) * (1 - S); g.position.y = (-.28 - .52 * A) * (1 - P) - .3 * P * (1 - S);
      [a0, a1].forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * (.22 + .75 * A * (1 - S)); a.rotation.x = ((-2.9 + 1 * A) * (1 - P) - .25 * P) * (1 - S); if (a.children[2]) a.children[2].rotation.x = -.7 * A * (1 - P); });
      l0.rotation.z = .55 * Kn; l0.rotation.x = -1.5 * Kn; bend(l0, 1.7 * Kn); l1.rotation.x = .45 * P * (1 - S); bend(l1, .25 * P * (1 - S));
      u.head.rotation.x = -1.2 * (1 - A) - .45 * P * (1 - S); break; }
    // diving: level under the water, arms sweeping out and back, slow frog kicks
    case 18: { const s = Math.sin(t * 3) * .5 + .5; g.rotation.x = 1.5; g.position.y = .15; g.rotation.z = Math.sin(t * 1.5) * .07; a0.rotation.set(-3 + s * 1.3, 0, -.2 - s * 1); a1.rotation.set(-3 + s * 1.3, 0, .2 + s * 1); l0.rotation.x = Math.sin(t * 5) * .35; l1.rotation.x = -Math.sin(t * 5) * .35; l0.rotation.z = -s * .25; l1.rotation.z = s * .25; u.head.rotation.x = -1.15; break; }
    case 3: case 9: l0.rotation.x = l1.rotation.x = -1.45; g.position.y = -.28; if (anim === 9) { a0.rotation.x = a1.rotation.x = -1.1; } break;
    case 4: { const s = Math.sin(t * 2.2) * .5; l0.rotation.x = l1.rotation.x = -1.3 - s * .5; g.position.set(0, -.2 + Math.abs(s) * .25, s * 1.1); g.rotation.x = -s * .5; a0.rotation.x = a1.rotation.x = -2.4; break; }
    case 5: g.rotation.y = Math.sin(t * 4) * .6; g.position.y = Math.abs(Math.sin(t * 8)) * .14; a0.rotation.z = -2.2 + Math.sin(t * 8) * .5; a1.rotation.z = 2.2 + Math.sin(t * 8) * .5; l0.rotation.x = Math.sin(t * 8) * .4; l1.rotation.x = -Math.sin(t * 8) * .4; break;
    case 6: a1.rotation.z = 2.5 + Math.sin(t * 10) * .35; u.head.rotation.z = Math.sin(t * 5) * .08; break;
    case 7: g.position.y = Math.abs(Math.sin(t * 7)) * .3; a0.rotation.z = -2.7; a1.rotation.z = 2.7; break;
    case 8: g.rotation.x = .45; a0.rotation.x = a1.rotation.x = -1.2 + Math.sin(t * 9) * .5; break;
    case 10: l0.rotation.x = l1.rotation.x = -1.5; g.position.y = -.3; a0.rotation.x = -1.2 + Math.sin(t * 4) * .5; a1.rotation.x = -1.2 - Math.sin(t * 4) * .5; break;
    case 11: a1.rotation.set(-1.18, .58, -.16); break;
    case 30: a1.rotation.set(-1.4, 0, .42); break; // toss seeds
    case 12: g.rotation.y = t * 9; a0.rotation.z = -1.4; a1.rotation.z = 1.4; break;                                   // spin
    case 13: g.rotation.x = -1.5; g.position.set(0, .28, .5); a0.rotation.z = -1.2; a1.rotation.z = 1.2; break;         // lie down
    case 14: { const s = Math.abs(Math.sin(t * 6)); g.position.y = s * .25; a0.rotation.z = -.3 - s * 2.3; a1.rotation.z = .3 + s * 2.3; l0.rotation.z = -s * .45; l1.rotation.z = s * .45; break; }
    case 15: g.rotation.x = Math.PI; g.position.y = 1.8; l0.rotation.x = Math.sin(t * 5) * .5; l1.rotation.x = -Math.sin(t * 5) * .5; a0.rotation.z = -2.9; a1.rotation.z = 2.9; break;
    case 16: g.position.y = Math.abs(Math.sin(t * 7)) * .38; a0.rotation.z = -.8; a1.rotation.z = .8; break;            // hop
    case 17: { const a = t * 6; g.rotation.z = a; g.position.set(.9 * Math.sin(a), .9 - .9 * Math.cos(a), 0); a0.rotation.z = -2.8; a1.rotation.z = 2.8; l0.rotation.z = -.5; l1.rotation.z = .5; break; }
    default: {
      const stride = Math.sin(ph + u.extraStride) * amt;
      l0.rotation.x = stride * (.8 + .19 * run);
      l1.rotation.x = -l0.rotation.x;
      a0.rotation.x = -stride * (.6 + .28 * run);
      a1.rotation.x = -a0.rotation.x;
      g.position.y = amt ? Math.abs(stride) * (.05 + .07 * run) : Math.sin(t * 2) * .01;
      // The head rocks against the step and the arms swing wide. A sprint also leans the body forward.
      u.head.rotation.z = -stride * .07; u.head.rotation.x = -.14 * run; g.rotation.x = .24 * run; g.rotation.z = stride * .07 * run;
      a0.rotation.z = -.22 - amt * .2; a1.rotation.z = .22 + amt * .2;
      // The leg that comes forward lifts its foot at the knee. Empty arms bend at the elbow, more in a sprint.
      const lift = Math.cos(ph + u.extraStride) * amt; bend(l0, Math.max(0, -lift) * (1 + .5 * run)); bend(l1, Math.max(0, lift) * (1 + .5 * run));
      for (const [arm, sw] of [[a0, -stride], [a1, stride]]) if (free(arm)) arm.children[2].rotation.x = -amt * (.35 + .9 * run) - Math.max(0, -sw) * .5;
    }
  }
  poseStringToy(u, anim, t);
}

// Add a mitten and wristband only for explorers who use a phrase. The
// opposite arm stays available for a fishing rod, net or shovel.
function makePalm(u) {
  const palm = new THREE.Group();
  palm.position.y = -.35;
  add(cylg(.095, .095, .075), lam(0xffb523), 0, 0, 0, palm);
  add(sph(.11, 12, 8), u.skin, 0, -.14, 0, palm).scale.set(1, 1.28, .72);
  add(cap(.048, .06), u.skin, -.10, -.10, .02, palm).rotation.z = -.62;
  u.arms[0].add(palm);
  return palm;
}

const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
function poseGesture(u, anim, t, moving) {
  const age = t - u.gesture.start, duration = 2.35;
  // Leave rides, swimming and full-body tricks in charge of their poses.
  if (age >= duration) { u.gesture = null; return; }
  if (anim) return;
  const arm = u.arms[0];
  const palm = u.palm ??= makePalm(u);
  const ease = THREE.MathUtils.smoothstep(Math.min(age, duration - age), 0, .29);
  const calm = reducedMotion?.matches;
  const beat = calm ? 0 : Math.sin((age - .28) * Math.PI * 3);
  palm.visible = true;
  palm.scale.setScalar(ease);
  palm.rotation.set(0, 0, 0);
  const turn = ease * (1 - moving) * (calm ? .45 : 1);
  let lift = 0, spread = 0;
  switch (u.gesture.name) {
    case 'wave':
      // A wide sweep for friends further down the trail. Leave the stride
      // and the hand holding the backpack tool alone, even at a sprint.
      spread = 2.14 + .54 * beat;
      palm.rotation.z = -.5 * beat;
      palm.rotation.y = .4 * beat;
      u.head.rotation.z = -.12 * ease;
      u.inner.rotation.z = -.13 * turn;
      break;
    case 'hello':
      spread = 2.26 + beat * .28;
      palm.rotation.z = -beat * .34;
      u.head.rotation.z = -.14 * ease;
      u.inner.rotation.z = -.09 * turn;
      break;
    case 'beckon':
      // Look back, reach out, then curl the hand toward the shoulder.
      u.inner.rotation.y = -1.14 * turn;
      u.head.rotation.y = -1.17 * ease;
      spread = 1.76 + .57 * beat;
      lift = .68;
      palm.rotation.z = -.82 * (1 + beat);
      break;
    case 'point':
      u.head.rotation.y = -.85 * ease;
      spread = 1.79 + .08 * beat;
      lift = -.24;
      break;
    case 'ready':
      // Take a few eager strides in place until the player starts moving.
      u.inner.rotation.y = -.85 * turn;
      u.inner.rotateX(.22 * turn);
      u.inner.position.y += .09 * Math.abs(beat) * turn;
      u.head.rotation.x = -.18 * ease;
      u.legs[0].rotation.x += .68 * beat * turn;
      u.legs[1].rotation.x -= .68 * beat * turn;
      lift = -.45 - .91 * beat;
      spread = .42;
      u.arms[1].rotation.x += .88 * beat * turn;
      break;
    case 'bow': {
      // Bend from the hips, with both shoes planted.
      const yaw = -1.56 * turn, dip = turn * (calm ? .34 : .55 * Math.sin(age * Math.PI / duration));
      const hip = u.legs[0].position.y;
      u.inner.rotation.y = yaw;
      u.inner.rotateX(dip);
      u.inner.position.x -= hip * Math.sin(dip) * Math.sin(yaw);
      u.inner.position.z -= hip * Math.sin(dip) * Math.cos(yaw);
      u.inner.position.y += hip * (1 - Math.cos(dip));
      for (const leg of u.legs) leg.rotation.x -= dip;
      u.head.rotation.x = .21 * ease;
      u.head.rotation.y = -.52 * turn;
      lift = -1.64;
      spread = -.48;
      palm.rotation.z = .92;
      break;
    }
  }
  arm.rotation.x += (lift - arm.rotation.x) * ease;
  arm.rotation.z += (-spread - arm.rotation.z) * ease;
}

// ---------- vehicles ----------
// Each returns a Group with userData { seat: rider height, anim: rider pose, speed, turn, water }
export const VEH = {
  bike: { name: 'bike', label: 'Ride bike', seat: .32, anim: 9, speed: 12, turn: 4.5 },
  scooter: { name: 'scooter', label: 'Ride scooter', seat: .12, anim: 0, speed: 9, turn: 5 },
  board: { name: 'skateboard', label: 'Ride skateboard', seat: .14, anim: 0, speed: 10, turn: 4.5 },
  cart: { name: 'golf cart', label: 'Drive golf cart', seat: .42, anim: 9, speed: 14, turn: 2.6 },
  trolley: { name: 'shopping cart', label: 'Push cart', seat: 0, anim: 0, speed: 8, turn: 4.5 },
  kayak: { name: 'kayak', label: 'Paddle kayak', seat: .02, anim: 10, speed: 6, turn: 2.6, water: true },
  car: { name: 'car', label: 'Drive car', seat: -.12, anim: 9, speed: 19, turn: 2.1, big: true, off: .4 },
  cab: { name: 'Cybercab', label: 'Ride the Cybercab', seat: .04, anim: 3, speed: 0, turn: 0, big: true, auto: true, off: .4 },
  bus: { name: 'school bus', label: 'Drive the school bus', seat: .06, anim: 9, speed: 13, turn: 1.25, big: true, long: true },
  firetruck: { name: 'fire truck', label: 'Drive the fire truck', seat: .06, anim: 9, speed: 15, turn: 1.35, big: true, long: true },
};
const VCOL = [0xe2392f, 0x3f8fe0, 0xffc93c, 0x4fb043, 0xff7ab8, 0x8a6fe0, 0xff8a3c, 0x3fd0c0];
// Electric cars, shaped after the ones you see all over Austin: smooth noses with no grille, glass roofs, a light bar at the back.
export const TESLA = ['Model 3', 'Model Y', 'Model S', 'Model X', 'Cybertruck'];
const TCOL = [0xf2f3f5, 0x23262b, 0x6b7078, 0x2a4fa8, 0xb3202a, 0xc9ccd1];
let glassM = null; const basics = new Map(), basic = c => { let m = basics.get(c); if (!m) basics.set(c, m = new THREE.MeshBasicMaterial({ color: c })); return m; };
// the back half of a cabin shape, used as the Cybercab's painted fastback over its glass
let cabShell = null; const rearOf = q => geo('rear' + q.uuid, () => { const P = q.attributes.position, N = q.attributes.normal, p = [], n = []; for (let i = 0; i < P.count; i += 3) if (Math.min(P.getZ(i), P.getZ(i + 1), P.getZ(i + 2)) < .1) for (let k = i; k < i + 3; k++) { p.push(P.getX(k), P.getY(k), Math.min(.1, P.getZ(k))); n.push(N.getX(k), N.getY(k), N.getZ(k)); } const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); r.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return r; });
function tesla(g, kind, n) {
  teslaBody(g, kind, n); const sh = softShade(g, 1); sh.scale.set(1.25, 1, kind === 'cab' ? 2.3 : 2.7); sh.material = carShade || (carShade = sh.material.clone()); carShade.opacity = .34;      // one soft flat shadow, and no striped sun shadow
}
// A door on a hinge. swing(k) moves it: 0 is closed, 1 is open.
function hinge(g, set, sd, x, y, z, move) { const d = new THREE.Group(); d.position.set(x, y, z); d.userData.k = 0; d.userData.swing = k => { d.userData.k = k; move(d, k); }; g.add(d); (g.userData[set] || (g.userData[set] = {}))[sd] = d; return d; }
const inside = () => lam(0x23262c);
function teslaBody(g, kind, n) {
  const v = kind === 'cab' ? 5 : n % 5; glassM = glassM || new THREE.MeshBasicMaterial({ color: 0x7cc4ea, transparent: true, opacity: .38, depthWrite: false });
  if (v === 4) {                                        // the angular steel truck
    const sh = new THREE.Shape(); [[-2.7, .5], [2.7, .5], [2.7, 1.02], [.5, 1.9], [-2.7, 1.25]].forEach(([a, b], i) => i ? sh.lineTo(a, b) : sh.moveTo(a, b));
    const body = geo('ctruck', () => { const q = new THREE.ExtrudeGeometry(sh, { depth: 2, bevelEnabled: false }); q.translate(0, 0, -1); q.rotateY(-Math.PI / 2); return q; }); add(body, lam(0xb4b9bf), 0, 0, 0, g);
    add(bx(1.8, .04, 1.9), glassM, 0, 1.56, 1.5, g).rotation.x = .38; for (const s of [-1, 1]) add(bx(.04, .34, 1.9), glassM, s * 1.01, 1.38, .1, g);
    add(bx(1.9, .05, .05), basic(0xffffff), 0, 1.0, 2.71, g); add(bx(1.9, .06, .05), basic(0xff3b30), 0, 1.2, -2.71, g);
    for (const sd of [-1, 1]) { add(bx(.012, .42, 1), inside(), sd * 1.006, .8, .36, g);          // four normal doors: the front pair opens
      const d = hinge(g, 'doors', sd, sd * 1.02, 0, .9, (d, k) => { d.rotation.y = -sd * 1.15 * k; }); add(bx(.05, .5, 1.06), lam(0xb4b9bf), sd * .02, .78, -.54, d); add(bx(.02, .035, .16), lam(0x2a2d33), sd * .05, .95, -.95, d); }
    fitMotor(g, 'truck', 5.4); return;
  }
  const cab = v === 5, tall = v === 1 || v === 3, len = cab ? 3.9 : v === 2 || v === 3 ? 4.8 : 4.5, c = paint(cab ? 0xd4b566 : TCOL[(n * 7 + 3) % TCOL.length]);
  if (!cab) return sedan(g, v, len, tall, c);
  add(shaped(1.92, .66, len, .3, .12, .06, .06, .16), c, 0, .7, 0, g); { const roof = shaped(1.66, .66, 3.0, .26, .95, 1.5, .16); add(roof, glassM, 0, 1.22, -.3, g); const shell = add(rearOf(roof), cabShell || (cabShell = new THREE.MeshLambertMaterial({ color: 0xd4b566, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })), 0, 1.22, -.3, g); shell.scale.set(1.03, 1.04, 1.01); }      // a low two-seat cabin whose roof runs down to the tail in one sweep, with no back window
  for (const s of [-1, 1]) { for (const z of [-len * .31, len * .31]) add(cylg(.29, .29, .03, 20), c, s * 1.005, .36, z, g).rotation.z = Math.PI / 2; for (const z of [-len * .31, len * .31]) add(geo('arch', () => new THREE.TorusGeometry(.42, .05, 6, 14, Math.PI)), lam(0x1c1c20), s * .96, .36, z, g).rotation.y = Math.PI / 2; }
  g.userData.glow = add(bx(1.87, .09, len - .1), new THREE.MeshBasicMaterial({ color: 0x7fd8ff }), 0, .36, 0, g); add(bx(1.74, .035, .05), basic(0xffffff), 0, .9, len / 2 - .03, g);
  add(rbox(1.7, .13, .08, .03), basic(0xff3b30), 0, .88, -len / 2 + .02, g);
  for (const sd of [-1, 1]) {                           // two butterfly doors: hinged at the top front, they swing up and out by themselves
    add(bx(.012, .5, 1.2), inside(), sd * .962, .74, .05, g);
    const d = hinge(g, 'doors', sd, sd * .9, 1.32, .72, (d, k) => { d.rotation.z = sd * 1.3 * k; d.rotation.y = -sd * .42 * k; });
    add(rbox(.05, .62, 1.3, .02), c, sd * .09, -.6, -.68, d); add(bx(.025, .26, 1.05), glassM, sd * .02, -.14, -.7, d).rotation.z = sd * .3; }
  fitMotor(g, kind, len);
}
// A flat pane between corner points, and a bar from one point to another.
let paneM = null;
const pane = pts => { const q = new THREE.BufferGeometry(), a = []; for (let i = 1; i + 1 < pts.length; i++) a.push(...pts[0], ...pts[i], ...pts[i + 1]); q.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); q.computeVertexNormals(); return q; };
function bar(parent, m, a, b, t) { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), o = add(bx(t, t, 1), m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, parent); o.scale.z = d.length() + t * .6; o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize()); return o; }
// A car as one closed shape: a rounded lower body, then pillars, glass and roof that meet at the same corners.
// The cabin is hollow, so the kid in the seat shows through the glass. tall: a higher roof and a hatch (Model Y, Model X).
function sedan(g, v, len, tall, c) {
  paneM = paneM || new THREE.MeshBasicMaterial({ color: 0xbfe6f7, transparent: true, opacity: .26, side: THREE.DoubleSide, depthWrite: false });
  const hz = len / 2, P = tall ? { ry: 1.8, r1: .18, r2: -1.35, dz: -hz + .26, dy: 1.22 } : { ry: 1.68, r1: .15, r2: -.85, dz: -hz + .42, dy: 1.03 }, dark = lam(0x23262c), cz = .92, cy = .98;
  // the lower body: a tub. The middle has a low floor for the seats, and a full-height slab closes each side
  const prof = dip => { const sh = new THREE.Shape(); [[hz - .1, .4], [hz - .06, .62], [hz - .14, .76], [hz - .7, .9], [cz, cy], ...(dip ? [[cz - .12, .6], [P.dz + .25, .6]] : []), [P.dz, P.dy], [-hz + .1, P.dy - .07], [-hz + .06, .62], [-hz + .1, .4]].forEach(([a, b], i) => i ? sh.lineTo(a, b) : sh.moveTo(a, b)); return sh; };
  add(geo('sedanMid' + len + tall, () => { const q = new THREE.ExtrudeGeometry(prof(true), { depth: 1.5, bevelEnabled: false }); q.translate(0, 0, -.75); q.rotateY(-Math.PI / 2); return q; }), c, 0, 0, 0, g);
  for (const sd of [-1, 1]) add(geo('sedanSide' + len + tall, () => { const q = new THREE.ExtrudeGeometry(prof(false), { depth: .1, bevelEnabled: true, bevelThickness: .055, bevelSize: .06, bevelSegments: 2 }); q.translate(0, 0, -.05); q.rotateY(-Math.PI / 2); return q; }), c, sd * .855, 0, 0, g);
  add(bx(1.5, .5, .1), lam(0x3a3f48), 0, .86, -.5, g); add(bx(1.5, .04, 1.0), lam(0x3a3f48), 0, .62, .1, g);          // seat backs and seat cushions
  const belt = z => cy + (P.dy - cy) * (cz - z) / (cz - P.dz), zb = -.46, hx = .86, tx = .7;
  add(rbox(tx * 2 + .08, .07, P.r1 - P.r2 + .08, .03), c, 0, P.ry, (P.r1 + P.r2) / 2, g);                    // the roof
  add(pane([[-hx, cy, cz], [hx, cy, cz], [tx, P.ry, P.r1], [-tx, P.ry, P.r1]]), paneM, 0, 0, 0, g);         // windscreen
  add(pane([[-tx, P.ry, P.r2], [tx, P.ry, P.r2], [hx, P.dy, P.dz], [-hx, P.dy, P.dz]]), paneM, 0, 0, 0, g); // rear glass
  for (const sd of [-1, 1]) {
    const W1 = [sd * hx, cy, cz], R1 = [sd * tx, P.ry, P.r1], R2 = [sd * tx, P.ry, P.r2], D1 = [sd * hx, P.dy, P.dz], Bb = [sd * hx, belt(zb), zb], Bt = [sd * tx, P.ry, zb];
    bar(g, c, W1, R1, .08); bar(g, c, R2, D1, .08); bar(g, dark, Bb, Bt, .07);                              // front pillar, rear pillar, middle pillar
    add(pane([Bb, D1, R2, Bt]), paneM, 0, 0, 0, g);                                                         // rear side glass
    add(rbox(.42, .08, .1, .03), basic(0xfff3c4), sd * .64, .74, hz - .1, g).rotation.y = -sd * .25;        // slim head lamps, and a tail lamp at each corner
    add(rbox(.44, .13, .1, .03), basic(0xff3b30), sd * .68, .86, -hz + .06, g);
    add(sph(.08, 8, 6), c, sd * .98, 1.03, .92, g).scale.set(1.4, .8, 1);
    for (const z of [-len * .31, len * .31]) add(geo('arch', () => new THREE.TorusGeometry(.42, .05, 6, 14, Math.PI)), lam(0x1c1c20), sd * .96, .36, z, g).rotation.y = Math.PI / 2;
    add(bx(.012, .5, 1.22), inside(), sd * .962, .72, .2, g);                                               // the dark inside of the car behind the front door
    const hzd = .84, d = hinge(g, 'doors', sd, sd * .97, 0, hzd, (d, k) => { d.rotation.y = -sd * 1.15 * k; }), t = (cz - hzd) / (cz - P.r1), rel = p => [p[0] - sd * .97, p[1], p[2] - hzd];
    add(rbox(.05, .56, 1.3, .02), c, sd * .024, .71, -.65, d); add(bx(.02, .035, .16), lam(0x2a2d33), sd * .055, .88, -1.12, d);
    add(pane([[sd * hx, belt(hzd), hzd], Bb, Bt, R1, [W1[0] + (R1[0] - W1[0]) * t, cy + (P.ry - cy) * t, hzd]].map(rel)), paneM, 0, 0, 0, d);      // the door takes its window with it
    if (v === 3) {                                      // Model X: the rear doors are falcon wings. They are hinged at the roof, lift up, and fold in the middle
      add(bx(.012, .5, .7), inside(), sd * .962, .74, -.66, g);
      const up = hinge(g, 'falcon', sd, sd * .45, P.ry + .04, -.66, (a, k) => { a.rotation.z = sd * 1.1 * k; a.children[1].rotation.z = sd * (.16 - .8 * k); });
      add(rbox(.36, .05, .74, .02), c, sd * .17, 0, 0, up); const low = new THREE.Group(); low.position.set(sd * .34, -.01, 0); low.rotation.z = sd * .16; up.add(low);
      add(bx(.03, .58, .72), paneM, 0, -.3, 0, low); add(rbox(.05, .62, .74, .02), c, sd * .03, -.9, 0, low); }
  }
  add(bx(1.2, .1, .06), dark, 0, .5, hz - .04, g);                                                           // a low air intake, and no grille
  fitMotor(g, 'car', len);
}
// The school bus and the fire truck: big, slow and roomy. The front is +z, like every vehicle here.
function bigTruck(type) {
  const g = new THREE.Group(), dark = lam(0x25252b), win = lam(0x35485c), lampW = basic(0xffffff), lampR = basic(0xff3b30);
  if (type === 'bus') { const y = lam(0xffc21a);
    add(bx(2.5, 2.3, 8.4), y, 0, 1.75, 0, g); add(bx(2.3, 1.2, 1.7), y, 0, 1.2, 5, g); add(bx(2.56, .16, 8.44), dark, 0, 1.25, 0, g); add(bx(2.56, .75, 7.6), win, 0, 2.25, 0, g); add(bx(2.3, .14, 8), lam(0xfff0b0), 0, 2.95, 0, g);
    add(bx(2.2, .8, .1), win, 0, 2.25, 4.21, g); add(bx(2.2, .7, .1), win, 0, 2.25, -4.21, g); add(bx(2.4, .25, .2), dark, 0, .75, 5.86, g);
    for (const s of [-1, 1]) { add(bx(.45, .28, .08), lampW, s * .8, 1.25, 5.86, g); add(bx(.4, .28, .08), lampR, s * .9, 1.3, -4.22, g); add(bx(.3, .2, .08), basic(0xffb020), s * .9, 2.75, 4.22, g); }
    add(cylg(.36, .36, .06, 8), lam(0xd8342c), -1.31, 1.95, 2.4, g).rotation.z = Math.PI / 2; }
  else { const red = lam(0xd8342c), white = lam(0xffffff), metal = lam(0xb9bec6);
    add(bx(2.5, 2, 7.6), red, 0, 1.6, 0, g); add(bx(2.5, 1.5, 2.2), red, 0, 2.3, 2.9, g); add(bx(2.56, .8, 1.7), lam(0x8fd0f5), 0, 2.5, 2.9, g); add(bx(2.2, .8, .1), lam(0x8fd0f5), 0, 2.5, 4.02, g);
    add(bx(2.56, .22, 7.64), white, 0, 1.25, 0, g); add(bx(2.4, .3, .25), metal, 0, .75, 3.9, g); add(bx(2.3, 1.1, 3.4), metal, 0, 2.05, -1.9, g).scale.set(1.02, .25, 1);
    for (const s of [-1, 1]) { add(bx(.08, .08, 6.2), metal, s * .38, 2.85, -.9, g); add(bx(.45, .28, .08), lampW, s * .8, 1.2, 4.02, g); add(bx(.4, .28, .08), lampR, s * .9, 1.3, -3.82, g); add(cylg(.2, .2, .5, 10), lam(0xe9c46a), s * 1.28, 1.5, -2.6, g).rotation.x = Math.PI / 2; }
    for (let i = 0; i < 9; i++) add(bx(.8, .06, .06), metal, 0, 2.85, -3.8 + i * .72, g);
    add(bx(1.74, .16, .42), dark, 0, 3.1, 2.9, g);
    for (const s of [-1, 1]) add(bx(.72, .22, .34), s < 0 ? lampR : basic(0x38adff), s * .45, 3.26, 2.9, g);
  }
  fitMotor(g, type, type === 'bus' ? 8.4 : 7.6);
  return g;
}
export function makeVehicle(type, n = 0) {
  if (type === 'bus' || type === 'firetruck') return bigTruck(type);
  if (type !== 'car' && type !== 'cab') return makeSmallRide(type, VCOL[n % VCOL.length]);
  const g = new THREE.Group();
  tesla(g, type, n);
  g.userData.type = type; return g;
}
// ---------- other things ----------
export function makeBall(kind) {                       // 0 soccer, 1 basketball, 2 beach ball
  const r = kind === 2 ? .32 : .22, g = new THREE.Group(), m = add(geo('ball' + r, () => new THREE.IcosahedronGeometry(r, 1)), lam(kind === 1 ? 0xff8a2c : kind === 2 ? 0xff5a8a : 0xffffff), 0, 0, 0, g);
  if (kind !== 1) add(tor(r * 1.0, r * .12), lam(kind === 2 ? 0x3fa7f0 : 0x222222), 0, 0, 0, g); g.userData.r = r; g.userData.ball = m; return g;
}
export function makeCar(n) { const g = new THREE.Group(); tesla(g, n % 4 === 3 ? 'cab' : 'car', n); return g; }
export function makeDuck(n) {
  const shape = geo('duck' + n % 3, () => {
    const a = new Acc(), mallard = n % 3 === 1;
    const body = C(mallard ? 0xb77d4e : n % 3 ? 0xfffbea : 0xffd027);
    const white = C(0xfffbea), eye = C(0x102338);
    blob(a, 0, .21, 0, .29, .235, .38, body, 12);
    blob(a, 0, .28, -.31, .13, .12, .19, body);
    blob(a, 0, .49, .24, .21, .21, .21, mallard ? C(0x09705b) : body, 12);
    blob(a, 0, .455, .445, .135, .055, .12, C(0xff841a), 10);
    for (const side of [-1, 1]) {
      blob(a, side * .243, .24, -.04, .085, .135, .22, mallard ? C(0x355779) : C(0xffe091));
      blob(a, side * .14, .53, .385, .048, .061, .045, eye);
      blob(a, side * .165, .55, .41, .015, .018, .014, white, 5);
    }
    return a.geometry();
  });
  return new THREE.Mesh(shape, packMaterial);
}
export function makeDog(n = 0) {
  const g = new THREE.Group(), fur = lam([0xc98a4a, 0xf4ecd8, 0x4a3a2e, 0xd9b27a][n % 4]), dark = lam(0x2a2019), u = g.userData = { legs: [] };
  add(cap(.17, .42), fur, 0, .42, 0, g).rotation.x = Math.PI / 2; add(sph(.19, 14, 10), fur, 0, .62, .42, g); add(sph(.1, 10, 8), fur, 0, .56, .58, g).scale.set(1, .8, 1.2); add(sph(.035, 8, 6), dark, 0, .58, .69, g);
  for (const s of [-1, 1]) { add(sph(.08, 8, 6), n % 2 ? dark : fur, s * .14, .74, .36, g).scale.set(.6, 1.2, .9); add(sph(.028, 6, 6), dark, s * .08, .68, .57, g); for (const t of [-.2, .22]) { const pv = new THREE.Group(); pv.position.set(s * .1, .3, t); add(cap(.05, .2), fur, 0, -.14, 0, pv); g.add(pv); u.legs.push(pv); } }
  const tail = new THREE.Group(); tail.position.set(0, .52, -.34); add(cap(.035, .22), fur, 0, .1, -.08, tail).rotation.x = -.7; g.add(tail); u.tail = tail; add(tor(.17, .025), lam(0xe2392f), 0, .54, .3, g).rotation.x = 1.2;
  softShade(g, .32);
  return g;
}
export { makeKite } from './kite.js';

export function makeRod() {
  const shape = geo('fishingRod', () => {
    const a = new Acc(), navy = C(0x153451), gold = C(0xffc234), red = C(0xff4831);
    cyl(a, 0, -.24, 0, .06, .053, .53, navy);
    cyl(a, 0, .26, 0, .048, .022, 2.14, red);
    for (const y of [-.22, .22, .85, 1.55, 2.29]) cyl(a, 0, y, 0, .06, .06, .085, gold);
    blob(a, 0, .25, .09, .09, .15, .15, navy);
    for (const side of [-1, 1]) blob(a, side * .08, .25, .09, .034, .11, .11, gold);
    return a.geometry();
  });
  const rod = new THREE.Mesh(shape, packMaterial);
  rod.rotation.x = .95;
  return rod;
}

export { gardenTool } from './garden.js';
