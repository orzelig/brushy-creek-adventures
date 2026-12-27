import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wallIndex } from '../client/js/walls.js';

// A house of 10 m by 8 m and an L-shaped shop. The grid has 2 m cells, as in the game.
const house = { p: [20, 20, 30, 20, 30, 28, 20, 28, 20, 20] };
const shop = { p: [50, 20, 70, 20, 70, 30, 60, 30, 60, 40, 50, 40, 50, 20] };
const inside = (b, x, z) => { let c = false; const p = b.p; for (let i = 0, j = p.length / 2 - 2; i < p.length / 2 - 1; j = i++) if ((p[i * 2 + 1] > z) !== (p[j * 2 + 1] > z) && x < (p[j * 2] - p[i * 2]) * (z - p[i * 2 + 1]) / (p[j * 2 + 1] - p[i * 2 + 1]) + p[i * 2]) c = !c; return c; };
const cell = (x, z) => { const cx = Math.floor(x / 2) * 2 + 1, cz = Math.floor(z / 2) * 2 + 1; return inside(house, cx, cz) || inside(shop, cx, cz) ? 1 : 0; };
const wall = wallIndex([house, shop], cell), R = .62;
const dist = (b, x, z) => { let m = 1e9; const p = b.p; for (let i = 0; i < p.length / 2 - 1; i++) { const ax = p[i * 2], az = p[i * 2 + 1], dx = p[i * 2 + 2] - ax, dz = p[i * 2 + 3] - az, k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); m = Math.min(m, Math.hypot(x - ax - dx * k, z - az - dz * k)); } return m; };

test('a body that walks at a wall from each direction stops a body radius away', () => {
  for (const b of [house, shop]) for (let a = 0; a < 6.28; a += .05) { const o = {}; let x = (b === house ? 25 : 55) + Math.cos(a) * 30, z = 26 + Math.sin(a) * 30;
    for (let i = 0; i < 700; i++) { const nx = x - Math.cos(a) * .05, nz = z - Math.sin(a) * .05; if (cell(nx, nz) === 1) break; wall(nx, nz, R, o); x = o.x; z = o.z; }
    assert.ok(dist(b, x, z) >= R - 1e-6, `angle ${a.toFixed(2)}: ${dist(b, x, z)}`); assert.ok(!inside(b, x, z)); }
});
test('a point on the wall line goes to the open side', () => { const o = wall(25, 19.995, R, {}); assert.ok(o.hit); assert.ok(Math.abs(o.z - (20 - R)) < 1e-6 && Math.abs(o.x - 25) < 1e-6); });
test('a point far from walls does not move', () => { const o = wall(25, 15, R, {}); assert.equal(o.hit, false); assert.equal(o.x, 25); assert.equal(o.z, 15); });
test('the inner corner of an L-shaped building keeps the body out of the two walls', () => { const o = wall(60.2, 30.2, R, {}); assert.ok(dist(shop, o.x, o.z) >= R - 1e-6); });
test('a point inside a building is not moved (the grid handles that)', () => { const o = wall(25, 24, R, {}); assert.equal(o.hit, false); });
