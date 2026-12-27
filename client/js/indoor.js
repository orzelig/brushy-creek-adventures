// Going inside buildings: the grocery store, fire stations, schools, community centers and restaurants.
// Every building of a kind shares one room design. The room is built far outside the map, so nothing outdoors
// has to know about it: walking in moves you there, walking out puts you back at the door.
//
// Parents: to add something to a room, find its function below (shop, fire, school, center, cafe).
//   K.block(x, z, wide, high, deep, colour)   a solid box standing on the floor
//   K.box(x, y, z, wide, high, deep, colour)  a box you can walk through (y is its underside)
//   K.spot('in_fruit', x, z)                  a place where the orange button offers the things listed under in_fruit in things.js
//   K.seat(x, z, facing)                      somewhere to sit
// x runs left to right across the room (0 is the middle), z runs from the back wall (0) to the door.
import * as THREE from 'three';
import { W, textSprite, BOUNDS } from './world.js';
import { Acc } from './geo.js';
import { hoopRim } from './sporttargets.js';
import { makeVehicle } from './models.js';
import { G, thing } from './game.js';

const UNIT = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(.5, .5, 1, 16), mats = new Map(), BG = new THREE.Color(0x20242c);
const mat = c => { let m = mats.get(c); if (!m) mats.set(c, m = new THREE.MeshLambertMaterial({ color: c })); return m; };
const PROD = [0xe2392f, 0xffc93c, 0x4fb043, 0x3f8fe0, 0xff8a3c, 0x8a6fe0, 0xff7ab8, 0x3fd0c0];
const WOOD = 0xc99a5b, STEEL = 0xb9bec6, WHITE = 0xf7f5ef, DARK = 0x33373f;
const rooms = new Map(); let scene = null, sky = null, veil = null, busy = false;

