import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../client/js/solids.js';

// A fallen log of 2.96 m by 0.6 m that lies at an angle, a stump, a rock, a tree and a bench with a back rest.
const ROT = .7, l = [];
S.box(l, 10, 10, 2.96, .6, ROT, .58); const LOG = 0;
S.round(l, 20, 10, .4, .51); const STUMP = S.N;
S.dome(l, 30, 10, 1.21, .31, .68); const ROCK = S.N * 2;
S.post(l, 40, 10, .4); const TREE = S.N * 3;
S.box(l, 50, 10, 1.7, .5, 0, .55); S.box(l, 50, 9.78, 1.7, .1, 0, 1.1, false); const BACK = S.N * 5;
const R = .33, LAWN = .1, o = {};
// Walk a body from far away to the centre of a shape, and return how close the centre of the body comes to it.
const walkAt = (cx, cz, a, y, step) => { let x = cx + Math.cos(a) * 5, z = cz + Math.sin(a) * 5; for (let i = 0; i < 400; i++) { x -= Math.cos(a) * .05; z -= Math.sin(a) * .05; for (let p = 0; p < 2; p++) for (let j = 0; j < l.length; j += S.N) if (S.pushOut(l, j, x, z, R, y, step, o)) { x += o.nx * o.d; z += o.nz * o.d; } } return [x, z]; };
const logLocal = (x, z) => { const dx = x - 10, dz = z - 10, cs = Math.cos(ROT), sn = Math.sin(ROT); return [dx * cs - dz * sn, dx * sn + dz * cs]; };

test('a kid on the grass never gets a foot into the log, from any direction', () => {
  for (let a = 0; a < 6.28; a += .05) { const [x, z] = walkAt(10, 10, a, LAWN, S.STEP), [lx, lz] = logLocal(x, z), ex = Math.max(0, Math.abs(lx) - 1.48), ez = Math.max(0, Math.abs(lz) - .3);
    assert.ok(Math.hypot(ex, ez) >= R - 1e-6, `angle ${a.toFixed(2)}: ${Math.hypot(ex, ez)}`); }
});
test('the end of the log holds the kid back as well as its side', () => { const cs = Math.cos(ROT), sn = Math.sin(ROT), ex = 10 + 1.6 * cs, ez = 10 - 1.6 * sn; assert.ok(S.pushOut(l, LOG, ex, ez, R, LAWN, S.STEP, o)); assert.ok(Math.abs(o.d - (R - .12)) < 1e-6); });
test('a kid with the feet at the top of the log is not held back, and stands on it', () => {
  assert.equal(S.pushOut(l, LOG, 10, 10, R, .58, .05, o), false); assert.equal(S.floorAt(l, 10, 10, .58, .05), .58);
  assert.equal(S.floorAt(l, 10, 10, 1.2, .05), .58, 'a jump from above lands on it'); });
test('the log is too high for a step from the grass, but a jump to its height gets on', () => { assert.equal(S.floorAt(l, 10, 10, LAWN, S.STEP), -1); assert.ok(S.pushOut(l, LOG, 10, 10, R, .4, .05, o)); assert.equal(S.pushOut(l, LOG, 10, 10, R, .54, .05, o), false); });
test('beside the log there is no floor, so a kid that walks off the end comes down', () => { const cs = Math.cos(ROT), sn = Math.sin(ROT); assert.equal(S.floorAt(l, 10 + 1.7 * cs, 10 - 1.7 * sn, .58, S.STEP), -1); });
test('a small step needs no jump', () => { const s = []; S.box(s, 0, 0, 2, 2, 0, .24); assert.equal(S.pushOut(s, 0, .5, 0, R, LAWN, S.STEP, o), false); assert.equal(S.floorAt(s, .5, 0, LAWN, S.STEP), .24); });
test('a tree and a back rest hold the kid back at any height below their top, and nobody stands on them', () => {
  assert.ok(S.pushOut(l, TREE, 40.2, 10, R, 3, S.STEP, o)); assert.equal(S.surface(l, TREE, 40, 10), -1);
  assert.ok(S.pushOut(l, BACK, 50, 9.9, R, .55, S.STEP, o), 'a kid on the seat does not walk through the back rest'); assert.ok(o.nz > .99); assert.equal(S.surface(l, BACK, 50, 9.78), -1); });
test('a kid walks up a rock: the floor goes up in small steps from the rim to the top', () => {
  let y = LAWN, x = 32; for (let i = 0; i < 80; i++) { x -= .03; if (S.pushOut(l, ROCK, x, 10, R, y, S.STEP, o)) x += o.nx * o.d; const f = S.floorAt(l, x, 10, y, S.STEP); if (f > y) y = f; }
  assert.ok(Math.abs(x - 30) < .5, `x ${x}`); assert.ok(y > .9 && y <= .99 + 1e-9, `y ${y}`); });
test('the place to stand after a climb is on the top and in from the edge', () => {
  S.topSpot(l, STUMP, 20.73, 10, 1, 0, o); assert.equal(o.y, .51); assert.ok(Math.hypot(o.x - 20, o.z - 10) <= .24 + 1e-9);
  const cs = Math.cos(ROT), sn = Math.sin(ROT); S.topSpot(l, LOG, 10 + .63 * sn, 10 + .63 * cs, sn, cs, o); const [lx, lz] = logLocal(o.x, o.z); assert.equal(o.y, .58); assert.ok(Math.abs(lz) <= .16 + 1e-9 && Math.abs(lx) < .01); });
test('for wheels, a box is a row of circles that covers its length', () => { const c = []; S.circles(l, LOG, c); assert.ok(c.length >= 9); const cs = Math.cos(ROT), sn = Math.sin(ROT);
  for (const t of [-1.48, -.7, 0, .7, 1.48]) { const px = 10 + t * cs, pz = 10 - t * sn; let hit = false; for (let i = 0; i < c.length; i += 3) if (Math.hypot(c[i] - px, c[i + 1] - pz) <= c[i + 2] + 1e-9) hit = true; assert.ok(hit, `t ${t}`); } });
