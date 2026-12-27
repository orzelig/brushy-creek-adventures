// Builds the Brushy Creek world from real OpenStreetMap data.
// Ground, roads and water are built once; houses, trees and props stream in around the player in chunks.
import { wallIndex } from './walls.js';
import * as S from './solids.js';
import * as THREE from 'three';
import { Acc, C, fill, ribbon, disc, dashes, box, cyl, blob, walls, appendExtrude, toon } from './geo.js';
import { hyp, rng, hash2, pip, bbox, centroid, area, chaikin, pathLen, at, clamp } from './util.js';
import { hoopRim, discTarget } from './sporttargets.js';
import { STREETS, addHomePool, setupStreets, drawHomeProp } from './streets.js';
import { addSchool, setupSchool, drawSchoolProp } from './school.js';
import { KIND, setupPlaces, landmark, drawPlaceProp, boardMesh } from './places.js';
import { createMeadow } from './meadow.js';
import { createMonarchs } from './monarchs.js';
import { createSkyBirds } from './skybirds.js';
import { leafBall, needleCone, toned, createNearFoliage } from './foliage.js';

export const CH = 256;                                   // chunk size in metres
export const BOUNDS = [-1700, -2500, 5700, 2200];        // playable area (x0, z0, x1, z1)
const GX = BOUNDS[0] - 120, GZ = BOUNDS[1] - 120, CS = 2;
const GW = Math.ceil((BOUNDS[2] - BOUNDS[0] + 240) / CS), GH = Math.ceil((BOUNDS[3] - BOUNDS[1] + 240) / CS);
// Occupancy grid codes: 0 open ground, 1 building, 2 water, 3 road or path, 5 pier/dock over water
const grid = new Uint8Array(GW * GH);
const gi = (x, z) => { const i = Math.floor((x - GX) / CS), j = Math.floor((z - GZ) / CS); return i < 0 || j < 0 || i >= GW || j >= GH ? -1 : j * GW + i; };
export const cell = (x, z) => { const k = gi(x, z); return k < 0 ? 1 : grid[k]; };
// A polygon into the grid: one pass per row of cells. The result is the same as a point-in-polygon test at each cell centre.
const _xs = [];
function rasterPoly(p, code, only = -1) {
  const [a, b, c, d] = bbox(p), n = p.length / 2, x0 = Math.floor(a / CS) * CS + 1;
  for (let z = Math.floor(b / CS) * CS + 1; z <= d; z += CS) {
    _xs.length = 0;
    for (let i = 0, j = n - 1; i < n; j = i++) { const xi = p[i * 2], zi = p[i * 2 + 1], xj = p[j * 2], zj = p[j * 2 + 1]; if ((zi > z) !== (zj > z)) _xs.push((xj - xi) * (z - zi) / (zj - zi) + xi); }
    if (_xs.length < 2) continue;
    _xs.sort((u, v) => u - v);
    for (let q = 0; q + 1 < _xs.length; q += 2) { const lo = _xs[q], hi = _xs[q + 1];
      for (let x = x0 + Math.max(0, Math.ceil((lo - x0) / CS)) * CS; x < hi && x <= c; x += CS) { if (x < lo) continue; const k = gi(x, z); if (k >= 0 && (only < 0 || grid[k] === only)) grid[k] = code; } }
  }
}
function rasterLine(p, w, code, force = false) { const r = Math.max(1, w / 2); for (let i = 0; i < p.length / 2 - 1; i++) { const x0 = p[i * 2], z0 = p[i * 2 + 1], x1 = p[i * 2 + 2], z1 = p[i * 2 + 3], L = hyp(x1 - x0, z1 - z0), st = Math.max(1, Math.ceil(L / 1.5)); for (let s = 0; s <= st; s++) { const x = x0 + (x1 - x0) * s / st, z = z0 + (z1 - z0) * s / st; for (let dz = -r; dz <= r; dz += CS) for (let dx = -r; dx <= r; dx += CS) { const k = gi(x + dx, z + dz); if (k >= 0 && (force || !grid[k])) grid[k] = code; } } } }
const ckey = (x, z) => Math.floor(x / CH) + ',' + Math.floor(z / CH);
const inBounds = (x, z) => x > BOUNDS[0] && x < BOUNDS[2] && z > BOUNDS[1] && z < BOUNDS[3];

