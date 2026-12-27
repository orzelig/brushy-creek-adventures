// Mesh builder: everything static in the world (ground, roads, houses, props) is merged
// into a few big vertex-coloured meshes so tablets only have a handful of things to draw.
import * as THREE from 'three';
import { hyp } from './util.js';

const _c = new THREE.Color();
export const C = hex => new THREE.Color(hex);
// The storybook look: two flat tones of light on every surface, like cut paper.
export const RAMP = new THREE.DataTexture(new Uint8Array([138, 255]), 2, 1, THREE.RedFormat);
RAMP.minFilter = RAMP.magFilter = THREE.NearestFilter; RAMP.needsUpdate = true;
export const toon = options => new THREE.MeshToonMaterial({ gradientMap: RAMP, ...options });

export class Acc {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.idx = []; this.mt = []; this.m = 0; }   // m: surface kind for the detail shader (see world.js)
  get count() { return this.pos.length / 3; }
  v(x, y, z, nx, ny, nz, c) { this.pos.push(x, y, z); this.nor.push(nx, ny, nz); this.col.push(c.r, c.g, c.b); this.mt.push(this.m); return this.pos.length / 3 - 1; }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    // Directions, colours and the surface kind are kept as bytes: 7 bytes for each point, not 28. The world has millions of points, and tablets have little memory.
    const n = this.nor.length, nor = new Int8Array(n), col = new Uint8Array(n); for (let i = 0; i < n; i++) { nor[i] = Math.round(Math.max(-1, Math.min(1, this.nor[i])) * 127); col[i] = Math.round(Math.max(0, Math.min(1, this.col[i])) * 255); }
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3, true));
    g.setAttribute('mt', new THREE.BufferAttribute(Uint8Array.from(this.mt), 1, false));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    return g;
  }
  mesh(mat) { return new THREE.Mesh(this.geometry(), mat); }
  // The same triangles as mesh(), but in one mesh for each square of `size` metres. A map-wide layer in one mesh is drawn whole in each frame;
  // in squares, the squares behind the camera and far away are not drawn.
  tiles(mat, size) {
    const by = new Map(), { pos, nor, col, mt, idx } = this, group = new THREE.Group(), owner = new Int32Array(this.count).fill(-1), slot = new Int32Array(this.count);
    for (let i = 0; i < idx.length; i += 3) { const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, k = (Math.floor((pos[a] + pos[b] + pos[c]) / 3 / size) + 512) * 4096 + Math.floor((pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3 / size) + 512; let t = by.get(k); if (!t) by.set(k, t = { acc: new Acc(), id: by.size });
      const A = t.acc; for (let j = 0; j < 3; j++) { const v = idx[i + j]; if (owner[v] !== t.id) { owner[v] = t.id; slot[v] = A.pos.length / 3; const q = v * 3; A.pos.push(pos[q], pos[q + 1], pos[q + 2]); A.nor.push(nor[q], nor[q + 1], nor[q + 2]); A.col.push(col[q], col[q + 1], col[q + 2]); A.mt.push(mt[v]); } A.idx.push(slot[v]); } }
    for (const t of by.values()) { const m = t.acc.mesh(mat); m.geometry.computeBoundingSphere(); group.add(m); }
    return group;
  }
}

