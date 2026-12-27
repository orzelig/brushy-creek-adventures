// Great Oaks Elementary School, set out the way it looks from the street and from above: one big U-shaped building
// with a blue metal roof round a courtyard, portable classrooms behind it, a blacktop with painted games, blue shade
// sails over the playgrounds, a dirt walking track round the field and garden beds.
// The open map only had the portables, so the main building is drawn in here by hand.
// Parents: to do another school, copy this file and measure from one corner of its building.
import { C, box, cyl, blob } from './geo.js';
import { pip, centroid } from './util.js';

const NAME = 'Great Oaks Elementary School';
// O is the north corner of the building. u runs along the front (towards the south-east), v runs back from the front.
const O = [3198.2, 1219.7], U = [.619, .786], V = [-.786, .619];
const P = (u, v) => [O[0] + U[0] * u + V[0] * v, O[1] + U[1] * u + V[1] * v];
const ring = pts => { const p = pts.flatMap(([u, v]) => P(u, v)); p.push(p[0], p[1]); return p; };
const ROT = -Math.atan2(U[1], U[0]), OUT = Math.atan2(-V[0], -V[1]);            // box turn that lines up with the building; the way the front faces
const BT = [3189, 1414], Q = (a, b) => [BT[0] + U[0] * a + V[0] * b, BT[1] + U[1] * a + V[1] * b];   // the blacktop
const SAILS = [[3205.2, 1384.9], [3218.6, 1415.7], [3196, 1428.5]], GARDEN = P(77, -7);
const TRACK = [3221.4, 1380.3, 3238.3, 1362.6, 3262.9, 1348, 3291, 1336, 3309, 1342, 3320, 1358, 3324, 1380.3, 3320, 1402, 3293.7, 1420.5, 3269.1, 1428, 3250.6, 1421.8, 3235.2, 1403.4, 3221.4, 1380.3];
const STYLE = { wall: 0xe9dfc6, band: 0x3f78b8, roof: 0x4f93d8, hip: 5.5, m: 7 }, PORTABLE = { wall: 0xe6e3da, band: 0x9aa0a8, m: 1 };

// Runs before the buildings are measured: adds the main building, the walking track and the third playground to the map data.
export function addSchool(M) {
  if (!M.grounds.some(g => g.n === NAME)) return;
  M.buildings.push({ k: 'school', lv: 0, n: NAME, a: 'school', front0: 0, style: STYLE, goes: true,
    p: ring([[0, 0], [90, 0], [90, 121], [67, 121], [67, 44], [39, 44], [39, 101], [14, 101], [14, 45], [0, 45]]) });
  const lb = M.labels.find(l => l.n === NAME), [lx, lz] = P(45, 20); if (lb) { lb.x = lx; lb.z = lz; lb.k = 'building'; }
  M.roads.push({ k: 'track', n: '', p: TRACK.slice() });
  const [sx, sz] = SAILS[2]; M.playgrounds.push({ n: '', p: [sx - 8, sz - 2, sx + 1, sz - 9, sx + 8, sz + 2, sx - 1, sz + 9, sx - 8, sz - 2] });
}