// Surface detail is painted by the shader, so walls get boards or bricks, roofs get shingles and roads get grain
// without any texture files. Acc.m picks the kind: 1 siding, 2 brick, 3 shingles, 5 asphalt, 6 concrete, 7 plaster.
const HASH = 'float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat n21(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }\n';
const VARY = 'varying float vMt; varying vec3 vWP; varying vec3 vWN;\n';
const vert = s => { s.vertexShader = 'attribute float mt;\n' + VARY + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWP = (modelMatrix * vec4(position, 1.0)).xyz; vMt = mt; vWN = normal;'); };
const detail = s => {
  vert(s);
  s.fragmentShader = VARY + HASH + s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;').replace('#include <color_fragment>', `#include <color_fragment>
    { float m = floor(vMt + .5), y = vWP.y; vec3 wn = normalize(vWN); float u = vWP.x * wn.z - vWP.z * wn.x;
      float near = 1.0 - smoothstep(40.0, 110.0, length(vWP - cameraPosition)); vec3 c = diffuseColor.rgb;
      if (m == 1.0) { c *= mix(1.0, mix(.8, 1.0, step(.14, fract(y / .36))), near); }
      else if (m == 2.0) { float row = floor(y / .21), uu = u / .54 + mod(row, 2.0) * .5; float mortar = max(step(fract(uu), .07), step(fract(y / .21), .15));
        c = mix(c, mix(c * (.86 + .26 * h21(vec2(floor(uu), row))), c * 1.1 + .05, mortar * .75), near); c *= mix(.78, 1.0, smoothstep(0.0, 1.5, y)); }
      else if (m == 3.0) { float row = floor(y / .19), uu = (vWP.x + vWP.z * .8) / .5 + mod(row, 2.0) * .5;
        float fu = abs(fract(uu) - .5) * 2.0, lip = step(fract(y / .19), .16 + .5 * fu * fu * fu);
        c = mix(c, c * (.96 + .07 * floor(h21(vec2(floor(uu), row)) * 3.0) / 2.0) * mix(1.02, .87, lip), near * step(wn.y, .97)); }
      else if (m == 8.0) { vec2 hn = normalize(wn.xz + vec2(1e-4)); float us = vWP.x * hn.y - vWP.z * hn.x; c *= mix(1.0, mix(.82, 1.05, smoothstep(0.0, .14, fract(us / .75))), near * step(wn.y, .97)); c *= .93 + .1 * n21(vWP.xz * .15); }   // metal roof with standing seams
      else if (m == 7.0) { c *= mix(.8, 1.0, smoothstep(0.0, 1.6, y)); c *= 1.0 + (h21(floor(vWP.xz * 4.0) + floor(y * 4.0)) - .5) * .06 * near; }
      if (c.r > .2 && c.b > .8 && c.g > .5 && c.r < .4 && abs(wn.y) < .5) { float g = fract((y * 1.2 + u * .7) * .3);          // window glass: sky at the top, a streak of shine
        c = mix(c * .62, c * 1.08, smoothstep(0.0, 1.0, fract(y * .3 + .15))); c += smoothstep(.40, .46, g) * smoothstep(.6, .54, g) * .2 * near; }
      diffuseColor.rgb = c; }`);
};
const lawn = s => {
  vert(s);
  s.fragmentShader = VARY + HASH + s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;').replace('#include <color_fragment>', `#include <color_fragment>
    float gk = smoothstep(0.02, 0.10, diffuseColor.g - max(diffuseColor.r, diffuseColor.b));
    float near = 1.0 - smoothstep(40.0, 110.0, length(vWP - cameraPosition)), m = floor(vMt + .5);
    // Large painted areas of lighter and darker grass, so that a lawn is not one flat green.
    if (gk > 0.0) { vec2 lp = vWP.xz / 19.0, li = floor(lp), lf = fract(lp); lf = lf * lf * (3.0 - 2.0 * lf); vec2 mp = vWP.xz / 6.7 + 31.0, mi = floor(mp), mf = fract(mp); mf = mf * mf * (3.0 - 2.0 * mf);
      float ln = mix(mix(h21(li), h21(li + vec2(1.0, 0.0)), lf.x), mix(h21(li + vec2(0.0, 1.0)), h21(li + vec2(1.0, 1.0)), lf.x), lf.y) + .45 * mix(mix(h21(mi), h21(mi + vec2(1.0, 0.0)), mf.x), mix(h21(mi + vec2(0.0, 1.0)), h21(mi + vec2(1.0, 1.0)), mf.x), mf.y);
      float lite = smoothstep(.86, .9, ln), dark = 1.0 - smoothstep(.52, .56, ln); diffuseColor.rgb *= 1.0 + gk * (lite * .085 - dark * .07); diffuseColor.r += gk * lite * .022; }
    // Short painted grass strokes, one in most cells, in a darker or a lighter tone of the same green.
    if (gk > 0.0 && near > 0.0) { vec2 gp = vWP.xz / 1.9, gc = floor(gp); float gh = h21(gc), clump = h21(floor(vWP.xz / 7.5) + 3.0), ga = (h21(gc + 21.0) - .5) * 1.5;
      // A tuft of three pointed blades, painted on the ground in a darker green. Tufts stand in groups; between the groups the lawn is calm.
      if (gh < (clump < .24 ? .8 : .03)) { vec2 gq = (fract(gp) - vec2(.3 + .4 * h21(gc + 7.0), .25 + .3 * h21(gc + 13.0))) * 1.9; gq = vec2(gq.x * cos(ga) - gq.y * sin(ga), gq.x * sin(ga) + gq.y * cos(ga)); float gs = 0.0;
        for (int b = -1; b <= 1; b++) { float fb = float(b), len = .8 - abs(fb) * .2 + gh * .2, t = gq.y / len, x = gq.x - fb * (.07 + t * .2);
          gs = max(gs, step(0.0, t) * step(t, 1.0) * (1.0 - smoothstep(.55, 1.0, abs(x) / (.1 * (1.0 - t) + .008)))); }
        diffuseColor.rgb *= 1.0 - gk * near * gs * (.1 + .04 * gh); } }
    // Roads, paths and paving stay one flat colour, as in a picture book. Only the paving joints are drawn.
    if (m == 9.0) { vec2 tc = floor(vWP.xz * 1.6), tf = fract(vWP.xz * 1.6) - .5; float th = h21(tc); diffuseColor.rgb *= 1.0 + step(th, .22) * (1.0 - smoothstep(.1, .16, length(tf * vec2(1.0, 1.8) + (vec2(h21(tc + 3.0), h21(tc + 9.0)) - .5) * .5))) * (th < .11 ? .1 : -.1) * near; }
    if (m == 6.0) { vec2 g = fract(vWP.xz / 1.7); diffuseColor.rgb *= 1.0 - max(step(g.x, .03), step(g.y, .03)) * .09 * near; }`);
};
// ----- things that grow and swim at the shore, in flat picture-book shapes -----
const UP = [0, 1, 0];
const tri = (acc, a, b, c, col) => { const i = acc.v(...a, ...UP, col); acc.v(...b, ...UP, col); acc.v(...c, ...UP, col); acc.idx.push(i, i + 1, i + 2); };
// One layer of leaves: a low cone with a rim of points.
function leafTier(acc, x, y, z, r, h, col, teeth, turn) {
  const o = acc.v(x, y + h, z, ...UP, col), n = teeth * 2;
  for (let k = 0; k <= n; k++) { const a = turn + k / n * 6.2832, q = k % 2 ? r : r * .74; acc.v(x + Math.cos(a) * q, y - (k % 2 ? .12 * r : 0), z + Math.sin(a) * q, ...UP, col); if (k) acc.idx.push(o, o + k + 1, o + k); }
}
const BUSH = [C(0x3f7a38), C(0x4b8a3e), C(0x5a9a46), C(0x6aa84f)], BERRY = C(0xd9455a);
// One round cluster of leaves: three skirts with pointed hems, each in one flat green, light at the top.
function skirt(acc, x, z, r0, y0, r1, y1, r2, y2, teeth, turn, col, R) {
  const step = 6.2832 / teeth, P = (a, r, y) => [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
  for (let i = 0; i < teeth; i++) { const a = turn + i * step, b = a + step, m = a + step * (.3 + R() * .4), k = .7 + R() * .5;
    if (r0 > 0) { tri(acc, P(a, r0, y0), P(b, r0, y0), P(a, r1, y1), col); tri(acc, P(b, r0, y0), P(b, r1, y1), P(a, r1, y1), col); } else tri(acc, P(a, 0, y0), P(b, r1, y1), P(a, r1, y1), col);
    tri(acc, P(a, r1, y1), P(b, r1, y1), P(m, r1 + (r2 - r1) * k, y1 + (y2 - y1) * k), col); }
}
function leafDome(acc, x, y, z, r, t, R) {
  skirt(acc, x, z, r * .74, y + r * .52, r * .94, y + r * .2, r * 1.3, y - r * .16, 8, R() * 6, BUSH[t], R);
  skirt(acc, x, z, r * .4, y + r * .86, r * .74, y + r * .54, r * 1.08, y + r * .22, 7, R() * 6, BUSH[t + 1], R);
  skirt(acc, x, z, 0, y + r * 1.02, r * .42, y + r * .84, r * .74, y + r * .6, 6, R() * 6, BUSH[t + 2], R);
}
function berryBush(acc, x, z, s, R, sol) {
  let reach = 0;
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + R(), d = i ? (.6 + R() * .5) * s : 0, cx = x + Math.cos(a) * d, cz = z + Math.sin(a) * d, r = (.8 + R() * .3) * s, y = (i ? .25 : .6) * s + R() * .2, t = i % 2;
    leafDome(acc, cx, y, cz, r, t, R); reach = Math.max(reach, d + r * .92);
    for (let k = 0; k < 5; k++) { const b = R() * 6.28, q = .25 + R() * .7, h = Math.sqrt(Math.max(0, 1 - q * q * .8)); blob(acc, cx + Math.cos(b) * q * r, y + r * (h + .03), cz + Math.sin(b) * q * r, .09, .09, .09, BERRY, 5); } }
  if (sol) S.post(sol, x, z, reach, 1.9 * s);      // solid as far as its leaves go, so a kid does not walk into the bush
}
const REED = [C(0x4f8f3a), C(0x3f7f35), C(0x5c9c42)], STALK = C(0xb98a5a), HEAD = C(0x7a4a26);
function cattails(acc, x, z, R) {
  for (let k = 0; k < 7; k++) { const a = R() * 6.28, d = R() * .7, bx = x + Math.cos(a) * d, bz = z + Math.sin(a) * d, h = .8 + R() * .9, w = .05 + R() * .03, l = (R() - .5) * .3, c = REED[k % 3];
    tri(acc, [bx - w, .1, bz], [bx + w, .1, bz], [bx + l, h, bz + l * .5], c); tri(acc, [bx, .1, bz - w], [bx, .1, bz + w], [bx + l, h, bz + l * .5], c); }
  for (let k = 0; k < 2; k++) { const bx = x + (R() - .5) * .9, bz = z + (R() - .5) * .9, h = 1.3 + R() * .6; cyl(acc, bx, .1, bz, .018, .018, h, STALK, 4, false); cyl(acc, bx, h + .02, bz, .06, .06, .34, HEAD, 6); cyl(acc, bx, h + .36, bz, .014, .005, .14, STALK, 4, false); }
}
// A lying log: bark round the side, pale rings at the two ends.
const BARK = C(0x8a6238), WOOD = C(0xd9a65e), RING = C(0xc08c4a);
function logX(acc, x, y, z, r, len, ang = 0) {
  const ca = Math.cos(ang), sa = Math.sin(ang), n = 8, at = (u, k, q = r) => { const a = k / n * 6.2832, v = Math.cos(a) * q; return [x + ca * u - sa * v, y + Math.sin(a) * q, z + sa * u + ca * v]; };
  for (let k = 0; k < n; k++) { tri(acc, at(-len / 2, k), at(len / 2, k), at(len / 2, k + 1), BARK); tri(acc, at(-len / 2, k), at(len / 2, k + 1), at(-len / 2, k + 1), BARK); }
  for (const e of [-1, 1]) for (let k = 0; k < n; k++) { const u = e * len / 2, w = u + e * .004; tri(acc, at(u, 0, 0), at(u, k), at(u, k + 1), WOOD); tri(acc, at(w, 0, 0), at(w, k, r * .45), at(w, k + 1, r * .45), RING); }
}
// A day camp at the lake, as families set it up in a Texas park: a dome tent, a picnic table below a shade canopy,
// a park grill, a steel fire ring with stump seats, fishing rods on a rack, and prickly pear on limestone.
function camp(acc, x, z, R) {
  const col = h => C(h), wob = a => 1 + .1 * Math.sin(a * 2 + 1) + .07 * Math.sin(a * 3), pt = (a, q) => [x + Math.cos(a) * q * wob(a), z + Math.sin(a) * q * .82 * wob(a)];
  const DIRT = 0xa27a48, SHADE = col(0x8a6740), quad = (a, b, c, d, k) => { tri(acc, a, b, c, k); tri(acc, a, c, d, k); };
  // The ground of the camp: worn grass, then dry grass, then dirt. Each layer has its own ragged outline, so the camp has no hard round edge.
  for (const [q, y, c, rag, ph] of [[6.5, .132, col(0x6aa64c), .09, 0], [5.9, .138, col(0x93a852), .08, 1.7], [5.25, .145, col(DIRT), .06, 3.1]]) for (let k = 0; k < 56; k++) {
    const A = i => i / 56 * 6.2832, G = i => q * (1 + rag * Math.sin(A(i) * 7 + ph) + rag * .7 * Math.sin(A(i) * 13 + ph * 2)), p = pt(A(k), G(k)), n = pt(A(k + 1), G(k + 1)); tri(acc, [x, y, z], [n[0], y, n[1]], [p[0], y, p[1]], c); }
  for (let k = 0; k < 30; k++) { const a = R() * 6.28, p = pt(a, R() * 4.8); disc(acc, p[0], .15, p[1], .04 + R() * .05, col(k % 2 ? 0xb48f5c : 0x8c6539), 6); }
  const shade = (sx, sz, r) => disc(acc, sx + .25, .152, sz + .2, r, SHADE, 14);
  // dome tent: bands of teal from a light top to a dark hem, and a dark door
  { const tx = x - 3.5, tz = z - 2.5, r = 1.7, n = 10, tone = [0x2f8f96, 0x3fa7ad, 0x62c0c2], P = (k, v) => { const a = k / n * 6.2832, q = Math.cos(v) * r; return [tx + Math.cos(a) * q, .12 + Math.sin(v) * r * .82, tz + Math.sin(a) * q]; };
    shade(tx, tz, 2);
    for (let k = 0; k < n; k++) for (let b = 0; b < 3; b++) { const v0 = b * .5, v1 = b === 2 ? 1.5708 : v0 + .5; quad(P(k, v0), P(k + 1, v0), P(k + 1, v1), P(k, v1), col(tone[b] + (k % 2 ? 0 : 0x060606))); }
    const d = (u, v) => { const a = .9 + u * .36, q = Math.cos(v) * r + .02; return [tx + Math.cos(a) * q, .12 + Math.sin(v) * r * .82, tz + Math.sin(a) * q]; };
    tri(acc, d(-1, 0), d(1, 0), d(0, .95), col(0x1f5f66)); cyl(acc, tx, .12 + r * .82, tz, .05, .05, .12, col(0xf2c14e), 5); }
  // shade canopy on four posts, with a picnic table below it
  { const px = x + 1.4, pz = z + 2.2, h = 2.3, w = 1.7; quad([px - 1.6, .152, pz - 1.5], [px + 2, .152, pz - 1.5], [px + 2, .152, pz + 2.1], [px - 1.6, .152, pz + 2.1], SHADE);
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) cyl(acc, px + u * w, .1, pz + v * w, .045, .045, h, col(0xd8dcdf), 5, false);
    const top = [px, h + .75, pz], cn = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [px + u * (w + .15), h, pz + v * (w + .15)]);
    for (let k = 0; k < 4; k++) { const a = cn[k], b = cn[(k + 1) % 4], m = [(a[0] + b[0]) / 2, h, (a[2] + b[2]) / 2]; tri(acc, top, a, m, col(k % 2 ? 0xf08a3c : 0xf7f3ea)); tri(acc, top, m, b, col(k % 2 ? 0xf7f3ea : 0xf08a3c));
      quad(a, b, [b[0], h - .2, b[2]], [a[0], h - .2, a[2]], col(0xd9742c)); }
    box(acc, px, .78, pz, 1.9, .07, .8, 0, col(0xb9824a)); for (const v of [-.62, .62]) box(acc, px, .46, pz + v, 1.9, .06, .28, 0, col(0xa87440)); for (const u of [-.7, .7]) { box(acc, px + u, .4, pz, .09, .76, 1.5, 0, col(0x8a5f36)); }
    for (const u of [-.25, .1, .45]) { tri(acc, [px + u - .16, .82, pz - .1], [px + u + .16, .82, pz - .1], [px + u, .82, pz + .16], col(0xe2535a)); tri(acc, [px + u - .19, .818, pz - .13], [px + u + .19, .818, pz - .13], [px + u, .818, pz + .2], col(0x4f9a46)); }
    cyl(acc, px - .62, .82, pz + .1, .09, .09, .26, col(0xf6d23f), 8); cyl(acc, px - .62, 1.08, pz + .1, .095, .095, .04, col(0xffffff), 8); }
  // park grill on a post
  { const gx = x - .9, gz = z - 3.6; shade(gx, gz, .5); cyl(acc, gx, .1, gz, .05, .05, .85, col(0x3d4247), 5, false); box(acc, gx, 1.05, gz, .7, .3, .5, .4, col(0x2f3438)); box(acc, gx, 1.21, gz, .64, .02, .44, .4, col(0x8e9499)); }
  // cooler
  { const cx = x - .9, cz = z - .9; shade(cx, cz, .6); box(acc, cx, .36, cz, .9, .44, .55, .3, col(0xf08a3c)); box(acc, cx, .66, cz, .96, .16, .6, .3, col(0xf7f3ea)); }
  // steel fire ring, firewood, and three stump seats (the flame is a separate moving shape)
  { const fx = x + 3.4, fz = z - 1.6; disc(acc, fx, .152, fz, .78, col(0x5c4a3a), 14); cyl(acc, fx, .12, fz, .8, .8, .26, col(0x4a4f55), 14, false); cyl(acc, fx, .12, fz, .7, .7, .26, col(0x33373c), 14, false);
    logX(acc, fx, .26, fz, .1, .95, .5); logX(acc, fx, .3, fz, .1, .95, 2.2);
    for (const a of [.4, 2.3, 4.4]) { const sx = fx + Math.cos(a) * 1.7, sz = fz + Math.sin(a) * 1.7; shade(sx, sz, .42); cyl(acc, sx, .1, sz, .3, .28, .42, BARK, 9, false); disc(acc, sx, .52, sz, .28, WOOD, 9); disc(acc, sx, .524, sz, .14, RING, 8); } }
  // fishing rods on a rack, a tackle box, and a bucket
  { const rx = x + 4.6, rz = z + 1.7; for (const u of [-.6, .6]) cyl(acc, rx + u, .1, rz, .04, .04, 1.05, BARK, 5); box(acc, rx, 1.1, rz, 1.4, .06, .06, 0, BARK);
    for (const [u, c] of [[-.4, 0x2f6fb0], [0, 0xd9453a], [.4, 0x3f9a4c]]) { quad([rx + u - .02, .12, rz + .5], [rx + u + .02, .12, rz + .5], [rx + u + .008, 2.5, rz - .12], [rx + u - .008, 2.5, rz - .12], col(0x3a3a3a)); cyl(acc, rx + u, .3, rz + .44, .05, .05, .09, col(c), 6); }
    box(acc, rx - .9, .28, rz + .7, .5, .28, .3, .5, col(0x3f9a4c)); box(acc, rx - .9, .44, rz + .7, .52, .05, .32, .5, col(0x2f7a3c)); cyl(acc, rx + 1, .12, rz + .6, .17, .21, .34, col(0x4f8fd0), 9, false); disc(acc, rx + 1, .4, rz + .6, .19, col(0x7fc4e6), 9); }
  // limestone and prickly pear
  for (const [rx, rz, q] of [[-5.9, 1.4, .5], [-5.3, 2.1, .32], [5.9, -3, .36], [-1.6, 4.9, .3]]) blob(acc, x + rx, .14, z + rz, q * 1.3, q * .6, q, col(0xd9d2bf), 6);
  for (const [cx, cz] of [[-6.1, 2.6], [6.3, -2.2]]) for (const [u, v, w, q] of [[0, .32, 0, .3], [.26, .62, .05, .24], [-.24, .6, -.04, .22], [.1, .95, .02, .18]]) { const X = x + cx + u, Z = z + cz + w;
    for (let k = 0; k < 10; k++) { const a = k / 10 * 6.2832, b = (k + 1) / 10 * 6.2832; tri(acc, [X, .12 + v, Z], [X + Math.cos(a) * q * .8, .12 + v + Math.sin(a) * q, Z], [X + Math.cos(b) * q * .8, .12 + v + Math.sin(b) * q, Z], col(v > .5 ? 0x6fae5a : 0x5a9a4e)); }
    blob(acc, X, .12 + v + q, Z, .055, .07, .055, col(0xd9457a), 4); }
}
const PAD = C(0x5fae4a), PETAL = C(0xffffff), PETAL2 = C(0xdfe6ea), YOLK = C(0xf6cf3f), FISH = C(0x4b9cba);
function lily(acc, x, z, R) {
  const y = .168, t = R() * 6; disc(acc, x, y, z, .5, PAD, 12);
  if (R() < .6) { for (let k = 0; k < 8; k++) { const a = t + k / 8 * 6.2832, q = k % 2 ? .3 : .38, ca = Math.cos(a), sa = Math.sin(a); tri(acc, [x - sa * .09, y + .03, z + ca * .09], [x + ca * q, y + (k % 2 ? .16 : .08), z + sa * q], [x + sa * .09, y + .03, z - ca * .09], k % 2 ? PETAL : PETAL2); } blob(acc, x, y + .08, z, .08, .06, .08, YOLK, 5); }
  else disc(acc, x + .7, y, z + .3, .32, PAD, 10);
}
// The dark shape of a fish below the surface.
function fishShade(acc, x, z, a, s) {
  const ca = Math.cos(a), sa = Math.sin(a), y = .163, p = (u, v) => [x + (ca * u - sa * v) * s, y, z + (sa * u + ca * v) * s];
  const o = acc.count, pts = [[.75, 0], [.45, .15], [0, .19], [-.5, .09], [-.72, .2], [-.66, 0], [-.72, -.2], [-.5, -.09], [0, -.19], [.45, -.15]];
  acc.v(...p(0, 0), ...UP, FISH); for (const q of pts) acc.v(...p(...q), ...UP, FISH); for (let k = 1; k <= pts.length; k++) acc.idx.push(o, o + (k % pts.length) + 1, o + k);
}
const plainMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
const solidMat = toon({ vertexColors: true, side: THREE.DoubleSide }); solidMat.onBeforeCompile = detail;
let updateMeadow;
const flatMat = toon({ vertexColors: true, side: THREE.DoubleSide }); flatMat.onBeforeCompile = lawn;

const K = { park: C(0x64a54c), grass: C(0x5fa04a), golf: C(0x82c958), green: C(0x9bd966), fairway: C(0x79c251), wood: C(0x4c9440), sand: C(0xf0dfa6), foam: C(0xffffff), curb: C(0xdcd8cc), road: C(0x636a75), service: C(0x7a808a), trail: C(0xb38850), concrete: C(0xe4e0d4), lot: C(0x727983), yellow: C(0xffd84a), white: C(0xffffff), chip: C(0xd9a86a), pool: C(0x4fd6e8), plank: C(0xa9804f), plank2: C(0x9e7546), post: C(0x8f6a3e), bank: C(0xb0854e), bank2: C(0x8c6539), edge: C(0x4a8f3e) };
const SW = { river: 11, stream: 4.5, canal: 5, drain: 2 };
const RW = { primary: 15, primary_link: 7, secondary: 12, secondary_link: 6, tertiary: 9.5, tertiary_link: 6, residential: 7.5, living_street: 6, service: 4.5, cycleway: 3, footway: 2, pedestrian: 4, path: 1.8, track: 3, steps: 2, unclassified: 7.5 };
export const isPath = k => /footway|path|cycleway|track|steps|pedestrian/.test(k);
const SPORT = { tennis: 0x3f8fd6, basketball: 0xd9824a, soccer: 0x6cc24a, baseball: 0xe0c48a, softball: 0xe0c48a, american_football: 0x5fb845, beachvolleyball: 0xf3e2a9, volleyball: 0xf3e2a9, athletics: 0xc8553d, skateboard: 0xbfc4cc, pickleball: 0x4a9ad0 };
const WALLS = [0xf6e6c4, 0xecd0a8, 0xe3e3e0, 0xf4bfa8, 0xc3daea, 0xe7b65c, 0xcfe0bd, 0x9fc3b4, 0xd49a76, 0xd98a7a, 0xe8c9b0, 0xa9bfd9];
const ROOFS = [0x9a4f3c, 0x5d6c80, 0x7a6352, 0x3b7f8c, 0x5a5a66, 0xc4603f, 0x8a5a76, 0x66804e];
const SHUTTERS = [0xd8643f, 0x4f7fa8, 0x3f7f5a, 0x6b4a3a, 0x44506a, 0x9a4f3c];
const DOORS = [0xd9534f, 0x3f7fbf, 0x4a9a5c, 0x8a5a3a, 0xf0a030, 0x7a5ac0, 0x2f6f6a];
const CARS = [0xff5a4f, 0x3fa7f0, 0xffc93c, 0x5ac46a, 0xf4f4f4, 0xff8ad0, 0x8a6fe0, 0x3fd0c0, 0x5a6270];
const BARKC = 0x8a6238, BIRCH = [0x86b24c, 0x94bb55, 0xc9a640];
const GREENS = [0x3f9a3c, 0x4ba643, 0x338b3a, 0x5aae46, 0x3f9a4c], DARKS = [0x277a40, 0x216c39, 0x2f8446];

export const W = { cell, BOUNDS, CH, grid: { GX, GZ, GW, GH, CS }, props: new Map(), sitSpots: [], spots: [], courts: [], zones: [], covers: [], doors: new Map(), solids: new Map(), crowns: new Map(), leafT: { value: 0 }, seeds: { wheels: [], carts: [], kayaks: [], balls: [], boards: [], trolleys: [], cars: [], cabs: [] }, quality: { radius: 2, tufts: 2500, shadows: true } };
const addProp = (o) => { const k = ckey(o.x, o.z); let a = W.props.get(k); if (!a) W.props.set(k, a = []); a.push(o); };

export async function initWorld(scene, progress = () => {}) {
  progress('Loading the map…');
  const M = W.M = await (await fetch('data/map.json')).json();
  // Real heights of buildings and real trees, measured from the public lidar survey (tools/build_lidar.py).
  const real = await fetch('data/real.json' + new URL(import.meta.url).search).then(r => r.ok ? r.json() : null).catch(() => null);
  W.realTrees = new Map();
  if (real) { M.buildings.forEach((b, i) => { b.eave = real.heights[i * 2]; b.ridge = real.heights[i * 2 + 1]; });
    for (let i = 0; i < real.trees.length; i += 3) { const k = ckey(real.trees[i], real.trees[i + 1]); let a = W.realTrees.get(k); if (!a) W.realTrees.set(k, a = []); a.push(real.trees[i], real.trees[i + 1], real.trees[i + 2]); }
    for (const [k, a] of W.realTrees) W.realTrees.set(k, new Int16Array(a)); real.trees = real.heights = null; }      // compact lists, and the source lists are released
  for (const k of ['roads', 'buildings', 'water', 'streams', 'parks', 'woods', 'grass', 'pitches', 'playgrounds', 'parking', 'pools', 'golf', 'sand', 'shelters', 'piers', 'labels', 'grounds', 'markers']) M[k] = M[k] || [];
  addHomePool(M); addSchool(M);
  for (const k of ['trees', 'benches', 'bins', 'stops', 'discgolf', 'picnic', 'fitness']) M[k] = M[k] || [];
  await tick();

  // Junctions of streets (before smoothing moves the points): the painted lines stop there.
  const JB = 48, junc = new Map(); { const deg = new Map();
    for (const r of M.roads) { if (isPath(r.k) || r.k === 'service' || !RW[r.k]) continue; const n = r.p.length / 2; for (let i = 0; i < n; i++) { const k = r.p[i * 2] + ',' + r.p[i * 2 + 1]; let o = deg.get(k); if (!o) deg.set(k, o = { x: r.p[i * 2], z: r.p[i * 2 + 1], d: 0, w: 0 }); o.d += i === 0 || i === n - 1 ? 1 : 2; o.w = Math.max(o.w, r.l ? Math.min(22, r.l * 3.5) : RW[r.k]); } }
    for (const o of deg.values()) if (o.d >= 3) { const k = Math.floor(o.x / JB) + ',' + Math.floor(o.z / JB); let l = junc.get(k); if (!l) junc.set(k, l = []); l.push(o.x, o.z, o.w / 2 + 2.5); } }
  const atJunction = (x, z) => { const bx = Math.floor(x / JB), bz = Math.floor(z / JB); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = junc.get((bx + i) + ',' + (bz + j)); if (l) for (let q = 0; q < l.length; q += 3) if (hyp(x - l[q], z - l[q + 1]) < l[q + 2]) return true; } return false; };
  // --- street-name signs: find where two differently named streets meet (before smoothing moves the points)
  { const nodes = new Map();
    for (const r of M.roads) { if (!r.n || isPath(r.k) || r.k === 'service') continue; for (let i = 0; i < r.p.length; i += 2) { const k = r.p[i] + ',' + r.p[i + 1]; let o = nodes.get(k); if (!o) nodes.set(k, o = { x: r.p[i], z: r.p[i + 1], names: [], dirs: [], w: 0 }); if (!o.names.includes(r.n)) { o.names.push(r.n); const j = i + 2 < r.p.length ? i : i - 2; o.dirs.push(Math.atan2(r.p[j + 3] - r.p[j + 1], r.p[j + 2] - r.p[j])); } o.w = Math.max(o.w, RW[r.k] || 7); } }
    for (const o of nodes.values()) if (o.names.length >= 2 && inBounds(o.x, o.z)) { const a = (o.dirs[0] + o.dirs[1]) / 2 + Math.PI / 4, d = o.w / 2 + 2.6; addProp({ t: 'sign', cx: o.x, cz: o.z, x: o.x + Math.cos(a) * d, z: o.z + Math.sin(a) * d, names: o.names.slice(0, 2), dirs: o.dirs.slice(0, 2) }); } }

  for (const r of M.roads) { r.w = (!isPath(r.k) && r.l ? Math.min(22, r.l * 3.5) : RW[r.k]) || 0; r.p = chaikin(r.p, false, isPath(r.k) || r.k === 'service' ? 1 : 2); }
  for (const s of M.streams) s.p = chaikin(s.p, false); for (const w of M.water) w.p = chaikin(w.p, true);

  // --- ground layers (one big flat mesh)
  progress('Paving the streets…');
  const flat = new Acc();
  for (const o of M.parks) fill(flat, o.p, .05, /Golf/.test(o.n || '') || o.k === 'golf_course' ? K.golf : K.park);
  for (const o of M.grass) fill(flat, o.p, .08, K.grass);
  for (const o of M.woods) fill(flat, o.p, .10, K.wood);
  for (const o of M.golf) { const c = { green: K.green, fairway: K.fairway, bunker: K.sand, tee: K.green }[o.k]; if (c) fill(flat, o.p, o.k === 'fairway' ? .106 : .126, c); if (o.k === 'green') { const [x, z] = centroid(o.p); addProp({ t: 'flag', x, z }); } if (o.k === 'tee') { const [x, z] = centroid(o.p), n = o.p.length / 2 - 1, col = C([0xe5483b, 0x3f7fd6, 0xf4f1e8][n % 3]); for (const e of [-1.3, 1.3]) { blob(flat, x + e, .2, z, .16, .14, .16, col, 6); } } }
  for (const o of M.sand) fill(flat, o.p, .11, K.sand);
  flat.m = 5; for (const o of M.parking) { fill(flat, o.p, .12, K.lot); ribbon(flat, o.p, 1.5, .119, K.lot, false); stalls(flat, o); }      // the wide outline closes the thin grass line between two lots that touch flat.m = 0;
  W.lots = [...M.parking, ...M.playgrounds, ...M.pitches, ...M.pools].map(o => ({ p: o.p, b: bbox(o.p) }));      // no tree may stand on a paved lot, a playground, a sports field or a pool
  for (const o of M.pitches) { const ball = /baseball|softball/.test(o.s) && diamond(flat, o.p); if (!ball) fill(flat, o.p, .14, C(SPORT[o.s] || 0x7cc95a)); ribbon(flat, o.p, .35, .16, K.white, false); }
  for (const o of M.playgrounds) { fill(flat, o.p, .146, K.chip); ribbon(flat, o.p, .5, .164, C(0xa9743f), false); }
  for (const o of M.pools) { ribbon(flat, o.p, 2.4, .136, K.concrete, false); ribbon(flat, o.p, .5, .176, C(0xf4f1e8), false); }
  for (const s of M.streams) { ribbon(flat, s.p, SW[s.k] + 4.6, .10, K.edge); ribbon(flat, s.p, SW[s.k] + 3, .115, K.bank); ribbon(flat, s.p, SW[s.k] + 1.2, .13, K.bank2); }
  for (const w of M.water) { ribbon(flat, w.p, 7, .10, K.edge, false); ribbon(flat, w.p, 5, .115, K.bank, false); ribbon(flat, w.p, 2, .13, K.bank2, false); }
  await tick();
  // Paths are drawn with round corners: each sharp corner of the map line becomes a short curve. The grid keeps the map line.
  const round = p => { const n = p.length / 2; if (n < 3) return p; const o = [p[0], p[1]];
    for (let i = 1; i < n - 1; i++) { const ax = p[i * 2 - 2], az = p[i * 2 - 1], bx = p[i * 2], bz = p[i * 2 + 1], cx = p[i * 2 + 2], cz = p[i * 2 + 3], la = hyp(bx - ax, bz - az), lc = hyp(cx - bx, cz - bz);
      const turn = la > .01 && lc > .01 ? Math.acos(clamp(((bx - ax) * (cx - bx) + (bz - az) * (cz - bz)) / (la * lc), -1, 1)) : 0, d = Math.min(la * .45, lc * .45, 5);
      if (turn < .14 || d < .4) { o.push(bx, bz); continue; }
      const sx = bx + (ax - bx) / la * d, sz = bz + (az - bz) / la * d, ex = bx + (cx - bx) / lc * d, ez = bz + (cz - bz) / lc * d, steps = turn > .7 ? 5 : 3;
      for (let k = 0; k <= steps; k++) { const t = k / steps, u = 1 - t; o.push(u * u * sx + 2 * u * t * bx + t * t * ex, u * u * sz + 2 * u * t * bz + t * t * ez); } }
    o.push(p[n * 2 - 2], p[n * 2 - 1]); return o; };
  // Paths that continue one into the other (same kind, same width, and only these two meet at the point) are joined into one line first.
  // Then the corner at the join is rounded with the rest of the line, and the edge has no notch.
  const chains = []; { const ways = M.roads.filter(r => r.w && isPath(r.k) && r.p.length >= 4), nk = (x, z) => Math.round(x * 4) + ',' + Math.round(z * 4), deg = new Map(), at = new Map(), used = new Set();
    for (const r of ways) for (const e of [0, r.p.length - 2]) { const k = nk(r.p[e], r.p[e + 1]); deg.set(k, (deg.get(k) || 0) + 1); let l = at.get(k); if (!l) at.set(k, l = []); l.push(r); }
    const grow = (line, r0) => { for (;;) { const n = line.length, k = nk(line[n - 2], line[n - 1]); if (deg.get(k) !== 2) return; const nx = at.get(k).find(o => !used.has(o) && o.k === r0.k && o.w === r0.w); if (!nx) return; used.add(nx);
      const q = nx.p, fwd = nk(q[0], q[1]) === k; if (fwd) for (let i = 2; i < q.length; i += 2) line.push(q[i], q[i + 1]); else for (let i = q.length - 4; i >= 0; i -= 2) line.push(q[i], q[i + 1]); } };
    for (const r of ways) { if (used.has(r)) continue; used.add(r); let line = Array.from(r.p); grow(line, r); const rev = []; for (let i = line.length - 2; i >= 0; i -= 2) rev.push(line[i], line[i + 1]); grow(rev, r); chains.push({ k: r.k, w: r.w, sp: round(rev) }); } }
  // Where a path ends on another path, a round patch fills the sharp inner corners of the join.
  { const nk = (x, z) => Math.round(x * 4) + ',' + Math.round(z * 4), cnt = new Map(); for (const r of M.roads) if (r.w && isPath(r.k)) for (let i = 0; i < r.p.length; i += 2) { const k = nk(r.p[i], r.p[i + 1]); cnt.set(k, (cnt.get(k) || 0) + 1); }
    // Zebra crossings: where a footpath of the map goes across a street, white bars are painted on the street.
  { const keep = flat.m; flat.m = 5; const B = 64, grid = new Map(), bk = (x, z) => Math.floor(x / B) + ',' + Math.floor(z / B), done = [];
    for (const r of M.roads) { if (!r.w || isPath(r.k) || !/residential|tertiary|secondary|primary|unclassified|living_street/.test(r.k)) continue; const p = r.p;
      for (let i = 0; i + 3 < p.length; i += 2) { const k0 = bk(p[i], p[i + 1]), k1 = bk(p[i + 2], p[i + 3]); for (const k of k0 === k1 ? [k0] : [k0, k1]) { let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(p[i], p[i + 1], p[i + 2], p[i + 3], r.w); } } }
    for (const r of M.roads) { if (!r.w || !isPath(r.k)) continue; const p = r.p;
      for (let i = 0; i + 3 < p.length; i += 2) { const ax = p[i], az = p[i + 1], ex = p[i + 2] - ax, ez = p[i + 3] - az, l = grid.get(bk(ax, az)); if (!l) continue;
        for (let j = 0; j < l.length; j += 5) { const cx = l[j], cz = l[j + 1], fx = l[j + 2] - cx, fz = l[j + 3] - cz, den = ex * fz - ez * fx; if (Math.abs(den) < 1e-6) continue;
          const t = ((cx - ax) * fz - (cz - az) * fx) / den, u = ((cx - ax) * ez - (cz - az) * ex) / den; if (t < 0 || t > 1 || u < 0 || u > 1) continue;
          const x = ax + ex * t, z = az + ez * t; if (done.some(q => hyp(q[0] - x, q[1] - z) < 6)) continue; done.push([x, z]);
          const fl = hyp(fx, fz), dx = fx / fl, dz = fz / fl, w = l[j + 4], nb = Math.max(3, Math.floor((w - .5) / .95)), half = Math.max(1.1, r.w / 2 + .35);
          for (let b = 0; b < nb; b++) { const o = (b - (nb - 1) / 2) * .95, mx = x - dz * o, mz = z + dx * o, hx = dx * half, hz = dz * half, qx = -dz * .24, qz = dx * .24;
            fill(flat, [mx - hx - qx, mz - hz - qz, mx + hx - qx, mz + hz - qz, mx + hx + qx, mz + hz + qz, mx - hx + qx, mz - hz + qz, mx - hx - qx, mz - hz - qz], .292, K.white); } } } }
    flat.m = keep; W.crossings = done.length; for (const q of done) { const k = Math.floor(q[0] / JB) + ',' + Math.floor(q[1] / JB); let l = junc.get(k); if (!l) junc.set(k, l = []); l.push(q[0], q[1], 1.7); } }
  for (const r of chains) { r.joins = []; const n = r.sp.length; for (const e of [0, n - 2]) if (cnt.get(nk(r.sp[e], r.sp[e + 1])) > 1) r.joins.push(r.sp[e], r.sp[e + 1]); } }
  // A narrow warm edge separates unpaved paths from the bright lawn.
  for (const r of chains) if (r.k !== 'footway' && r.k !== 'pedestrian') ribbon(flat, r.sp, r.w + .7, .186, C(0xd9ad62));
  for (const r of chains) { flat.m = r.k !== 'footway' && r.k !== 'pedestrian' ? 9 : 6; ribbon(flat, r.sp, r.w, flat.m === 6 ? .18 : .192, flat.m === 6 ? K.concrete : K.trail); for (let i = 0; i < r.joins.length; i += 2) disc(flat, r.joins[i], flat.m === 6 ? .18 : .192, r.joins[i + 1], r.w * .75, flat.m === 6 ? K.concrete : K.trail, 12); }      // a dirt trail lies over a paved path where they cross, so each layer has its own height
  for (const r of M.roads) { if (!r.w || isPath(r.k)) continue; flat.m = 6;
    if (r.k !== 'service') ribbon(flat, r.p, r.w + 3.2, .17, K.curb); }
  flat.m = 0;
  for (const r of M.roads) { if (!r.w || isPath(r.k)) continue; const y = { service: .162, residential: .21, tertiary: .22, secondary: .23, primary: .24 }[r.k] || .215;
    if (r.k !== 'service') ribbon(flat, r.p, r.w + .9, y - .012, C(0xbdb7a8));      // a curb stone shows at each edge of the road
    flat.m = 5; ribbon(flat, r.p, r.w, y, r.k === 'service' ? K.service : K.road); flat.m = 0;
    if (/primary$|secondary$|tertiary$/.test(r.k)) { dashes(flat, r.p, .27, K.yellow, r.o ? 3 : 4, r.o ? 6 : 0, .13, 0, atJunction); if (r.w > 11 && !r.o) { dashes(flat, r.p, .27, K.white, 3, 6, .1, r.w / 4, atJunction); dashes(flat, r.p, .27, K.white, 3, 6, .1, -r.w / 4, atJunction); } } }
  for (const w of M.water) ribbon(flat, w.p, .3, .20, C(0x8fd2e6), false);
  await tick();

  // --- water + occupancy
  progress('Filling the creek…');
  const wacc = new Acc(), wc = C(0xffffff);
  for (const w of M.water) { fill(wacc, w.p, .16, wc); rasterPoly(w.p, 2); }
  for (const s of M.streams) { ribbon(wacc, s.p, SW[s.k], .16, wc); rasterLine(s.p, SW[s.k], 2); }
  for (const o of M.pools) { fill(wacc, o.p, .17, C(0xb8fff4)); rasterPoly(o.p, 2); }
  W.waterMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, fog: true, vertexColors: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uT: { value: 0 } }]),
    vertexShader: 'varying vec3 wp; varying vec3 vC;\n#include <fog_pars_vertex>\n void main(){ vC = color; vec4 w = modelMatrix * vec4(position, 1.0); wp = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n }',
    fragmentShader: `varying vec3 wp; varying vec3 vC; uniform float uT; uniform vec3 uSunset;
#include <fog_pars_fragment>
      void main(){ vec2 p = wp.xz;
        float a = sin(p.x * .11 + sin(p.y * .07 + uT * .5) * 2.0 + uT * .35) * sin(p.y * .13 + sin(p.x * .06 - uT * .4) * 2.0);
        float b = sin(p.x * .55 + sin(p.y * .4 + uT) * 1.6 - uT * .9) * sin(p.y * .6 + sin(p.x * .35 - uT * .8) * 1.6);
        // Clear turquoise nearby, with more sky reflected along the horizon.
        float sky = 1.0 - smoothstep(.0, .55, abs(normalize(cameraPosition - wp).y));
        vec3 col = mix(vec3(.115, .50, .68), vec3(.13, .47, .72), sky);
        if (uSunset.y > 0.) {
          // Break the sunset's reflection into bands using the existing ripples.
          vec2 view = wp.xz - cameraPosition.xz;
          float offset = length(view / max(length(view), .001) - uSunset.xz);
          float reflection = 1. - smoothstep(.015, .145, offset + b * .055);
          col = mix(vec3(.04, .29, .40), vec3(.31, .19, .54), sky);
          col = mix(col, vec3(1., .30, .12), .58 * (1. - smoothstep(.0, .48, offset)));
          col += vec3(1., .73, .21) * reflection * (.18 + smoothstep(-.2, .55, b));
        }
        col = (col + vec3(.07, .14, .125) * (a * .5 + .5) * step(.0001, uSunset.y)) * vC;
        // A few thin light streaks drift over flat blue water.
        vec2 sp = vec2(p.x * .16 + uT * .03, p.y * 1.05), sf = fract(sp) - .5; float sh = fract(sin(dot(floor(sp), vec2(127.1, 311.7))) * 43758.5453);
        col = mix(col, vec3(.62, .88, .96), step(sh, .03) * (1.0 - smoothstep(.12, .2, abs(sf.x))) * (1.0 - smoothstep(.05, .09, abs(sf.y))) * .7 * (1.0 - smoothstep(60.0, 140.0, length(wp - cameraPosition))));
        gl_FragColor = vec4(col, 1.0);
#include <colorspace_fragment>
#include <fog_fragment>
      }` });
  const wm = wacc.mesh(W.waterMat); scene.add(wm);
  // piers and a fishing dock at Brushy Creek Lake Park
  const lake = W.lake = M.water.find(w => w.n === 'Brushy Creek Lake') || M.water[0];
  let T = [0, 0], best = 1e9; for (let i = 0; i < lake.p.length; i += 2) { const d = hyp(lake.p[i] + 69, lake.p[i + 1] - 68); if (d < best) { best = d; T = [lake.p[i], lake.p[i + 1]]; } }
  const [lcx, lcz] = centroid(lake.p), ll = hyp(lcx - T[0], lcz - T[1]), inx = (lcx - T[0]) / ll, inz = (lcz - T[1]) / ll;
  const dock = { p: [T[0] - inx * 3, T[1] - inz * 3, T[0] + inx * 16, T[1] + inz * 16] };
  const solid = new Acc();
  for (const pr of [...M.piers, dock]) { const L = pathLen(pr.p), o = {}, w = 2.6; rasterLine(pr.p, w, 5, true);
    for (let d = 0; d < L; d += .5) { at(pr.p, d, o); box(solid, o.x, .62, o.z, .46, .1, w, -Math.atan2(o.dz, o.dx), (d * 2) % 2 ? K.plank : K.plank2); }
    for (let d = 0; d <= L; d += 2.5) { at(pr.p, d, o); for (const s of [-1, 1]) { const qx = o.x - o.dz * s * (w / 2 + .1), qz = o.z + o.dx * s * (w / 2 + .1); cyl(solid, qx, -.6, qz, .21, .21, 1.62, K.post, 10); disc(solid, qx, 1.025, qz, .16, C(0xb48a58), 10); } } }
  W.dock = { x: T[0], z: T[1], inx, inz };
  W.camp = null; for (const [a, b] of [[14, -10], [-14, -10], [17, -13], [-17, -13], [12, -16]]) { const x = T[0] - inz * a + inx * b, z = T[1] + inx * a + inz * b; let ok = true; for (let u = -5; u <= 5 && ok; u += 2.5) for (let v = -5; v <= 5; v += 2.5) if (cell(x + u, z + v) !== 0) { ok = false; break; } if (ok) { W.camp = { x, z }; break; } }
  // Where a road or a path goes across water, it gets a bridge with a rail on each side.
  for (const r of M.roads) { if (!r.w) continue; const p = r.p; let on = false, sx = 0, sz = 0, lx = 0, lz = 0, run = 0;
    const end = () => { if (on && run >= 2 && run < 60) addProp({ t: 'bridge', x: (sx + lx) / 2, z: (sz + lz) / 2, r: -Math.atan2(lz - sz, lx - sx), len: hyp(lx - sx, lz - sz) + 3.4, w: r.w, path: isPath(r.k) }); on = false; run = 0; };
    for (let i = 0; i + 3 < p.length; i += 2) { const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az, l = hyp(dx, dz), n = Math.max(1, Math.ceil(l));
      for (let k = 0; k < n; k++) { const x = ax + dx * k / n, z = az + dz * k / n; if (cell(x, z) === 2) { if (!on) { on = true; sx = x; sz = z; run = 0; } lx = x; lz = z; run += l / n; } else if (on) end(); } }
    end(); }
  for (const r of M.roads) if (r.w) rasterLine(r.p, r.w, 3, !!r.b);
  await tick();

  // --- buildings: measure each one, find the street it faces, add a driveway
  progress('Building houses…');
  const rh = new Map(), rkey = (x, z) => Math.floor(x / 32) + ',' + Math.floor(z / 32);
  for (const r of M.roads) if (/residential|tertiary|unclassified|living_street/.test(r.k)) { const L = pathLen(r.p), o = {}; for (let d = 0; d <= L; d += 5) { at(r.p, d, o); const k = rkey(o.x, o.z); let a = rh.get(k); if (!a) rh.set(k, a = []); a.push(o.x, o.z, r.w); } }
  W.bchunks = new Map();
  M.buildings.forEach((b, bi) => {
    const p = b.p, n = p.length / 2 - 1; if (n < 3) return;
    const A = area(p), ar = Math.abs(A); if (ar < 14) return;
    const [cx, cz] = centroid(p.slice(0, n * 2)), [x0, z0, x1, z1] = bbox(p), R = rng(bi * 7919 + 13);
    b.n_ = n; b.sgn = A > 0 ? 1 : -1; b.cx = cx; b.cz = cz; b.area = ar; b.minD = Math.min(x1 - x0, z1 - z0);
    b.big = ar > 480 || /school|retail|commercial|church|office|industrial|apartments|civic|public|hospital/.test(b.k) || !!b.n;
    b.h = b.lv ? b.lv * 3.3 : b.big ? 5.5 + R() * 2 : ar > 240 ? 6.4 : 3.7; b.seed = bi;
    if (b.eave) b.h = clamp(b.eave, 2.6, 30);
    rasterPoly(p, 1);
    if (!inBounds(cx, cz)) return;
    let front = -1;
    if (!b.big) { let bd = 46, rx = 0, rz = 0, rw = 7; const kx = Math.floor(cx / 32), kz = Math.floor(cz / 32);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const a = rh.get((kx + dx) + ',' + (kz + dz)); if (a) for (let i = 0; i < a.length; i += 3) { const d = hyp(a[i] - cx, a[i + 1] - cz); if (d < bd) { bd = d; rx = a[i]; rz = a[i + 1]; rw = a[i + 2]; } } }
      if (bd < 46) { const tx = (rx - cx) / bd, tz = (rz - cz) / bd; let bs = .3;
        for (let i = 0; i < n; i++) { const dx = p[i * 2 + 2] - p[i * 2], dz = p[i * 2 + 3] - p[i * 2 + 1], L = hyp(dx, dz); if (L < 4.5) continue; const s = (dz / L * b.sgn) * tx + (-dx / L * b.sgn) * tz + L * .01; if (s > bs) { bs = s; front = i; } }
        if (front >= 0) { const i = front, gx = p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * .25, gz = p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * .25, dl = hyp(rx - gx, rz - gz) || 1, ex = rx - (rx - gx) / dl * (rw / 2 - .3), ez = rz - (rz - gz) / dl * (rw / 2 - .3);
          flat.m = 6; ribbon(flat, [gx, gz, ex, ez], 3.4, .175, K.concrete, false); flat.m = 0; rasterLine([gx, gz, ex, ez], 3, 3); b.drv = [gx, gz, ex, ez];
          if (R() < .8) b.mail = [rx - (rx - gx) / dl * (rw / 2 + 1.2) + (rz - gz) / dl * 2.4, rz - (rz - gz) / dl * (rw / 2 + 1.2) - (rx - gx) / dl * 2.4]; } } }
    if (front < 0) { let longest = 0; for (let i = 0; i < n; i++) { const L = hyp(p[i * 2 + 2] - p[i * 2], p[i * 2 + 3] - p[i * 2 + 1]); if (L > longest) { longest = L; front = i; } } b.nodrive = true; }
    b.front = front;
    const k = ckey(cx, cz); let a = W.bchunks.get(k); if (!a) W.bchunks.set(k, a = []); a.push(b);
  });
  // streets and homes with their real-life look (see streets.js)
  W.oakIdx = new Map();
  const env = { flat, K, ribbon, fill, rasterLine, block: (x, z) => { const k = gi(x, z); if (k >= 0 && !grid[k]) grid[k] = 1; }, addProp, cell, seeds: W.seeds, spots: W.spots, oak: (x, z) => { const k = ckey(x, z); let a = W.oakIdx.get(k); if (!a) W.oakIdx.set(k, a = []); a.push(x, z); } };
  flat.m = 6; setupStreets(M, env); setupSchool(M, { ...env, zones: W.zones, paved: p => rasterPoly(p, 3, 0) }); flat.m = 0;
  await tick();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(12000, 12000, 48, 48), toon({ color: 0x5fa04a })); ground.material.onBeforeCompile = lawn; ground.rotation.x = -Math.PI / 2; ground.position.set(2000, 0, 0); ground.receiveShadow = true; scene.add(ground); W.ground = ground;
  const fm = flat.tiles(flatMat, 384); for (const m of fm.children) m.receiveShadow = true; scene.add(fm); W.flatTiles = fm.children; flat.pos = flat.nor = flat.col = flat.mt = flat.idx = null;      // the large build lists are not kept in memory
  await tick();

  // --- props that come straight from the map
  progress('Setting up the parks…');
  const R = rng(4242);
  for (let i = 0; i < M.benches.length; i += 2) addProp({ t: 'bench', x: M.benches[i], z: M.benches[i + 1], r: R() * 6.28 });
  for (let i = 0; i < M.bins.length; i += 2) addProp({ t: 'bin', x: M.bins[i], z: M.bins[i + 1] });
  for (let i = 0; i < M.stops.length; i += 2) addProp({ t: 'stop', x: M.stops[i] + 3, z: M.stops[i + 1] + 3 });
  for (let i = 0; i < M.discgolf.length; i += 2) addProp({ t: 'basket', x: M.discgolf[i], z: M.discgolf[i + 1] });
  for (let i = 0; i < M.picnic.length; i += 2) addProp({ t: 'table', x: M.picnic[i], z: M.picnic[i + 1], r: R() * 3 });
  const o = {};
  for (const r of M.roads) {                                // lamps on bigger roads, benches along trails
    const L = pathLen(r.p); if (!r.w || !inBounds(r.p[0], r.p[1])) continue;
    if (/primary$|secondary$|tertiary$/.test(r.k)) { let side = 1; for (let d = 12; d < L; d += 44) { at(r.p, d, o); side = -side; const off = r.w / 2 + 2.4; addProp({ t: 'lamp', x: o.x - o.dz * off * side, z: o.z + o.dx * off * side, r: Math.atan2(o.dz * side, -o.dx * side) }); } }
    else if (/residential|living_street|unclassified/.test(r.k)) { let side = 1; for (let d = 26; d < L - 8; d += 88) { at(r.p, d, o); side = -side; const off = r.w / 2 + 1.0, x = o.x - o.dz * off * side, z = o.z + o.dx * off * side; if (cell(x, z) !== 1 && cell(x, z) !== 2) addProp({ t: 'hydrant', x, z, c: d % 3 < 1 ? 1 : 0 }); if (!STREETS[r.n] && d + 40 < L) { at(r.p, d + 40, o); const lx = o.x + o.dz * (off + .2) * side, lz = o.z - o.dx * (off + .2) * side; if (cell(lx, lz) !== 1) addProp({ t: 'lamp', x: lx, z: lz, r: Math.atan2(-o.dz * side, o.dx * side) }); } } }
    else if (/cycleway|path|footway/.test(r.k) && L > 110 && !r.f) for (let d = 45; d < L - 20; d += 120) { at(r.p, d, o); const x = o.x - o.dz * 2.6, z = o.z + o.dx * 2.6; if (cell(x, z) === 0) { addProp({ t: 'bench', x, z, r: Math.atan2(o.dz, -o.dx) + Math.PI / 2 }); if (R() < .4) addProp({ t: 'bin', x: x + o.dx * 2, z: z + o.dz * 2 }); if (R() < .3 && cell(x - o.dz * 5, z + o.dx * 5) === 0) addProp({ t: 'table', x: x - o.dz * 5, z: z + o.dx * 5, r: Math.atan2(o.dx, o.dz) }); } }
  }
  // Real things people mapped one by one (tools/build_map.py). A playground with mapped
  // equipment gets exactly that equipment; the others get a swing, a slide and a spring rider.
  const REAL = (M.real || []).filter(t => inBounds(t.x, t.z)), KIT = new Set(['swing', 'slide', 'merry', 'climb', 'zip']);
  for (const pg of M.playgrounds) { const [x, z] = centroid(pg.p), [a, b, c, d] = bbox(pg.p), r = (c - a) > (d - b) ? 0 : Math.PI / 2;
    if (!REAL.some(t => KIT.has(t.k) && pip(pg.p, t.x, t.z))) { addProp({ t: 'swing', x: x - Math.cos(r) * 3, z: z + Math.sin(r) * 3, r }); addProp({ t: 'slide', x: x + Math.cos(r) * 3.5, z: z - Math.sin(r) * 3.5, r }); addProp({ t: 'spring', x: x + Math.sin(r) * 4, z: z + Math.cos(r) * 4, r }); }
    W.seeds.wheels.push([x + 6, z + 5]); }
  for (const t of REAL) { const c = cell(t.x, t.z); if (t.k === 'splash' || c === 1 || c === 2) continue;
    const r = t.r ?? hash2(t.x, t.z) * 6.28;
    if (t.k === 'zip') addProp({ t: 'zip', x: t.x, z: t.z, r: Math.atan2(t.e[0] - t.x, t.e[1] - t.z), ex: t.e[0], ez: t.e[1] });
    else addProp({ t: t.k, x: t.x, z: t.z, r: t.k === 'statue' ? 0 : r, d: t.d }); }
  for (const pt of M.pitches) { const p = pt.p, n = p.length / 2 - 1; let bl = 0, ang = 0; for (let i = 0; i < n; i++) { const dx = p[i * 2 + 2] - p[i * 2], dz = p[i * 2 + 3] - p[i * 2 + 1], L = hyp(dx, dz); if (L > bl) { bl = L; ang = Math.atan2(dz, dx); } }
    const [x, z] = centroid(p.slice(0, n * 2)), ux = Math.cos(ang), uz = Math.sin(ang); let half = 0, wide = 0; for (let i = 0; i < n; i++) { half = Math.max(half, Math.abs((p[i * 2] - x) * ux + (p[i * 2 + 1] - z) * uz)); wide = Math.max(wide, Math.abs(-(p[i * 2] - x) * uz + (p[i * 2 + 1] - z) * ux)); }
    // A goal or hoop at end s (-1 or 1) faces the middle of the pitch: a prop's front is (sin r, cos r).
    const face = s => Math.PI / 2 - ang + (s > 0 ? Math.PI : 0);
    if (pt.s === 'soccer' || pt.s === 'american_football') { for (const s of [-1, 1]) addProp({ t: 'goal', x: x + ux * (half - .6) * s, z: z + uz * (half - .6) * s, r: face(s) }); W.seeds.balls.push([x, z, 0]); }
    else if (pt.s === 'basketball') { for (const s of [-1, 1]) addProp({ t: 'hoop', x: x + ux * (half - .8) * s, z: z + uz * (half - .8) * s, r: face(s) }); W.seeds.balls.push([x, z, 1]); }
    else if (pt.s === 'tennis' || pt.s === 'pickleball' || /volleyball/.test(pt.s)) addProp({ t: 'net', x, z, r: -ang + Math.PI / 2, w: wide * 2, l: half * 2, hi: /volley/.test(pt.s) });
    else if (pt.s === 'skateboard') { addProp({ t: 'ramp', x, z, r: -ang }); for (let i = 0; i < 4; i++) W.seeds.boards.push([x + i * 1.2 - 2, z + half * .5]); } }
  for (const sh of M.shelters) { const [x, z] = centroid(sh.p); addProp({ t: 'shelter', x, z, p: sh.p }); addProp({ t: 'table', x, z, r: 0 }); }
  // Named pavilions are buildings on this map. Leave room beside the table
  // for the standing activities, outside the smaller “Sit” target.
  for (const b of M.buildings) if (b.n && /Pavilion/.test(b.n)) {
    const x = b.cx + 12, z = b.cz;
    addProp({ t: 'table', x, z, r: 0 });
    W.spots.push({ k: 'shelter', x, z, r: 4 });
  }
  M.parking.forEach((lot, li) => { const p = lot.p, n = p.length / 2 - 1, [a, b, c, d] = bbox(p), [x, z] = centroid(p.slice(0, n * 2)); if (!inBounds(x, z)) return; let bl = 0, ang = 0; for (let i = 0; i < n; i++) { const dx = p[i * 2 + 2] - p[i * 2], dz = p[i * 2 + 3] - p[i * 2 + 1], L = hyp(dx, dz); if (L > bl) { bl = L; ang = Math.atan2(dz, dx); } }
    const cnt = Math.min(6, Math.abs(area(p)) / 110), Q = rng(li * 31 + 7); for (let i = 0; i < cnt; i++) { const px = a + Q() * (c - a), pz = b + Q() * (d - b), turn = Q() < .5; if (!pip(p, px, pz)) continue; if (Math.abs(area(p)) < 320) { W.seeds.cars.push([px, pz, -ang + Math.PI / 2 + (turn ? Math.PI : 0)]); continue; } const st = stallAt(lot, px, pz); if (pip(p, st[0], st[1]) && cell(st[0], st[1]) === 0 && !W.seeds.cars.some(q => hyp(q[0] - st[0], q[1] - st[1]) < 2)) W.seeds.cars.push(st); }
    (li % 4 === 0 ? W.seeds.carts : W.seeds.wheels).push([a + (c - a) * .15, b + (d - b) * .15]); });
  for (const lb of M.labels) if (/Community Center|Golf|Sports Park/.test(lb.n)) W.seeds.carts.push([lb.x + 14, lb.z + 10], [lb.x + 17, lb.z + 10]);
  // kayaks rest on the shore of the bigger lakes and along the creek
  for (const w of M.water) { const L = pathLen(w.p); if (L < 400) continue; for (let d = w === lake ? 0 : 60; d < L; d += w === lake ? 110 : 520) { at(w.p, d, o); let nx = -o.dz, nz = o.dx; if (pip(w.p, o.x + nx * 3, o.z + nz * 3)) { nx = -nx; nz = -nz; } const x = o.x + nx * 3.5, z = o.z + nz * 3.5; if (inBounds(x, z) && cell(x, z) !== 1) W.seeds.kayaks.push([x, z, Math.atan2(o.dx, o.dz)]); } }
  W.seeds.kayaks.push([T[0] - inx * 4 + inz * 5, T[1] - inz * 4 - inx * 5, 1], [T[0] - inx * 4 - inz * 5, T[1] - inz * 4 + inx * 5, 2]);
  for (const b of M.buildings) if (b.mail) addProp({ t: 'mail', x: b.mail[0], z: b.mail[1] });
  for (const b of M.buildings) if (b.drv && b.seed % 3 === 0) { const [gx, gz, ex, ez] = b.drv, l = hyp(ex - gx, ez - gz) || 1, ux = (ex - gx) / l, uz = (ez - gz) / l, x = ex - ux * 1.9 - uz * 2.6, z = ez - uz * 1.9 + ux * 2.6; if (l > 6 && cell(x, z) === 0) addProp({ t: 'trash', x, z, r: Math.atan2(ux, uz), c: b.seed % 2 }); }
  // the splash pad stands where it really is, or next to the Lake Park dock if it isn't mapped
  const pad = REAL.find(t => t.k === 'splash');
  W.splash = pad ? { x: pad.x, z: pad.z } : { x: T[0] - inx * 26 + inz * 14, z: T[1] - inz * 26 - inx * 14 };
  // no trees on the splash pad or on the real playground things
  W.keepClear = [[W.splash.x, W.splash.z, 13], ...(W.camp ? [[W.camp.x, W.camp.z, 9]] : []), ...REAL.filter(t => t.k !== 'splash').map(t => t.k === 'zip' ? [(t.x + t.e[0]) / 2, (t.z + t.e[1]) / 2, 10] : [t.x, t.z, t.k === 'tower' ? 8 : 4])];
  for (const pool of M.pools) { const p = pool.p, n = p.length / 2 - 1; if (n < 3) continue; const [cx, cz] = centroid(p.slice(0, n * 2)); let bl = 0, bi = 0;      // a steel ladder at the middle of the longest side
    for (let i = 0; i < n; i++) { const l = hyp(p[i * 2 + 2] - p[i * 2], p[i * 2 + 3] - p[i * 2 + 1]); if (l > bl) { bl = l; bi = i; } } if (bl < 2.5) continue;
    const mx = (p[bi * 2] + p[bi * 2 + 2]) / 2, mz = (p[bi * 2 + 1] + p[bi * 2 + 3]) / 2; let nx = -(p[bi * 2 + 3] - p[bi * 2 + 1]) / bl, nz = (p[bi * 2 + 2] - p[bi * 2]) / bl; if (nx * (mx - cx) + nz * (mz - cz) < 0) { nx = -nx; nz = -nz; }
    addProp({ t: 'ladder', x: mx - nx * .15, z: mz - nz * .15, r: Math.atan2(nx, nz) }); }
  for (const pool of M.pools) if (pool.n) { const [x, z] = centroid(pool.p); W.seeds.balls.push([x + 6, z + 6, 2]); }

  for (let i = 0; i < M.fitness.length; i += 2) if (inBounds(M.fitness[i], M.fitness[i + 1]) && cell(M.fitness[i], M.fitness[i + 1]) !== 1) addProp({ t: 'fitness', x: M.fitness[i], z: M.fitness[i + 1], r: (i * 1.7) % 3.1 });
  // real places: stores, schools, fire stations… (see places.js)
  setupPlaces(M, { cell, addProp, inBounds, paved: (x, z) => W.lots.some(l => x >= l.b[0] && z >= l.b[1] && x <= l.b[2] && z <= l.b[3] && pip(l.p, x, z)), clear: p => rasterPoly(p, 0, 1), seeds: W.seeds, spots: W.spots, sitSpots: W.sitSpots, doors: W.doors, covers: W.covers, entries: W.entries = [] });
  for (const b of M.buildings) if (b.canopy) W.keepClear.push([b.cx, b.cz, Math.sqrt(b.area || 200) * .95 + 2]);      // no grass or flowers below the roof of a fuel station
  // things to do at playground and sports equipment
  for (const list of W.props.values()) for (const pr of list) { const cs = Math.cos(pr.r || 0), sn = Math.sin(pr.r || 0);
    const TH = { bin: 2, mail: 1.7, stop: 1.8, lamp: 1.5, sign: 1.8, ramp: 5, spring: 1.8, flagpole: 2, monument: 3, shelter: 4, fitness: 2.4, merry: 2.6, climb: 2.6, bubbler: 1.6, fountain: 3.4, statue: 2.8, bleachers: 3.6 };
    if ((pr.t === 'sign' || pr.t === 'stop') && cell(pr.x, pr.z) === 3) offRoad(pr);
    if (pr.t === 'goal' || pr.t === 'net') W.courts.push(pr);                     // real games live in sports.js
    if (TH[pr.t]) W.spots.push({ k: pr.t === 'stop' ? 'stopsign' : pr.t, x: pr.x, z: pr.z, r: TH[pr.t] });
    if (pr.t === 'hoop') W.spots.push({ k: 'hoop', x: pr.x + sn * 3.6, z: pr.z + cs * 3.6, tx: pr.x + sn * .95, tz: pr.z + cs * .95, ty: 2.8 });
    else if (pr.t === 'basket') W.spots.push({ k: 'disc', x: pr.x, z: pr.z, tx: pr.x, tz: pr.z, ty: 1.1, r: 9 });
    else if (pr.t === 'bikefix') W.spots.push({ k: 'air', x: pr.x, z: pr.z, r: 3 });
    else if (pr.t === 'zip') W.spots.push({ k: 'zip', x: pr.x - Math.sin(pr.r) * 1.6, z: pr.z - Math.cos(pr.r) * 1.6, ax: pr.x, az: pr.z, bx: pr.ex, bz: pr.ez, top: 2.7, long: 3.2 });
    else if (pr.t === 'slide') W.spots.push({ k: 'slide', x: pr.x - sn * 2.6, z: pr.z - cs * 2.6, ax: pr.x + sn * .9, az: pr.z + cs * .9, bx: pr.x + sn * 4.6, bz: pr.z + cs * 4.6 }); }
  // sit spots from benches and swings
  for (const list of W.props.values()) for (const pr of list) { if (pr.t === 'bench') W.sitSpots.push({ k: 'bench', x: pr.x, z: pr.z, r: pr.r }); else if (pr.t === 'swing') for (const s of [-.8, .8]) W.sitSpots.push({ k: 'swing', x: pr.x + Math.cos(pr.r) * s, z: pr.z - Math.sin(pr.r) * s, r: pr.r }); else if (pr.t === 'table') W.sitSpots.push({ k: 'bench', tbl: 1, x: pr.x, z: pr.z + .9, r: pr.r }); }

  // --- spatial indexes for trees
  W.polyIdx = new Map(); const idx = (p, o) => { const [a, b, c, d] = bbox(p); o.bb = [a, b, c, d]; for (let cz = Math.floor(b / CH); cz <= Math.floor(d / CH); cz++) for (let cx = Math.floor(a / CH); cx <= Math.floor(c / CH); cx++) { const k = cx + ',' + cz; let l = W.polyIdx.get(k); if (!l) W.polyIdx.set(k, l = []); l.push(o); } };
  for (const w of M.woods) idx(w.p, { p: w.p, per: 75 });
  for (const pk of M.parks) idx(pk.p, { p: pk.p, per: /Golf/.test(pk.n || '') ? 1500 : /Greenbelt|Preserve/.test(pk.n || '') ? 170 : 430 });
  W.streamIdx = new Map(); for (const s of M.streams) { const L = pathLen(s.p); for (let d = 0; d < L; d += 7) { at(s.p, d, o); const k = ckey(o.x, o.z); let l = W.streamIdx.get(k); if (!l) W.streamIdx.set(k, l = []); l.push(o.x, o.z, o.dx, o.dz, SW[s.k]); } }
  // Walls, measured on the real outline. The grid alone lets a kid stand with the head, the backpack or a foot inside a wall or a window sill.
  W.wall = wallIndex(M.buildings.filter(b => b.h), cell);      // only buildings that are drawn have walls
  // Open water, measured on the real outline and not on the coarse grid: true only where the drawn water is, at least `margin` metres from its edge.
  { const lakes = M.water.map(w => ({ p: w.p, b: bbox(w.p) })), pools = M.pools.map(w => ({ p: w.p, b: bbox(w.p) })), creeks = M.streams.map(w => ({ p: w.p, b: bbox(w.p), w: SW[w.k] / 2 }));
    const inside = (l, x, z, pad) => x >= l.b[0] - pad && x <= l.b[2] + pad && z >= l.b[1] - pad && z <= l.b[3] + pad;
    const reach = (p, x, z) => { let best = 1e9; for (let i = 0; i + 3 < p.length; i += 2) { const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az, k = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); best = Math.min(best, hyp(x - ax - dx * k, z - az - dz * k)); } return best; };
    // The planks of a pier, measured on its real line. The grid marks a wider strip than the planks.
    const decks = [...M.piers, dock].map(d => ({ p: d.p, b: bbox(d.p) }));
    W.deck = (x, z) => { for (const d of decks) if (inside(d, x, z, 2) && reach(d.p, x, z) < 1.42) return true; return false; };
    W.open = (x, z, margin = 0) => { const c = cell(x, z); if (c !== 2 && !(c === 5 && !W.deck(x, z))) return false;
      for (const l of pools) if (inside(l, x, z, 0) && pip(l.p, x, z)) return true;
      for (const l of lakes) if (inside(l, x, z, 0) && pip(l.p, x, z) && (!margin || pip(l.p, x + margin, z) && pip(l.p, x - margin, z) && pip(l.p, x, z + margin) && pip(l.p, x, z - margin))) return true;
      for (const l of creeks) if (inside(l, x, z, l.w) && reach(l.p, x, z) < l.w - Math.min(margin, l.w * .5)) return true;
      return false; }; }
  W.shoreIdx = new Map(); for (const w of M.water) { const L = pathLen(w.p); if (L < 120) continue; for (let d = 0; d < L; d += 4) { at(w.p, d, o); const k = ckey(o.x, o.z); let l = W.shoreIdx.get(k); if (!l) W.shoreIdx.set(k, l = []); l.push(o.x, o.z); } }

  const sm = solid.mesh(solidMat); sm.castShadow = sm.receiveShadow = true; scene.add(sm);

  // --- splash pad, labels, minimap, spawn
  buildSplash(scene); buildLabels(scene, M); buildMinimap(M);
  let sb = 1e9; W.spawn = { x: T[0] - inx * 14, z: T[1] - inz * 14 };
  for (const r of M.roads) if (/footway|path|cycleway/.test(r.k)) for (let i = 0; i < r.p.length; i += 2) { const d = hyp(r.p[i] - T[0], r.p[i + 1] - T[1]); if (d > 12 && d < sb && cell(r.p[i], r.p[i + 1]) === 3) { sb = d; W.spawn.x = r.p[i]; W.spawn.z = r.p[i + 1]; } }
  W.spawn.yaw = Math.atan2(W.spawn.x - T[0], W.spawn.z - T[1]);
  W.placeNames = new Set([...M.labels.filter(l => inBounds(l.x, l.z) && !/^Building /.test(l.n)).map(l => l.n), ...M.parks.filter(p => p.n && inBounds(...centroid(p.p))).map(p => p.n)]);
  // zones: what kind of ground you are standing on, for the things-to-do list
  const zone = (k, p) => W.zones.push({ k, p, b: bbox(p) });
  for (const o of M.pools) zone('pool', o.p); for (const o of M.playgrounds) zone('play', o.p);
  for (const o of M.pitches) { if (/baseball|softball/.test(o.s)) zone('ball', o.p); else if (o.s === 'athletics') zone('track', o.p); }
  for (const o of M.golf) zone('golf', o.p); for (const o of M.parks) if (/Golf/.test(o.n || '')) zone('golf', o.p);
  for (const o of M.woods) zone('woods', o.p); for (const o of M.parks) zone(/Greenbelt|Preserve|Woods/.test(o.n || '') ? 'woods' : 'park', o.p);
  W.namedParks = M.parks.filter(p => p.n).map(p => ({ n: p.n, p: p.p, b: bbox(p.p), big: /Greenbelt|Golf/.test(p.n) }));
  W.namedRoads = M.roads.filter(r => r.n && !isPath(r.k)).map(r => ({ n: r.n, p: r.p, b: bbox(r.p) }));
  // trails and creeks people named on the map, so the place pill can say where you walk
  W.namedTrails = M.roads.filter(r => r.n && isPath(r.k) && /Trail/.test(r.n)).map(r => ({ n: r.n, p: r.p, b: bbox(r.p) }));
  W.namedCreeks = M.streams.filter(s => s.n && /Creek|Branch/.test(s.n)).map(s => ({ n: s.n, p: s.p, b: bbox(s.p) }));
  W.driveRoads = M.roads.filter(r => /residential|tertiary|secondary/.test(r.k) && r.p.length > 12).map(r => ({ p: r.p, w: r.w, L: pathLen(r.p), b: bbox(r.p) })).filter(r => r.L > 90);
  W.walkRoads = M.roads.filter(r => r.w && r.p.length > 6 && (/footway|path|cycleway|pedestrian|track/.test(r.k) && !r.b || /residential|living_street/.test(r.k))).map(r => ({ p: r.p, L: pathLen(r.p), b: bbox(r.p), off: isPath(r.k) ? 0 : r.w / 2 + .9 })).filter(r => r.L > 70);
  W.scene = scene; initShared(scene);
  progress('Ready');
  return W;
}
const tick = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });   // yields to the page without timer throttling

// ---------- where am I ----------
// how far (x, z) is from a line, if it is closer than `near`
function lineNear(list, x, z, near) {
  let bn = '', bd = near;
  for (const r of list) { if (x < r.b[0] - near || x > r.b[2] + near || z < r.b[1] - near || z > r.b[3] + near) continue;
    for (let i = 0; i + 3 < r.p.length; i += 2) { const ax = r.p[i], az = r.p[i + 1], dx = r.p[i + 2] - ax, dz = r.p[i + 3] - az, l2 = dx * dx + dz * dz || 1, t = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1), d = hyp(ax + dx * t - x, az + dz * t - z); if (d < bd) { bd = d; bn = r.n; } } }
  return bn;
}
export function whereAmI(x, z) {
  for (const o of W.namedParks) if (!o.big && x > o.b[0] && x < o.b[2] && z > o.b[1] && z < o.b[3] && pip(o.p, x, z)) return o.n;
  const trail = lineNear(W.namedTrails || [], x, z, 5); if (trail) return trail;       // outside the small parks, say which trail or creek
  const creek = lineNear(W.namedCreeks || [], x, z, 14); if (creek) return creek;
  let bn = '', bd = 38;
  for (const r of W.namedRoads) { if (x < r.b[0] - 40 || x > r.b[2] + 40 || z < r.b[1] - 40 || z > r.b[3] + 40) continue; for (let i = 0; i < r.p.length; i += 2) { const d = hyp(r.p[i] - x, r.p[i + 1] - z); if (d < bd) { bd = d; bn = r.n; } } }
  for (const l of W.labels) if (l.k !== 'water' && Math.abs(l.x - x) < 55 && Math.abs(l.z - z) < 55) return l.n;
  if (bn) return bn;
  for (const o of W.namedParks) if (x > o.b[0] && x < o.b[2] && z > o.b[1] && z < o.b[3] && pip(o.p, x, z)) return o.n;
  return 'Brushy Creek';
}
// height of the walk-under roof above this spot (store walkways, school entrances, petrol stations), or 0
export function coverAt(x, z) { for (const c of W.covers) if (x > c.b[0] && x < c.b[2] && z > c.b[1] && z < c.b[3] && pip(c.p, x, z)) return c.y; return 0; }
// A street sign that landed on the road moves to the nearest corner of grass or pavement beside its junction.
function offRoad(pr) { const cx = pr.cx ?? pr.x, cz = pr.cz ?? pr.z; for (let d = 2; d <= 18; d += 1) for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8 + .39, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (cell(x, z) === 0 && cell(x + .9, z) !== 3 && cell(x - .9, z) !== 3 && cell(x, z + .9) !== 3 && cell(x, z - .9) !== 3) { pr.x = x; pr.z = z; return; } } }
export function zoneAt(x, z) { for (const o of W.zones) if (x > o.b[0] && x < o.b[2] && z > o.b[1] && z < o.b[3] && pip(o.p, x, z)) return o.k; return ''; }
export function parkAt(x, z) { for (const o of W.namedParks) if (x > o.b[0] && x < o.b[2] && z > o.b[1] && z < o.b[3] && pip(o.p, x, z)) return o.n; return ''; }
export function nearest(x, z, want, maxR = 10) {            // nearest cell matching want(code)
  for (let r = 0; r <= maxR; r += CS) for (let a = 0; a < 6.28; a += Math.max(.2, CS / (r || 1))) { const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (want(cell(px, pz))) return [px, pz]; if (!r) break; }
  return null;
}

// ---------- labels ----------
function textSprite(text, bg, fg, px = 44) {
  const cv = document.createElement('canvas'), c = cv.getContext('2d'), font = `800 ${px}px "Arial Rounded MT Bold", "SF Pro Rounded", system-ui, sans-serif`; c.font = font;
  const w = Math.ceil(c.measureText(text).width) + 56; cv.width = w; cv.height = 84; c.font = font;
  c.fillStyle = bg; c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath(); c.roundRect(4, 4, w - 8, 76, 30); c.fill(); c.stroke(); c.fillStyle = fg; c.textBaseline = 'middle'; c.fillText(text, 28, 44);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false })); s.scale.set(w / 84, 1, 1); s.userData.aspect = w / 84; return s;
}
export { textSprite };
function buildLabels(scene, M) {
  W.labels = [];
  for (const l of M.labels) { if (!inBounds(l.x, l.z) || /^Building /.test(l.n)) continue; W.labels.push({ ...l, sprite: null }); }
}
function updateLabels(px, pz) {
  for (const l of W.labels) { const d = hyp(l.x - px, l.z - pz), on = d < (l.k === 'building' ? 260 : 520);
    if (on && !l.sprite) { const s = l.sprite = textSprite(l.n, l.k === 'water' ? '#d9f1ff' : l.k === 'building' ? '#ffffff' : '#fff7d6', '#3a2c1a'); const sc = l.k === 'building' ? 3.2 : 4; s.scale.multiplyScalar(sc); s.position.set(l.x, l.k === 'building' ? 14.5 : l.k === 'water' ? 8 : 12, l.z); W.scene.add(s); }
    if (l.sprite) l.sprite.visible = on; }
}

// ---------- minimap ----------
function buildMinimap(M) {
  const S = 4096, MS = S / (GW * CS), mm = document.createElement('canvas'); mm.width = S; mm.height = Math.ceil(GH * CS * MS);
  const c = mm.getContext('2d'), X = x => (x - GX) * MS, Z = z => (z - GZ) * MS;
  const poly = (p, fs) => { c.fillStyle = fs; c.beginPath(); for (let i = 0; i < p.length; i += 2) i ? c.lineTo(X(p[i]), Z(p[i + 1])) : c.moveTo(X(p[i]), Z(p[i + 1])); c.fill(); };
  const line = (p, ss, w) => { c.strokeStyle = ss; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) i ? c.lineTo(X(p[i]), Z(p[i + 1])) : c.moveTo(X(p[i]), Z(p[i + 1])); c.stroke(); };
  c.fillStyle = '#a5dc74'; c.fillRect(0, 0, mm.width, mm.height);
  for (const o of M.parks) poly(o.p, '#c3ee8f'); for (const o of M.woods) poly(o.p, '#7cc45a'); for (const o of M.pitches) poly(o.p, '#8fd06a'); for (const o of M.playgrounds) poly(o.p, '#e8c088');
  for (const s of M.streams) line(s.p, '#52b6ee', Math.max(1.5, SW[s.k] * MS)); for (const o of M.water) poly(o.p, '#52b6ee'); for (const o of M.pools) poly(o.p, '#6fe0ee');
  for (const b of M.buildings) poly(b.p, b.kind ? KIND[b.kind].map : '#e9dcc6');
  for (const r of M.roads) if (r.w) line(r.p, isPath(r.k) ? '#b78953' : '#ffffff', Math.max(1.5, r.w * MS));
  const d = W.dock;
  line([d.x, d.z, d.x + d.inx * 16, d.z + d.inz * 16], '#78502c', 3);
  W.minimap = { canvas: mm, MS, X, Z };
}

// ---------- splash pad ----------
function buildSplash(scene) {
  const a = new Acc(), { x, z } = W.splash; disc(a, x, .2, z, 7, C(0x7fd6f0), 28); disc(a, x, .21, z, 5, C(0xa8e6f8), 24); disc(a, x, .22, z, 2.4, C(0xffe27a), 20);
  const m = a.mesh(flatMat); m.receiveShadow = true; scene.add(m);
  const jets = W.splash.jets = new THREE.InstancedMesh(new THREE.CylinderGeometry(.06, .12, 1, 6), new THREE.MeshBasicMaterial({ color: 0xcdf3ff, transparent: true, opacity: .75 }), 9); jets.frustumCulled = false; scene.add(jets);
}
const _d = new THREE.Object3D();
function updateSplash(t) {
  const { x, z, jets } = W.splash;
  for (let i = 0; i < 9; i++) { const a = i / 8 * 6.2832, r = i === 8 ? 0 : 4, h = Math.max(.05, (Math.sin(t * 2.2 + i * 1.7) * .5 + .5) * (i === 8 ? 3.2 : 2.1)); _d.position.set(x + Math.cos(a) * r, .2 + h / 2, z + Math.sin(a) * r); _d.scale.set(1, h, 1); _d.rotation.set(0, 0, 0); _d.updateMatrix(); jets.setMatrixAt(i, _d.matrix); }
  jets.instanceMatrix.needsUpdate = true;
}

// ---------- shared instanced geometry (trees, tufts) ----------
let G = null;
function initShared(scene) {
  const mkTrunk = far => { const parts = [], tone = [];
    const part = (g, t) => { const q = g.toNonIndexed(); parts.push(q); tone.push(t); };
    part(new THREE.CylinderGeometry(.42, .8, 1, far ? 6 : 9, 1, true).translate(0, .5, 0), 1);
    if (!far) for (const [y, a, lift] of [[.62, .6, .9], [.78, 3.6, 1.1]]) part(new THREE.CylinderGeometry(.1, .2, 1.5, 4, 1, true).translate(0, .75, 0).rotateZ(-lift).rotateY(a).translate(0, y, 0), .9);      // branch stubs
    if (!far) for (const [y, a] of [[.2, 0], [.45, 2.2], [.7, 4.1]]) part(new THREE.CylinderGeometry(.56, .6, .035, 3, 1, true, a, 2.2).translate(0, y, 0).scale(1 - y * .42, 1, 1 - y * .42), .55);          // short dark marks on the bark
    const p = [], c = []; parts.forEach((q, i) => { const a = q.attributes.position.array; for (let k = 0; k < a.length; k++) p.push(a[k]); for (let k = 0; k < a.length; k++) c.push(tone[i]); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g; }, trunk = mkTrunk(false), trunkFar = mkTrunk(true);
  const cone = new THREE.ConeGeometry(1, 1, 12); cone.translate(0, .5, 0);
  const leaf = sh => { sh.uniforms.uT = W.leafT;
    sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float ph = instanceMatrix[3].x * .37 + instanceMatrix[3].z * .23, bend = position.y + 1.0;
        transformed.x += sin(uT * 1.3 + ph) * .035 * bend; transformed.z += cos(uT * 1.05 + ph) * .03 * bend;
      #endif`);
    // The tiers carry the light and dark tones, so both sides of a leaf get the same light.
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
  // Leaves are not lit: each layer has one flat tone, so no faces show.
  const lm = () => { const m = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide }); m.onBeforeCompile = leaf; return m; };
  // A soft patch of shade under each tree, so trees sit on the ground even with shadows off.
  const shade = new THREE.CircleGeometry(1, 10); shade.rotateX(-Math.PI / 2);
  const shadeMat = new THREE.MeshBasicMaterial({ color: 0x1c5a36, transparent: true, opacity: .3, depthWrite: false });
  if (typeof document !== 'undefined') { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.6, '#aaa'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); shadeMat.alphaMap = new THREE.CanvasTexture(cv); }
  G = { shade, shadeMat, trunk, trunkFar, blob: toned(new THREE.IcosahedronGeometry(1, 1), .6, 1.1), blobFar: toned(new THREE.IcosahedronGeometry(1, 0), .6, 1.1), coneFar: toned(new THREE.ConeGeometry(1, 1, 6).translate(0, .5, 0), .66, 1.04), cone: toned(cone, .66, 1.04), trunkMat: new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide }), leafMat: lm(), coneMat: lm() };
  if (W.camp) { // The camp fire: three flat flames that each grow and lean at a different pace.
    const fire = new THREE.Group(); fire.position.set(W.camp.x + 3.4, .3, W.camp.z - 1.6); fire.name = 'Camp fire';
    for (const [c, r, h, dx] of [[0xf2a23a, .3, .95, 0], [0xf6d23f, .19, .68, .09], [0xf6d23f, .14, .55, -.17], [0xfff2a8, .09, .36, .02]]) { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5).translate(0, h / 2, 0), new THREE.MeshBasicMaterial({ color: c })); m.position.x = dx; m.userData.p = dx * 9 + h * 5;
      m.onBeforeRender = () => { const t = W.leafT.value, p = m.userData.p; m.scale.set(1 + .12 * Math.sin(t * 9 + p), 1 + .22 * Math.sin(t * 7 + p * 2) + .1 * Math.sin(t * 17 + p), 1); m.rotation.z = .1 * Math.sin(t * 5 + p); }; fire.add(m); }
    scene.add(fire); }
  W.foliage = createNearFoliage(scene, [leafBall(), needleCone()], [G.leafMat, G.coneMat]);
  W.unlit = [plainMat, G.trunkMat, G.leafMat, G.coneMat];      // drawn without light: the evening gives them its warm tone (see evening.js)
  const clear = (x, z) => W.keepClear.some(([cx, cz, r]) => (x - cx) ** 2 + (z - cz) ** 2 < r * r);
  W.monarchs = createMonarchs(scene); W.skyBirds = createSkyBirds(scene);
  updateMeadow = createMeadow(scene, (x, z) => cell(x, z) || (clear(x, z) ? 9 : 0), W.M, SW, W.monarchs);
}
const _col = new THREE.Color(), _tree = { x: 0, z: 0 };       // the tree being planted, so all of its parts change detail together
function put(m, x, y, z, ry, sx, sy, sz, color) { m.userData.tree?.push(_tree.x, _tree.z); _d.position.set(x, y, z); _d.rotation.set(0, ry, 0); _d.scale.set(sx, sy, sz); _d.updateMatrix(); m.setMatrixAt(m.count, _d.matrix); if (color !== undefined) m.setColorAt(m.count, _col.set(color)); m.count++; }
// ---------- chunks ----------
const chunks = new Map(); let signTex = new Map();
export function updateWorld(px, pz, t, force = false) {
  W.waterMat.uniforms.uT.value = W.leafT.value = t; updateSplash(t); updateMeadow(px, pz, t, W.quality.tufts);
  W.monarchs.draw(px, pz, t); W.skyBirds.update(px, pz, t);
  W.foliage.update(px, pz, W.quality.tufts > 3000 ? 95 : W.quality.tufts ? 75 : 45);
  if ((W._lt || 0) < t - 1) { W._lt = t; updateLabels(px, pz); }
  const R = W.quality.radius, cx = Math.floor(px / CH), cz = Math.floor(pz / CH); let todo = null, bd = 1e9;
  { const far = (R + .5) * CH + 60; for (const m of W.flatTiles) { const b = m.geometry.boundingSphere; m.visible = Math.hypot(b.center.x - px, b.center.z - pz) < far + b.radius; } }      // ground squares that are fully in the fog are not drawn
  for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) { const k = (cx + dx) + ',' + (cz + dz), ring = Math.max(Math.abs(dx), Math.abs(dz)), lod = ring <= 1 ? 1 : 0, c = chunks.get(k); if (!c || c.lod < lod) { const d = dx * dx + dz * dz; if (d < bd) { bd = d; todo = [cx + dx, cz + dz, lod, k]; } } }
  for (const [k, c] of chunks) if (Math.abs(c.cx - cx) > R + 1 || Math.abs(c.cz - cz) > R + 1) { dropChunk(c); chunks.delete(k); }
  // The next piece of the world is built a few milliseconds at a time, so driving never stutters. (force = build everything now.)
  if (force) { pend = null; W._dl = Infinity; let n = 99; while (todo && n-- > 0) { const g = buildChunk(todo[0], todo[1], todo[2]); let r; do r = g.next(); while (!r.done); install(todo[3], r.value); todo = null; bd = 1e9;
    for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) { const kk = (cx + dx) + ',' + (cz + dz), ring = Math.max(Math.abs(dx), Math.abs(dz)), l2 = ring <= 1 ? 1 : 0, c = chunks.get(kk); if (!c || c.lod < l2) { const d = dx * dx + dz * dz; if (d < bd) { bd = d; todo = [cx + dx, cz + dz, l2, kk]; } } } }
    return !todo; }
  if (pend && (Math.abs(pend.x - cx) > R || Math.abs(pend.z - cz) > R)) pend = null;      // left that place before it was finished
  if (!pend && todo) pend = { x: todo[0], z: todo[1], k: todo[3], gen: buildChunk(todo[0], todo[1], todo[2]) };
  if (pend) { W._dl = performance.now() + 5; const r = pend.gen.next(); if (r.done) { const c = chunks.get(pend.k); if (!c || c.lod < r.value.lod) install(pend.k, r.value); pend = null; } }
  return !todo && !pend;
}
let pend = null;
function install(k, c) { const old = chunks.get(k); if (old) dropChunk(old); if (c.foliage) W.foliage.add(c); W.solids.set(k, c.sol); W.crowns.set(k, c.crowns); W.scene.add(c.group); chunks.set(k, c); }
function dropChunk(c) { W.foliage.remove(c); W.solids.delete(c.cx + ',' + c.cz); W.crowns.delete(c.cx + ',' + c.cz); W.scene.remove(c.group); c.group.traverse(o => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.userData.tex) o.userData.tex.dispose(); }); }