function kit(w, d) {
  const g = new THREE.Group(), K = { g, w, d, solids: [], spots: [], seats: [], stations: [], hello: '', reset: null,
    box(x, y, z, sx, sy, sz, c) { const m = new THREE.Mesh(UNIT, mat(c)); m.position.set(x, y + sy / 2, z); m.scale.set(sx, sy, sz); g.add(m); return m; },
    cyl(x, y, z, r, h, c) { const m = new THREE.Mesh(CYL, mat(c)); m.position.set(x, y + h / 2, z); m.scale.set(r * 2, h, r * 2); g.add(m); return m; },
    solid(x, z, sx, sz) { K.solids.push([x - sx / 2, z - sz / 2, x + sx / 2, z + sz / 2]); },
    block(x, z, sx, sy, sz, c) { K.solid(x, z, sx, sz); return K.box(x, 0, z, sx, sy, sz, c); },
    sign(text, x, y, z, size = .7) { size *= .85; const s = textSprite(text, '#33413a', '#ffffff'); s.scale.multiplyScalar(size); s.position.set(x, y, z); g.add(s); return s; },
    spot(k, x, z, r = 2.2) { K.spots.push({ k, x, z, r }); },
    seat(x, z, r) { K.seats.push({ k: 'bench', x, z, r }); },
    station(x, z, r, label, fn) { K.stations.push({ x, z, r, label, fn }); },
    table(x, z, sx, sz, c = WOOD) { K.solid(x, z, sx, sz); K.box(x, .68, z, sx, .08, sz, c); K.box(x, 0, z, Math.min(.5, sx * .3), .68, Math.min(.5, sz * .3), DARK); },
    chair(x, z, r, c = 0x3f8fe0) { K.box(x, 0, z, .5, .34, .5, c); K.seat(x, z, r); },
  };
  return K;
}
// floor and four walls. The walls are painted on the inside only, so the camera can look in from behind them.
function shell(K, floor, wall) {
  const { w, d, g } = K, H = 3.6, wm = new THREE.MeshLambertMaterial({ color: wall });
  K.box(0, -.12, d / 2, w, .12, d, floor);
  const side = (x, z, len, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(len, H), wm); m.position.set(x, H / 2, z); m.rotation.y = ry; g.add(m); };
  side(0, 0, w, 0); side(0, d, w, Math.PI); side(-w / 2, d / 2, d, Math.PI / 2); side(w / 2, d / 2, d, -Math.PI / 2);
  // The finish of a room, as in a picture book: a darker lower wall with a rail, a skirting board, and joints in the floor. Each is one mesh.
  { const wc = new THREE.Color(wall), fc = new THREE.Color(floor), low = wc.clone().multiplyScalar(.84), rail = wc.clone().multiplyScalar(.66), joint = fc.clone().multiplyScalar(.9), A = new Acc(), e = .05;
    const quad = (p, c, nx = 0, ny = 1, nz = 0) => { const i = A.v(...p[0], nx, ny, nz, c); A.v(...p[1], nx, ny, nz, c); A.v(...p[2], nx, ny, nz, c); A.v(...p[3], nx, ny, nz, c); A.idx.push(i, i + 1, i + 2, i, i + 2, i + 3, i, i + 2, i + 1, i, i + 3, i + 2); };
    const band = (y0, y1, c, o) => { const x0 = -w / 2 + o, x1 = w / 2 - o, z0 = o, z1 = d - o; for (const [ax, az, bx, bz] of [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]]) quad([[ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az]], c, -(bz - az) / Math.hypot(bx - ax, bz - az), 0, (bx - ax) / Math.hypot(bx - ax, bz - az)); };
    band(0, 1.05, low, e); band(1.05, 1.17, rail, e * 2); band(0, .2, rail, e * 3);
    for (let x = -w / 2 + 1.5; x < w / 2 - .2; x += 1.5) quad([[x - .03, .03, 0], [x + .03, .03, 0], [x + .03, .03, d], [x - .03, .03, d]], joint);
    for (let z = 1.5; z < d - .2; z += 1.5) quad([[-w / 2, .03, z - .02], [w / 2, .03, z - .02], [w / 2, .03, z + .02], [-w / 2, .03, z + .02]], joint);
    g.add(A.mesh(new THREE.MeshLambertMaterial({ vertexColors: true }))); }
  K.box(0, 0, d - .9, 2.8, .03, 1.5, 0x3d8b5f); K.exitSign = K.sign('Way out', 0, 2.5, d - .25);
}
function shelf(K, x, z, len, seed) {                     // a supermarket shelf running from back to front, stocked on both sides
  K.block(x, z, 1.1, 1.9, len, 0xdad6cc);
  for (let lv = 0; lv < 3; lv++) for (let i = 0; i < Math.floor(len / .8); i++) for (const s of [-1, 1]) K.box(x + s * .52, .3 + lv * .55, z - len / 2 + .4 + i * .8, .14, .4, .62, PROD[(i * 3 + lv * 5 + seed + (s > 0 ? 2 : 0)) % 8]);
}
const hoop = (K, x, z, face) => {
  K.box(x, 2.3, z, face ? .1 : 1.5, 1, face ? 1.5 : .1, WHITE);
  const acc = new Acc();
  hoopRim(acc, x + face * .47, 2.62, z + (face ? 0 : .47));
  K.g.add(acc.mesh(new THREE.MeshLambertMaterial({ vertexColors: true })));
};
const tune = notes => notes.forEach((n, i) => setTimeout(() => G.sfx(n), i * 190));