// ----- flat shapes lying on the ground -----
export function fill(acc, p, y, c) {
  let n = p.length / 2; if (p[0] === p[n * 2 - 2] && p[1] === p[n * 2 - 1]) n--; if (n < 3) return;
  const pts = []; for (let i = 0; i < n; i++) pts.push(new THREE.Vector2(p[i * 2], p[i * 2 + 1]));
  const base = acc.count; for (const q of pts) acc.v(q.x, y, q.y, 0, 1, 0, c);
  for (const t of THREE.ShapeUtils.triangulateShape(pts, [])) acc.idx.push(base + t[0], base + t[1], base + t[2]);
}
export function ribbon(acc, p, w, y, c, caps = true) {
  const n = p.length / 2; if (n < 2) return; const hw = w / 2; let prev = -1;
  for (let i = 0; i < n; i++) {
    const x = p[i * 2], z = p[i * 2 + 1], a = Math.max(0, i - 1) * 2, b = Math.min(n - 1, i + 1) * 2;
    let dx = p[b] - p[a], dz = p[b + 1] - p[a + 1]; const l = hyp(dx, dz) || 1; dx /= l; dz /= l;
    const s = acc.v(x - dz * hw, y, z + dx * hw, 0, 1, 0, c); acc.v(x + dz * hw, y, z - dx * hw, 0, 1, 0, c);
    if (prev >= 0) acc.idx.push(prev, prev + 1, s, prev + 1, s + 1, s); prev = s;
  }
  if (caps && w > 1.4) for (const i of [0, n - 1]) disc(acc, p[i * 2], y, p[i * 2 + 1], hw, c, w > 2.5 ? 10 : 8);      // round ends: two paths that meet at an angle join with no notch
}
export function disc(acc, x, y, z, r, c, seg = 16) {
  const o = acc.v(x, y, z, 0, 1, 0, c);
  for (let k = 0; k <= seg; k++) { const a = k / seg * 6.2832; acc.v(x + Math.cos(a) * r, y, z + Math.sin(a) * r, 0, 1, 0, c); if (k) acc.idx.push(o, o + k, o + k + 1); }
}
export function dashes(acc, p, y, c, on, off, w, side = 0, skip = null) {
  let carry = 0; const n = p.length / 2;
  for (let i = 0; i < n - 1; i++) {
    const x0 = p[i * 2], z0 = p[i * 2 + 1], x1 = p[i * 2 + 2], z1 = p[i * 2 + 3], L = hyp(x1 - x0, z1 - z0); if (L < .01) continue;
    const dx = (x1 - x0) / L, dz = (z1 - z0) / L, ox = -dz * side, oz = dx * side;
    let t = -carry;
    while (t < L) {
      const a = Math.max(0, t), b = Math.min(L, t + on);
      if (b > a && !(skip && (skip(x0 + dx * a, z0 + dz * a) || skip(x0 + dx * b, z0 + dz * b)))) { const s = acc.v(x0 + dx * a - dz * w + ox, y, z0 + dz * a + dx * w + oz, 0, 1, 0, c); acc.v(x0 + dx * a + dz * w + ox, y, z0 + dz * a - dx * w + oz, 0, 1, 0, c); acc.v(x0 + dx * b - dz * w + ox, y, z0 + dz * b + dx * w + oz, 0, 1, 0, c); acc.v(x0 + dx * b + dz * w + ox, y, z0 + dz * b - dx * w + oz, 0, 1, 0, c); acc.idx.push(s, s + 1, s + 2, s + 1, s + 3, s + 2); }
      t += on + off;
    }
    carry = (L + carry) % (on + off);
  }
}