const SOLID = { merry: 1.7, climb: 1.6, bubbler: .3, fountain: 2.2, statue: 1.1, bleachers: -1, bikefix: .25, tower: 4.5, lamp: .22, bin: .38, mail: .2, stop: .12, sign: .12, bench: .7, table: 1.05, hoop: .18, basket: .3, spring: .45, flagpole: .3, plaque: .2, tether: .15, library: .3, bed: 1.2, barrel: .5, hydrant: .26, trash: .6, shed: 1.6, flag: .08, bus: -1, firetruck: -1 };
// A generator: it pauses (yield) whenever its few milliseconds for this frame are used up.
// One flat shadow on the lawn beside each building, away from the sun. Paths and roads lie over it.
// It is part of the chunk, not of the map-wide ground layer: for the full map it is 800 000 triangles in each frame.
function lawnShade(acc, b) {
  const p = b.p, n = p.length / 2 - 1; if (n < 3) return; const L = Math.min(b.h, 7) * .62, ox = -.72 * L, oz = -.69 * L, sc = C(0x4f8c3d), q = [], y = .152;
  for (let i = 0; i <= n; i++) q.push(p[i * 2] + ox, p[i * 2 + 1] + oz); fill(acc, q, y, sc);
  for (let i = 0; i < n; i++) { const ax = p[i * 2], az = p[i * 2 + 1], bx = p[i * 2 + 2], bz = p[i * 2 + 3], s = (bx - ax) * oz - (bz - az) * ox > 0, k = acc.count;      // the strip between the wall and the moved outline
    acc.v(ax, y, az, 0, 1, 0, sc); acc.v(bx, y, bz, 0, 1, 0, sc); acc.v(bx + ox, y, bz + oz, 0, 1, 0, sc); acc.v(ax + ox, y, az + oz, 0, 1, 0, sc);
    s ? acc.idx.push(k, k + 2, k + 1, k, k + 3, k + 2) : acc.idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }
}
function* buildChunk(cx, cz, lod) {
  const late = () => performance.now() > W._dl;
  const key = cx + ',' + cz, group = new THREE.Group(), acc = new Acc(), pl = new Acc(), R = rng(cx * 73856093 ^ cz * 19349663), x0 = cx * CH, z0 = cz * CH;
  const pk = a => a[Math.floor(R() * a.length)];
  // ----- buildings -----
  const blist = W.bchunks.get(key) || [];
  const boards = [];
  for (const b of blist) { b.kind ? landmark(acc, b, lod, boards) : house(acc, b, lod, boards); lawnShade(acc, b); if (late()) yield; }
  // ----- props -----
  const signs = [];
  const sol = [];                     // solid things with a shape and a height (see solids.js)
  const crowns = [];                  // the leaves of each tree as a ball: x, y, z, radius. The camera stays out of them.
  for (const pr of W.props.get(key) || []) { if (pr.live) continue;       // the bus and the fire truck can be driven: game.js makes them
    if (pr.t === 'sign') signs.push(pr); drawProp(acc, pr, lod, boards); const rr = SOLID[pr.t]; if (rr > 0 && rr < 3 && cell(pr.x, pr.z) === 0) disc(pl, pr.x - .22, .154, pr.z - .2, rr * 1.05 + .28, C(0x4f8c3d), 12); propSolid(sol, pr, rr); if (late()) yield; }
  // ----- shore rocks and reeds -----
  const sh = W.shoreIdx.get(key);
  if (sh) for (let i = 0; i < sh.length; i += 2) { const r = R(), sx = sh[i], sz = sh[i + 1];
    const off = (x, z) => { const c = cell(x, z); return c === 0 || c === 2; };      // no rock and no reeds on a road, a path, a bridge or a pier
    if (r < .1) { const q = .3 + R() * .5, x = sx + (R() - .5) * 5, z = sz + (R() - .5) * 5; if (off(x, z)) blob(acc, x, .12, z, q * 1.4, q * .5, q * 1.1, C(pk([0xa7ada4, 0x979d96, 0xb5b9ae])), 6); }
    else if (r < .42 && lod) { const x = sx + (R() - .5) * 2.4, z = sz + (R() - .5) * 2.4; if (off(x, z) && off(x + 1.2, z) && off(x - 1.2, z) && off(x, z + 1.2) && off(x, z - 1.2)) cattails(pl, x, z, R); }
    if (!lod) continue;
    if (R() < .3) { const x = sx + (R() - .5) * 13, z = sz + (R() - .5) * 13; if (cell(x, z) === 0 && cell(x + 1.6, z) === 0 && cell(x - 1.6, z) === 0 && cell(x, z + 1.6) === 0 && cell(x, z - 1.6) === 0) { berryBush(pl, x, z, 1 + R() * .5, R, sol); } }
    if (R() < .22) { const x = sx + (R() - .5) * 9, z = sz + (R() - .5) * 9; if (cell(x, z) === 2 && cell(x + 1, z) === 2 && cell(x - 1, z) === 2 && cell(x, z + 1) === 2 && cell(x, z - 1) === 2) lily(pl, x, z, R); }
    if (R() < .3) { const x = sx + (R() - .5) * 24, z = sz + (R() - .5) * 24; if (cell(x, z) === 2 && cell(x + 2, z) === 2 && cell(x - 2, z) === 2 && cell(x, z + 2) === 2 && cell(x, z - 2) === 2) fishShade(pl, x, z, R() * 6.28, .8 + R() * .7); } }
  // The fishing dock always has berry bushes, cattails, water lilies and fish next to it.
  { const d = W.dock, P = (a, b) => [d.x - d.inz * a + d.inx * b, d.z + d.inx * a + d.inz * b];
    if (lod && ckey(d.x, d.z) === key) {
      for (const [a, b, q] of [[-9, -4.5, 1.3], [-11.5, -5.5, 1.1], [-10, -7, 1.45], [7, -4.5, 1.2], [9.5, -5.5, 1.4]]) { const [x, z] = P(a, b); if (cell(x, z) === 0) { berryBush(pl, x, z, q, R, sol); } }
      for (const [a, b] of [[-6.5, .9], [-10, 1.2], [4.5, .9], [8, 1.3]]) cattails(pl, ...P(a, b), R);
      for (const [a, b] of [[-5, 5.5], [-9, 7], [5.5, 6]]) { const [x, z] = P(a, b); if (cell(x, z) === 2) lily(pl, x, z, R); }
      for (const [a, b, r] of [[-4, 9, .4], [3.5, 11, 2.6], [-9.5, 12, 5], [6.5, 4.5, 1.2], [-2.5, 15, 3.6]]) { const [x, z] = P(a, b); if (cell(x, z) === 2) fishShade(pl, x, z, r, 1.1); } }
    const c = W.camp; if (lod && c && ckey(c.x, c.z) === key) { camp(pl, c.x, c.z, R); for (const [u, v, q] of [[-3.5, -2.5, 1.6], [1.4, 2.2, 1.1], [-.9, -3.6, .4], [-.9, -.9, .5], [3.4, -1.6, .8], [4.6, 1.7, .7]]) S.post(sol, c.x + u, c.z + v, q); } }
  yield;
  // ----- trees -----
  const pts = [], used = new Set();
  // a trunk needs a little room: not on a paved lot, and not at the edge of a road, a path or a wall
  const paved = (x, z) => { for (const [dx, dz] of [[1.7, 0], [-1.7, 0], [0, 1.7], [0, -1.7]]) { const c = cell(x + dx, z + dz); if (c === 3 || c === 1) return true; }
    for (const l of W.lots) if (x > l.b[0] - 2 && x < l.b[2] + 2 && z > l.b[1] - 2 && z < l.b[3] + 2) for (const [dx, dz] of [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) if (pip(l.p, x + dx, z + dz)) return true; return false; };
  // No tree stands at a wall, or in the way from a front door to the street.
  const ways = [], _tw = {}; for (const b of blist) { if (b.kind || b.big || !(b.front >= 0)) continue; const p = b.p, i = b.front, ax = p[i * 2], az = p[i * 2 + 1], dx = p[i * 2 + 2] - ax, dz = p[i * 2 + 3] - az, L = hyp(dx, dz); if (L < 2.8) continue;
    const k = Math.max(1, Math.floor(L / 3.3)), t = (Math.min(k - 1, Math.max(1, Math.floor(k / 2))) + .5) / k, nx = dz / L * b.sgn, nz = -dx / L * b.sgn; ways.push(ax + dx * t, az + dz * t, nx, nz); }
  const inWay = (x, z) => { for (let i = 0; i < ways.length; i += 4) { const ex = x - ways[i], ez = z - ways[i + 1], along = ex * ways[i + 2] + ez * ways[i + 3]; if (along > -1 && along < 9 && Math.abs(ex * ways[i + 3] - ez * ways[i + 2]) < 2.6) return true; } return false; };
  const take = (x, z, kind, h = 0) => { if (x < x0 || x >= x0 + CH || z < z0 || z >= z0 + CH || cell(x, z) !== 0 || paved(x, z) || W.wall(x, z, kind === 4 ? 1.2 : 3, _tw).hit || inWay(x, z) || W.keepClear.some(([cx, cz, r]) => (x - cx) ** 2 + (z - cz) ** 2 < r * r)) return; const k = Math.floor(x / 4) + ',' + Math.floor(z / 4); if (used.has(k)) return; used.add(k); pts.push(x, z, kind, h); };
  // Real trees stand where the lidar survey found them, with their real height. Without the survey, trees are scattered.
  const real = W.realTrees.get(key);
  if (real) { for (let i = 0; i < real.length && pts.length < 4400; i += 3) { const x = real[i] + .5, z = real[i + 1] + .5, h = real[i + 2]; take(x, z, h < 3.3 ? 4 : hash2(x, z) < .14 ? 2 : 5, h); if (i % 300 === 0 && late()) yield; } }
  else {
  for (const o of W.polyIdx.get(key) || []) { const a = Math.max(o.bb[0], x0), b = Math.max(o.bb[1], z0), c = Math.min(o.bb[2], x0 + CH), d = Math.min(o.bb[3], z0 + CH); if (c <= a || d <= b) continue; const n = Math.min(900, (c - a) * (d - b) / o.per); for (let i = 0; i < n; i++) { const x = a + R() * (c - a), z = b + R() * (d - b); if (pip(o.p, x, z)) take(x, z, 0); } if (late()) yield; }
    const st = W.streamIdx.get(key); if (st) for (let i = 0; i < st.length; i += 5) for (const sd of [-1, 1]) if (R() < .55) { const off = st[i + 4] / 2 + 5 + R() * 22; take(st[i] - st[i + 3] * off * sd, st[i + 1] + st[i + 2] * off * sd, R() < .3 ? 2 : 0); }
  for (const b of blist) if (!b.big && !b.look) for (let k = 0; k < 2; k++) { const a = R() * 6.28, r = Math.sqrt(b.area) * .55 + 4 + R() * 6; take(b.cx + Math.cos(a) * r, b.cz + Math.sin(a) * r, 1); } }
  const oaks = W.oakIdx.get(key); if (oaks) for (let i = 0; i < oaks.length; i += 2) take(oaks[i], oaks[i + 1], 3);
  const mt = W.M.trees; for (let i = 0; i < mt.length; i += 2) take(mt[i], mt[i + 1], 1);
  // ----- groups in open grass: a few finished things together, so that a large lawn is composed and not empty -----
  if (lod) { const G0 = 34, far = (x, z, d) => { for (let i = 0; i < pts.length; i += 4) if (Math.abs(pts[i] - x) < d && Math.abs(pts[i + 1] - z) < d) return false; return true; }, rockC = [0xa7ada4, 0x979d96, 0xb5b9ae];
    for (let gx = 0; gx < CH; gx += G0) for (let gz = 0; gz < CH; gz += G0) { const hx = Math.floor((x0 + gx) / G0), hz = Math.floor((z0 + gz) / G0), h = hash2(hx * 1.3 + 5, hz * 1.7 - 9); if (h > .5) continue;
      const x = x0 + gx + 6 + hash2(hx, hz + 40) * (G0 - 12), z = z0 + gz + 6 + hash2(hx + 40, hz) * (G0 - 12); let open = true; for (const [dx, dz] of [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5], [3.5, 3.5], [-3.5, -3.5]]) if (cell(x + dx, z + dz) !== 0) open = false;
      if (!open || paved(x, z) || W.wall(x, z, 11, _tw).hit || !far(x, z, 6) || W.keepClear.some(([cx, cz, r]) => (x - cx) ** 2 + (z - cz) ** 2 < (r + 4) * (r + 4))) continue;
      const a = h * 40, ca = Math.cos(a), sa = Math.sin(a), at = (u, v) => [x + u * ca - v * sa, z + u * sa + v * ca], shade = (px, pz, r) => disc(pl, px - .25, .131, pz - .22, r, C(0x4f8c3d), 12), kind = Math.floor(h * 6) % 3;
      const rock = (u, v, q) => { const [px, pz] = at(u, v); shade(px, pz, q * 1.25); blob(acc, px, q * .28, pz, q * 1.25, q * .62, q, C(rockC[Math.floor(hash2(px, pz) * 3)]), 7); S.dome(sol, px, pz, q * 1.1, q * .28, q * .62); };      // a kid can walk up onto a rock
      const bush = (u, v, q) => { const [px, pz] = at(u, v), g = C(GREENS[Math.floor(hash2(px * 2, pz) * GREENS.length)]); shade(px, pz, q * 1.1); blob(pl, px, q * .5, pz, q, q * .72, q * .9, g, 8); blob(pl, px + q * .5, q * .8, pz + q * .3, q * .6, q * .5, q * .6, C(g).multiplyScalar(1.12), 7); S.post(sol, px + q * .05, pz + q * .03, q * .98, q * 1.3); };
      if (kind === 0) { rock(0, 0, 1.1); rock(1.5, .5, .6); rock(-.9, 1.2, .38); bush(-1.9, -.6, .8); }
      else if (kind === 1) { const [bx, bz] = at(0, 0); berryBush(pl, bx, bz, 1.15, R, sol); rock(2.1, .7, .55); bush(-2.2, .9, .7); rock(-1.2, -1.6, .3); }
      else { const [lx, lz] = at(0, 0), [tx, tz] = at(2.3, 1.1), bark = C(0x8a6238); shade(lx, lz, 1.5); box(acc, lx, .3, lz, 2.9, .56, .6, -a, bark); for (const e of [-1.45, 1.45]) { const [ex, ez] = at(e, 0); box(acc, ex, .3, ez, .06, .5, .52, -a, C(0xd9b382)); }      // a fallen log with pale cut ends, and a stump
        cyl(acc, tx, 0, tz, .42, .36, .5, bark, 8); disc(acc, tx, .51, tz, .36, C(0xd9b382), 8); S.box(sol, lx, lz, 2.96, .6, -a, .58); S.round(sol, tx, tz, .4, .51); bush(-2, 1.2, .65); rock(1.2, -1.5, .34); } } }
  const nT = pts.length / 4; let foliage = null;
  yield;
  if (nT) {
    const tr = new THREE.InstancedMesh(lod ? G.trunk : G.trunkFar, G.trunkMat, nT), bl = new THREE.InstancedMesh(lod ? G.blob : G.blobFar, G.leafMat, nT * 5), cn = new THREE.InstancedMesh(lod ? G.cone : G.coneFar, G.coneMat, nT * 3); tr.count = bl.count = cn.count = 0; const sh = new THREE.InstancedMesh(G.shade, G.shadeMat, nT); sh.count = 0; sh.renderOrder = 1; bl.userData.tree = []; cn.userData.tree = [];
    // Where trees stand close together, the ground is a wood floor: fallen leaves, ferns, a log or mushrooms here and there.
    const near = new Map(), nkey = (x, z) => Math.floor(x / 9) + ',' + Math.floor(z / 9); for (let i = 0; i < pts.length; i += 4) if (pts[i + 2] !== 4) { const k = nkey(pts[i], pts[i + 1]); near.set(k, (near.get(k) || 0) + 1); }
    const dense = (x, z) => { let n = 0; const gx = Math.floor(x / 9), gz = Math.floor(z / 9); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) n += near.get((gx + a) + ',' + (gz + b)) || 0; return n; };
    const LITTER = [0x4c8f3c, 0x529640, 0x6fb555, 0x4a8a3a], LEAF = [0xc98a3a, 0xb5652e, 0xd9a441, 0x8f5a2a];
    const woodFloor = (x, z, s) => { const h = hash2(x * 1.9, z * 2.7), a0 = h * 6.28;
      for (let k = 0; k < 3; k++) { const a = a0 + k * 2.2, r = (.8 + hash2(x + k, z) * .8) * s, px = x + Math.cos(a) * r * 1.6, pz = z + Math.sin(a) * r * 1.6; if (cell(px, pz) !== 0) continue; const i0 = pl.count, col = C(LITTER[Math.floor(hash2(px, pz) * 4)]), n = 12; pl.v(px, .129 + k * .001, pz, 0, 1, 0, col);      // a ragged patch of old leaves
        for (let j = 0; j < n; j++) { const b = j / n * 6.2832, rr = r * (.86 + hash2(px + j * 3.1, pz - j) * .28); pl.v(px + Math.cos(b) * rr, .129 + k * .001, pz + Math.sin(b) * rr * .8, 0, 1, 0, col); } for (let j = 0; j < n; j++) pl.idx.push(i0, i0 + 1 + (j + 1) % n, i0 + 1 + j); }
      for (let k = 0; k < 7; k++) { const a = a0 + k * 1.7, r = (.8 + hash2(x - k, z + k) * 2.6) * s, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, t = hash2(px * 3, pz * 3) * 6.28, c = C(LEAF[k % 4]), w = .09; if (cell(px, pz) !== 0) continue;      // single fallen leaves in warm colours
        tri(pl, [px + Math.cos(t) * w * 2, .134, pz + Math.sin(t) * w * 2], [px - Math.sin(t) * w, .134, pz + Math.cos(t) * w], [px + Math.sin(t) * w, .134, pz - Math.cos(t) * w], c); tri(pl, [px - Math.cos(t) * w * 1.4, .134, pz - Math.sin(t) * w * 1.4], [px + Math.sin(t) * w, .134, pz - Math.cos(t) * w], [px - Math.sin(t) * w, .134, pz + Math.cos(t) * w], c); }
      if (h < .45) { const a = a0 + 1, r = (1.5 + h * 3) * s, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, g1 = C(0x2f7d3a), g2 = C(0x46994a); if (cell(px, pz) === 0) for (let k = 0; k < 7; k++) { const b = k / 7 * 6.2832 + h, L = .55 + hash2(px + k, pz) * .25, ca = Math.cos(b), sa = Math.sin(b), w = .11;      // a fern: a ring of fronds that bend out
        tri(pl, [px - sa * w, .16, pz + ca * w], [px + sa * w, .16, pz - ca * w], [px + ca * L * .6, .16 + L * .62, pz + sa * L * .6], k % 2 ? g1 : g2); tri(pl, [px + ca * L * .6 - sa * w * .8, .16 + L * .62, pz + sa * L * .6 + ca * w * .8], [px + ca * L * .6 + sa * w * .8, .16 + L * .62, pz + sa * L * .6 - ca * w * .8], [px + ca * L * 1.15, .16 + L * .38, pz + sa * L * 1.15], k % 2 ? g1 : g2); } }
      else if (h > .9) { const a = a0 + 2.5, r = 1.2 * s, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (cell(px, pz) === 0) for (const [dx, dz, q] of [[0, 0, 1], [.24, .1, .7], [-.1, .22, .55]]) { cyl(acc, px + dx, 0, pz + dz, .035 * q, .045 * q, .2 * q, C(0xf2ead8), 6); blob(acc, px + dx, .2 * q, pz + dz, .13 * q, .07 * q, .13 * q, C(0xd9503a), 7); } }      // three small mushrooms
      else if (h > .82) { const a = a0 + 4, r = 2.4 * s, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (cell(px, pz) === 0 && cell(px + 1.4, pz) === 0 && cell(px - 1.4, pz) === 0) { box(acc, px, .28, pz, 2.4, .5, .5, a, C(0x7a5632)); for (const e of [-1.2, 1.2]) box(acc, px + Math.cos(a) * e, .28, pz - Math.sin(a) * e, .05, .44, .44, a, C(0xd9b382)); S.box(sol, px, pz, 2.45, .5, a, .53); } } };      // a fallen log
    for (let i = 0; i < pts.length; i += 4) { const x = _tree.x = pts[i], z = _tree.z = pts[i + 1], kind = pts[i + 2], high = pts[i + 3], s = high ? clamp(high / (kind === 2 ? 9.5 : kind === 4 ? 2.6 : 6.4), .45, 2.5) : kind === 3 ? 1.35 + R() * .3 : .8 + R() * .7, ty = R();
      put(sh, x + .4 * s, .27, z + .3 * s, 0, (kind === 4 ? 1.5 : 2.7) * s, 1, (kind === 4 ? 1.3 : 2.3) * s);
      if (kind === 2 || kind === 3 || kind === 5 || kind !== 4 && ty < .86) S.post(sol, x, z, (kind === 2 ? .3 : kind === 3 || ty < .62 ? .4 : .3) * s);
      if (kind === 2) crowns.push(x, 1.6 + 3.2 * s, z, 2.3 * s, x, 1.6 + .9 * s, z, 1.7 * s); else if (kind === 3 || kind === 5 || kind < 4 && ty < .62) crowns.push(x, 4 * s, z, 2.5 * s); else if (kind !== 4 && ty < .86) crowns.push(x, 1 + 2.2 * s, z, 2.3 * s);
      if (lod && kind !== 4 && dense(x, z) >= 4 && cell(x, z) === 0) woodFloor(x, z, Math.min(s, 1.4));
      if (lod && kind !== 4 && hash2(x * 3.1, z * 2.3) < .6) { const ba = hash2(x, z * 1.7) * 6.28, g1 = C(0x3f8f3a), g2 = C(0x57a747), n = 6 + Math.floor(hash2(x * 5.3, z) * 4); for (let k = 0; k < n; k++) { const a = ba + k * 6.2832 / n + hash2(x + k, z) * .5, r = (.3 + hash2(x, z + k) * .22) * s, hh = .32 + hash2(x * 2 + k, z) * .34, ca = Math.cos(a), sa = Math.sin(a), bx = x + ca * r, bz = z + sa * r, w = .085; tri(pl, [bx - sa * w, .15, bz + ca * w], [bx + sa * w, .15, bz - ca * w], [bx + ca * hh * .45, .15 + hh, bz + sa * hh * .45], k % 2 ? g1 : g2); } }      // blades of grass at the foot of the trunk, where a mower does not reach
      if (kind === 2) { put(tr, x, 0, z, 0, .5 * s, 2.2, .5 * s, BARKC); const g = pk(DARKS); for (let k = 0; k < 3; k++) put(cn, x, 1.6 + k * 2.3 * s, z, R() * 6, (1.9 - k * .45) * s, 3.6 * s, (1.9 - k * .45) * s, g); }
      else if (kind === 3 || kind === 5 || kind < 4 && ty < .62) { const v = hash2(x * 1.7 + 3, z * 1.3), birch = kind !== 3 && v > .9, g = kind === 3 ? pk(DARKS) : birch ? pk(BIRCH) : v < .05 ? 0x8f3f3a : v < .1 ? 0x9a6a3a : pk(GREENS), th = 2.2 * s, Rr = (birch ? 2 : 2.4) * s, a = R() * 6.28; put(tr, x, 0, z, R() * 6, (birch ? .38 : .55) * s, th + .6, (birch ? .38 : .55) * s, birch ? 0xe9e2d6 : BARKC); { const sv = hash2(x * .7 + 9, z * .9 - 4), wx = sv < .34 ? 1.2 : sv < .7 ? 1 : .84, hy = sv < .34 ? .72 : sv < .7 ? .9 : 1.14; put(bl, x, th + Rr * .75 * hy / .88, z, R() * 6, Rr * wx, Rr * hy, Rr * wx, g); }      // three crown shapes: wide, round and tall put(bl, x + Math.cos(a) * Rr * .55, th + Rr * 1.25, z + Math.sin(a) * Rr * .55, 0, Rr * .62, Rr * .56, Rr * .62, _col.set(g).offsetHSL(0, 0, .06).getHex()); put(bl, x - Math.cos(a) * Rr * .6, th + Rr * .55, z - Math.sin(a) * Rr * .6, 0, Rr * .6, Rr * .5, Rr * .6, _col.set(g).offsetHSL(0, 0, -.04).getHex());
        if (lod) { put(bl, x + Math.cos(a + 1.9) * Rr * .68, th + Rr * .8, z + Math.sin(a + 1.9) * Rr * .68, a, Rr * .56, Rr * .5, Rr * .56, _col.set(g).offsetHSL(.01, .03, .03).getHex()); put(bl, x + Math.cos(a - 1.8) * Rr * .62, th + Rr * .95, z + Math.sin(a - 1.8) * Rr * .62, a * 2, Rr * .52, Rr * .46, Rr * .52, _col.set(g).offsetHSL(-.01, 0, -.02).getHex()); } }
      else if (kind !== 4 && ty < .86) { const g = pk(DARKS); put(tr, x, 0, z, 0, .4 * s, 1.4, .4 * s, BARKC); for (let k = 0; k < 3; k++) put(cn, x, 1 + k * 1.5 * s, z, R() * 6, (2.1 - k * .5) * s, 2.6 * s, (2.1 - k * .5) * s, g); }
      else { const g = pk(GREENS), Rr = 1.1 * s; put(bl, x, Rr * .6, z, 0, Rr * 1.2, Rr * .8, Rr * 1.2, g); put(bl, x + Rr * .8, Rr * .45, z + Rr * .3, 0, Rr * .8, Rr * .6, Rr * .8, g); } }
    for (const m of [tr, bl, cn, sh]) { if (!m.count) { m.dispose(); continue; } m.castShadow = false; m.userData.shared = true; m.geometry.userData.shared = true; m.frustumCulled = false; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(x0 + CH / 2, 5, z0 + CH / 2), CH); m.frustumCulled = true; group.add(m); }
    foliage = [bl, cn].map(m => m.count ? m : null);
  }
  // ----- street-name blades (one small texture per chunk) -----
  yield;
  if (signs.length && lod) group.add(signMesh(signs));
  yield;
  if (boards.length) group.add(boardMesh(boards));
  // The meshes are made here, after the trees and the groups have added their rocks, logs and low plants.
  if (acc.count) { const m = acc.mesh(solidMat); m.castShadow = m.receiveShadow = true; group.add(m); }
  if (pl.count) group.add(pl.mesh(plainMat));
  return { cx, cz, lod, group, sol, foliage, crowns };
}
function signMesh(signs) {
  const names = [...new Set(signs.flatMap(s => s.names))], rows = names.length, cv = document.createElement('canvas'); cv.width = 512; cv.height = rows * 64; const c = cv.getContext('2d');
  names.forEach((n, i) => { c.fillStyle = '#1f7a4a'; c.fillRect(0, i * 64, 512, 64); c.strokeStyle = '#fff'; c.lineWidth = 4; c.strokeRect(4, i * 64 + 4, 504, 56); c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.textAlign = 'center'; let px = 38; c.font = `700 ${px}px "Arial Rounded MT Bold", system-ui, sans-serif`; while (c.measureText(n).width > 480 && px > 16) { px -= 2; c.font = `700 ${px}px "Arial Rounded MT Bold", system-ui, sans-serif`; } c.fillText(n, 256, i * 64 + 33); });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const pos = [], uv = [], idx = [];
  for (const s of signs) s.names.forEach((n, bi) => { const row = names.indexOf(n), v0 = 1 - (row + 1) / rows, v1 = 1 - row / rows, y = 3.05 - bi * .5, a = s.dirs[bi];
    for (const sg of [1, -1]) { const dx = Math.cos(a) * sg * 1.3, dz = Math.sin(a) * sg * 1.3, ox = -Math.sin(a) * sg * .03, oz = Math.cos(a) * sg * .03, b = pos.length / 3;
      pos.push(s.x - dx + ox, y, s.z - dz + oz, s.x + dx + ox, y, s.z + dz + oz, s.x + dx + ox, y + .42, s.z + dz + oz, s.x - dx + ox, y + .42, s.z - dz + oz); uv.push(0, v0, 1, v0, 1, v1, 0, v1); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex })); m.userData.tex = tex; return m;
}

