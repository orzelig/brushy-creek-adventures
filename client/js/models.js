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
// Kids are drawn almost flat: a soft change from light to shade, and no hard shade line across a face or an arm.
const softs = new Map(), soft = color => { let m = softs.get(color); if (!m) { const c = new THREE.Color(color); softs.set(color, m = new THREE.MeshLambertMaterial({ color: c.clone().multiplyScalar(.6), emissive: c.clone().multiplyScalar(.42) })); } return m; };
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
// Meshes of one group that have the same material become one mesh: a kid is drawn in fewer steps. The joined shape is kept and used again
// for each kid with the same parts. Groups (limbs that move) and meshes with their own children are not changed, and the order of the groups stays.
const fused = new Map();
function fuse(parent) {
  const by = new Map(); for (const o of parent.children) if (o.isMesh && o.visible && !o.children.length && !o.name && o.geometry.index) { let l = by.get(o.material); if (!l) by.set(o.material, l = []); l.push(o); }
  for (const [mat, l] of by) { if (l.length < 2) continue;
    const key = l.map(o => { o.updateMatrix(); return o.geometry.uuid + ':' + o.matrix.elements.map(v => v.toFixed(3)).join(','); }).join('|'); let g = fused.get(key);
    if (!g) { const pos = [], nor = [], idx = []; for (const o of l) { const c = o.geometry.clone().applyMatrix4(o.matrix), base = pos.length / 3; pos.push(...c.attributes.position.array); nor.push(...c.attributes.normal.array); for (const i of c.index.array) idx.push(base + i); c.dispose(); }
      g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); fused.set(key, g); }
    const m = new THREE.Mesh(g, mat); m.castShadow = l[0].castShadow; parent.remove(...l); parent.add(m); }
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
  const skin = soft(SKIN[look.skin % SKIN.length || 0]), hair = soft(HAIR[look.hair % HAIR.length || 0]), shirt = soft(SHIRT[look.shirt % SHIRT.length || 0]), pants = soft(PANTS[look.pants % PANTS.length || 0]);
  const u = root.userData = { inner: g, legs: [], arms: [], look, skin };
  for (const s of [-1, 1]) {
    const pv = new THREE.Group(); pv.position.set(s * .13, .52, 0); add(cap(.08, .1), pants, 0, -.11, 0, pv); add(sph(.13, 12, 8), soft(0xffffff), 0, -.45, .05, pv).scale.set(1, .6, 1.5);
    const shin = new THREE.Group(); shin.position.y = -.24; add(cap(.076, .1), pants, 0, -.1, 0, shin); add(sph(.08, 10, 8), pants, 0, 0, 0, shin); pv.add(shin); g.add(pv); u.legs.push(pv);      // the knee: the shin and the shoe bend below it (see bend)
    const av = new THREE.Group(); av.position.set(s * .256, 1.02, 0);
    add(sph(.116, 10, 8), shirt, 0, -.04, 0, av).scale.y = 1.2;
    add(cap(.064, .08), skin, 0, -.14, 0, av); const fore = new THREE.Group(); fore.position.y = -.24; add(cap(.062, .1), skin, 0, -.09, 0, fore); add(sph(.068, 10, 8), skin, 0, -.19, 0, fore); add(sph(.064, 10, 8), skin, 0, 0, 0, fore); av.add(fore); av.rotation.z = s * .22; av.userData.side = s; g.add(av); u.arms.push(av);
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
  fuse(head); for (const leg of u.legs) fuse(leg.children[2]); for (const arm of u.arms) fuse(arm.children[2]);
  u.eyes = head.children.find(m => m.material === lam(0x2a2019)); u.glint = head.children.find(m => m.material === basic(0xffffff)); u.blink = Math.random() * 4; u.smile = head.children.find(m => m.material === lam(0x8a3a2a)); u.oh = add(sph(.05, 10, 8), lam(0x6a2620), 0, -.125, .3, head); u.oh.scale.set(1.15, 1, .45); u.oh.visible = false;      // the eyes close for a moment now and then (see poseKid)
  root.userData.shade = softShade(root, .44);
  return root;
}
// anim: 0 walk/idle, 2 swim, 40 jump into the water, 41 climb out, 42 hop up onto a low thing, 43 climb onto a high thing, 18 dive, 3 sit, 4 swing, 5 dance, 6 wave, 7 cheer, 8 dig, 9 ride, 10 paddle, 11 fish
// A jump, on top of the walking pose. up: height above the ground. vy: speed up or down. land: 1 just after the feet touch the ground, then down to 0.
// Going up, the knees come up and the arms swing high. Coming down, the legs reach for the ground. On the ground, the knees give for a moment.
export function airPose(k, up, vy, land) {
  const u = k.userData, a = Math.max(0, Math.min(1, up / .35)), rise = Math.max(0, Math.min(1, vy / 5)), fall = Math.max(0, Math.min(1, -vy / 5)); if (a <= 0 && land <= 0) return;
  const [l0, l1] = u.legs, [a0, a1] = u.arms, mix = (o, key, v, w) => { o.rotation[key] += (v - o.rotation[key]) * w; };
  if (u.oh && a > .5) { u.oh.visible = true; if (u.smile) u.smile.visible = false; }
  if (a > 0) { for (const [l, s] of [[l0, 1], [l1, -1]]) { mix(l, 'x', -.85 * rise - .25 + .3 * fall + s * .14, a); bend(l, (1.3 * rise + .55 - .3 * fall) * a + l.children[2].rotation.x * (1 - a)); }
    for (const [arm, s] of [[a0, -1], [a1, 1]]) { mix(arm, 'z', s * (1.75 + .7 * rise - .35 * fall), a); mix(arm, 'x', -.3 * rise, a); }
    u.head.rotation.x += (-.12 * rise + .14 * fall) * a; u.inner.rotation.x += .1 * rise * a; }
  if (land > 0) { const q = land * land; u.inner.position.y -= .13 * q; for (const l of [l0, l1]) { l.rotation.x -= .38 * q; bend(l, Math.max(u.bendNow?.get(l) || 0, .8 * q)); } for (const [arm, s] of [[a0, -1], [a1, 1]]) arm.rotation.z += s * .35 * q; u.head.rotation.x += .12 * q; }
}
export function poseKid(k, anim, t, speed = 0, onFoot = true) {
  const u = k.userData, amt = Math.min(1, speed / 4);
  // Accumulate extra strides instead of multiplying the clock by a changing speed.
  const run = onFoot && anim === 0 ? Math.max(0, Math.min(1, speed / FOOT - 1)) : 0;
  const elapsed = Math.max(0, Math.min(.1, t - (u.poseTime ?? t)));
  u.poseTime = t;
  { const h = Math.sin(t * .42 + (u.blink || 0) * 2), k = Math.max(0, Math.min(1, (Math.abs(h) - .6) / .25)), still = anim === 0 && onFoot && speed < .1;      // a kid that stands still looks to one side now and then
    u.look = (u.look || 0) + ((still ? Math.sign(h) * k * k * (3 - 2 * k) * .5 : 0) - (u.look || 0)) * Math.min(1, elapsed * 6); u.head.rotation.y = u.look; }
  if (u.eyes) { const bt = (t + u.blink) % 4.3, shut = bt < .12 || bt > 2.9 && bt < 3.0 && u.blink > 2.6; u.eyes.scale.y = shut ? .12 : 1; if (u.glint) u.glint.visible = !shut; }
  if (u.oh) { const wow = anim === 7 || anim === 40 || anim === 5 || anim === 12; u.oh.visible = wow; if (u.smile) u.smile.visible = !wow; if (anim === 7 && u.eyes) { u.eyes.scale.y = .3; if (u.glint) u.glint.visible = false; } }      // a wide open mouth in a cheer, a dance, a spin and a jump into the water
  if (u.animNow !== anim) { u.animNow = anim; u.animStart = t; }          // actions with a start and an end count from here
  u.extraStride = ((u.extraStride || 0) + elapsed * run * 5) % (2 * Math.PI);
  poseBody(u, anim, t, amt, run);
  if (u.palm) u.palm.visible = false;
  if (u.gesture) poseGesture(u, anim, t, amt);
}

