// Real places: stores, schools, fire stations, churches and other landmarks.
// Each kind gets its own look, a name sign on the front, a few props outside and something to do at the door.
// Names are shown as plain text signs in a colour per kind of place. No company logos are used.
import * as THREE from 'three';
import { C, box, cyl, blob, walls, appendExtrude } from './geo.js';
import { hyp, rng, pip, bbox } from './util.js';

// wall colour, trim colour, sign colours, smallest height, colour on the map
export const KIND = {
  market: { wall: 0xf2ead8, band: 0xd8342c, bg: '#c8281f', fg: '#ffffff', h: 8.5, map: '#f08a7a' },
  shop: { wall: 0xe9e4d8, band: 0x3f7fbf, bg: '#2f5f9f', fg: '#ffffff', h: 6, map: '#f2b9a0' },
  food: { wall: 0xf6e6c4, band: 0xf0a030, bg: '#c8501e', fg: '#ffffff', h: 4.8, map: '#f6c477' },
  bank: { wall: 0xdcd6c8, band: 0x35485c, bg: '#35485c', fg: '#ffffff', h: 5.5, map: '#c9c2d8' },
  school: { wall: 0xc9785a, band: 0xf4ecd8, bg: '#1f5f8a', fg: '#ffffff', h: 6.5, map: '#f0d264' },
  fire: { wall: 0xb5523c, band: 0xf4ecd8, bg: '#a8261e', fg: '#ffffff', h: 6.5, map: '#e8705f' },
  church: { wall: 0xfaf4e6, band: 0xb9a58a, bg: '#6b4a2f', fg: '#ffffff', h: 7, map: '#d9c8ee' },
  civic: { wall: 0xe6dcc2, band: 0x4a9a5c, bg: '#2f7a4a', fg: '#ffffff', h: 6, map: '#b9dfa8' },
  clinic: { wall: 0xf4f4f0, band: 0x3fb0a0, bg: '#1f8a7a', fg: '#ffffff', h: 6, map: '#a8e0d8' },
  wash: { wall: 0xcfe6f2, band: 0x3fa7f0, bg: '#1f7ac8', fg: '#ffffff', h: 4.5, map: '#a8d4f0' },
  fuel: { wall: 0xf4f4f4, band: 0xd8342c, bg: '#35485c', fg: '#ffffff', h: 5.2, map: '#d8d8d8' },
};
// What you can do at the door of each kind of place (see game.js for what each one does).
const DOOR = { market: 'sample', food: 'treat', bank: 'lolly', shop: 'sticker', clinic: 'sticker', civic: 'sticker', school: 'bell', church: 'bell', wash: 'wash', fuel: 'air' };

export function kindOf(b) {
  const a = b.a || '', k = b.k || '', n = b.n || '';
  if (a === 'shelter' || /Pavilion/.test(n)) return '';
  if (a === 'fuel') return 'fuel';
  if (a === 'supermarket') return 'market';
  if (/fast_food|restaurant|cafe|ice_cream/.test(a)) return 'food';
  if (a === 'bank') return 'bank';
  if (a === 'car_wash') return 'wash';
  if (a === 'fire_station') return 'fire';
  if (a === 'place_of_worship' || k === 'church') return 'church';
  if (/school|kindergarten|childcare/.test(a) || /school|kindergarten/.test(k) || b.sch) return 'school';
  if (/community_centre|events_venue|social_facility/.test(a) || k === 'civic' || /residential|apartments/.test(k) && n) return 'civic';
  if (/hospital|veterinary/.test(a) || k === 'hospital') return 'clinic';
  if (/chemist|convenience|charity|hairdresser|fitness_centre/.test(a) || /retail|commercial/.test(k) || n) return 'shop';
  return '';
}