// ---------- 1. the grocery store ----------
const FOOD = [['apples', 11, 10], ['bread', -11.4, 10], ['milk', -10, 2.1], ['cheese', 0, 2.1], ['eggs', 10, 2.1], ['cereal', -5.9, 10], ['pasta', 1.1, 10], ['juice', 8.1, 7.5]];
function shop(K) {
  shell(K, 0xe9e4d8, 0xf3ead6); const st = { list: [], got: new Set() };
  for (const [i, x] of [[0, -7], [1, 0], [2, 7]]) shelf(K, x, 10, 8, i * 3);
  for (const [n, x, c] of [['Milk', -10, 0xbfe3ff], ['Cheese', 0, 0xffe08a], ['Eggs', 10, 0xfff3d6]]) { K.block(x, .6, 7, 2.1, 1.2, WHITE); K.box(x, .5, 1.22, 6.4, 1.4, .06, c); K.sign(n, x, 2.7, 1.3); }
  K.block(-13.4, 10, 2, .9, 5, WOOD); for (let i = 0; i < 5; i++) K.box(-13.4, .9, 8.2 + i * .9, 1.3, .28, .5, i % 2 ? 0xd9a05b : 0xf0c987); K.sign('Bakery', -13.4, 2.4, 10); K.spot('in_bakery', -11.4, 12);
  K.block(13.2, 10, 2.2, .8, 5, 0x4d8a3f); for (let i = 0; i < 12; i++) K.cyl(12.6 + (i % 2) * 1.1, .8, 8.1 + Math.floor(i / 2) * .78, .26, .42, [0xe2392f, 0xffa733, 0x7cc142, 0xffd23f][i % 4]); K.sign('Fruit', 13.2, 2.4, 10); K.spot('in_fruit', 11, 12);
  K.block(-12.5, 19, 2.6, .7, 1.6, 0x6b4a2b); for (let i = 0; i < 6; i++) K.cyl(-13.4 + i * .38, .7, 19 + (i % 2 ? .3 : -.3), .16, .5 + (i % 3) * .12, [0xff7ab8, 0xffd23f, 0xe2392f][i % 3]); K.sign('Flowers', -12.5, 2.2, 19); K.spot('in_flowers', -12.5, 20.9, 2);
  K.table(8, 17.2, 1.8, 1.1, WHITE); K.box(8, .76, 17.2, 1.2, .1, .6, 0xffc93c); K.sign('Free samples', 8, 2, 17.2, .6); K.spot('sample', 8, 18.6, 1.9);
  for (const s of [-1, 1]) { K.block(s * 5, 19.4, 1.2, .95, 3, 0x51606e); K.box(s * 5, .95, 18.4, .5, .45, .4, DARK); K.station(s * 3.5, 19.4, 1.9, () => st.got.size >= st.list.length ? 'Pay at the checkout' : 'Check my shopping list', () => {
    if (st.got.size < st.list.length) return G.toast('Shopping list: ' + st.list.map(n => st.got.has(n) ? n + ' ✔' : n).join(', ') + '.');
    tune(['sol', 'sol', 'sol', 'do']); thing('in_shop', 0); K.reset(); G.toast('New shopping list: ' + st.list.join(', ') + '.'); }); }
  K.sign('Checkout', 0, 3.3, 19.4, .6);
  for (const [n, x, z] of FOOD) K.station(x, z, 1.7, () => st.list.includes(n) && !st.got.has(n) ? 'Take the ' + n : null, () => { st.got.add(n); G.sfx('pop'); const left = st.list.length - st.got.size; G.toast(left ? `Got the ${n}! ${left} more to find.` : `Got the ${n}! That is everything. Now pay at the checkout.`); });
  K.reset = () => { st.got.clear(); st.list = FOOD.map(f => f[0]).sort(() => Math.random() - .5).slice(0, 4); };
  K.hello = () => 'Shopping list: ' + st.list.join(', ') + '. Find them, then pay at the checkout!';
}
// ---------- 2. a fire station ----------
function fire(K) {
  shell(K, 0xb9bcc0, 0xe6dccb);
  const truck = makeVehicle('firetruck'); truck.position.set(-6, 0, 8.5); K.g.add(truck); K.solid(-6, 8.5, 2.9, 8.2); K.spots.push({ k: 'horn', x: -3.5, z: 9.5, r: 2.2 });
  for (const z of [3, 14]) K.box(-6, 0, z, 5, .02, .25, 0xffd23f);
  K.cyl(4, 0, 5, .07, 3.6, 0xd9b24a); K.cyl(4, 0, 5, .7, .05, 0x8a8f98); K.solid(4, 5, .3, .3);
  K.station(4, 5, 1.7, () => G.in.pole ? null : 'Slide down the pole', () => { G.in.pole = { x: G.in.ox + 4.65, z: G.in.oz + 5, t: 1.3 }; G.sfx('jump'); thing('in_pole', 0); });
  K.block(11.3, 6, 1, .45, 4.4, WOOD); for (let i = 0; i < 4; i++) { K.box(11.6, 1.1, 4.4 + i * 1.05, .25, 1.1, .7, 0xe8b730); K.box(11.5, 2.3, 4.4 + i * 1.05, .42, .26, .42, 0xd8342c); K.box(11.1, .45, 4.4 + i * 1.05, .34, .4, .3, 0x25252b); } K.sign('Gear', 11.3, 3, 6, .6); K.spot('in_gear', 9.9, 6, 2);
  K.cyl(0, 2.1, .25, .32, .22, 0xd9b24a).rotation.x = Math.PI / 2; K.sign('Alarm', 0, 2.9, .3, .6); K.spot('in_firebell', 0, 1.6, 1.7);
  for (const x of [8.2, 10.9]) { K.block(x, 1.3, 1.1, .5, 2.2, 0x5b6470); K.box(x, .5, 1.3, 1, .16, 2.1, 0x7fb2e0); K.box(x, 1.5, 1.3, 1.1, .12, 2.2, 0x5b6470); K.box(x, 1.62, 1.3, 1, .16, 2.1, 0xe07a7a); for (const s of [-1, 1]) K.box(x + s * .5, 0, 2.35, .08, 1.7, .08, 0x5b6470); } K.spot('in_bunk', 9.5, 3.4, 1.8);
  K.table(5, 13, 4.2, 1.2); for (let i = 0; i < 3; i++) { K.chair(3.6 + i * 1.4, 11.8, 0, 0xd8342c); K.chair(3.6 + i * 1.4, 14.2, Math.PI, 0xd8342c); }
  K.block(11.3, 12.5, 1, .95, 2.6, STEEL); K.cyl(11.3, .95, 12.2, .32, .3, 0x8a4b2a); K.sign('Kitchen', 11.3, 2.5, 12.5, .6); K.spot('in_firekitchen', 9.9, 12.5, 1.8);
  K.hello = () => 'Slide down the pole, ring the alarm bell and try on the gear!';
}
// ---------- 3. a school ----------
function school(K) {
  shell(K, 0xd9d2c0, 0xf2ecd8);
  // classroom (back left)
  K.box(-9, 1, .08, 5.4, 1.5, .08, WHITE); K.box(-9, .95, .1, 5.6, .06, .14, STEEL); K.sign('Classroom', -9, 3, .3, .6); K.spot('in_board', -9, 1.7, 2);
  K.sign('Draw · Solve · Write', -9, 1.8, .24, .62);
  K.table(-13, 3.2, 1.6, .9, 0x8a6b45);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) { const x = -12 + c * 3, z = 5.6 + r * 2.6; K.table(x, z, 1.1, .7, 0xf0c987); K.chair(x, z + .95, Math.PI, [0x3f8fe0, 0xe2392f, 0x4fb043][c]); }
  K.block(-3, 4.5, .25, 1.25, 9, 0x9fb8cf);
  // music corner (back middle)
  for (let i = 0; i < 6; i++) K.box(-.9 + i * .36, .7, 1.2, .3, .06, 1.1 - i * .1, PROD[i]); K.block(0, 1.2, 2.4, .7, 1.3, 0x6b4a2b); K.sign('Music', 0, 2.6, .4, .6);
  K.station(0, 2.6, 1.6, () => 'Play the xylophone', () => { tune(['do', 're', 'mi', 'sol', 'la', 'sol', 'mi', 'do']); thing('in_music', 0); });
  K.block(3.4, 4, .25, 1.25, 8, 0x9fb8cf);
  // library (back right)
  for (const x of [6, 9.2, 12.4]) { K.block(x, .5, 2.8, 2, .8, 0x8a6b45); for (let lv = 0; lv < 3; lv++) for (let i = 0; i < 7; i++) K.box(x - 1.14 + i * .38, .28 + lv * .6, .93, .3, .46, .12, PROD[(i * 5 + lv * 3 + x | 0) % 8]); }
  K.cyl(9.5, 0, 5.2, 2.1, .03, 0x7fb2e0); for (const [x, z, c] of [[8.2, 5.6, 0xff7ab8], [10.8, 5.6, 0xffc93c], [9.5, 6.9, 0x8a6fe0]]) { K.cyl(x, 0, z, .42, .3, c); K.seat(x, z, Math.atan2(9.5 - x, 4 - z)); }
  K.sign('Library', 9.2, 3, .5, .6); K.spot('in_library', 9.4, 2.6, 2);
  // gym (front right)
  K.box(9.6, 0, 16.5, 10.2, .02, 9.6, 0xd9a55a); K.box(9.6, .02, 16.5, .12, .01, 9.6, WHITE); hoop(K, 14.85, 16.5, -1); K.box(6, 0, 20, 2.6, .12, 1.6, 0x3f8fe0); K.sign('Gym', 9.6, 3, 12, .6); K.spot('in_gym', 11.6, 16.5, 3.3);
  // cafeteria (front left)
  K.block(-14.1, 16.5, 1, .95, 6, STEEL); for (let i = 0; i < 5; i++) K.box(-14.1, .95, 14.2 + i * 1.15, .6, .08, .8, PROD[i + 1]); K.sign('Lunch', -14.1, 2.5, 16.5, .6); K.spots.push({ k: 'lunch', x: -12.6, z: 16.5, r: 2 });
  for (const z of [14.2, 18.8]) { K.table(-7.6, z, 4.6, 1); for (let i = 0; i < 3; i++) { K.chair(-9.1 + i * 1.5, z - 1.05, 0, 0x4fb043); K.chair(-9.1 + i * 1.5, z + 1.05, Math.PI, 0x4fb043); } }
  K.hello = () => 'Try duckling math at the whiteboard in the back left corner!';
}
// ---------- 4. a community center ----------
function center(K) {
  shell(K, 0xd8d3c6, 0xeee6d2);
  K.box(7, 0, 11, 13.6, .02, 21.6, 0xd9a55a); K.box(7, .02, 5.8, 3.6, .01, .1, WHITE); for (const s of [-1, 1]) K.box(7 + s * 1.8, .02, 3, .1, .01, 5.7, WHITE); hoop(K, 7, .25, 0); K.sign('Court', 7, 3.3, .4, .6); K.spot('in_court', 7, 4.5, 3.6);
  K.block(-8, 1.6, 6.4, .45, 3, 0x7a4f9a); K.box(-8, .45, .12, 6.4, 2.6, .1, 0xb03a48); K.sign('Stage', -8, 3.3, .4, .6); K.spot('in_stage', -8, 4.2, 2);
  K.block(-8, 9.4, 1.55, .76, 2.75, 0x2f8f5b); K.box(-8, .76, 9.4, 1.75, .16, .04, WHITE); K.sign('Ping-pong', -8, 2.2, 9.4, .6); K.spot('in_pingpong', -8, 11.6, 1.8);
  K.table(-8, 15.2, 3.4, 1.4, WHITE); for (let i = 0; i < 6; i++) K.box(-9.3 + i * .52, .76, 15.2 + (i % 2 ? .25 : -.25), .3, .05, .38, PROD[i]); for (const s of [-1, 1]) { K.chair(-8 + s * 1, 13.9, 0, 0xffc93c); K.chair(-8 + s * 1, 16.5, Math.PI, 0xffc93c); } K.sign('Crafts', -8, 2.2, 15.2, .6); K.spot('in_craft', -4.5, 15.2, 1.9);
  K.box(-13.9, 1, 19.5, .08, 1.3, 2.4, 0xb98a55); for (let i = 0; i < 6; i++) K.box(-13.84, 1.2 + (i % 2) * .5, 18.6 + Math.floor(i / 2) * .8, .03, .36, .5, [WHITE, 0xffe08a, 0xbfe3ff][i % 3]); K.sign('Notices', -13.6, 2.8, 19.5, .6); K.spot('in_notice', -12.4, 19.5, 1.9);
  K.hello = () => 'Shoot hoops, play ping-pong, make a craft or sing on the stage!';
}
// ---------- 5. a restaurant ----------
function cafe(K) {
  shell(K, 0xf1e3c8, 0xf7d9b0);
  for (let i = 0; i < 10; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) K.box(-9 + i * 2, 0, 1 + j * 2, 2, .012, 2, 0xe7cfa6);
  K.block(-1.5, 2.2, 11, 1.05, 1, 0x8a4b2a); K.box(-1.5, 1.05, 2.2, 11.2, .06, 1.2, WHITE); K.box(-3, 1.11, 2.2, .5, .4, .4, DARK); K.box(-1.5, 2, .08, 6, 1.2, .08, DARK); K.sign('Order here', -3, 2.75, .5, .6); K.spots.push({ k: 'treat', x: -3, z: 3.9, r: 1.8 });
  K.block(-8.6, 1.4, 1.2, 1.7, 1.2, STEEL); K.box(-8.6, 1.7, 1.4, 1.3, .3, 1.3, 0xff7ab8); K.sign('Ice cream', -8.6, 2.6, 1.4, .6); K.spot('in_icecream', -8, 3.5, 1.7);
  K.block(8.2, 1.4, 2.6, 2, 2.2, 0xb5533c); K.box(8.2, .7, 2.52, 1.3, .7, .06, 0x2a1a14); K.box(8.2, .76, 2.54, 1, .4, .04, 0xff9a2e); K.cyl(3, 1.11, 2.2, .45, .05, 0xf0c987); K.cyl(3, 1.16, 2.2, .38, .03, 0xd8342c); K.sign('Make a pizza', 4.5, 2.75, .5, .6); K.spot('in_pizza', 3.4, 3.9, 1.8);
  let turn = 0; K.block(9.4, 10.5, .9, 1.7, 1.3, 0x7a2f8f); K.box(8.94, 1, 10.5, .04, .5, 1, 0xffd23f); K.box(9.4, 1.7, 10.5, .7, .3, 1.1, 0xff7ab8); K.sign('Jukebox', 9.2, 2.6, 10.5, .6);
  K.station(8, 10.5, 1.7, () => turn % 2 ? 'Dance to the jukebox' : 'Play a song', () => { if (turn % 2 === 0) tune([['mi', 'sol', 'la', 'sol', 'mi', 'do', 're', 'mi'], ['do', 'do', 'sol', 'sol', 'la', 'la', 'sol'], ['sol', 'mi', 'mi', 're', 'do', 're', 'mi', 'sol']][(turn / 2 | 0) % 3]); thing('in_jukebox', turn++ % 2); });
  for (const [x, z] of [[-5.5, 7.8], [0, 7.8], [-5.5, 12.2], [4.5, 12.6]]) { K.solid(x, z, 1.1, 1.1); K.cyl(x, .68, z, .7, .07, 0xd8342c); K.cyl(x, 0, z, .1, .68, DARK); K.chair(x - 1.25, z, Math.PI / 2, 0x3f8fe0); K.chair(x + 1.25, z, -Math.PI / 2, 0x3f8fe0); }
  K.hello = () => 'Order at the counter, make a pizza or play the jukebox!';
}
const ROOMS = { shop: [30, 24, shop], fire: [24, 18, fire], school: [30, 22, school], center: [28, 22, center], cafe: [20, 16, cafe] };
// A soft flat shade on the floor around each solid thing, so that shelves, tables and counters stand on the floor.
function shades(K) {
  const A = new Acc(), c = new THREE.Color(0), o = .16; for (const [x0, z0, x1, z1] of K.solids) { if (x1 - x0 > K.w - 1 || z1 - z0 > K.d - 1) continue; const i = A.v(x0 - o, .045, z0 - o, 0, 1, 0, c); A.v(x0 - o, .045, z1 + o * 1.6, 0, 1, 0, c); A.v(x1 + o, .045, z1 + o * 1.6, 0, 1, 0, c); A.v(x1 + o, .045, z0 - o, 0, 1, 0, c); A.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); }
  if (A.count) K.g.add(A.mesh(new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .13, depthWrite: false })));
}
function getRoom(kind) { let K = rooms.get(kind); if (!K) { const [w, d, make] = ROOMS[kind]; K = kit(w, d); make(K); shades(K); K.g.visible = false; scene.add(K.g); rooms.set(kind, K); } return K; }