// One flat face with any number of corners. `out` points away from the inside, so the light falls on the right side.
const _fa = new THREE.Vector3(), _fb = new THREE.Vector3(), _fn = new THREE.Vector3();
function face(acc, pts, c, out) {
  _fa.set(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]); _fb.set(pts[2][0] - pts[0][0], pts[2][1] - pts[0][1], pts[2][2] - pts[0][2]);
  _fn.crossVectors(_fa, _fb).normalize(); if (_fn.x * out[0] + _fn.y * out[1] + _fn.z * out[2] < 0) _fn.negate();
  const s = acc.count; for (const q of pts) acc.v(q[0], q[1], q[2], _fn.x, _fn.y, _fn.z, c);
  for (let i = 1; i < pts.length - 1; i++) acc.idx.push(s, s + i, s + i + 1);
}
// A front gable: a short wing with its own pointed roof and a round window, which gives a plain box the outline of a home.
function gable(acc, x0, z0, tx, tz, nx, nz, w, h, rise, wall, kind, roofC, trim, glass) {
  const hw = w / 2, D = .9, e = .35, f = .3, B = -2.6, top = h + rise, low = h - e * rise / hw + .08;
  const P = (a, y, d) => [x0 + tx * a + nx * d, y, z0 + tz * a + nz * d];
  acc.m = kind; face(acc, [P(-hw, 0, D), P(hw, 0, D), P(hw, h, D), P(0, top, D), P(-hw, h, D)], wall, [nx, 0, nz]);
  for (const s of [-1, 1]) face(acc, [P(s * hw, 0, 0), P(s * hw, 0, D), P(s * hw, h, D), P(s * hw, h, 0)], wall, [tx * s, 0, tz * s]);
  acc.m = 3; for (const s of [-1, 1]) face(acc, [P(0, top + .08, B), P(0, top + .08, D + f), P(s * (hw + e), low, D + f), P(s * (hw + e), low, B)], roofC, [tx * s * .6, 1, tz * s * .6]);
  acc.m = 0; face(acc, [P(-hw - e, low, B), P(hw + e, low, B), P(0, top + .08, B)], roofC, [-nx, 0, -nz]);
  for (const s of [-1, 1]) face(acc, [P(s * (hw + e), low, D + f + .01), P(0, top + .08, D + f + .01), P(0, top - .2, D + f + .01), P(s * (hw + e - .1), low - .26, D + f + .01)], trim, [nx, 0, nz]);
  if (rise > 1.1) { const [x, y, z] = P(0, h + rise * .36, D); blob(acc, x, y, z, .36, .36, .36, trim, 10); blob(acc, x + nx * .13, y, z + nz * .13, .27, .27, .27, glass, 8); }
}
// ---------- one house ----------
function house(acc, b, lod, boards) {
  const p = b.p, n = b.n_, R = rng(b.seed * 2654435761), h = b.h, pk = a => a[Math.floor(R() * a.length)];
  const lk = b.look, wallHex = lk ? (pk(WALLS), lk.wall) : b.big ? pk([0xe9e4d8, 0xd9c7a8, 0xc9d3dc, 0xe0b9a0]) : WALLS[(Math.floor(R() * WALLS.length) + b.seed * 5) % WALLS.length], wc = C(wallHex), base = C(wallHex).multiplyScalar(.8);
  acc.m = b.big ? (b.seed % 2 ? 2 : 7) : lk || b.seed % 3 === 0 ? 2 : 1; walls(acc, p, n, 0, .45, base, b.sgn); if (b.big) { walls(acc, p, n, .45, h - .6, wc, b.sgn); walls(acc, p, n, h - .6, h, C(wallHex).multiplyScalar(.84), b.sgn); } else { walls(acc, p, n, .45, h - .86, wc, b.sgn); walls(acc, p, n, h - .86, h - .32, C(wallHex).multiplyScalar(.8), b.sgn); } acc.m = 0;      // the band below the eaves is in shade
  ribbon(acc, p, b.big ? 1.6 : 1.1, .156, C(0x4f8c3d), false);      // a dark edge on the lawn where the wall meets the ground
  const trim = C(0xfffaf0); if (!b.big) walls(acc, p, n, h - .32, h, trim, b.sgn);          // a white board under the eaves
  const sh = new THREE.Shape(); sh.moveTo(p[0], -p[1]); for (let i = 1; i < n; i++) sh.lineTo(p[i * 2], -p[i * 2 + 1]);
  let rg;
  if (b.big) rg = new THREE.ExtrudeGeometry(sh, { depth: .7, bevelEnabled: true, bevelThickness: .2, bevelSize: .5, bevelOffset: 0, bevelSegments: 1 });
  const ins = Math.min(3.4, b.minD * .36), rh = b.ridge ? clamp(b.ridge - h, .5, ins * 1.25) : ins * .62;
  if (!b.big) { rg = new THREE.ExtrudeGeometry(sh, { depth: .05, bevelEnabled: true, bevelThickness: rh, bevelSize: ins + .55, bevelOffset: -ins, bevelSegments: 1 }); }
  if (!b.big && lod) { const eaves = new THREE.ExtrudeGeometry(sh, { depth: .16, bevelEnabled: true, bevelThickness: .02, bevelSize: .62, bevelOffset: 0, bevelSegments: 1 }); eaves.translate(0, 0, h - .2); appendExtrude(acc, eaves, C(0xfffaf0)); }
  const roofC = C(lk ? (pk(ROOFS), lk.roof) : b.big ? pk([0xb9bec6, 0xa8adb5, 0xc7b9a6]) : ROOFS[(Math.floor(R() * ROOFS.length) + b.seed * 3) % ROOFS.length]); rg.translate(0, 0, h); acc.m = b.big ? 0 : 3; appendExtrude(acc, rg, roofC, b.big ? undefined : h + .02); acc.m = 0;
  if (b.big) { for (let k = 0; k < Math.min(4, b.area / 400); k++) { const a = R() * 6.28, r = R() * b.minD * .25; box(acc, b.cx + Math.cos(a) * r, h + 1.3, b.cz + Math.sin(a) * r, 2.2, 1.2, 1.8, R() * 3, C(0xd0d4d8)); } }
  else if (R() < .6) box(acc, b.cx + (R() - .5) * b.minD * .3, h + 1.2, b.cz + (R() - .5) * b.minD * .3, .8, 2.6, .8, 0, C(0xb5654a));
  if (!lod) return;
  if (!b.big) for (let i = 0; i < n; i++) box(acc, p[i * 2], h / 2, p[i * 2 + 1], .22, h, .22, 0, trim);        // corner boards
  else if (n <= 14) for (let i = 0; i < n; i++) box(acc, p[i * 2], h / 2, p[i * 2 + 1], .5, h, .5, 0, C(wallHex).multiplyScalar(.9));        // a large building has a pier at each corner
  const white = C(0xfffaf0), glass = C(0x6fbfe0), doorC = C(lk ? (pk(DOORS), lk.door) : DOORS[(Math.floor(R() * DOORS.length) + b.seed * 2) % DOORS.length]), garC = C(lk ? lk.garage : 0xcfd6dc), shut = lk ? C(lk.shutter) : !b.big && b.seed % 3 ? C(SHUTTERS[b.seed % SHUTTERS.length]) : null;
  for (let i = 0; i < n; i++) {
    const ax = p[i * 2], az = p[i * 2 + 1], dx = p[i * 2 + 2] - ax, dz = p[i * 2 + 3] - az, L = hyp(dx, dz); if (L < 2.8) continue;
    const nx = dz / L * b.sgn, nz = -dx / L * b.sgn, rot = -Math.atan2(dz, dx), k = Math.max(1, Math.floor(L / 3.3)), front = i === b.front;
    const doorAt = Math.min(k - 1, Math.max(1, Math.floor(k / 2))), wing = front && !b.big && k > 2 && b.seed % 4 ? (doorAt + 1 < k ? doorAt + 1 : doorAt - 1) : -1;
    for (let j = 0; j < k; j++) { const t = (j + .5) / k, out = j === wing ? .94 : .04, x = ax + dx * t + nx * out, z = az + dz * t + nz * out;
      if (j === wing) { const w = Math.min(L / k * .96, 4.8); gable(acc, ax + dx * t, az + dz * t, dx / L, dz / L, nx, nz, w, h, Math.min(w * .38, rh + .45), wc, lk || b.seed % 3 === 0 ? 2 : 1, roofC, trim, glass); }
      if (front && !b.big && !b.nodrive && k > 1 && j === 0) { box(acc, x, 1.25, z, 2.9, 2.5, .16, rot, white); box(acc, x, 1.15, z, lk ? 4.6 : 2.6, 2.3, .22, rot, garC); for (let s = 0; s < 3; s++) box(acc, x, .6 + s * .55, z, lk ? 4.6 : 2.6, .05, .26, rot, C(garC).multiplyScalar(.82)); { const gw = lk ? 4.6 : 2.6, np = lk ? 6 : 4; for (let q = 0; q < np; q++) { const o = (q + .5) / np * gw - gw / 2; box(acc, x + dx / L * o, 1.98, z + dz / L * o, gw / np * .62, .3, .27, rot, glass); if (q) box(acc, x + dx / L * (o - gw / np / 2), 1.15, z + dz / L * (o - gw / np / 2), .04, 2.2, .26, rot, C(garC).multiplyScalar(.9)); } box(acc, x, .98, z, .5, .07, .32, rot, C(0x6b7078)); } if (lk && lk.star && boards) boards.push({ x: x + nx * .2, y: 3.9, z: z + nz * .2, nx, nz, w: 3.2, h: .6, text: '★', bg: '#' + wc.getHexString(THREE.SRGBColorSpace), fg: '#2a2622' }); continue; }
      if (front && j === Math.min(k - 1, Math.max(1, Math.floor(k / 2)))) { box(acc, x, 1.15, z, 1.5, 2.3, .16, rot, white); box(acc, x, 1.05, z, 1.15, 2.1, .24, rot, doorC); box(acc, x + nx * .7, .1, z + nz * .7, 1.8, .2, 1.3, rot, C(0xd8d4c8));
        if (b.big) { const aw = C(pk(DOORS)); for (const sd of [-1, 1]) { box(acc, x + dx / L * sd * 1.05, 1.05, z + dz / L * sd * 1.05, .8, 2.1, .2, rot, white); box(acc, x + dx / L * sd * 1.05, 1.1, z + dz / L * sd * 1.05, .6, 1.8, .24, rot, glass); cyl(acc, x + nx * 1.7 + dx / L * sd * 1.6, .2, z + nz * 1.7 + dz / L * sd * 1.6, .09, .09, 2.5, white, 8); }
          box(acc, x + nx * .95, 2.78, z + nz * .95, 3.8, .2, 1.9, rot, aw); box(acc, x + nx * 1.88, 2.6, z + nz * 1.88, 3.8, .34, .06, rot, white); }      // glass at each side of the door, and an awning on two posts
        if (!b.big) for (let q = 0; q < 4; q++) { const sx = x + nx * (2.1 + q * 1.3) + dx / L * (q % 2 ? .22 : -.22), sz = z + nz * (2.1 + q * 1.3) + dz / L * (q % 2 ? .22 : -.22); if (cell(sx, sz) === 0) { disc(acc, sx + .06, .2, sz + .08, .56, C(0x4d9a3c), 8); disc(acc, sx, .215, sz, .5, C(0xd8cfbb), 8); } } blob(acc, x + nx * .16 + dx / L * .4, 1.05, z + nz * .16 + dz / L * .4, .07, .07, .07, K.yellow, 6);
        if (!b.big) { acc.m = 3; box(acc, x + nx * .85, 2.72, z + nz * .85, 2.5, .16, 1.9, rot, roofC); acc.m = 0; for (const s of [-1.05, 1.05]) cyl(acc, x + nx * 1.6 + dx / L * s, .2, z + nz * 1.6 + dz / L * s, .09, .09, 2.45, white, 8); for (const s of [-1.5, 1.5]) cyl(acc, x + nx * .5 + dx / L * s, 0, z + nz * .5 + dz / L * s, .22, .17, .4, C(0xb5654a), 8), blob(acc, x + nx * .5 + dx / L * s, .6, z + nz * .5 + dz / L * s, .3, .28, .3, C(s > 0 ? 0x4a9f3f : 0x57ad45), 8); }
        continue; }
      for (let y = 1.75; y < h - 1; y += 3.2) { box(acc, x, y, z, 1.25, 1.35, .18, rot, white); box(acc, x, y, z, .95, 1.05, .24, rot, glass); box(acc, x, y, z, .06, 1.05, .28, rot, white); box(acc, x, y + .05, z, .95, .05, .28, rot, white); box(acc, x + nx * .08, y - .7, z + nz * .08, 1.45, .09, .3, rot, white);
        if (!b.big && y < 2 && (b.seed + i + j) % 3 === 0) { box(acc, x + nx * .2, y - .9, z + nz * .2, 1.2, .24, .3, rot, C(0x8a5d3b)); for (let f = -1; f <= 1; f++) blob(acc, x + nx * .2 + dx / L * f * .38, y - .7, z + nz * .2 + dz / L * f * .38, .17, .15, .17, C([0xff6a8a, 0xffd23f, 0xffffff, 0xd070ff][(b.seed + f + 4) % 4]), 6); }
        if (shut) box(acc, x, y, z, 1.95, 1.3, .12, rot, shut); }
      if (!b.big && R() < .5) { const g = C(pk([0x4a9f3f, 0x57ad45, 0x3f9440])), w = .75 + R() * .3; blob(acc, x + nx * .9, .45, z + nz * .9, w, .6, .7, g, 9); blob(acc, x + nx * 1.0 + dx / L * .45, .8, z + nz * 1.0 + dz / L * .45, w * .55, .42, .5, C(g).multiplyScalar(1.12), 8); }
      else if (!b.big && R() < .12) { for (let f = 0; f < 3; f++) blob(acc, x + nx * .8 + (f - 1) * .5 * dx / L, .25, z + nz * .8 + (f - 1) * .5 * dz / L, .2, .2, .2, C(pk([0xff6a8a, 0xffd23f, 0xffffff, 0xd070ff])), 5); }
    }
  }
}