// Runs once when the world loads: picks the front of every landmark and sets out its props and its "things to do".
export function setupPlaces(M, env) {
  const { cell, addProp, inBounds, paved, clear, seeds, spots, sitSpots, doors, covers, entries } = env;
  const free = (x, z) => { const c = cell(x, z); return c !== 1 && c !== 2; };
  // buildings inside school grounds belong to that school; the biggest one is the main building
  for (const g of M.grounds || []) { const bb = bbox(g.p); let main = null;
    for (const b of M.buildings) { if (b.cx === undefined || b.cx < bb[0] || b.cx > bb[2] || b.cz < bb[1] || b.cz > bb[3] || !pip(g.p, b.cx, b.cz)) continue; b.sch = g.n; if (!main || b.area > main.area) main = b; }
    if (main) { main.main = true; if (!main.n) main.n = g.n; } }
  const lots = M.parking.map(l => ({ p: l.p, b: bbox(l.p) }));
  for (const b of M.buildings) {
    if (b.cx === undefined || !inBounds(b.cx, b.cz)) continue;
    const kind = kindOf(b); if (!kind) continue;
    const st = KIND[kind], p = b.p, n = b.n_; b.kind = kind; b.big = true;
    if (b.sch && !b.main && !(b.n && b.n !== b.sch)) { b.annex = true; b.h = b.k === 'demountable' || b.area < 200 ? 3.4 : 5; continue; }
    if (kind === 'fuel' && (b.k === 'roof' || b.area < 900)) { b.canopy = true; b.h = st.h; clear(p); }
    else b.h = Math.max(b.h, st.h);
    // the front is the long side that looks onto a car park or a road
    const bb = bbox(p), near = lots.filter(l => l.b[0] < bb[2] + 45 && l.b[2] > bb[0] - 45 && l.b[1] < bb[3] + 45 && l.b[3] > bb[1] - 45), inLot = (x, z) => near.some(l => pip(l.p, x, z));
    let best = -1, bs = -1e9;
    for (let i = 0; i < n; i++) { const ax = p[i * 2], az = p[i * 2 + 1], dx = p[i * 2 + 2] - ax, dz = p[i * 2 + 3] - az, L = hyp(dx, dz); if (L < 5) continue; const nx = dz / L * b.sgn, nz = -dx / L * b.sgn; let sc = 0;
      for (const t of [.3, .5, .7]) for (let d = 4; d <= 36; d += 4) { const x = ax + dx * t + nx * d, z = az + dz * t + nz * d; if (cell(x, z) === 1 && !b.canopy) { sc -= 2; break; } if (cell(x, z) === 3 || inLot(x, z)) sc += 1; }
      sc = sc > 0 ? sc * Math.sqrt(L) : sc + Math.sqrt(L) * .2; if (sc > bs) { bs = sc; best = i; } }
    if (b.front0 !== undefined) best = b.front0;
    if (best < 0) { b.kind = ''; continue; }
    const ax = p[best * 2], az = p[best * 2 + 1], dx = p[best * 2 + 2] - ax, dz = p[best * 2 + 3] - az, L = hyp(dx, dz), tx = dx / L, tz = dz / L, nx = tz * b.sgn, nz = -tx * b.sgn;
    const E = b.ent = { x: ax + dx / 2, z: az + dz / 2, nx, nz, tx, tz, L, rot: -Math.atan2(dz, dx), face: Math.atan2(nx, nz) };
    const out = (d, s) => [E.x + nx * d + tx * s, E.z + nz * d + tz * s];
    // A sign or a flagpole does not stand on a road or in a parking lot: look for grass near the planned place.
    const prop = (t, d, s, extra) => { let [x, z] = out(d, s); if (!free(x, z)) return null;
      if (t === 'monument' || t === 'flagpole') { const half = t === 'monument' ? 2.4 : .6, clear = (u, v) => { const [cx, cz] = out(u, v); return [-half, 0, half].every(e => cell(cx + E.tx * e, cz + E.tz * e) === 0 && !paved(cx + E.tx * e, cz + E.tz * e)); }; let ok = false;
        for (const [u, v] of [[0, 0], [0, 4], [0, -4], [-4, 0], [4, 0], [0, 8], [0, -8], [-7, 0], [-4, 6], [-4, -6], [8, 0]]) if (d + u > 2.5 && clear(d + u, s + v)) { [x, z] = out(d + u, s + v); ok = true; break; } if (!ok) return null; }
      const o = { t, x, z, r: E.face, ...extra }; addProp(o); return o; };
    const spot = (k, d, s, extra) => { const [x, z] = out(d, s); spots.push({ k, x, z, n: b.n || '', kind, ...extra }); };
    if (b.n) { const [x, z] = out(9, 0); doors.set(b.n, free(x, z) ? [x, z] : out(4, 0)); }
    // buildings you can walk into (the rooms are in indoor.js)
    { const room = kind === 'market' ? 'shop' : kind === 'fire' ? 'fire' : kind === 'food' ? 'cafe' : kind === 'school' && b.main ? 'school' : kind === 'civic' && /Community Center/.test(b.n || '') ? 'center' : '';
      if (room && b.n && !b.canopy) { const [x, z] = out(2, 0), [ox, oz] = out(4, 0), ok = free(ox, oz); entries.push({ x, z, n: room === 'school' && b.sch || b.n, kind: room, ox: ok ? ox : x, oz: ok ? oz : z, h: E.face }); } }
    // roofs you can walk under: the camera must not climb through them (see coverAt in world.js)
    const cover = (d, w, dep, y) => { const cx = E.x + nx * d, cz = E.z + nz * d, hw = w / 2 + .4, hd = dep / 2 + .4, q = [cx - tx * hw - nx * hd, cz - tz * hw - nz * hd, cx + tx * hw - nx * hd, cz + tz * hw - nz * hd, cx + tx * hw + nx * hd, cz + tz * hw + nz * hd, cx - tx * hw + nx * hd, cz - tz * hw + nz * hd]; covers.push({ p: q, b: bbox(q), y }); };
    if (b.canopy) { covers.push({ p, b: bb, y: b.h - .8 }); spot('air', -Math.min(4, b.minD * .3), 0); continue; }
    if (kind === 'market') cover(2.3, Math.min(L * .95, 34), 4.9, 3.8); else if (kind === 'school' && b.n) cover(2.6, 10.4, 5.8, 3.3); else if (kind === 'bank') cover(1.5, 9, 3.2, 3.1); else if (kind === 'food') cover(.95, Math.min(L - .6, 12), 1.9, 2.9);
    if (kind === 'fire') { const o = prop('firetruck', 9, 0); if (o) { o.live = 1; (seeds.big = seeds.big || []).push([o.x, o.z, o.r, 'firetruck']); } if (o) spot('horn', 9, 2.6); else spot('horn', 3, 0); prop('flagpole', 5, -Math.min(L * .4, 9)); continue; }
    if (DOOR[kind]) spot(DOOR[kind], 2.6, 0);
    if (kind === 'market') { for (const s of [-1, 1]) { const o = prop('corral', 9, s * Math.min(L * .3, 14)); if (o) for (let i = 0; i < 2; i++) seeds.trolleys.push([o.x + tx * (2.2 + i * 3.4) * s, o.z + tz * (2.2 + i * 3.4) * s, E.face]); } for (const s of [-1, 1]) prop('bench', 1.4, s * 6.5, { r: E.face }); }
    if (kind === 'food') for (const s of [-1, 1]) { const o = prop('patio', 4.6, s * Math.min(L * .32, 5.5)); if (o) for (const q of [-1, 1]) sitSpots.push({ k: 'bench', x: o.x + tx * q * .95, z: o.z + tz * q * .95, r: Math.atan2(-tx * q, -tz * q) }); }
    if (kind === 'school' && b.n) { prop('flagpole', 8, -5); prop('monument', 15, -9, { text: b.n }); const bs = Math.max(10, Math.min(L * .32, 16)), bus = prop('bus', 8, bs, { r: E.rot }); if (bus) { spot('bus', 8 + 2.6, bs); bus.live = 1; (seeds.big = seeds.big || []).push([bus.x, bus.z, bus.r, 'bus']); } const rack = prop('rack', 3.2, -Math.min(L * .3, 12)); if (rack) seeds.wheels.push([rack.x + nx * 1.6, rack.z + nz * 1.6]); }
    if ((kind === 'church' || kind === 'civic') && b.n && b.area > 250) prop('monument', 11, Math.min(L * .3, 7), { text: b.n });
    if (kind === 'civic' && b.n) prop('flagpole', 7, -Math.min(L * .3, 7));
  }
  // information boards from the map: park welcome signs and the historical marker
  for (const m of M.markers || []) { if (!inBounds(m.x, m.z) || !free(m.x, m.z)) continue;
    if (m.h) { addProp({ t: 'plaque', x: m.x, z: m.z, r: 0, text: m.n }); spots.push({ k: 'read', x: m.x, z: m.z + 1.6, n: m.n }); M.labels.push({ n: m.n, x: m.x, z: m.z, k: 'place' }); }
    else addProp({ t: 'monument', x: m.x, z: m.z, r: 0, text: m.n }); }
}