// ----- solid shapes -----
// Box centred at (x, y, z), size (sx, sy, sz), turned by ry around the up axis.
const FACES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
export function box(acc, x, y, z, sx, sy, sz, ry, c) {
  const cs = Math.cos(ry), sn = Math.sin(ry), hx = sx / 2, hy = sy / 2, hz = sz / 2;
  for (const [nx, ny, nz] of FACES) {
    const ux = ny || nz ? 1 : 0, uz = nx ? 1 : 0, vy = ny ? 0 : 1, vz = ny ? 1 : 0;   // two axes spanning the face
    const s = acc.count;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const lx = (nx + ux * a) * hx, ly = (ny + vy * b) * hy, lz = (nz + uz * a + vz * b) * hz;
      acc.v(x + lx * cs + lz * sn, y + ly, z - lx * sn + lz * cs, nx * cs + nz * sn, ny, -nx * sn + nz * cs, c);
    }
    const flip = (nx + ny + nz > 0) === (nx !== 0 || nz !== 0 ? nx !== 0 : true);
    if (flip) acc.idx.push(s, s + 1, s + 2, s, s + 2, s + 3); else acc.idx.push(s, s + 2, s + 1, s, s + 3, s + 2);
  }
}
// Upright cylinder / cone (r0 at the bottom, r1 at the top).
export function cyl(acc, x, y0, z, r0, r1, h, c, seg = 8, cap = true) {
  const s = acc.count, sl = (r0 - r1) / h;
  for (let k = 0; k <= seg; k++) { const a = k / seg * 6.2832, cx = Math.cos(a), cz = Math.sin(a), l = hyp(1, sl); acc.v(x + cx * r0, y0, z + cz * r0, cx / l, sl / l, cz / l, c); acc.v(x + cx * r1, y0 + h, z + cz * r1, cx / l, sl / l, cz / l, c); }
  for (let k = 0; k < seg; k++) { const a = s + k * 2; acc.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  if (cap && r1 > 0) { const o = acc.v(x, y0 + h, z, 0, 1, 0, c); for (let k = 0; k <= seg; k++) { const a = k / seg * 6.2832; acc.v(x + Math.cos(a) * r1, y0 + h, z + Math.sin(a) * r1, 0, 1, 0, c); if (k) acc.idx.push(o, o + k + 1, o + k); } }
}
// Squashed ball (rocks, bushes, hedges).
export function blob(acc, x, y, z, rx, ry, rz, c, seg = 7) {
  const s = acc.count, rows = Math.ceil(seg / 2) + 1;
  for (let j = 0; j <= rows; j++) { const v = j / rows * Math.PI, sy = Math.cos(v), sr = Math.sin(v); for (let i = 0; i <= seg; i++) { const u = i / seg * 6.2832, nx = Math.cos(u) * sr, nz = Math.sin(u) * sr; acc.v(x + nx * rx, y + sy * ry, z + nz * rz, nx, sy, nz, c); } }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = s + j * (seg + 1) + i, b = a + seg + 1; acc.idx.push(a, a + 1, b, a + 1, b + 1, b); }
}
// Walls around a ring of [x,z] points from y0 to y1 (ring given without a closing point).
export function walls(acc, p, n, y0, y1, c, sign) {
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, ax = p[i * 2], az = p[i * 2 + 1], bx = p[j * 2], bz = p[j * 2 + 1], L = hyp(bx - ax, bz - az) || 1, nx = (bz - az) / L * sign, nz = -(bx - ax) / L * sign;
    const s = acc.v(ax, y0, az, nx, 0, nz, c); acc.v(bx, y0, bz, nx, 0, nz, c); acc.v(bx, y1, bz, nx, 0, nz, c); acc.v(ax, y1, az, nx, 0, nz, c);
    if (sign > 0) acc.idx.push(s, s + 2, s + 1, s, s + 3, s + 2); else acc.idx.push(s, s + 1, s + 2, s, s + 2, s + 3);
  }
}
// Copy a three.js ExtrudeGeometry (built in x / -z / up space) into the accumulator.
// minZ: leave out each triangle that is fully below this height. A roof is extruded with a mirror copy below the
// eaves; that copy is never seen, and on an L-shaped house it can come out through a wall.
export function appendExtrude(acc, geo, c, minZ) {
  const P = geo.attributes.position, N = geo.attributes.normal, s = acc.count;
  if (minZ !== undefined && !geo.index) { for (let i = 0; i < P.count; i += 3) { if (P.getZ(i) < minZ && P.getZ(i + 1) < minZ && P.getZ(i + 2) < minZ) continue;
      for (let k = i; k < i + 3; k++) acc.idx.push(acc.v(P.getX(k), P.getZ(k), -P.getY(k), N.getX(k), N.getZ(k), -N.getY(k), c)); } geo.dispose(); return; }
  for (let i = 0; i < P.count; i++) acc.v(P.getX(i), P.getZ(i), -P.getY(i), N.getX(i), N.getZ(i), -N.getY(i), c);
  if (geo.index) { const I = geo.index; for (let i = 0; i < I.count; i++) acc.idx.push(s + I.getX(i)); } else for (let i = 0; i < P.count; i++) acc.idx.push(s + i);
  geo.dispose();
}
export const tint = (hex, k) => _c.set(hex).multiplyScalar(k).clone();