// A baseball or softball field: green outfield, a sand infield around home plate, foul lines, three bases and the pitcher's mound.
// Home plate is the corner of the field that is farthest from its middle. Returns false if the outline has no such corner.
function diamond(flat, p) {
  const n = p.length / 2 - 1; if (n < 4) return false; const [cx, cz] = centroid(p.slice(0, n * 2)); let hi = 0, far = 0;
  for (let i = 0; i < n; i++) { const d = hyp(p[i * 2] - cx, p[i * 2 + 1] - cz); if (d > far) { far = d; hi = i; } }
  const hx = p[hi * 2], hz = p[hi * 2 + 1], dir = (st) => { let i = hi, dx = 0, dz = 0, l = 0; for (let q = 0; q < n - 1 && l < 15; q++) { i = (i + st + n) % n; dx = p[i * 2] - hx; dz = p[i * 2 + 1] - hz; l = hyp(dx, dz); } dx /= l || 1; dz /= l || 1; let len = 0; while (len < far * 2.2 && pip(p, hx + dx * (len + 2) + (cx - hx) / far * 1.5, hz + dz * (len + 2) + (cz - hz) / far * 1.5)) len += 2; return [dx, dz, len]; };      // a foul line goes along the outline from home plate, to the place where it leaves the field
  let [ax, az, al] = dir(-1), [bx, bz, bl] = dir(1); const dot = ax * bx + az * bz; if (dot < -.35 || dot > .55 || Math.min(al, bl) < 18) return false;
  const R = Math.min(al, bl), r = Math.min(27.4, R * .34), sand = C(0xe0c48a), grass = C(0x6cc24a), white = C(0xffffff), mx = ax + bx, mz = az + bz, ml = hyp(mx, mz) || 1, ux = mx / ml, uz = mz / ml;
  fill(flat, p, .14, grass);
  const fan = [hx, hz], rad = r * 1.55, a0 = Math.atan2(az, ax); let a1 = Math.atan2(bz, bx), da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
  for (let k = 0; k <= 12; k++) { const an = a0 + da * k / 12; fan.push(hx + Math.cos(an) * rad, hz + Math.sin(an) * rad); } fan.push(hx, hz); fill(flat, fan, .146, sand);
  const b1 = [hx + ax * r, hz + az * r], b3 = [hx + bx * r, hz + bz * r], b2 = [hx + (ax + bx) * r, hz + (az + bz) * r], k = .86, q = (pt) => [hx + ux * r * .18 + (pt[0] - hx) * k, hz + uz * r * .18 + (pt[1] - hz) * k];
  { const h0 = q([hx, hz]), q1 = q(b1), q2 = q(b2), q3 = q(b3); fill(flat, [...h0, ...q1, ...q2, ...q3, ...h0], .152, grass); }
  disc(flat, hx + ux * r * .7, .156, hz + uz * r * .7, 2.7, sand, 14); box(flat, hx + ux * r * .7, .17, hz + uz * r * .7, .6, .06, .16, 0, white);
  disc(flat, hx + ux * .6, .156, hz + uz * .6, 3.6, sand, 14);
  ribbon(flat, [hx, hz, hx + ax * (al - .5), hz + az * (al - .5)], .16, .162, white, false); ribbon(flat, [hx, hz, hx + bx * (bl - .5), hz + bz * (bl - .5)], .16, .162, white, false);
  for (const b of [b1, b2, b3]) box(flat, b[0], .19, b[1], .5, .08, .5, Math.atan2(ux, uz) + .785, white);
  disc(flat, hx + ux * .5, .166, hz + uz * .5, .34, white, 5);
  return true;
}