// Runs once the ground is being painted: styles the buildings, paints the blacktop and sets out props and things to do.
export function setupSchool(M, env) {
  const { flat, ribbon, fill, addProp, cell, seeds, spots, oak, zones, paved } = env, g = M.grounds.find(o => o.n === NAME), main = M.buildings.find(b => b.goes);
  if (!g || !main || main.cx === undefined) return;
  main.h = 7;
  for (const b of M.buildings) if (b !== main && b.cx !== undefined && pip(g.p, b.cx, b.cz)) b.style = PORTABLE;
  const free = (x, z) => cell(x, z) !== 1 && cell(x, z) !== 2, prop = (t, [x, z], extra) => { if (free(x, z)) addProp({ t, x, z, r: OUT, ...extra }); return free(x, z); };
  // the white flat roof over the gym, in the middle of the blue one
  addProp({ t: 'gymroof', x: P(40.5, 15.5)[0], z: P(40.5, 15.5)[1], h: main.h });
  // out front: bike rack, little library, buddy bench and a crossing over the drop-off lane
  if (prop('rack', P(24, -4))) seeds.wheels.push(P(24, -6.5));
  if (prop('library', P(58, -3.5))) spots.push({ k: 'library', x: P(58, -5)[0], z: P(58, -5)[1], r: 2.4 });
  prop('bench', P(63, -3)); prop('bench', P(33, -3));
  { let a = 0, b = 0; for (let v = 5; v < 40 && !b; v += .5) { const road = cell(...P(45, -v)) === 3; if (road && !a) a = v; else if (!road && a) b = v; }       // find the drop-off lane in front of the door
    if (a && !b || b - a > 6) b = a + 5.5;
    if (b) { flat.m = 0;
      // The bars lie across the real lane: the nearest piece of road in the map gives the place, the direction and the width.
      const [mx, mz] = P(45.2, -(a + b) / 2); let best = 9, hit = null;
      for (const r of M.roads) { if (!r.w || /footway|path|pedestrian|cycleway|track|steps/.test(r.k)) continue; const q = r.p;
        for (let i = 0; i + 3 < q.length; i += 2) { const ex = q[i + 2] - q[i], ez = q[i + 3] - q[i + 1], l2 = ex * ex + ez * ez; if (l2 < .01) continue; const t = Math.max(0, Math.min(1, ((mx - q[i]) * ex + (mz - q[i + 1]) * ez) / l2)), x = q[i] + ex * t, z = q[i + 1] + ez * t, d = Math.hypot(x - mx, z - mz); if (d < best) { best = d; const l = Math.sqrt(l2); hit = { x, z, dx: ex / l, dz: ez / l, w: r.w }; } } }
      if (hit) { const { x, z, dx, dz, w } = hit, nb = Math.max(3, Math.floor((w - .5) / .95)), [gx, gz] = P(45.2, 0); const sg = (gx - x) * -dz + (gz - z) * dx < 0 ? -1 : 1;
        for (let k = 0; k < nb; k++) { const o = (k - (nb - 1) / 2) * .95, cx = x - dz * o, cz = z + dx * o, hx = dx * 1.5, hz = dz * 1.5, qx = -dz * .24, qz = dx * .24; fill(flat, [cx - hx - qx, cz - hz - qz, cx + hx - qx, cz + hz - qz, cx + hx + qx, cz + hz + qz, cx - hx + qx, cz - hz + qz, cx - hx - qx, cz - hz - qz], .262, C(0xffffff)); }
        spots.push({ k: 'crossing', x: x - dz * sg * (w / 2 + 1.2), z: z + dx * sg * (w / 2 + 1.2), r: 3.2 }); }
      else { for (let u = 43.2; u <= 47; u += 1.2) ribbon(flat, [...P(u, -a + .6), ...P(u, -b + .2)], .6, .262, C(0xffffff), false); spots.push({ k: 'crossing', x: P(45.2, -a + 2)[0], z: P(45.2, -a + 2)[1], r: 3.2 }); } } }
  // the courtyard between the two wings: shade trees, benches and lunch tables
  oak(...P(53, 62)); oak(...P(51, 92)); prop('bench', P(46, 52)); prop('bench', P(60, 52)); prop('table', P(47, 76), { r: ROT }); prop('table', P(59, 78), { r: ROT });
  // the blacktop with its painted games
  const white = C(0xf4f4f4), yellow = C(0xffd84a), line = (pts, c = white) => ribbon(flat, pts.flatMap(([a, b]) => Q(a, b)), .14, .232, c, false);
  { const pad = [[-12, -12], [12, -12], [12, 12], [-12, 12], [-12, -12]].flatMap(([a, b]) => Q(a, b)); flat.m = 5; fill(flat, pad, .2, C(0x5d636d)); flat.m = 0; paved(pad); }
  line([[-12, -12], [12, -12], [12, 12], [-12, 12], [-12, -12]]);
  line([[-9, -9], [-3, -9], [-3, -3], [-9, -3], [-9, -9]], yellow); line([[-6, -9], [-6, -3]], yellow); line([[-9, -6], [-3, -6]], yellow);          // four square
  for (let i = 0; i < 8; i++) { const b = -10.5 + i * 1.1, w = i === 3 || i === 6 ? 1.1 : .55; line([[4 - w, b], [4 + w, b], [4 + w, b + 1.1], [4 - w, b + 1.1], [4 - w, b]]); if (w > 1) line([[4, b], [4, b + 1.1]]); }   // hopscotch
  const circ = (a, b, r) => { const p = []; for (let i = 0; i <= 20; i++) p.push([a + Math.cos(i * .31416) * r, b + Math.sin(i * .31416) * r]); return p; };
  line(circ(-6, 6, 3.2)); line(circ(-6, 6, 1));                                                                                                      // tetherball circle
  line([[11.5, 3], [7, 3], [7, 9], [11.5, 9]]); line(circ(7, 6, 1.8).slice(5, 16));                                                                  // the key under the hoop
  spots.push({ k: 'foursquare', x: Q(-6, -6)[0], z: Q(-6, -6)[1], r: 3.4, q: Q, real: 1 }, { k: 'hopscotch', x: Q(4, -6)[0], z: Q(4, -6)[1], r: 3, real: 1 }, { k: 'tether', x: Q(-6, 4.2)[0], z: Q(-6, 4.2)[1], r: 2.6, real: 1 });      // real games: see sports.js
  addProp({ t: 'tether', x: Q(-6, 6)[0], z: Q(-6, 6)[1] }); addProp({ t: 'hoop', x: Q(11.6, 6)[0], z: Q(11.6, 6)[1], r: Math.atan2(-U[0], -U[1]) });
  seeds.balls.push([...Q(8, 6), 1], [...Q(-6, -7), 2]);
  // blue shade sails over the playgrounds
  for (const [x, z] of SAILS) { addProp({ t: 'sail', x, z }); spots.push({ k: 'sail', x: x + 2.5, z: z + 2.5, r: 2 }); }
  // the school garden, on the front lawn
  let beds = 0; for (let i = 0; i < 6; i++) { const x = GARDEN[0] + U[0] * (i % 3 - 1) * 4.6 + V[0] * (i < 3 ? -1.6 : 1.6), z = GARDEN[1] + U[1] * (i % 3 - 1) * 4.6 + V[1] * (i < 3 ? -1.6 : 1.6); if (cell(x, z) === 0) { addProp({ t: 'bed', x, z, r: ROT, n: i }); beds++; } }
  if (beds) { spots.push({ k: 'garden', x: GARDEN[0], z: GARDEN[1], r: 4.2 }); addProp({ t: 'barrel', x: GARDEN[0] + U[0] * 8, z: GARDEN[1] + U[1] * 8 }); }
  // recess on the field inside the walking track
  zones.unshift({ k: 'recess', p: TRACK, b: [3221, 1336, 3325, 1429] });
}