// ---------- drawing one landmark building ----------
export function landmark(acc, b, lod, boards) {
  const st = b.style ? { ...KIND[b.kind], ...b.style } : KIND[b.kind], p = b.p, n = b.n_, h = b.h, R = rng(b.seed * 2654435761), wall = C(st.wall), band = C(st.band), white = C(0xffffff), glass = C(0x8fd0f5), frame = C(0x4a5560), E = b.ent;
  const shape = () => { const sh = new THREE.Shape(); sh.moveTo(p[0], -p[1]); for (let i = 1; i < n; i++) sh.lineTo(p[i * 2], -p[i * 2 + 1]); return sh; };
  const sign = (d, y, w, hmax) => { if (!b.n || !E) return; w = Math.min(w, hmax * 5.33); boards.push({ x: E.x + E.nx * d, y, z: E.z + E.nz * d, nx: E.nx, nz: E.nz, w, h: w / 5.33, text: b.n, bg: st.bg, fg: st.fg }); };
  if (b.canopy) {                                             // petrol station roof on posts, with pumps underneath
    for (let i = 0; i < n; i++) { const x = p[i * 2], z = p[i * 2 + 1], d = hyp(b.cx - x, b.cz - z) || 1; cyl(acc, x + (b.cx - x) / d * 1.2, 0, z + (b.cz - z) / d * 1.2, .22, .22, h - .7, white, 6); }
    walls(acc, p, n, h - .8, h, band, b.sgn); walls(acc, p, n, h - .8, h, band, -b.sgn);
    const g = new THREE.ExtrudeGeometry(shape(), { depth: .1, bevelEnabled: false }); g.translate(0, 0, h - .1); appendExtrude(acc, g, white);
    const g2 = new THREE.ExtrudeGeometry(shape(), { depth: .05, bevelEnabled: false }); g2.translate(0, 0, h - .8); appendExtrude(acc, g2, C(0xe8eef2));
    { const g3 = new THREE.ExtrudeGeometry(shape(), { depth: .05, bevelEnabled: false }); g3.scale(1, 1, 1); g3.translate(0, 0, .16); appendExtrude(acc, g3, C(0xcfcbc0)); }      // a concrete pad below the roof
    if (E) { const k = Math.max(1, Math.min(4, Math.floor(E.L / 7))), back = Math.min(4, b.minD * .3) + 1.4, dark = C(0x25252b), steel = C(0xb9bec6);
      for (let j = 0; j < k; j++) { const s = (j - (k - 1) / 2) * 6.5, x = E.x - E.nx * back + E.tx * s, z = E.z - E.nz * back + E.tz * s, at = (u, v) => [x + E.tx * u + E.nx * v, z + E.tz * u + E.nz * v];
        box(acc, x, .3, z, 1.3, .2, 3.4, E.rot, C(0xe9e5d8)); for (const e of [-1.45, 1.45]) { const [qx, qz] = at(0, e); cyl(acc, qx, .2, qz, .09, .09, .9, C(0xf2c230), 6); }      // the island, with a yellow guard post at each end
        // the pump: a white body with a band in the station colour, a dark screen, and a hose with its nozzle on each side
        box(acc, x, 1.15, z, .82, 1.5, .5, E.rot, white); box(acc, x, 1.95, z, .9, .3, .58, E.rot, band); box(acc, x, .55, z, .86, .3, .54, E.rot, band); box(acc, x, 2.14, z, .98, .08, .66, E.rot, white);
        for (const sd of [-1, 1]) { const [sx, sz] = at(0, sd * .26), [hx, hz] = at(.3, sd * .3), [nx2, nz2] = at(.3, sd * .36); box(acc, sx, 1.45, sz, .5, .34, .04, E.rot, dark); box(acc, sx, 1.02, sz, .5, .22, .04, E.rot, steel);
          box(acc, hx, 1.2, hz, .05, .9, .05, E.rot, dark); box(acc, nx2, .82, nz2, .09, .22, .12, E.rot, band); } }
      sign(.12, h - .4, E.L * .7, .62); }
    return;
  }
  acc.m = st.m || (/school|fire|civic/.test(b.kind) ? 2 : 7); walls(acc, p, n, 0, .5, C(st.wall).multiplyScalar(.78), b.sgn); walls(acc, p, n, .5, h - .55, wall, b.sgn); acc.m = 0; walls(acc, p, n, h - .55, h, band, b.sgn);
  const steeple = b.kind === 'church' && !b.annex && (b.k === 'church' || /Church/.test(b.n || ''));
  let rg;
  if (st.hip || b.kind === 'church' && b.minD < 45 && !b.annex) { const ins = st.hip || Math.min(5, b.minD * .36); rg = new THREE.ExtrudeGeometry(shape(), { depth: .05, bevelEnabled: true, bevelThickness: ins * .7, bevelSize: ins + .5, bevelOffset: -ins, bevelSegments: 1 }); rg.translate(0, 0, h); acc.m = st.hip ? 8 : 3; appendExtrude(acc, rg, C(st.roof || 0x7a6352)); acc.m = 0; }
  else { rg = new THREE.ExtrudeGeometry(shape(), { depth: .5, bevelEnabled: true, bevelThickness: .15, bevelSize: .35, bevelOffset: 0, bevelSegments: 1 }); rg.translate(0, 0, h); appendExtrude(acc, rg, C(st.roof || (b.kind === 'school' ? 0xa8adb5 : 0xb9bec6)));
    for (let k = 0; k < Math.min(6, b.area / 500); k++) { const a = R() * 6.28, r = R() * b.minD * .25; box(acc, b.cx + Math.cos(a) * r, h + 1.1, b.cz + Math.sin(a) * r, 2.4, 1.2, 2, R() * 3, C(0xd0d4d8)); } }
  if (!E) { if (lod) rowsOfWindows(acc, b, -1, white, glass, 1); return; }
  const at = (d, s) => [E.x + E.nx * d + E.tx * s, E.z + E.nz * d + E.tz * s], rot = E.rot, L = E.L;
  const pane = (s, w, y0, y1) => { const [x, z] = at(.06, s); box(acc, x, (y0 + y1) / 2, z, w + .3, y1 - y0 + .3, .14, rot, frame); box(acc, x, (y0 + y1) / 2, z, w, y1 - y0, .22, rot, glass); };
  const doorway = (w, y1, col) => { const [x, z] = at(.08, 0); box(acc, x, y1 / 2, z, w + .4, y1 + .2, .16, rot, white); box(acc, x, y1 / 2, z, w, y1, .26, rot, col); box(acc, x, y1 / 2, z, .08, y1, .3, rot, white); const [sx, sz] = at(1.2, 0); box(acc, sx, .09, sz, w + 2, .18, 2.4, rot, C(0xd8d4c8)); };
  const shopfront = (door, y1) => { const k = Math.max(0, Math.floor((L / 2 - door / 2 - 1.2) / 4.6)); for (let j = 1; j <= k; j++) for (const s of [-1, 1]) pane(s * (door / 2 + 1 + (j - .5) * 4.6 - .3), 3.4, .7, y1); return k; };
  const pots = (s) => { for (const q of [-1, 1]) { const [x, z] = at(1.1, q * s); cyl(acc, x, 0, z, .42, .5, .6, C(0xb5654a), 8); blob(acc, x, .95, z, .55, .5, .55, C(0x4a9f3f), 6); } };
  switch (b.kind) {
    case 'market': {                                          // big grocery store: tall front, wide glass entrance, covered walkway
      const pw = Math.min(L * .9, 26), [px, pz] = at(.25, 0); box(acc, px, h + 1.2, pz, pw, 2.6, .9, rot, band); box(acc, px, h + 2.6, pz, pw + .6, .3, 1.2, rot, white);
      sign(.75, h + 1.2, pw * .8, 2.1);
      doorway(7, 3.3, glass); const [cx, cz] = at(2.3, 0), cw = Math.min(L * .95, 34); box(acc, cx, 4.0, cz, cw, .35, 4.6, rot, band); box(acc, cx, 4.25, cz, cw + .3, .15, 4.9, rot, white);
      for (let s = -cw / 2 + .6; s <= cw / 2 - .5; s += Math.max(4, (cw - 1.2) / Math.round((cw - 1.2) / 5.5))) { const [x, z] = at(4.3, s); if (Math.abs(s) > 3.2) box(acc, x, 2, z, .5, 4, .5, rot, wall); }
      if (lod) { shopfront(7, 3.1); pots(4.6); for (const s of [-1, 1]) { const [x, z] = at(.5, s * 9); box(acc, x, .9, z, 2.6, 1.8, .9, rot, s > 0 ? C(0xffd23f) : C(0x4fb043)); } }
      break; }
    case 'fire': {                                            // tall red doors for the trucks
      const k = Math.max(1, Math.min(4, Math.floor(L / 5.5)));
      for (let j = 0; j < k; j++) { const s = (j - (k - 1) / 2) * 5.2, [x, z] = at(.07, s); box(acc, x, 2.2, z, 4.4, 4.5, .14, rot, white); box(acc, x, 2.15, z, 4, 4.3, .22, rot, C(0xd8342c)); if (lod) for (let q = 0; q < 3; q++) box(acc, x, 2.6 + q * .5, z, 3.4, .32, .28, rot, q === 1 ? glass : C(0xb82a22)); }
      sign(.14, h - 1.15, L * .8, 1.1); break; }
    case 'school': {                                          // covered entrance, rows of classroom windows
      doorway(3.4, 2.7, C(0x2f6fb0)); const [cx, cz] = at(2.6, 0); box(acc, cx, 3.5, cz, 10, .4, 5.4, rot, band); box(acc, cx, 3.8, cz, 10.4, .2, 5.8, rot, C(0x2f6fb0));
      for (const s of [-4.4, 4.4]) for (const d of [.8, 4.8]) { const [x, z] = at(d, s); box(acc, x, 1.75, z, .6, 3.5, .6, rot, wall); }
      sign(.12, h - 1.35, L * .8, 1.25); if (lod) { pots(2.6); for (let q = 8.5; q < L / 2 - 2; q += 3.7) for (const sd of [-1, 1]) pane(sd * q, 2.1, 1.25, 2.55); }
      break; }
    case 'church': {
      doorway(2.6, 3, C(0x8a5a3a)); const [ax, az] = at(.5, 0); box(acc, ax, 3.6, az, 4.2, .3, 1.4, rot, band);
      if (steeple) { const [sx, sz] = at(-Math.min(4, b.minD * .25), 0); box(acc, sx, (h + 5) / 2, sz, 3.6, h + 5, 3.6, rot, wall); box(acc, sx, h + 3.6, sz, 3.8, .3, 3.8, rot, band); cyl(acc, sx, h + 5, sz, 2.7, .05, 5.5, C(0x7a6352), 4); }
      sign(.12, Math.min(h - 1.2, 4.6), L * .7, .95); break; }
    case 'bank': {                                            // columns and a porch
      doorway(2.6, 2.7, glass); const [cx, cz] = at(1.5, 0); box(acc, cx, 3.4, cz, 9, .5, 3.2, rot, white); for (const s of [-3.9, -1.8, 1.8, 3.9]) { const [x, z] = at(2.7, s); cyl(acc, x, 0, z, .28, .24, 3.2, white, 8); }
      sign(.12, h - 1.2, L * .75, 1.0); if (lod) shopfront(6, 2.6); break; }
    case 'food': {                                            // striped awning along the front
      doorway(2.2, 2.5, glass); const k = lod ? shopfront(3, 2.4) : 0, aw = Math.min(L - .6, 3 + (k + .5) * 9.2), nst = Math.max(3, Math.round(aw / 1.1));
      for (let j = 0; j < nst; j++) { const [x, z] = at(.95, -aw / 2 + (j + .5) * aw / nst); box(acc, x, 3.0, z, aw / nst, .22, 1.9, rot, j % 2 ? white : band); }
      sign(.12, h - .95, L * .8, .95); if (lod) pots(2); break; }
    default: {                                                // shops, clinics, community buildings, car washes
      doorway(b.kind === 'wash' ? 3.6 : 2.6, b.kind === 'wash' ? 3.4 : 2.7, b.kind === 'wash' ? C(0x35485c) : glass);
      const [ax, az] = at(1.15, 0); box(acc, ax, 3.25, az, 5, .25, 2.3, rot, band);
      sign(.12, h - 1.2, L * .8, b.kind === 'civic' ? 1.15 : 1.05); if (lod) { if (b.kind !== 'wash') shopfront(4.4, 2.6); pots(2.4); } }
  }
  if (lod && /school|civic|clinic|church|bank/.test(b.kind)) rowsOfWindows(acc, b, -1, white, glass, b.kind === 'school' ? 2 : 1);
  else if (lod) plainWalls(acc, b, wall, band);
}
// The side and back walls of a shop: wall piers, a stripe in the shop colour, a grey service door with a lamp, and a rain pipe.
function plainWalls(acc, b, wall, band) {
  const p = b.p, n = b.n_, E = b.ent, h = b.h, pier = C(wall).multiplyScalar(.9), grey = C(0x8d949c), dark = C(0x4a5560);
  for (let i = 0; i < n; i++) { const ax = p[i * 2], az = p[i * 2 + 1], dx = p[i * 2 + 2] - ax, dz = p[i * 2 + 3] - az, L = hyp(dx, dz); if (L < 6) continue;
    if (E && Math.abs(ax + dx / 2 - E.x) < .01 && Math.abs(az + dz / 2 - E.z) < .01) continue;
    const nx = dz / L * b.sgn, nz = -dx / L * b.sgn, rot = -Math.atan2(dz, dx), k = Math.max(1, Math.round(L / 7.5)), at = (t, o) => [ax + dx * t + nx * o, az + dz * t + nz * o];
    for (let j = 0; j <= k; j++) { const [x, z] = at(Math.min(1 - .3 / L, Math.max(.3 / L, j / k)), .08); box(acc, x, (h - .55) / 2 + .25, z, .55, h - 1.05, .2, rot, pier); }
    { const [x, z] = at(.5, .05); box(acc, x, Math.min(h - 1.3, 3.6), z, L - .2, .28, .12, rot, band); }
    if (L > 11) { const t = (k > 1 ? (i % 2 ? 1.5 : k - .5) : .5) / k, [x, z] = at(t, .07); box(acc, x, 1.1, z, 1.3, 2.3, .14, rot, dark); box(acc, x, 1.05, z, 1.1, 2.1, .2, rot, grey); const [lx, lz] = at(t, .2); box(acc, lx, 2.62, lz, .4, .16, .3, rot, C(0xfff0b8)); const [hx, hz] = at(t + .38 / L, .2); box(acc, hx, 1.05, hz, .06, .14, .1, rot, dark); }
    { const [x, z] = at(.6 / L, .16); box(acc, x, (h - .5) / 2, z, .12, h - .6, .12, rot, grey); } }
}
// small windows along every wall except the front one
function rowsOfWindows(acc, b, skip, white, glass, style) {
  const p = b.p, n = b.n_, E = b.ent;
  for (let i = 0; i < n; i++) { const ax = p[i * 2], az = p[i * 2 + 1], dx = p[i * 2 + 2] - ax, dz = p[i * 2 + 3] - az, L = hyp(dx, dz); if (L < 4) continue;
    if (E && Math.abs(ax + dx / 2 - E.x) < .01 && Math.abs(az + dz / 2 - E.z) < .01) continue;
    const nx = dz / L * b.sgn, nz = -dx / L * b.sgn, rot = -Math.atan2(dz, dx), k = Math.max(1, Math.floor(L / (style === 2 ? 3.6 : 4.4)));
    for (let j = 0; j < k; j++) { const t = (j + .5) / k, x = ax + dx * t + nx * .04, z = az + dz * t + nz * .04; for (let y = 1.9; y < b.h - 1.6; y += 3.2) { box(acc, x, y, z, style === 2 ? 2.3 : 1.4, 1.5, .18, rot, white); box(acc, x, y, z, style === 2 ? 2 : 1.1, 1.2, .24, rot, glass); if (style === 2) box(acc, x, y, z, .07, 1.2, .28, rot, white); } } }
}