// Painted parking spaces. The rows go along the longest side of the lot: two rows of spaces nose to nose, then a lane to drive in.
// stallAt(lot, x, z) gives the middle of the space nearest to a point, so that parked cars stand in the spaces.
const SW_ = 2.7, SD = 5.4, ROW = 17.5;
function lotFrame(o) { if (o.fr) return o.fr; const p = o.p, n = p.length / 2 - 1, [cx, cz] = centroid(p.slice(0, n * 2)); let bl = 0, ang = 0; for (let i = 0; i < n; i++) { const dx = p[i * 2 + 2] - p[i * 2], dz = p[i * 2 + 3] - p[i * 2 + 1], L = hyp(dx, dz); if (L > bl) { bl = L; ang = Math.atan2(dz, dx); } }
  let r = 0; for (let i = 0; i < n; i++) r = Math.max(r, hyp(p[i * 2] - cx, p[i * 2 + 1] - cz)); return o.fr = { cx, cz, ux: Math.cos(ang), uz: Math.sin(ang), r, ang }; }
function stalls(flat, o) {
  if (Math.abs(area(o.p)) < 320) return; const f = lotFrame(o), white = C(0xe9e9e2), P = (u, v) => [f.cx + f.ux * u - f.uz * v, f.cz + f.uz * u + f.ux * v], ok = (u, v) => { const [x, z] = P(u, v); return pip(o.p, x, z); };
  const line = (u0, v0, u1, v1) => { const [ax, az] = P(u0, v0), [bx, bz] = P(u1, v1), l = hyp(bx - ax, bz - az) || 1, qx = -(bz - az) / l * .07, qz = (bx - ax) / l * .07; fill(flat, [ax - qx, az - qz, bx - qx, bz - qz, bx + qx, bz + qz, ax + qx, az + qz, ax - qx, az - qz], .131, white); };
  const nu = Math.ceil(f.r / SW_), nv = Math.ceil(f.r / ROW);
  for (let j = -nv; j <= nv; j++) { const v = j * ROW; for (let i = -nu; i <= nu; i++) { const u = i * SW_;
    for (const sd of [-1, 1]) if (ok(u, v + sd * .4) && ok(u, v + sd * (SD + 1.5)) && ok(u - SW_ * .6, v + sd * SD * .5) && ok(u + SW_ * .6, v + sd * SD * .5)) line(u, v, u, v + sd * SD);
    if (ok(u, v) && ok(u + SW_, v) && (ok(u + SW_ / 2, v + 3) || ok(u + SW_ / 2, v - 3))) line(u, v, u + SW_, v); } }
}
function stallAt(o, x, z) { const f = lotFrame(o), dx = x - f.cx, dz = z - f.cz, u = dx * f.ux + dz * f.uz, v = -dx * f.uz + dz * f.ux, j = Math.round(v / ROW), sd = v >= j * ROW ? 1 : -1, su = (Math.floor(u / SW_) + .5) * SW_, sv = j * ROW + sd * 2.75;
  return [f.cx + f.ux * su - f.uz * sv, f.cz + f.uz * su + f.ux * sv, -f.ang + Math.PI / 2 + (sd > 0 ? Math.PI : 0)]; }