// ---------- going in and out ----------
export function initIndoor(sc, skyMesh) {
  scene = sc; sky = skyMesh; veil = document.createElement('div'); veil.style.cssText = 'position:fixed;inset:0;background:#20242c;opacity:0;pointer-events:none;transition:opacity .22s;z-index:8'; document.body.append(veil);
}
export function nearEntry() { const me = G.me; for (const e of W.entries) if (Math.abs(e.x - me.x) < 2.5 && Math.abs(e.z - me.z) < 2.5 && Math.hypot(e.x - me.x, e.z - me.z) < 2.5) return e; return null; }
const blink = f => { if (busy) return; busy = true; veil.style.opacity = 1; setTimeout(() => { try { f(); } finally { veil.style.opacity = 0; busy = false; } }, 240); };
export function goIn(e) {
  const me = G.me; if (G.in || me.veh || me.ride) return; const K = getRoom(e.kind), i = W.entries.indexOf(e), ox = BOUNDS[2] + 800 + (i % 6) * 160, oz = BOUNDS[1] + 200 + Math.floor(i / 6) * 160;
  K.g.position.set(ox, 0, oz); K.g.visible = true; if (K.reset) K.reset();
  const at = s => ({ ...s, x: s.x + ox, z: s.z + oz, n: e.n, ind: 1 });
  for (const s of K.spots) W.spots.push(at(s)); for (const s of K.seats) W.sitSpots.push(at(s));
  G.in = { kind: e.kind, name: e.n, K, ox, oz, w: K.w, d: K.d, solids: K.solids, stations: K.stations.map(at), back: e, bg: scene.background, pole: null };
  me.x = ox; me.z = oz + K.d - 3; me.y = .02; me.vy = 0; me.h = Math.PI; me.speed = 0; me.sit = null; me.fish = null; G.cam.yaw = 0; G.cam.pitch = .5;
  sky.visible = false; W.ground.visible = false; scene.background = BG; G.sfx('pop'); G.toast(`Welcome to ${e.n}! ` + K.hello());
}
export function goOut() {
  const R = G.in; if (!R) return;
  for (const list of [W.spots, W.sitSpots]) for (let i = list.length - 1; i >= 0; i--) if (list[i].ind) list.splice(i, 1);
  R.K.g.visible = false; sky.visible = true; W.ground.visible = true; scene.background = R.bg; G.in = null;
  standAtDoor(R.back);
}