// ---------- props that belong to places ----------
export function drawPlaceProp(a, o, lod, boards) {
  const { x, z } = o, r = o.r || 0, cs = Math.cos(r), sn = Math.sin(r), L = (lx, lz) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs], dark = C(0x25252b), metal = C(0x9aa0a8);
  const wheels = (sx, list, rad) => { for (const s of [-sx, sx]) for (const t of list) { const [wx, wz] = L(s, t); box(a, wx, rad, wz, .35, rad * 2, rad * 2, r, dark); } };
  switch (o.t) {
    case 'flagpole': { cyl(a, x, 0, z, .09, .06, 9, C(0xe4e8ec), 6); cyl(a, x, 0, z, .3, .3, .25, C(0xd8d4c8), 8); blob(a, x, 9.05, z, .13, .13, .13, C(0xffd23f), 6);
      const f = (lx, y, w, hh, c) => { const [fx, fz] = L(lx, 0); box(a, fx, y, fz, w, hh, .04, r, C(c)); }; f(.37, 8.1, .6, 1.2, 0x1f4fa8); f(1.27, 8.4, 1.2, .6, 0xffffff); f(1.27, 7.8, 1.2, .6, 0xd8342c); break; }
    case 'monument': { box(a, x, .3, z, 4.6, .6, 1.1, r, C(0xb08a6a)); box(a, x, 1.2, z, 4.2, 1.2, .5, r, C(0xf4ecd8)); box(a, x, 1.9, z, 4.5, .2, .8, r, C(0xb08a6a));
      for (const s of [-1, 1]) { { const [gx, gz] = L(s * 2.7, 0); blob(a, gx, .35, gz, .5, .4, .5, C(0x4a9f3f), 6); } boards.push({ x: x + sn * .27 * s, y: 1.2, z: z + cs * .27 * s, nx: sn * s, nz: cs * s, w: 4, h: .75, text: o.text, bg: '#f4ecd8', fg: '#3a2c1a' }); } break; }
    case 'plaque': { cyl(a, x, 0, z, .07, .07, 1.5, C(0x4a5560), 6); box(a, x, 1.75, z, 1.5, 1.0, .08, r, C(0x2a3540)); boards.push({ x: x + sn * .05, y: 2.0, z: z + cs * .05, nx: sn, nz: cs, w: 1.4, h: .26, text: 'HISTORICAL MARKER', bg: '#2a3540', fg: '#e8d9a0' }); boards.push({ x: x + sn * .05, y: 1.62, z: z + cs * .05, nx: sn, nz: cs, w: 1.4, h: .26, text: o.text, bg: '#2a3540', fg: '#e8d9a0' }); break; }
    case 'bus': { const y = C(0xffc21a); box(a, x, 1.75, z, 2.5, 2.3, 8.4, r, y); { const [hx, hz] = L(0, 5); box(a, hx, 1.2, hz, 2.3, 1.2, 1.7, r, y); } box(a, x, 1.25, z, 2.56, .16, 8.44, r, dark); box(a, x, 2.25, z, 2.56, .75, 7.6, r, C(0x35485c)); box(a, x, 2.95, z, 2.3, .14, 8, r, C(0xfff0b0));
      for (let i = 0; i < 6; i++) { const [px, pz] = L(0, -3.2 + i * 1.3); box(a, px, 2.25, pz, 2.6, .8, .12, r, y); } { const [wx, wz] = L(0, 4.22); box(a, wx, 2.2, wz, 2.2, .9, .1, r, C(0x8fd0f5)); const [sx, sz] = L(1.3, 3.4); box(a, sx, 2.1, sz, .1, .6, .6, r, C(0xd8342c)); }
      wheels(1.2, [-2.6, 3.6], .5); for (const s of [-.8, .8]) { const [lx, lz] = L(s, 5.86); box(a, lx, 1.1, lz, .34, .26, .1, r, C(0xfff2a8)); } break; }
    case 'firetruck': { const red = C(0xd8342c), white = C(0xffffff); box(a, x, 1.6, z, 2.5, 2.0, 7.6, r, red); { const [cx, cz] = L(0, 2.9); box(a, cx, 2.3, cz, 2.5, 1.5, 2.2, r, red); box(a, cx, 2.5, cz, 2.56, .8, 1.7, r, C(0x8fd0f5)); const [fx, fz] = L(0, 4.02); box(a, fx, 2.5, fz, 2.2, .8, .1, r, C(0x8fd0f5)); const [bx, bz] = L(0, 2.9); box(a, bx, 3.15, bz, 1.2, .2, .4, r, C(0x3fa7f0)); }
      box(a, x, 1.2, z, 2.56, .2, 7.64, r, white); { const [lx, lz] = L(0, -1.2); box(a, lx, 2.85, lz, .9, .12, 5.2, r, metal); for (let i = 0; i < 8; i++) { const [qx, qz] = L(0, -3.6 + i * .7); box(a, qx, 2.95, qz, .9, .08, .1, r, C(0xe4e8ec)); } }
      for (const s of [-1.28, 1.28]) for (let i = 0; i < 3; i++) { const [px, pz] = L(s, -2.4 + i * 1.5); box(a, px, 1.75, pz, .06, .9, 1.1, r, metal); }
      wheels(1.2, [-2.4, 2.6], .52); for (const s of [-.8, .8]) { const [lx, lz] = L(s, 4.05); box(a, lx, 1.2, lz, .34, .26, .1, r, C(0xfff2a8)); } break; }
    case 'fitness': { const g = C(0x3f8f6a); for (const s of [-.9, .9]) { const [px, pz] = L(s, 0); cyl(a, px, 0, pz, .07, .07, 2.3, g, 6); } box(a, x, 2.3, z, 2, .08, .08, r, metal); { const [bx, bz] = L(0, 1.6); box(a, bx, .3, bz, 2.6, .14, .22, r, C(0xb58a55)); for (const s of [-1.1, 1.1]) { const [qx, qz] = L(s, 1.6); cyl(a, qx, 0, qz, .06, .06, .3, g, 5); } } break; }
    case 'rack': { for (let i = 0; i < 5; i++) { const [px, pz] = L(-2 + i, 0); for (const t of [-.3, .3]) { const [qx, qz] = L(-2 + i, t); cyl(a, qx, 0, qz, .04, .04, .8, metal, 5); } box(a, px, .8, pz, .08, .08, .68, r, metal); } break; }
    case 'corral': { for (const s of [-1.1, 1.1]) { const [px, pz] = L(s, 0); box(a, px, .9, pz, .08, .08, 4.4, r, metal); for (const t of [-2.2, 0, 2.2]) { const [qx, qz] = L(s, t); cyl(a, qx, 0, qz, .05, .05, .9, metal, 5); } } { const [sx, sz] = L(0, -2.2); cyl(a, sx, 0, sz, .05, .05, 2.6, metal, 5); box(a, sx, 2.4, sz, 1.5, .5, .06, r, C(0x2f5f9f)); }
      for (let i = 0; i < 3; i++) { const [cx, cz] = L(0, -1.4 + i * .55); box(a, cx, .75, cz, .7, .5, .9, r, C(0xc8ccd2)); box(a, cx, .28, cz, .6, .06, .8, r, metal); } break; }
    case 'patio': { cyl(a, x, 0, z, .06, .06, 2.4, metal, 6); cyl(a, x, .72, z, .6, .6, .07, C(0xf4f1e6), 12); cyl(a, x, 2.05, z, 1.5, .08, .55, C(o.c || 0xff5a4f), 8); for (const s of [-.95, .95]) { const [sx, sz] = L(s, 0); cyl(a, sx, 0, sz, .2, .24, .45, C(0x8a6238), 8); } break; }
    default: return false;
  }
  return true;
}