// ---------- props ----------
// The solid shape of a prop, with the sizes that drawProp draws. rr is the radius from SOLID, for a prop that has no shape of its own.
function propSolid(sol, o, rr) {
  const { x, z } = o, r = o.r || 0, cs = Math.cos(r), sn = Math.sin(r), L = (lx, lz) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs];
  switch (o.t) {
    case 'bench': { S.box(sol, x, z, 1.7, .5, r, .55); const [bx, bz] = L(0, -.22); S.box(sol, bx, bz, 1.7, .1, r, 1.1, false); break; }      // the seat, and the back rest
    case 'table': { S.box(sol, x, z, 2.2, 1, r, .84); for (const s of [-.85, .85]) { const [bx, bz] = L(0, s); S.box(sol, bx, bz, 2.2, .34, r, .5); } break; }
    case 'statue': S.box(sol, x, z, 2, 2, r, .24); S.box(sol, x, z, 1.5, 1.5, r, 4, false); break;      // a kid can stand on the low step, and the figure keeps the block for itself
    case 'fountain': S.round(sol, x, z, 2.55, .3); S.round(sol, x, z, 2.4, .62); S.post(sol, x, z, 1, 3); break;
    case 'merry': S.round(sol, x, z, 1.6, .57); S.post(sol, x, z, .14, 1.3); break;
    case 'bleachers': for (let i = 0; i < 4; i++) { const [sx, sz] = L(0, -i * .75); S.box(sol, sx, sz, 6, .76, r, .49 + i * .5); } break;      // four rows, each a step up
    case 'trash': S.box(sol, x, z, 1.42, .78, r, 1.24, false); break;
    case 'bin': S.post(sol, x, z, .37, 1.02); break;
    case 'hydrant': S.post(sol, x, z, .2, .86); break;
    case 'bubbler': S.post(sol, x, z, .3, 1); break;
    case 'mail': S.post(sol, x, z, .2, 1.4); break;
    default: if (rr > 0) S.post(sol, x, z, rr); else if (rr < 0) for (let d = -3; d <= 3; d += 1.5) S.post(sol, x + d * sn, z + d * cs, 1.35);
  }
}
function drawProp(a, o, lod, boards) {
  const { x, z } = o, r = o.r || 0, cs = Math.cos(r), sn = Math.sin(r), L = (lx, lz) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs];
  switch (o.t) {
    case 'bridge': { const wood = C(0xa9764a), dk = C(0x6f4a2a), con = C(0xcfcbc0), half = o.w / 2 + (o.path ? .3 : 2.6); if (o.path) box(a, x, .09, z, o.len, .16, o.w + .8, r, dk);
      for (const s of [-1, 1]) { const [rx, rz] = L(0, s * half);
        if (o.path) { box(a, rx, 1.0, rz, o.len, .1, .1, r, wood); box(a, rx, .6, rz, o.len, .07, .07, r, wood); const k = Math.max(2, Math.round(o.len / 2.2)); for (let j = 0; j <= k; j++) { const [px, pz] = L((j / k - .5) * o.len, s * half); box(a, px, .55, pz, .13, 1.1, .13, r, dk); } }
        else { box(a, rx, .45, rz, o.len, .7, .3, r, con); box(a, rx, .84, rz, o.len + .2, .1, .4, r, C(0xe3dfd4)); } }
      break; }
    case 'ladder': { const steel = C(0xd7dde3); for (const s of [-.26, .26]) { const [px, pz] = L(s, 0), [qx, qz] = L(s, .42), [mx, mz] = L(s, .21); cyl(a, px, -.3, pz, .04, .04, 1.3, steel, 6); cyl(a, qx, .12, qz, .04, .04, .88, steel, 6); box(a, mx, 1.0, mz, .08, .08, .5, r, steel); }
      for (const y of [.02, .34]) box(a, x, y, z, .52, .05, .12, r, steel); break; }
    case 'bench': { const w = C(0xb9864f), m = C(0x555b63); box(a, x, .5, z, 1.7, .1, .5, r, w); { const [bx, bz] = L(0, -.22); box(a, bx, .85, bz, 1.7, .5, .08, r, w); } for (const s of [-.7, .7]) { const [lx, lz] = L(s, 0); box(a, lx, .25, lz, .1, .5, .45, r, m); } break; }
    case 'table': { const w = C(0xb58a55); box(a, x, .8, z, 2.2, .08, 1, r, w); for (const s of [-.85, .85]) { const [bx, bz] = L(0, s); box(a, bx, .46, bz, 2.2, .07, .34, r, w); } for (const s of [-.8, .8]) { const [lx, lz] = L(s, 0); box(a, lx, .4, lz, .1, .8, 1.5, r, C(0x8f6a3f)); } break; }
    case 'bin': cyl(a, x, 0, z, .3, .36, .9, C(0x3f7f5a), 8); cyl(a, x, .9, z, .38, .3, .12, C(0x2f5f44), 8); break;
    case 'lamp': { cyl(a, x, 0, z, .14, .1, 6.4, C(0x4a5560), 10); const [hx, hz] = L(0, .7); box(a, hx, 6.3, hz, .14, .14, 1.5, r, C(0x4a5560)); const [gx, gz] = L(0, 1.3); blob(a, gx, 6.2, gz, .3, .14, .5, C(0x4a5560), 8); blob(a, gx, 6.12, gz, .24, .1, .42, C(0xfff3b0), 8); cyl(a, x, 0, z, .24, .16, .5, C(0x4a5560), 8); break; }
    case 'stop': cyl(a, x, 0, z, .06, .06, 2.4, C(0x9aa0a8), 6); box(a, x, 2.5, z, .84, .84, .06, 0, C(0xffffff)); box(a, x, 2.5, z, .84, .84, .06, .785, C(0xffffff)); box(a, x, 2.5, z, .76, .76, .08, 0, C(0xd8342c)); box(a, x, 2.5, z, .76, .76, .08, .785, C(0xd8342c)); break;
    case 'mail': cyl(a, x, 0, z, .06, .06, 1.05, C(0x7a5a3a), 8); box(a, x, 1.14, z, .28, .18, .5, 0, C(0x4a5a6a)); blob(a, x, 1.23, z, .14, .13, .25, C(0x4a5a6a), 8); box(a, x + .16, 1.3, z, .03, .22, .12, 0, C(0xd8342c)); break;
    case 'flag': cyl(a, x, 0, z, .03, .03, 2.4, C(0xf4f4f4), 5); box(a, x + .3, 2.2, z, .6, .36, .03, 0, C(0xe2392f)); disc(a, x, .16, z, .12, C(0x222222), 8); break;
    case 'basket': discTarget(a, x, z); break;
    case 'car': parkedCar(a, x, z, r, o.c); break;
    case 'hydrant': { const c = C(o.c ? 0xf2c21a : 0xd8342c); cyl(a, x, 0, z, .2, .2, .07, c, 10); cyl(a, x, 0, z, .14, .13, .62, c, 10); blob(a, x, .64, z, .16, .14, .16, c, 8); cyl(a, x, .78, z, .05, .04, .08, C(0xb9bec6), 6); for (const s of [-1, 1]) blob(a, x + s * .17, .42, z, .08, .07, .07, C(0xb9bec6), 6); break; }
    case 'trash': { const c = C(o.c ? 0x3f7fbf : 0x4a6a4a); for (const s of [-.38, .38]) { const [px, pz] = L(s, 0); box(a, px, .62, pz, .62, 1.05, .7, r, s > 0 ? c : C(0x4a5560)); box(a, px, 1.19, pz, .68, .1, .78, r, C(s > 0 ? 0x2f5f9f : 0x353c45).lerp(c, .2)); const [wx, wz] = L(s, -.36); cyl(a, wx - .0, 0, wz, .1, .1, .2, C(0x25252b), 8); } break; }
    case 'sign': cyl(a, x, 0, z, .06, .06, 3.5, C(0x8a9098), 6); break;
    case 'swing': { const blue = C(0x3f8fe0), red = C(0xff5a4f); for (const s of [-1.9, 1.9]) for (const t of [-.8, .8]) { const [px, pz] = L(s, t * .5); box(a, px, 1.5, pz, .14, 3.1, .14, r, blue); } box(a, x, 3.0, z, 4.1, .14, .14, r, blue); for (const s of [-.8, .8]) for (const t of [-.22, .22]) { const [cx, cz] = L(s + t, 0); box(a, cx, 1.85, cz, .03, 2.2, .03, r, C(0x666666)); } break; }
    case 'slide': { const yel = C(0xffd23f), red = C(0xff5a4f), blue = C(0x3f8fe0); box(a, x, 1.8, z, 1.7, .15, 1.7, r, yel); for (const s of [-.7, .7]) for (const t of [-.7, .7]) { const [px, pz] = L(s, t); cyl(a, px, 0, pz, .09, .09, 3.9, red, 6); } for (let i = 0; i < 6; i++) { const [lx, lz] = L(0, -1 - i * .22); box(a, lx, 1.55 - i * .28, lz, .8, .08, .24, r, red); }
      { // The chute is one smooth slope with a flat end and a rail on each side.
        const zs = [.85, 1.5, 3.3, 3.8, 4.3], ys = [1.86, 1.62, .5, .3, .28], rail = C(0x2f77c4), P = (lx, y, lz) => { const [px, pz] = L(lx, lz); return [px, y, pz]; };
        for (let i = 0; i < zs.length - 1; i++) { const q = (lx, dy, k) => P(lx, ys[k] + dy, zs[k]); tri(a, q(-.45, 0, i), q(.45, 0, i), q(.45, 0, i + 1), blue); tri(a, q(-.45, 0, i), q(.45, 0, i + 1), q(-.45, 0, i + 1), blue);
          for (const sd of [-.45, .45]) { tri(a, q(sd, 0, i), q(sd, .24, i), q(sd, .24, i + 1), rail); tri(a, q(sd, 0, i), q(sd, .24, i + 1), q(sd, 0, i + 1), rail); } } } box(a, x, 3.95, z, 1.9, .12, 1.9, r, C(0x4fb043)); break; }
    case 'spring': { cyl(a, x, 0, z, .12, .12, .45, C(0x555555), 6); blob(a, x, .75, z, .55, .32, .3, C(0xff8a3c), 7); const [hx, hz] = L(.45, 0); blob(a, hx, 1.0, hz, .22, .22, .2, C(0xff8a3c), 6); break; }
    case 'goal': { const w = C(0xffffff); for (const s of [-3, 3]) { const [px, pz] = L(s, 0); cyl(a, px, 0, pz, .07, .07, 2.3, w, 6); const [bx, bz] = L(s, -1.4); box(a, (px + bx) / 2, 1.15, (pz + bz) / 2, .05, .05, 2.7, r + .9 * 0, C(0xe8e8e8)); } box(a, x, 2.3, z, 6.1, .12, .12, r, w); { const [nx, nz] = L(0, -1.4); box(a, nx, 1.1, nz, 6, 2.2, .04, r, C(0xeef4f8)); } break; }
    case 'hoop': {
      cyl(a, x, 0, z, .1, .1, 3.2, C(0x555b63), 6);
      const [bx, bz] = L(0, .5), [hx, hz] = L(0, .95), [sx, sz] = L(0, .56);
      box(a, bx, 3.2, bz, 1.5, 1, .08, r, C(0xffffff));
      for (const dy of [-.2, .2]) box(a, sx, 3.05 + dy, sz, .54, .04, .02, r, C(0xf4663b));
      for (const dx of [-.25, .25]) { const [nx, nz] = L(dx, .56); box(a, nx, 3.05, nz, .04, .4, .02, r, C(0xf4663b)); }
      hoopRim(a, hx, 2.8, hz);
      break;
    }
    case 'net': { const hw = (o.w || 10) / 2, hgt = o.hi ? 2.3 : 1; for (const s of [-hw, hw]) { const [px, pz] = L(s, 0); cyl(a, px, 0, pz, .06, .06, hgt + .1, C(0x444a52), 6); } box(a, x, o.hi ? 1.9 : .55, z, hw * 2, o.hi ? .9 : .9, .04, r, C(0xf2f2f2)); break; }
    case 'ramp': { const g = C(0xaab0b8), g2 = C(0x979ea7); for (const s of [-1, 1]) { for (let i = 0; i < 10; i++) { const u = i / 9, [px, pz] = L(s * (3.6 + i * .34), 0), hh = .12 + u * u * 1.9; box(a, px, hh / 2, pz, .36, hh, 5, r, i % 2 ? g : g2); } const [tx, tz] = L(s * 7.2, 0); box(a, tx, 1.01, tz, .9, 2.02, 5, r, g); { const [bx, bz] = L(s * 7.6, 0); box(a, bx, 2.9, bz, .08, .08, 5, r, C(0x5c6570)); for (const e of [-2.4, 0, 2.4]) { const [ex, ez] = L(s * 7.6, e); box(a, ex, 2.46, ez, .08, .9, .08, r, C(0x5c6570)); } } const [cx, cz] = L(s * 6.72, 0); box(a, cx, 2.04, cz, .1, .1, 5.1, r, C(0xe9edf1)); } box(a, x, .25, z, 2.4, .3, .5, r, C(0xff8a3c)); break; }
    case 'shelter': { const p = o.p, n = p.length / 2 - 1, post = C(0x8a6238); for (let i = 0; i < n; i++) cyl(a, p[i * 2], 0, p[i * 2 + 1], .14, .14, 3, post, 6); const sh = new THREE.Shape(); sh.moveTo(p[0], -p[1]); for (let i = 1; i < n; i++) sh.lineTo(p[i * 2], -p[i * 2 + 1]); const g = new THREE.ExtrudeGeometry(sh, { depth: .05, bevelEnabled: true, bevelThickness: 1.1, bevelSize: 2.2, bevelOffset: -1.6, bevelSegments: 1 }); g.translate(0, 0, 3.4); appendExtrude(a, g, C(0x9a4f3c)); break; }
    case 'merry': { cyl(a, x, 0, z, .14, .14, .5, C(0x555b63), 8); cyl(a, x, .45, z, 1.6, 1.6, .12, C(0xff5a4f), 18); for (let i = 0; i < 4; i++) { const q = r + i * Math.PI / 2, hx = x + Math.cos(q) * 1.1, hz = z + Math.sin(q) * 1.1; cyl(a, hx, .55, hz, .05, .05, .7, C(0xffd23f), 6); box(a, x + Math.cos(q) * .55, 1.25, z + Math.sin(q) * .55, 1.1, .06, .06, -q, C(0xffd23f)); } break; }
    case 'climb': { const rope = C(0xd84f8f), post = C(0x3f8fe0); cyl(a, x, 0, z, .1, .08, 3.4, post, 6); for (let i = 0; i < 8; i++) { const q = i * Math.PI / 4, ex = x + Math.cos(q) * 2.4, ez = z + Math.sin(q) * 2.4; disc(a, ex, .05, ez, .14, C(0x555b63), 6); const mx = (x + ex) / 2, mz = (z + ez) / 2; box(a, mx, 1.7, mz, .05, 3.7, .05, 0, rope); } for (const h of [.9, 1.8, 2.6]) { const rr = 2.4 * (1 - h / 3.4); cyl(a, x, h, z, rr, rr, .05, rope, 16, false); } break; }
    case 'zip': { const post = C(0x3f8fe0), ex = o.ex, ez = o.ez, len = hyp(ex - x, ez - z), q = Math.atan2(ex - x, ez - z); for (const [px, pz, h] of [[x, z, 3.2], [ex, ez, 2.6]]) { cyl(a, px, 0, pz, .12, .12, h, post, 6); box(a, px, h, pz, 1.4, .12, .12, q + Math.PI / 2, post); } box(a, x, 1.5, z, 1.4, .12, 1.2, q, C(0xffd23f)); for (let i = 0; i < 4; i++) box(a, x - Math.sin(q) * (.8 + i * .3), 1.2 - i * .32, z - Math.cos(q) * (.8 + i * .3), .8, .07, .24, q, C(0xff5a4f)); const steps = Math.ceil(len / 1.5); for (let i = 0; i < steps; i++) { const t0 = (i + .5) / steps; box(a, x + (ex - x) * t0, 3.1 - .55 * t0, z + (ez - z) * t0, .07, .07, len / steps, q, C(0x555b63)); } break; }
    case 'bubbler': { cyl(a, x, 0, z, .16, .2, .85, C(0x8a9aa8), 8); cyl(a, x, .85, z, .3, .24, .14, C(0xb9c6d1), 10); disc(a, x, 1.0, z, .2, C(0x7fd6f0), 10); break; }
    case 'fountain': { const st = C(0xd8d4c8), st2 = C(0xc4beb0), wt = C(0x6cc8ea), lt = C(0xcdf3ff); cyl(a, x, 0, z, 2.45, 2.55, .3, st2, 18); cyl(a, x, .3, z, 2.3, 2.3, .14, st, 18); disc(a, x, .46, z, 2.0, wt, 18);      // a stone basin with a raised rim, a stem with two bowls, and water that falls from bowl to bowl
      for (let k = 0; k < 18; k++) { const an = k / 18 * 6.2832; box(a, x + Math.cos(an) * 2.18, .52, z + Math.sin(an) * 2.18, .8, .2, .34, -an - 1.5708, k % 2 ? st : st2); }
      cyl(a, x, .44, z, .3, .24, 1.0, st, 8); cyl(a, x, 1.4, z, 1.0, .45, .22, st, 12); disc(a, x, 1.63, z, .88, C(0x8fd8f2), 12); cyl(a, x, 1.6, z, .16, .14, .8, st, 8); cyl(a, x, 2.36, z, .5, .22, .16, st, 10); disc(a, x, 2.53, z, .42, C(0xa8e6f8), 10); cyl(a, x, 2.5, z, .05, .02, .7, lt, 6);
      for (let k = 0; k < 6; k++) { const an = k / 6 * 6.2832 + .4, cx = Math.cos(an), sz = Math.sin(an); for (let q = 0; q < 4; q++) { const u = q / 3, rr = .95 + u * .5; blob(a, x + cx * rr, 1.55 - u * u * 1.0, z + sz * rr, .07, .13, .07, lt, 5); } disc(a, x + cx * 1.5, .47, z + sz * 1.5, .22, lt, 8); }
      break; }
    case 'statue': { box(a, x, .12, z, 2.0, .24, 2.0, r, C(0xa39b8d)); box(a, x, .64, z, 1.5, .88, 1.5, r, C(0xb9b1a3)); box(a, x, 1.14, z, 1.72, .12, 1.72, r, C(0xc9c2b4)); { const [qx, qz] = L(0, .76); box(a, qx, .68, qz, .8, .4, .04, r, C(0xd9b25a)); } if (/horse/i.test(o.d || '')) { const br = C(0x8a6a3f), dk = C(0x5a4128);   // a rearing horse, drawn facing +z
      blob(a, x, 2.05, z - .35, .42, .45, .55, br, 8); blob(a, x, 2.65, z + .3, .4, .55, .45, br, 8);
      blob(a, x, 3.35, z + .58, .2, .45, .24, br, 7); blob(a, x, 3.62, z + .86, .15, .16, .3, br, 7); blob(a, x, 3.35, z + .4, .08, .5, .12, dk, 6);
      for (const s of [-.11, .11]) blob(a, x + s, 3.85, z + .58, .05, .12, .05, br, 5);
      for (const s of [-.22, .22]) { cyl(a, x + s, 1.2, z - .5, .1, .09, 1.0, br, 6); box(a, x + s, 2.75, z + .78, .13, .62, .13, -.6, br); }
      cyl(a, x, 1.25, z - .95, .05, .12, .85, dk, 6); } else { const m = C(0x6f9485), dk = C(0x587a6d);      // a bronze figure: it holds one arm up to wave
      for (const sd of [-1, 1]) { const [lx, lz] = L(sd * .16, 0); cyl(a, lx, 1.2, lz, .12, .13, .85, dk, 7); const [fx, fz] = L(sd * .16, .1); blob(a, fx, 1.26, fz, .13, .08, .2, dk, 6); }
      blob(a, x, 2.5, z, .34, .56, .24, m, 9); blob(a, x, 3.3, z, .25, .27, .25, m, 9); { const [ax, az] = L(-.42, 0); blob(a, ax, 2.45, az, .1, .42, .1, m, 6); }
      for (let q = 0; q < 3; q++) { const [ax, az] = L(.4 + q * .13, 0); blob(a, ax, 2.9 + q * .26, az, .1, .18, .1, m, 6); } } break; }
    case 'bleachers': { const al = C(0xc9ced4), dk = C(0x7d858e); for (let i = 0; i < 4; i++) { const [sx, sz] = L(0, -i * .75); box(a, sx, .45 + i * .5, sz, 6, .08, .45, r, al); box(a, sx, .2 + i * .5, sz + 0, 6, .06, .3, r, dk); } for (const s of [-2.9, 2.9]) { const [lx, lz] = L(s, -1.1); box(a, lx, 1.05, lz, .1, 2.1, 3, r, dk); } break; }
    case 'bikefix': { cyl(a, x, 0, z, .07, .07, 1.5, C(0x3f8fe0), 6); box(a, x, 1.5, z, .6, .08, .08, r, C(0x3f8fe0)); cyl(a, x + .35, 0, z, .1, .1, .9, C(0x555b63), 6); blob(a, x + .35, .95, z, .14, .1, .14, C(0xffd23f), 6); break; }
    case 'tower': { const w = C(0xe9eef2); for (let i = 0; i < 4; i++) { const q = r + i * Math.PI / 2; cyl(a, x + Math.cos(q) * 3, 0, z + Math.sin(q) * 3, .25, .2, 22, C(0xb9c1c8), 6); } cyl(a, x, 0, z, 1.2, 1.2, 24, C(0xb9c1c8), 10); cyl(a, x, 22, z, 4.6, 5, 5, w, 20); blob(a, x, 27, z, 5, 2.4, 5, w, 16); break; }
    default: drawPlaceProp(a, o, lod, boards) || drawSchoolProp(a, o) || drawHomeProp(a, o);
  }
}
function parkedCar(a, x, z, r, hex) {
  const cs = Math.cos(r), sn = Math.sin(r), L = (lx, lz) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs], c = C(hex);
  box(a, x, .72, z, 1.9, .7, 4.2, r, c); { const [cx, cz] = L(0, -.15); box(a, cx, 1.32, cz, 1.7, .62, 2.2, r, C(0x35485c)); box(a, cx, 1.68, cz, 1.76, .12, 2.05, r, c); }
  for (const sx of [-.9, .9]) for (const sz of [-1.35, 1.35]) { const [wx, wz] = L(sx, sz); box(a, wx, .4, wz, .3, .78, .78, r, C(0x25252b)); }
  for (const sx of [-.62, .62]) { const [hx, hz] = L(sx, 2.1); box(a, hx, .8, hz, .3, .2, .1, r, C(0xfff2a8)); const [tx, tz] = L(sx, -2.1); box(a, tx, .82, tz, .3, .18, .1, r, C(0xff5544)); }
}

// Is this point in the leaves of a tree? The camera uses it, so that a tree does not fill the screen with green.
export function inCrown(x, y, z, pad = 0) {
  const cx = Math.floor(x / CH), cz = Math.floor(z / CH);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = W.crowns.get((cx + i) + ',' + (cz + j)); if (!l) continue;
    for (let k = 0; k < l.length; k += 4) { const dx = x - l[k], dz = z - l[k + 2], r = l[k + 3] + pad; if (dx > r || dx < -r || dz > r || dz < -r) continue; const dy = (y - l[k + 1]) * 1.25; if (dx * dx + dy * dy + dz * dz < r * r) return true; } }
  return false;
}
