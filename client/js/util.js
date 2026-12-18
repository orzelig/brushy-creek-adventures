// Small math and geometry helpers shared by every module.
export const hyp = Math.hypot;
// "an Old Boot", "an Acorn", "a Ladybug": the little word before a find's name.
export const aOrAn = name => (/^[aeiou]/i.test(name) ? 'an ' : 'a ') + name;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// Seeded random numbers: every player's device builds exactly the same world.
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export function hash2(x, z) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }

// Point-in-polygon for flat [x0,z0,x1,z1,...] rings.
export function pip(p, x, z) {
  let c = false;
  for (let i = 0, n = p.length / 2, j = n - 1; i < n; j = i++) {
    const xi = p[i * 2], zi = p[i * 2 + 1], xj = p[j * 2], zj = p[j * 2 + 1];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}
export function bbox(p) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { if (p[i] < a) a = p[i]; if (p[i] > c) c = p[i]; if (p[i + 1] < b) b = p[i + 1]; if (p[i + 1] > d) d = p[i + 1]; } return [a, b, c, d]; }
export function centroid(p) { let x = 0, z = 0; const n = p.length / 2; for (let i = 0; i < n; i++) { x += p[i * 2]; z += p[i * 2 + 1]; } return [x / n, z / n]; }
export function area(p) { let A = 0; for (let i = 0; i < p.length / 2 - 1; i++) A += p[i * 2] * p[i * 2 + 3] - p[i * 2 + 2] * p[i * 2 + 1]; return A / 2; }

// Corner-cutting so real-map roads and shorelines look smooth instead of angular.
export function chaikin(p, closed, it = 2) {
  for (let k = 0; k < it; k++) {
    const n = p.length / 2, q = [];
    if (!closed) q.push(p[0], p[1]);
    for (let i = 0; i < n - 1; i++) { const ax = p[i * 2], az = p[i * 2 + 1], bx = p[i * 2 + 2], bz = p[i * 2 + 3]; q.push(.75 * ax + .25 * bx, .75 * az + .25 * bz, .25 * ax + .75 * bx, .25 * az + .75 * bz); }
    if (closed) q.push(q[0], q[1]); else q.push(p[n * 2 - 2], p[n * 2 - 1]);
    p = q;
  }
  return p;
}
export function pathLen(p) { let L = 0; for (let i = 0; i < p.length / 2 - 1; i++) L += hyp(p[i * 2 + 2] - p[i * 2], p[i * 2 + 3] - p[i * 2 + 1]); return L; }
// Point and direction at distance d along a polyline.
export function at(p, d, out = {}) {
  const n = p.length / 2;
  for (let i = 0; i < n - 1; i++) {
    const x0 = p[i * 2], z0 = p[i * 2 + 1], dx = p[i * 2 + 2] - x0, dz = p[i * 2 + 3] - z0, L = hyp(dx, dz);
    if (d <= L || i === n - 2) { const t = clamp(d / (L || 1), 0, 1); out.x = x0 + dx * t; out.z = z0 + dz * t; out.dx = dx / (L || 1); out.dz = dz / (L || 1); return out; }
    d -= L;
  }
  out.x = p[0]; out.z = p[1]; out.dx = 1; out.dz = 0; return out;
}