// ---------- name signs: one small texture per chunk, shared by every sign in it ----------
export function boardMesh(boards) {
  const keys = [...new Set(boards.map(b => b.text + '|' + b.bg + '|' + b.fg))].slice(0, 40), rows = keys.length, RH = 96, cv = document.createElement('canvas'); cv.width = 512; cv.height = rows * RH; const c = cv.getContext('2d');
  const F = px => `800 ${px}px "Arial Rounded MT Bold", "Arial Black", system-ui, sans-serif`;
  keys.forEach((k, i) => { const [text, bg, fg] = k.split('|'), y = i * RH; c.fillStyle = bg; c.fillRect(0, y, 512, RH); c.strokeStyle = fg; c.globalAlpha = .7; c.lineWidth = 5; c.strokeRect(6, y + 6, 500, RH - 12); c.globalAlpha = 1; c.fillStyle = fg; c.textBaseline = 'middle'; c.textAlign = 'center';
    let lines = [text]; c.font = F(60); if (c.measureText(text).width > 470 && text.includes(' ')) { const w = text.split(' '); let bi = 1, bd = 1e9; for (let j = 1; j < w.length; j++) { const d = Math.abs(w.slice(0, j).join(' ').length - text.length / 2); if (d < bd) { bd = d; bi = j; } } lines = [w.slice(0, bi).join(' '), w.slice(bi).join(' ')]; }
    let px = lines.length > 1 ? 38 : 60; c.font = F(px); while (Math.max(...lines.map(l => c.measureText(l).width)) > 470 && px > 14) { px -= 2; c.font = F(px); }
    lines.forEach((l, j) => c.fillText(l, 256, y + RH / 2 + 3 + (j - (lines.length - 1) / 2) * (px + 4))); });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const pos = [], uv = [], idx = [];
  for (const b of boards) { const row = keys.indexOf(b.text + '|' + b.bg + '|' + b.fg); if (row < 0) continue; const v0 = 1 - (row + 1) / rows, v1 = 1 - row / rows, rx = b.nz * b.w / 2, rz = -b.nx * b.w / 2, s = pos.length / 3;
    pos.push(b.x - rx, b.y - b.h / 2, b.z - rz, b.x + rx, b.y - b.h / 2, b.z + rz, b.x + rx, b.y + b.h / 2, b.z + rz, b.x - rx, b.y + b.h / 2, b.z - rz); uv.push(0, v0, 1, v0, 1, v1, 0, v1); idx.push(s, s + 1, s + 2, s, s + 2, s + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })); m.userData.tex = tex; return m;
}