// Bend one knee: the shin turns at the knee and the shoe follows its end.
export function bendLeg(leg, a) { bend(leg, a); }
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
    // a hop up onto a low thing (a bench, a log): bend the knees with the arms back, then spring with one knee high, and land with soft knees
    case 42: { const k = Math.min(1, (t - (u.animStart ?? t)) / .5), sm = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
      const q = Math.max(0, (k - .2) / .8), down = k < .2 ? Math.sin(k / .2 * Math.PI / 2) : 1 - sm(q / .25), air = Math.sin(Math.PI * Math.min(1, q / .8)), land = Math.sin(Math.PI * sm((q - .75) / .25));
      g.position.y = -.2 * down - .07 * land; g.rotation.x = .3 * down + .12 * air;
      l0.rotation.x = -.7 * down - 1.25 * air - .3 * land; bend(l0, 1.3 * down + 1.5 * air + .6 * land); l1.rotation.x = -.7 * down + .35 * air - .3 * land; bend(l1, 1.3 * down + .5 * air + .6 * land);
      [a0, a1].forEach((a, i) => { a.rotation.x = .9 * down - 1.5 * air; a.rotation.z = (i ? 1 : -1) * (.22 + .3 * air); if (a.children[2]) a.children[2].rotation.x = -.5 * air; });
      u.head.rotation.x = .15 * down - .15 * air; break; }
    // a climb onto a high thing (u.rise metres above the feet): two hands on the edge, pull the body up, lean over the edge and push down on the hands, bring one knee up, then stand
    case 43: { const k = Math.min(1, (t - (u.animStart ?? t)) / 1.05), sm = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
      const A = sm(k / .18), up = sm((k - .18) / .42), over = sm((k - .5) / .42), Kn = Math.sin(Math.PI * Math.max(0, Math.min(1, (k - .42) / .46))), S = sm((k - .78) / .22), left = (u.rise ?? .9) * (1 - up);
      const hand = Math.acos(Math.max(-1, Math.min(1, (1.02 - left) / .5)));          // the angle that puts the hands at the height of the edge
      g.rotation.x = (.16 * A + .5 * Math.sin(Math.PI * up * .5)) * (1 - S); g.position.y = -.05 * A * (1 - up);
      [a0, a1].forEach((a, i) => { a.rotation.x = -hand * A * (1 - S) - .3 * Math.sin(Math.PI * over) * (1 - S); a.rotation.z = (i ? 1 : -1) * (.22 + .12 * A * (1 - S)); if (a.children[2]) a.children[2].rotation.x = -1.1 * Math.sin(Math.PI * up) * (1 - S); });
      l0.rotation.z = .4 * Kn; l0.rotation.x = -1.45 * Kn; bend(l0, 1.7 * Kn); l1.rotation.x = .2 * up * (1 - over) + .4 * Math.sin(Math.PI * over); bend(l1, .5 * Math.sin(Math.PI * up) * (1 - over));
      u.head.rotation.x = -.4 * A * (1 - up) + .2 * Math.sin(Math.PI * over); break; }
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
  cab: { name: 'Cybercab', label: 'Ride the Cybercab', seat: -.2, anim: 3, speed: 0, turn: 0, big: true, auto: true, off: .4 },
  bus: { name: 'school bus', label: 'Drive the school bus', door: { x: 2.05, z: 3.35, side: 1 }, seat: .06, anim: 9, speed: 13, turn: 1.25, big: true, long: true },
  firetruck: { name: 'fire truck', label: 'Drive the fire truck', door: { x: 2.05, z: 2.9, side: -1 }, seat: .06, anim: 9, speed: 15, turn: 1.35, big: true, long: true },
};
const VCOL = [0xe2392f, 0x3f8fe0, 0xffc93c, 0x4fb043, 0xff7ab8, 0x8a6fe0, 0xff8a3c, 0x3fd0c0];
// Electric cars, shaped after the ones you see all over Austin: smooth noses with no grille, glass roofs, a light bar at the back.
export const TESLA = ['Model 3', 'Model Y', 'Model S', 'Model X', 'Cybertruck'];
const TCOL = [0xf2f3f5, 0x23262b, 0x6b7078, 0x2a4fa8, 0xb3202a, 0xc9ccd1];
let glassM = null; const basics = new Map(), basic = c => { let m = basics.get(c); if (!m) basics.set(c, m = new THREE.MeshBasicMaterial({ color: c })); return m; };
// the back half of a cabin shape, used as the Cybercab's painted fastback over its glass
let cabShell = null; const rearOf = q => geo('rear' + q.uuid, () => { const P = q.attributes.position, N = q.attributes.normal, p = [], n = []; for (let i = 0; i < P.count; i += 3) if (Math.min(P.getZ(i), P.getZ(i + 1), P.getZ(i + 2)) < .1) for (let k = i; k < i + 3; k++) { p.push(P.getX(k), P.getY(k), Math.min(.1, P.getZ(k))); n.push(N.getX(k), N.getY(k), N.getZ(k)); } const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); r.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return r; });
function tesla(g, kind, n) {
  teslaBody(g, kind, n); fuseCar(g, kind + (kind === 'cab' ? '' : n % 5)); const sh = softShade(g, 1); sh.scale.set(1.25, 1, kind === 'cab' ? 2.3 : 2.7); sh.material = carShade || (carShade = sh.material.clone()); carShade.opacity = .34;      // one soft flat shadow, and no striped sun shadow
}
// Fewer draw calls for a car: the fixed parts of the body that have the same material become one mesh.
// Doors, wheels, glass and each part that the game keeps a reference to stay as they are.
const _fv = new THREE.Vector3(), _fm = new THREE.Matrix3();
function fuseCar(g, key) {
  const keep = new Set(), note = o => { if (!o || typeof o !== 'object') return; if (o.isObject3D) keep.add(o); else if (!o.isMaterial && !o.isBufferGeometry) for (const k in o) note(o[k]); };
  note(g.userData);
  const sets = new Map();
  for (const c of g.children) { const m = c.material; if (!c.isMesh || keep.has(c) || c.children.length || !c.visible || c.renderOrder || c.name || Object.keys(c.userData).length || Array.isArray(m) || m.transparent || m.vertexColors || !c.geometry.attributes.normal) continue;
    let l = sets.get(m); if (!l) sets.set(m, l = []); l.push(c); }
  let gi = 0;
  for (const [m, l] of sets) { if (l.length < 2) continue; const ck = 'fuse' + key + ':' + gi++; let total = 0; for (const c of l) total += (c.geometry.index || c.geometry.attributes.position).count;
    let q = geos.get(ck); if (q && q.userData.src !== total) q = null;
    if (!q) { const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3); let o = 0;
      for (const c of l) { c.updateMatrix(); _fm.getNormalMatrix(c.matrix); const sg = c.geometry, P = sg.attributes.position, N = sg.attributes.normal, ix = sg.index, cnt = ix ? ix.count : P.count;
        for (let i = 0; i < cnt; i++) { const j = ix ? ix.getX(i) : i; _fv.fromBufferAttribute(P, j).applyMatrix4(c.matrix); pos[o] = _fv.x; pos[o + 1] = _fv.y; pos[o + 2] = _fv.z; _fv.fromBufferAttribute(N, j).applyMatrix3(_fm).normalize(); nor[o] = _fv.x; nor[o + 1] = _fv.y; nor[o + 2] = _fv.z; o += 3; } }
      q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); q.userData.src = total; if (!geos.has(ck)) geos.set(ck, q); }
    const one = new THREE.Mesh(q, m); one.castShadow = l[0].castShadow; one.receiveShadow = l[0].receiveShadow; for (const c of l) g.remove(c); g.add(one); }
}
// A door on a hinge. swing(k) moves it: 0 is closed, 1 is open.
function hinge(g, set, sd, x, y, z, move) { const d = new THREE.Group(); d.position.set(x, y, z); d.userData.k = 0; d.userData.swing = k => { d.userData.k = k; move(d, k); }; g.add(d); (g.userData[set] || (g.userData[set] = {}))[sd] = d; return d; }
const inside = () => lam(0x23262c);
// The shape of each model, measured from the side. len: length. hood: height of the nose. cz, cy: where the windscreen starts.
// ry: roof height. r1, r2: where the roof starts and ends. dzo, dy: where the rear glass ends, from the tail. zb: middle pillar.
// sail: the side glass ends here and the body closes the rest. solid: no rear window. sharp: flat steel planes with hard corners.
const CARS = [
  { name: 'Model 3', len: 4.6, hood: .74, cz: .98, cy: .97, ry: 1.66, r1: .12, r2: -.9, dzo: .62, dy: 1.07, zb: -.46 },                       // a low sedan with a short boot
  { name: 'Model Y', len: 4.7, hood: .86, cz: 1.08, cy: 1.08, ry: 1.86, r1: .22, r2: -1.15, dzo: .2, dy: 1.34, zb: -.46 },                    // a tall hatchback
  { name: 'Model S', len: 5.0, hood: .72, cz: .9, cy: .95, ry: 1.63, r1: .02, r2: -.8, dzo: .24, dy: 1.1, zb: -.46 },                         // long and low, the glass runs to the tail
  { name: 'Model X', len: 5.0, hood: .88, cz: 1.3, cy: 1.06, ry: 1.9, r1: .42, r2: -1.2, dzo: .22, dy: 1.36, zb: -.46, falcon: true },        // tall, with a long windscreen and falcon-wing rear doors
  { name: 'Cybertruck', len: 5.6, hood: 1.0, cz: 1.25, cy: 1.14, ry: 1.95, r1: -.12, r2: -.12, dzo: .04, dy: 1.24, zb: -.5, sail: -1.25, solid: true, sharp: true, bar: true, color: 0xb9bec4, motor: 'truck', wide: .08 },
  { name: 'Cybercab', len: 4.25, hood: .7, cz: .82, cy: .93, ry: 1.6, r1: .0, r2: -.5, dzo: .1, dy: 1.02, zb: -.62, sail: -.62, solid: true, bar: true, color: 0xd4b566, motor: 'cab', butterfly: true, wide: -.05 },
];
// A flat pane between corner points, and a bar from one point to another.
let paneM = null;
const pane = pts => { const q = new THREE.BufferGeometry(), a = []; for (let i = 1; i + 1 < pts.length; i++) a.push(...pts[0], ...pts[i], ...pts[i + 1]); q.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); q.computeVertexNormals(); return q; };
function bar(parent, m, a, b, t) { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), o = add(bx(t, t, 1), m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, parent); o.scale.z = d.length() + t * .6; o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize()); return o; }
const skins = new Map(), skin = col => { let m = skins.get(col); if (!m) skins.set(col, m = new THREE.MeshLambertMaterial({ color: col, side: THREE.DoubleSide })); return m; };      // body panels seen from both sides
// A car as one closed shape: a rounded tub, then pillars, glass and roof that meet at the same corners.
// The cabin is hollow, with seats, so the kid in the seat shows through the glass.
function teslaBody(g, kind, n) {
  const v = kind === 'cab' ? 5 : n % 5, S = CARS[v], col = S.color || TCOL[(n * 7 + 3) % TCOL.length], c = paint(col), dark = lam(0x23262c), seatM = lam(0x3a3f48);
  glassM = glassM || new THREE.MeshBasicMaterial({ color: 0x7cc4ea, transparent: true, opacity: .38, depthWrite: false });
  paneM = paneM || new THREE.MeshBasicMaterial({ color: 0xbfe6f7, transparent: true, opacity: .26, side: THREE.DoubleSide, depthWrite: false });
  const len = S.len, hz = len / 2, dz = -hz + S.dzo, { cz, cy, ry, r1, r2, dy, zb } = S, hx = .86 + (S.wide || 0), tx = .7 + (S.wide || 0), sideX = .855 + (S.wide || 0), key = 'car' + v;
  // the lower body: the middle has a low floor for the seats, and a full-height slab closes each side
  const prof = dip => { const sh = new THREE.Shape(); sh.moveTo(hz - .12, .24); sh.lineTo(hz - .04, .56);
    if (S.sharp) { sh.lineTo(hz - .04, S.hood); sh.lineTo(cz, cy); } else { sh.quadraticCurveTo(hz - .02, S.hood - .02, hz - .24, S.hood + .02); sh.quadraticCurveTo((hz + cz) / 2, cy + .01, cz, cy); }
    if (dip) { sh.lineTo(cz - .12, .5); sh.lineTo(dz + .25, .5); }
    sh.lineTo(dz, dy); if (S.sharp) sh.lineTo(-hz + .04, dy - .04); else sh.quadraticCurveTo(-hz + .01, dy, -hz + .05, dy - .16);
    sh.lineTo(-hz + .04, .56); sh.lineTo(-hz + .12, .24); return sh; };
  add(geo(key + 'mid', () => { const q = new THREE.ExtrudeGeometry(prof(true), { depth: sideX * 2 - .2, bevelEnabled: false }); q.translate(0, 0, -sideX + .1); q.rotateY(-Math.PI / 2); return q; }), c, 0, 0, 0, g);
  for (const sd of [-1, 1]) add(geo(key + 'side', () => { const q = new THREE.ExtrudeGeometry(prof(false), { depth: .1, bevelEnabled: true, bevelThickness: .055, bevelSize: S.sharp ? .012 : .07, bevelSegments: S.sharp ? 1 : 3 }); q.translate(0, 0, -.05); q.rotateY(-Math.PI / 2); return q; }), c, sd * sideX, 0, 0, g);
  add(bx(sideX * 2 - .2, .55, .1), seatM, 0, .8, -.5, g); add(bx(sideX * 2 - .2, .04, 1), seatM, 0, .52, .1, g);                    // seat backs and seat cushions
  const belt = z => cy + (dy - cy) * (cz - z) / (cz - dz);
  const roofY = z => z >= r1 ? cy + (ry - cy) * (cz - z) / (cz - r1) : z >= r2 ? ry : ry + (dy - ry) * (r2 - z) / (r2 - dz), roofX = z => { const y = roofY(z), b = belt(z); return hx + (tx - hx) * Math.min(1, (y - b) / (ry - b || 1)); };
  if (r1 - r2 > .1) add(rbox(tx * 2 + .1, .09, r1 - r2 + .12, .045), c, 0, ry, (r1 + r2) / 2, g);                                    // the roof
  else bar(g, c, [-tx, ry, r1], [tx, ry, r1], .09);                                                                                  // or one sharp ridge
  add(pane([[-hx, cy, cz], [hx, cy, cz], [tx, ry, r1], [-tx, ry, r1]]), paneM, 0, 0, 0, g);                                          // windscreen
  add(pane([[-tx, ry, r2], [tx, ry, r2], [hx, dy, dz], [-hx, dy, dz]]), S.solid ? skin(col) : paneM, 0, 0, 0, g);                    // rear glass, or the closed back
  for (const sd of [-1, 1]) {
    const at = z => [sd * roofX(z), roofY(z), z], low = z => [sd * hx, belt(z), z], W1 = low(cz), R1 = at(r1), R2 = at(r2), D1 = low(dz), Bb = low(zb), Bt = at(zb), hzd = Math.min(.84, cz - .1);
    bar(g, c, W1, R1, .085); bar(g, c, R2, D1, .085); bar(g, dark, Bb, Bt, .07);                                                     // front pillar, rear pillar, middle pillar
    if (S.sail != null) { const U = at(S.sail), Lw = low(S.sail);                                                                     // side glass up to the sail panel, then the body
      if (S.sail < zb - .05) add(pane([Bb, Lw, U, ...(r2 < zb && r2 > S.sail ? [R2] : []), Bt]), paneM, 0, 0, 0, g);
      add(pane([Lw, D1, ...(r2 < S.sail ? [R2] : []), U]), skin(col), 0, 0, 0, g); }
    else add(pane([Bb, D1, R2, Bt]), paneM, 0, 0, 0, g);
    if (S.bar) { }                                                                                                                    // light bars are added below
    else { add(rbox(.44, .08, .1, .03), basic(0xfff3c4), sd * .62, S.hood - .03, hz - .12, g).rotation.y = -sd * .3;                  // slim head lamps, and a tail lamp at each corner
      add(rbox(.46, .13, .1, .03), basic(0xff3b30), sd * .66, dy - .2, -hz + .07, g); }
    add(sph(.08, 8, 6), c, sd * (hx + .12), cy + .05, cz - .08, g).scale.set(1.4, .8, 1);                                             // mirror
    for (const z of [-len * .31, len * .31]) add(geo('arch', () => new THREE.TorusGeometry(.42, .05, 6, 14, Math.PI)), lam(0x1c1c20), sd * (sideX + .105), .36, z, g).rotation.y = Math.PI / 2;
    // the front door, with the dark inside of the car behind it. The door takes its window with it.
    const dl = hzd - zb, face = sideX + .107, top = [...(r2 > zb ? [R2] : []), ...(r1 > zb && r1 < hzd ? [R1] : [])];
    add(bx(.012, .5, dl - .08), inside(), sd * (face + .002), .72, (hzd + zb) / 2, g);
    const glassPts = [low(hzd), Bb, Bt, ...top, at(hzd)];
    if (S.butterfly) {                                  // a butterfly door: hinged where the roof meets the windscreen. It swings up and forward by itself
      const px = sd * (tx + .03), d = hinge(g, 'doors', sd, px, ry, r1, (d, k) => { d.rotation.z = sd * 1.05 * k; d.rotation.x = .6 * k; }), rel = p => [p[0] - px, p[1] - ry, p[2] - r1];
      add(rbox(.05, .56, dl, .02), c, sd * (face + .017) - px, .71 - ry, (hzd + zb) / 2 - r1, d); add(pane(glassPts.map(rel)), paneM, 0, 0, 0, d); }
    else { const d = hinge(g, 'doors', sd, sd * (face + .01), 0, hzd, (d, k) => { d.rotation.y = -sd * 1.15 * k; }), rel = p => [p[0] - sd * (face + .01), p[1], p[2] - hzd];
      add(rbox(.05, .56, dl, .02), c, sd * .014, .71, -dl / 2, d); add(bx(.02, .035, .16), lam(0x2a2d33), sd * .045, .88, -dl + .18, d); add(pane(glassPts.map(rel)), paneM, 0, 0, 0, d); }
    if (S.falcon) {                                     // falcon-wing rear doors: hinged at the roof, they lift, and they bend where the glass meets the door
      const z0 = zb - .06, z1 = zb - .86, zm = (z0 + z1) / 2, w = (z0 - z1) / 2, hxr = sd * .3, by = belt(zm);
      add(bx(.012, .5, w * 2 - .06), inside(), sd * (face + .002), .74, zm, g);
      const low2 = new THREE.Group(), up = hinge(g, 'falcon', sd, hxr, ry + .05, zm, (a, k) => { a.rotation.z = sd * 1.0 * k; low2.rotation.z = -sd * .62 * k; });
      add(rbox(tx - .3 + .04, .05, w * 2, .02), c, sd * (tx - .3) / 2, 0, 0, up); low2.position.set(sd * (tx - .3), 0, 0); up.add(low2);
      const ox = sd * (hx - tx), oy = by - ry - .05; add(pane([[0, 0, w], [0, 0, -w], [ox, oy, -w], [ox, oy, w]]), paneM, 0, 0, 0, low2); add(rbox(.05, .58, w * 2, .02), c, ox + sd * (face - hx + .02), oy - .27, 0, low2); }
  }
  if (S.bar) { add(rbox((hx - .04) * 2, .05, .07, .02), basic(0xffffff), 0, S.hood - .05, hz - .03, g); add(rbox((hx - .04) * 2, .09, .07, .02), basic(0xff3b30), 0, dy - .14, -hz + .04, g); }      // one light bar across the nose and one across the tail
  else add(bx(1.2, .1, .06), dark, 0, .42, hz - .06, g);                                                                              // a low air intake, and no grille
  if (v === 5) { for (const sd of [-1, 1]) for (const z of [-len * .31, len * .31]) add(cylg(.29, .29, .03, 20), c, sd * (sideX + .15), .36, z, g).rotation.z = Math.PI / 2;      // smooth wheel covers, and a glow below the sills
    g.userData.glow = add(bx(sideX * 2, .06, len - .9), new THREE.MeshBasicMaterial({ color: 0x7fd8ff }), 0, .25, 0, g); }
  fitMotor(g, S.motor || 'car', len);
}
// The school bus and the fire truck: big, slow and roomy. The front is +z, like every vehicle here.
function bigTruck(type) {
  const g = new THREE.Group(), dark = lam(0x25252b), win = lam(0x35485c), lampW = basic(0xffffff), lampR = basic(0xff3b30);
  if (type === 'bus') { const y = lam(0xffc21a);
    add(bx(2.5, 2.3, 8.4), y, 0, 1.75, 0, g); add(bx(2.3, 1.2, 1.7), y, 0, 1.2, 5, g); add(bx(2.56, .16, 8.44), dark, 0, 1.25, 0, g); add(bx(2.56, .75, 7.6), win, 0, 2.25, 0, g); add(bx(2.3, .14, 8), lam(0xfff0b0), 0, 2.95, 0, g);
    add(bx(2.2, .8, .1), win, 0, 2.25, 4.21, g); add(bx(2.2, .7, .1), win, 0, 2.25, -4.21, g); add(bx(2.4, .25, .2), dark, 0, .75, 5.86, g);
    for (const s of [-1, 1]) { add(bx(.45, .28, .08), lampW, s * .8, 1.25, 5.86, g); add(bx(.4, .28, .08), lampR, s * .9, 1.3, -4.22, g); add(bx(.3, .2, .08), basic(0xffb020), s * .9, 2.75, 4.22, g); }
    add(cylg(.36, .36, .06, 8), lam(0xd8342c), -1.31, 1.95, 2.4, g).rotation.z = Math.PI / 2;
    // The folding door, on the side away from the driver: two leaves that fold flat against each other. Behind it are the dark steps.
    add(bx(.05, 1.95, 1.04), dark, 1.262, 1.62, 3.35, g); add(bx(.3, .12, 1), lam(0x8a8f98), 1.2, .56, 3.35, g);
    const leaf = (z0, dir) => { const pv = new THREE.Group(); pv.position.set(1.3, 1.62, z0); add(bx(.05, 1.9, .5), y, 0, 0, dir * .25, pv); add(bx(.06, 1.05, .36), win, 0, .28, dir * .25, pv); g.add(pv); return pv; };
    const l1 = leaf(2.84, 1), l2 = leaf(3.86, -1); hinge(g, 'doors', 1, 0, 0, 0, (d, k) => { l1.rotation.y = 1.45 * k; l2.rotation.y = -1.45 * k; }); }
  else { const red = lam(0xd8342c), white = lam(0xffffff), metal = lam(0xb9bec6);
    add(bx(2.5, 2, 7.6), red, 0, 1.6, 0, g); add(bx(2.5, 1.5, 2.2), red, 0, 2.3, 2.9, g); add(bx(2.56, .8, 1.7), lam(0x8fd0f5), 0, 2.5, 2.9, g); add(bx(2.2, .8, .1), lam(0x8fd0f5), 0, 2.5, 4.02, g);
    add(bx(2.56, .22, 7.64), white, 0, 1.25, 0, g); add(bx(2.4, .3, .25), metal, 0, .75, 3.9, g); add(bx(2.3, 1.1, 3.4), metal, 0, 2.05, -1.9, g).scale.set(1.02, .25, 1);
    for (const s of [-1, 1]) { add(bx(.08, .08, 6.2), metal, s * .38, 2.85, -.9, g); add(bx(.45, .28, .08), lampW, s * .8, 1.2, 4.02, g); add(bx(.4, .28, .08), lampR, s * .9, 1.3, -3.82, g); add(cylg(.2, .2, .5, 10), lam(0xe9c46a), s * 1.28, 1.5, -2.6, g).rotation.x = Math.PI / 2; }
    for (let i = 0; i < 9; i++) add(bx(.8, .06, .06), metal, 0, 2.85, -3.8 + i * .72, g);
    add(bx(1.74, .16, .42), dark, 0, 3.1, 2.9, g);
    { // The cab door on the driver's side opens on a hinge at the front; a step is below it.
      const d = hinge(g, 'doors', -1, -1.275, 1.62, 3.45, (d, k) => { d.rotation.y = 1.2 * k; });
      add(bx(.06, 1.9, 1.06), red, 0, .3, -.53, d); add(bx(.07, .72, .86), lam(0x8fd0f5), 0, .88, -.53, d); add(bx(.05, .06, .24), metal, -.03, .2, -.9, d);
      add(bx(.05, 1.86, 1.02), dark, -1.262, 1.92, 2.92, g); add(bx(.32, .1, 1), metal, -1.36, .62, 2.92, g); }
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