// Map arrivals and exits share the outdoor landing chosen in setupPlaces.
export function standAtDoor(e, faceIn = false) {
  const me = G.me;
  me.x = e.ox; me.z = e.oz; me.y = .2; me.vy = 0; me.speed = 0; me.sit = null;
  me.h = faceIn ? e.h + Math.PI : e.h;
  G.cam.yaw = faceIn ? e.h : e.h + Math.PI;
  G.cam.pitch = .32; G.forceWorld = true; W.tuftAt = [1e9, 1e9];
}
export const enterRoom = e => blink(() => goIn(e));
// The door of a building, seen from outside: where it is, and which way it faces. null when the place in front of the door is not free.
export function doorAt(e) { const dx = e.ox - e.x, dz = e.oz - e.z, l = Math.hypot(dx, dz); if (l < .5) return null; const nx = dx / l, nz = dz / l; return { x: e.x - nx * 2, z: e.z - nz * 2, nx, nz }; }
// Two glass leaves that slide apart in front of a dark doorway. k: 0 closed, 1 open. With e null the door is put away.
let doorG = null;
export function doorOpen(e, k) {
  if (!e) { if (doorG) doorG.visible = false; return; } const d = doorAt(e); if (!d) return;
  if (!doorG) { doorG = new THREE.Group(); const hole = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.5), new THREE.MeshBasicMaterial({ color: 0x20242c })); hole.position.y = 1.25; doorG.add(hole);
    for (const s of [-1, 1]) { const leaf = new THREE.Group(), glass = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 2.3), new THREE.MeshBasicMaterial({ color: 0xa9dcea })), frame = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 2.5), new THREE.MeshBasicMaterial({ color: 0xf3f1ea })); glass.position.z = .01; leaf.add(frame, glass); leaf.position.set(s * .575, 1.25, .03); leaf.userData.s = s; doorG.add(leaf); }
    scene.add(doorG); }
  doorG.visible = true; doorG.position.set(d.x + d.nx * .12, .2, d.z + d.nz * .12); doorG.rotation.y = Math.atan2(d.nx, d.nz); const q = k * k * (3 - 2 * k); for (const leaf of doorG.children) if (leaf.userData.s) leaf.position.x = leaf.userData.s * (.575 + 1.1 * q);
}
export const leaveRoom = () => blink(goOut);
// can you stand here? (inside the walls and not in a shelf, table or counter)
export function roomFree(x, z) {
  const R = G.in, lx = x - R.ox, lz = z - R.oz, m = .4; if (lx < -R.w / 2 + m || lx > R.w / 2 - m || lz < m || lz > R.d - m) return false;
  for (const s of R.solids) if (lx > s[0] - .3 && lx < s[2] + .3 && lz > s[1] - .3 && lz < s[3] + .3) return false; return true;
}
// what the orange button does indoors, before the usual things (sitting, the lists in things.js)
export function indoorAction() {
  const R = G.in, me = G.me; let best = null, bd = 1e9;
  for (const s of R.stations) { const d = Math.hypot(s.x - me.x, s.z - me.z); if (d < s.r && d < bd) { const label = s.label(); if (label) { bd = d; best = { label, hot: true, fn: s.fn }; } } }
  if (!best && Math.hypot(me.x - R.ox, me.z - (R.oz + R.d - .9)) < 1.8) best = { label: 'Go outside', fn: leaveRoom };
  return best;
}
export function updateIndoor(dt) {
  const R = G.in, me = G.me; if (!R || !R.pole) return; const p = R.pole; p.t -= dt;      // sliding down the fire pole
  me.x = p.x; me.z = p.z; me.y = Math.max(.02, 3.3 * p.t / 1.3); me.vy = 0; me.h += dt * 7; me.speed = 0; if (p.t <= 0) { R.pole = null; G.sfx('plop'); }
}
// where you are on the map while indoors: at the building's door
export const mapAt = () => G.in ? G.in.back : G.me;