// ---------- props ----------
export function drawSchoolProp(a, o) {
  const { x, z } = o, r = o.r || 0, cs = Math.cos(r), sn = Math.sin(r), L = (lx, lz) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs];
  switch (o.t) {
    case 'gymroof': { const y = o.h; box(a, x, y + 2, z, 22, 4, 22, ROT, C(0xe9dfc6)); box(a, x, y + 4.1, z, 22.8, .3, 22.8, ROT, C(0xf4f4f0)); for (const [dx, dz] of [[-5, -5], [4, -3], [-2, 5], [6, 6]]) box(a, x + dx, y + 4.7, z + dz, 2.2, 1, 1.8, ROT, C(0xc9ced4)); return true; }
    case 'sail': { const blue = C(0x2f8fe8), post = C(0x4a5560); for (let k = 0; k < 4; k++) cyl(a, x + Math.cos(k * 1.5708) * 5.3, 0, z + Math.sin(k * 1.5708) * 5.3, .13, .11, 3.5, post, 8); cyl(a, x, 3.4, z, 5.7, .15, 2.1, blue, 4, false); cyl(a, x, 3.38, z, 5.7, 5.7, .06, C(0x2a7fd0), 4, false); return true; }
    case 'tether': cyl(a, x, 0, z, .3, .3, .12, C(0x555b63), 10); cyl(a, x, 0, z, .05, .05, 3, C(0xc9ced4), 8); return true;      // the ball and its rope are drawn by sports.js
    case 'library': { cyl(a, x, 0, z, .07, .07, 1.1, C(0x7a5a3a), 8); box(a, x, 1.4, z, .7, .6, .45, r, C(0x3f78b8)); { const [gx, gz] = L(0, .23); box(a, gx, 1.4, gz, .55, .45, .03, r, C(0x8fd0f5)); } for (let i = 0; i < 4; i++) { const [bx, bz] = L(-.2 + i * .13, .1); box(a, bx, 1.33, bz, .09, .32, .2, r, C([0xe2392f, 0xffc93c, 0x4fb043, 0x8a6fe0][i])); } box(a, x, 1.78, z, .9, .1, .65, r, C(0xd8342c)); return true; }
    case 'bed': { const wood = C(0x9a6a3c), soil = C(0x5a3f2a); box(a, x, .22, z, 3.6, .44, 1.5, r, wood); box(a, x, .43, z, 3.3, .08, 1.2, r, soil); for (let i = 0; i < 5; i++) { const [px, pz] = L(-1.3 + i * .65, (i % 2 - .5) * .4), k = (o.n + i) % 4; blob(a, px, .68, pz, .26, .26, .26, C(k === 3 ? 0x62c04a : 0x3f9d3f), 7); if (k < 3) blob(a, px + .1, .82, pz, .1, .1, .1, C([0xe2392f, 0xff8a2c, 0xffd23f][k]), 6); } return true; }
    case 'barrel': cyl(a, x, 0, z, .45, .5, 1, C(0x3f78b8), 12); cyl(a, x, 1, z, .5, .5, .06, C(0x2f5f9f), 12); return true;
  }
  return false;
}
