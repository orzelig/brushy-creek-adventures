// The fire station: the truck (horn, helmet, hose, ladder), the stairs to the loft and the pole down, the alarm bell,
// the bunk bed, the gear (boots and coat), and the kitchen (a pot of chili, and a table to set).
// There are few things in the room, and each one can be used: the kid walks to it, the hands touch it, and it moves.
//
// Parents: x runs left to right (0 is the middle), z from the back wall (0) to the door. See cafe.js for how an activity is written.
// A kid's arm is short (43 cm) and the head is large: a thing that the hands touch is near, and beside the head, not in front of it.
import * as THREE from 'three';
import { seg, hold, mix, mix3, arc, ramp, set, keep, size, add } from './acts.js';
import { makeVehicle } from './models.js';

const TOP = .68, RED = 0xd8342c, BRASS = 0xd9b24a, STEEL = 0xb9bec6, DARK = 0x33373f, BLACK = 0x25252b, WHITE = 0xf7f5ef, WOOD = 0xc99a5b, YEL = 0xf2c230, SILVER = 0xdfe6ea, GREEN = 0x4fb043, IRON = 0x5b6470, PI = Math.PI;
const UP = new THREE.Vector3(0, 1, 0), FRONT = new THREE.Vector3(0, 0, 1), D = new THREE.Vector3();
// stretch a thin part from point a to point b (a rope, a hose)
export const link = (m, a, b, r) => { D.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const len = D.length() || 1e-4; set(m, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]); m.scale.set(r, len, r); m.quaternion.setFromUnitVectors(UP, D.normalize()); };
// turn a part so that its own `axis` points along d
const aim = (o, d, axis = UP) => o.quaternion.setFromUnitVectors(axis, D.set(d[0], d[1], d[2]).normalize());
// a direction given from the kid (x: to the kid's left, y: up, z: to the front) as a direction of the room
const rel = (c, x, y, z) => { const o = c.spot(0, 0, 0), q = c.spot(x, y, z); return [q[0] - o[0], q[1] - o[1], q[2] - o[2]]; };
// bend the knees so that the body comes down by d and the feet stay on the floor
export const squat = (c, d) => { if (d <= 0) return; const a = Math.acos(1 - Math.min(.4, d) / .45); c.down(d); for (const i of [0, 1]) c.leg(i, -a, 2 * a); };
// small steps on the spot (for a kid that moves a short way to the side or to the back)
export const shuffle = (c, w) => { if (w <= 0) return; const s = .32 * Math.sin(c.t * 13) * w; c.leg(0, s); c.leg(1, -s); };

export function fire(K) {
  const P = K.P, resets = [], box = (c, x, y, z, s, p) => K.part('box', c, x, y, z, s, p), cyl = (c, x, y, z, s, p) => K.part('cyl', c, x, y, z, s, p), ball = (c, x, y, z, s, p) => K.part('ball', c, x, y, z, s, p);
  K.shell(0xb9bcc0, 0xe6dccb);

  // ---------- 1. the fire truck ----------
  const TX = 6.5, TZ = 9, SX = TX - 1.25;          // the truck's middle, and its side that looks into the room
  const truck = P.truck = makeVehicle('firetruck'); truck.position.set(TX, 0, TZ); K.g.add(truck); K.live(truck); K.solid(TX, TZ + .1, 2.7, 8.1);
  for (const s of [-1, 1]) box(YEL, TX + s * 1.8, .02, TZ, [.12, .02, 9.4]);
  K.spots.push({ k: 'horn', x: SX - .8, z: TZ - .3, r: 3.6 }); K.sign('Fire truck', SX - .3, 3.6, TZ, .6);

  // The horn: a rubber ball with a brass trumpet. Press the ball two times.
  { const z = 10.3, hx = SX - .14, y = 1.2;
    box(STEEL, SX - .03, y, z, [.06, .12, .34]);
    P.bulb = K.live(ball(BLACK, hx, y, z - .15, [.17, .17, .17]));
    P.trumpet = K.part('cone', BRASS, hx, y, z + .15, [.24, .44, .24]); P.trumpet.rotation.x = -PI / 2; K.live(P.trumpet);
    P.rings = [0, 1, 2].map(() => K.live(K.part('ring', WHITE, hx, y, z + .4, [1e-4, 1e-4, 1e-4])));
    K.act('horn', { at: [SX - .38, z - .28], look: [TX, z - .28], dur: 1.9, cam: 1.4, dist: 3.8, low: -.35, run(c) {
      const t = c.t, s = hold(t, .6, .68, .74, .9) + hold(t, 1.15, 1.23, 1.29, 1.45);
      c.lean(.08 * hold(t, 0, .4, 1.5, 1.9));
      P.bulb.scale.set(.17 * (1 - .45 * s), .17 * (1 + .1 * s), .17 * (1 + .1 * s)); P.trumpet.scale.set(.24 * (1 + .15 * s), .44, .24 * (1 + .15 * s));
      c.hand(0, [hx - .07 + .035 * s, y, z - .15], hold(t, 0, .45, 1.5, 1.85));
      P.rings.forEach((m, i) => { let g = -1; for (const s0 of [.66, 1.21]) { const q = (t - s0 - i * .1) / .5; if (q > 0 && q < 1) g = q; } if (g < 0) m.scale.setScalar(1e-4); else { const d = .22 + g * .5; m.scale.set(d, d, .3 * (1 - g) + .03); m.position.z = z + .4 + g * .8; } });
      truck.rotation.z = .01 * Math.sin(t * 40) * s;
      c.sfx(.64, 'horn', .8); c.sfx(1.19, 'horn', .8);
    } });
  }

  // The helmet: it lies on a shelf of the truck. The kid throws it up with both hands, and it lands on the head. It is a bit big.
  const helmet = (parent, k = 1) => { const o = K.group(0, 0, 0, parent); o.scale.setScalar(k);
    K.part('dome', RED, 0, 0, 0, [.96, 1.24, .96], o); cyl(RED, 0, .015, 0, [1.04, .03, 1.04], o); box(RED, 0, -.02, -.52, [.6, .03, .3], o).rotation.x = -.35;
    box(YEL, 0, .22, .45, [.2, .22, .03], o).rotation.x = -.35; box(0xb82a22, 0, .59, 0, [.09, .09, .7], o); return o; };
  { const z = 9, hx = SX - .26, home = [hx, .955, z], xk = hx - .74, ON = .11 / 1.22;
    box(STEEL, SX - .25, .93, z, [.5, .04, .8]); for (const s of [-1, 1]) box(DARK, SX - .2, .82, z + s * .36, [.4, .2, .03]);
    const hm = P.helmet = helmet(K.g); set(hm, home); hm.rotation.y = -PI / 2; K.live(hm);
    K.act('horn:0', { at: [xk, z], look: [TX, z], dur: 3.2, cam: 1.5, dist: 4.4, low: -.1, fwd: .2, run(c) {
      const t = c.t, a = c.a; if (a.had === undefined) a.had = c.wears('helmet'); c.head(0);
      if (a.had) {          // the helmet is on already: lift it two times, as a greeting
        const up = hold(t, .5, .75, .85, 1.1) + hold(t, 1.3, 1.55, 1.65, 1.9), o = c.p.worn?.helmet?.[0];
        for (const i of [0, 1]) c.hand(i, c.spot((i ? 1 : -1) * .46, 1.42 + .1 * up, .05), hold(t, 0, .45, 2, 2.4));
        if (o) o.position.y = ON + .1 * up / 1.22; return; }
      const lift = seg(t, .45, .9), dip = hold(t, .9, 1.02, 1.05, 1.2), toss = seg(t, 1.05, 1.2), fly = Math.min(1, Math.max(0, (t - 1.2) / .55));
      if (t < 1.75) { const at = t < 1.2 ? arc(home, c.spot(0, 1.12 - .1 * dip + .3 * toss, .72), lift, .08) : arc(c.spot(0, 1.42, .72), c.spot(0, 1.47, 0), fly, .72);
        if (!c.wears('helmet')) { set(hm, at); hm.rotation.y = -PI / 2 + PI * fly; }
        for (const i of [0, 1]) c.hand(i, add(at, rel(c, (i ? 1 : -1) * .3, .01, -.4)), hold(t, 0, .45, 1.2, 1.4)); }
      else { if (!c.wears('helmet')) { hm.visible = false; c.wear('helmet', u => [helmet(u.head, 1 / 1.22)]); }
        const o = c.p.worn.helmet[0], push = seg(t, 2.1, 2.5); o.position.y = mix(-.08, .11, push) / 1.22; o.rotation.x = -.1 * push;
        squat(c, .05 * hold(t, 1.75, 1.82, 1.86, 2.05));
        for (const i of [0, 1]) c.hand(i, c.spot((i ? 1 : -1) * .46, mix(1.36, 1.45, push), .05), hold(t, 1.8, 2.1, 2.55, 2.95)); }
      c.sfx(1.2, 'jump', .4); c.sfx(1.76, 'plop', .7);
    } });
  }

  // The hose: take the nozzle from the truck, turn to the plant, and give it water. A flower opens.
  { const rz = 7.6, reel = [SX - .1, 1, rz], clip = [SX - .2, 1, rz + .45], A0 = [SX - .38, rz + .4], A1 = [4.2, 7.2], plant = [2.9, 5.5], h0 = PI / 2, h1 = Math.atan2(plant[0] - A1[0], plant[1] - A1[1]) + 2 * PI, TAN = 0xd8c890;
    const r = P.reel = K.group(...reel); for (const x of [-.08, .08]) cyl(RED, x, 0, 0, [.52, .04, .52], r).rotation.z = PI / 2; cyl(TAN, 0, 0, 0, [.42, .12, .42], r).rotation.z = PI / 2; box(DARK, -.105, 0, 0, [.02, .08, .44], r); K.live(r);
    box(DARK, SX - .08, .95, rz + .45, [.16, .04, .1]);
    const nz = P.nozzle = K.group(...clip); cyl(BRASS, 0, 0, 0, [.07, .26, .07], nz).rotation.x = PI / 2; K.part('cone', RED, 0, 0, .19, [.1, .14, .1], nz).rotation.x = -PI / 2; K.live(nz);
    P.hose = [0, 1].map(() => K.live(cyl(0xc9a24a, 0, 0, 0, [.07, 1, .07])));
    P.drops = Array.from({ length: 16 }, () => K.live(ball(0x6ec6ff, plant[0], .5, plant[1], [1e-4, 1e-4, 1e-4])));
    K.solid(plant[0], plant[1], .5, .5); cyl(0xb5533c, plant[0], .2, plant[1], [.5, .4, .5]); cyl(0x5a3a22, plant[0], .405, plant[1], [.44, .02, .44]);
    const pl = P.plant = K.group(plant[0], .4, plant[1]); cyl(GREEN, 0, .28, 0, [.05, .56, .05], pl); for (const s of [-1, 1]) ball(GREEN, s * .13, .22 + s * .04, 0, [.26, .05, .14], pl).rotation.z = s * .5;
    P.flowers = [[0, .6, 0], [-.17, .42, .05], [.16, .47, -.05]].map(([x, y, z], i) => { if (i) cyl(GREEN, x / 2, y - .09, z / 2, [.03, .24, .03], pl).rotation.z = -x * 5; ball(GREEN, x, y, z, [.08, .08, .08], pl);
      const f = K.group(x, y + .02, z, pl); for (let j = 0; j < 5; j++) ball([0xff7ab8, 0xffc93c, 0xe2392f][i], Math.cos(j * 1.257) * .08, 0, Math.sin(j * 1.257) * .08, [.11, .04, .11], f); ball(i === 1 ? 0xff8a3c : YEL, 0, .015, 0, [.08, .05, .08], f); f.rotation.x = .5; f.scale.setScalar(1e-4); return K.live(f); });
    K.live(pl);
    const lay = (c, t) => { const k = c ? hold(t, .9, 1.8, 4.1, 5) : 0, up = c ? hold(t, .45, .9, 5, 5.45) : 0, spray = c ? hold(t, 2, 2.2, 3.9, 4.05) : 0;
      const at = c ? arc(clip, c.spot(0, .95 + .03 * spray + (spray ? Math.sin(t * 40) * .004 : 0), .38), up, .05) : clip, d = c ? mix3([0, 0, 1], rel(c, 0, .22, 1), up) : [0, 0, 1], n = Math.hypot(...d);
      set(nz, at); aim(nz, d, FRONT);
      const back = [at[0] - d[0] / n * .14, at[1] - d[1] / n * .14, at[2] - d[2] / n * .14], from = [reel[0] - .02, reel[1] - .2, reel[2]], half = mix3(back, from, .5), mid = c ? mix3(half, c.spot(-.55, .05, -.1), k) : half;
      link(P.hose[0], back, mid, .07); link(P.hose[1], mid, from, .07); r.rotation.x = k * 6;
      return { at, d: d.map(v => v / n), k, up, spray }; };
    resets.push(() => { lay(null, 0); P.bloom = 0; });
    K.act('horn:1', { at: A0, look: [TX, A0[1]], dur: 6, cam: -.5, dist: 5.2, pitch: .36, low: -.5, fwd: -.5,
      move: t => { const k = hold(t, .9, 1.8, 4.1, 5); return [mix(A0[0], A1[0], k), mix(A0[1], A1[1], k), .02, mix(h0, h1, k)]; }, run(c) {
      const t = c.t, { at, d, spray } = lay(c, t); if (c.prev < 0) P.cur = Math.min(P.bloom || 0, 2);
      c.hand(0, mix3(add(at, [-.04, 0, 0]), c.spot(-.07, .95, .31), hold(t, .8, 1, 4.95, 5.1)), hold(t, 0, .45, 5.45, 5.85)); c.hand(1, c.spot(.1, .95, .4), hold(t, 1.4, 1.8, 4.1, 4.5));
      const tip = add(at, [d[0] * .28, d[1] * .28, d[2] * .28]), to = [plant[0], 1, plant[1]];
      P.drops.forEach((m, i) => { const life = .64, n = Math.floor((t - 2.05 - i * .04) / life), e = 2.05 + i * .04 + n * life, g = (t - e) / life;
        if (n < 0 || e > 3.9 || g < 0 || g >= 1) { m.scale.setScalar(1e-4); return; } const q = arc(tip, to, g, .4); m.position.set(q[0] + Math.sin(i * 7) * .05 * g, q[1], q[2] + Math.cos(i * 5) * .05 * g); m.scale.setScalar(.11 * (1 - .3 * g)); });
      if ((P.bloom || 0) <= P.cur) P.flowers[P.cur].scale.setScalar(Math.max(1e-4, seg(t, 2.7, 3.9)));
      pl.rotation.z = .07 * Math.sin(t * 13) * hold(t, 2.6, 2.8, 3.9, 4.3); c.lean(-.06 * spray);
      c.at(5.9, () => { P.bloom = Math.min(3, (P.bloom || 0) + 1); }); c.sfx(.45, 'step', .5); c.sfx(2.02, 'splash', .35); c.sfx(2.9, 'splash', .3);
    } });
  }

  // The ladder at the back of the truck: climb up, hand over hand, look round from the roof, and climb down again.
  { const lx = TX, z0 = TZ - 4.02, slope = .2 / 2.78, DY = .3, RUNGS = 9, zr = y => z0 + slope * y, zk = y => z0 - .3 + slope * y, TOPY = 2.4, ROOF = 2.9;
    for (const s of [-1, 1]) box(STEEL, lx + s * .27, 1.39, z0 + .1, [.05, 2.79, .05]).rotation.x = Math.atan(slope);
    for (let i = 1; i <= RUNGS; i++) box(STEEL, lx, i * DY, zr(i * DY), [.54, .04, .04]);
    K.solid(lx, z0 + .05, .7, .3);
    const tau = t => t < 3.5 ? t : t < 5.7 ? 3.5 : Math.max(0, 3.5 - (t - 5.7) * (3.5 / 2.6));
    const kidY = q => q < 2.9 ? TOPY * Math.min(1, Math.max(0, (q - .4) / 2.5)) : ramp(q, [[2.9, TOPY], [3.2, ROOF + .06], [3.5, ROOF]]);
    K.act('horn:2', { at: [lx, zk(0)], look: [lx, TZ], via: [SX - .5, z0 - .4], dur: 8.7, cam: 1.2, dist: 7, pitch: .22, low: 0, fwd: 0,
      move: t => { const q = tau(t), y = kidY(q); return [lx, q < 2.9 ? zk(y) : ramp(q, [[2.9, zk(TOPY)], [3.2, zk(TOPY) + .2], [3.5, 6]]), y + .02, PI * hold(t, 3.5, 3.9, 5.3, 5.7)]; }, run(c) {
      const t = c.t, q = tau(t), y = kidY(q), w = hold(q, .1, .4, 2.7, 2.92), s = (y + 1.3) / DY, sf = y / DY;
      c.lean(.1 * w);
      for (const j of [0, 1]) { const u = (s - j) / 2, n = Math.floor(u), f = u - n, go = seg(f, .6, 1), ry = Math.min(RUNGS, Math.max(1, j + 2 * n + 2 * go)) * DY;
        c.hand(j, [lx + (j ? .16 : -.16), ry + .03, zr(ry) - .03 - .06 * Math.sin(go * PI)], w);
        const ul = (sf - (1 - j)) / 2, fl = ul - Math.floor(ul), up = Math.sin(PI * Math.min(1, Math.max(0, (fl - .5) / .5))) * w; c.leg(j, -1 * up, 1.3 * up); }
      const look = hold(t, 3.9, 4.2, 5, 5.3); c.hand(0, c.spot(-.33, 1.4, .2), look); c.head(-.05 * look, .7 * Math.sin((t - 3.9) * 3.2) * look);
      for (let i = 0; i < 8; i++) { c.sfx(.5 + i * .3, 'step', .4); c.sfx(5.9 + i * .3, 'step', .4); }
    } });
  }

  // ---------- 2. the stairs, the loft and the pole ----------
  { const X0 = -1, RUN = .55, RISE = .26, N = 10, LX = X0 - N * RUN, LY = N * RISE, LZ = 3.2, px = -8.2, pz = 3.72, SZ = .75, BEAM = 0x8a6b45;
    for (let i = 0; i < N; i++) { const x = X0 - (i + .5) * RUN, h = (i + 1) * RISE; box(i % 2 ? 0x9aa0a8 : 0xa9afb7, x, h / 2, SZ, [RUN, h, 1.2]); box(YEL, x + RUN / 2 - .03, h + .006, SZ, [.06, .012, 1.2]); }
    K.solid(X0 - N * RUN / 2, .7, N * RUN, 1.4);
    box(RED, X0 - N * RUN / 2, (N + 1) * RISE / 2 + .9, 1.36, [Math.hypot(N * RUN, LY) * .93, .06, .06]).rotation.z = -Math.atan2(RISE, RUN); for (const i of [0, 3, 6, 9]) box(RED, X0 - (i + .5) * RUN, (i + 1) * RISE + .45, 1.36, [.05, .9, .05]);
    // the loft: a floor on two posts, with a rail. The rail has a gap at the pole.
    box(0xc9a36b, (LX - 12) / 2, LY - .05, LZ / 2, [12 + LX, .1, LZ]); box(BEAM, (LX - 12) / 2, LY - .17, LZ - .06, [12 + LX, .14, .12]);
    for (const x of [LX - .1, -11.9]) box(BEAM, x, (LY - .1) / 2, LZ - .1, [.16, LY - .1, .16]); K.solid(LX - .1, LZ - .1, .3, .3);
    const rail = (x0, x1) => { for (const y of [.9, .45]) box(RED, (x0 + x1) / 2, LY + y, LZ - .05, [x1 - x0, y > .5 ? .06 : .04, y > .5 ? .06 : .04]); for (const x of [x0 + .03, x1 - .03]) box(RED, x, LY + .45, LZ - .05, [.05, .9, .05]); };
    rail(-12, px - .5); rail(px + .5, LX); box(RED, LX - .03, LY + .9, (1.45 + LZ) / 2, [.06, .06, LZ - 1.45]); box(RED, LX - .03, LY + .45, 1.48, [.05, .9, .05]);
    cyl(BRASS, px, 2.15, pz, [.1, 4.3, .1]); cyl(BRASS, px, 4.3, pz, [.2, .06, .2]); box(DARK, px, 4.2, pz / 2, [.05, .05, pz]); cyl(RED, px, .025, pz, [1.5, .05, 1.5]);
    K.sign('Fire pole', X0 + .3, 2.5, .3, .6); K.spot('in_pole', X0 + .8, 1.7, 2); K.spot('in_pole', px, pz + 1.2, 1.7);
    const sm = k => k * k * (3 - 2 * k), yAt = x => { const s = (X0 - x) / RUN; return s <= 0 ? 0 : s >= N ? LY : RISE * (Math.floor(s) + sm(Math.min(1, (s % 1) * 2.5))); };
    const T1 = 3.3, T2 = 4.2, T3 = 4.75, zh = pz - .25;
    // Up the stairs, over the loft to the pole, both hands on it, legs round it, and down. The knees bend at the landing.
    K.act('in_pole:0', { at: [X0 + .6, SZ], look: [LX, SZ], via: [X0 + .9, 2], dur: 7.7, cam: -1.05, dist: 7.5, pitch: .3, low: .2, fwd: 0,
      move: t => { const x = t < T1 ? mix(X0 + .6, LX - .5, t / T1) : ramp(t, [[T1, LX - .5], [T2, px]]), z = ramp(t, [[T1, SZ], [T2, 2.2], [T3, LZ - .12], [5.2, LZ - .12], [5.6, zh], [7, zh], [7.5, zh - .45]]);
        return [x, z, (t < 5.6 ? yAt(x) : LY * (1 - seg(t, 5.6, 6.7))) + .02, ramp(t, [[3.15, -PI / 2], [3.5, -.69], [4, -.69], [4.4, 0]])]; }, run(c) {
      const t = c.t, y = c.p.y, on = hold(t, 4.75, 5.2, 6.95, 7.25), wrap = hold(t, 5.2, 5.6, 6.6, 6.85);
      c.lean(.28 * hold(t, 4.75, 5.15, 5.25, 5.6)); c.head(-.2 * hold(t, 4.6, 5, 5.4, 5.6));
      for (const i of [0, 1]) { c.hand(i, [px + (i ? .03 : -.03), y + (i ? 1.05 : 1.2), pz - .04], on); c.leg(i, -.8 * wrap, 1.1 * wrap); }
      squat(c, .14 * hold(t, 6.66, 6.78, 6.85, 7.1));
      for (let i = 0; i < 12; i++) c.sfx(.2 + i * .3, 'step', .35); c.sfx(5.25, 'jump', .6); c.sfx(6.7, 'plop');
    } });
  }

  // ---------- 3. the alarm bell ----------
  { const bx = 2.05, xk = 1.6, zk = .8, top = 2.45, rz = .46, hy = 1.26, LAMP = 0xff3b30;
    box(DARK, bx, top + .05, rz / 2, [.07, .07, rz + .08]);
    const bell = P.bell = K.group(bx, top, rz); K.part('dome', BRASS, 0, -.38, 0, [.5, .7, .5], bell); cyl(BRASS, 0, -.37, 0, [.54, .04, .54], bell); ball(BRASS, 0, -.02, 0, [.1, .1, .1], bell); K.live(bell);
    P.clapper = K.live(ball(DARK, bx, top - .44, rz, [.1, .1, .1])); P.rope = K.live(cyl(0xe9dcb8, bx, 1.6, rz, [.025, 1, .025])); P.pull = K.live(ball(WOOD, bx, hy, rz, [.11, .13, .11]));
    P.lamp = K.part('dome', K.own(LAMP), bx, top + .1, .14, [.22, .3, .22]);
    K.sign('Alarm', bx - .2, 3.2, .3, .6); K.spot('in_firebell', xk, zk + .7, 1.5);
    const place = (pull, swing, ring) => { bell.rotation.x = swing; const cy = top - .44 - .05 * pull, y = hy - .2 * pull; P.clapper.position.y = cy; P.pull.position.y = y; link(P.rope, [bx, cy, rz], [bx, y, rz], .025); P.lamp.material.color.setHex(LAMP).multiplyScalar(.55 + .9 * ring); };
    resets.push(() => place(0, 0, 0));
    // Pull the rope three times. The bell swings and rings, and the red lamp flashes.
    K.act('in_firebell:0', { at: [xk, zk], look: [xk, 0], dur: 3, cam: 2.5, dist: 4.4, low: .25, fwd: .2, run(c) {
      const t = c.t; let pull = 0, swing = 0, ring = 0;
      for (const s of [.7, 1.25, 1.8]) { pull += hold(t, s, s + .16, s + .2, s + .48); if (t > s + .1) { swing += Math.sin((t - s - .1) * 11) * Math.exp(-(t - s - .1) * 2.4) * .36; ring = Math.max(ring, Math.exp(-(t - s - .1) * 3)); } c.sfx(s + .14, 'bell'); }
      place(pull, swing, ring * (.5 + .5 * Math.sin(t * 30)));
      c.lean(.1 * hold(t, 0, .4, 2.5, 3)); c.head(-.32 * hold(t, .2, .6, 2.4, 2.9), -.35 * hold(t, .2, .6, 2.4, 2.9));
      c.hand(0, [bx - .02, hy - .2 * pull + .01, rz + .03], hold(t, 0, .45, 2.35, 2.75));
    } });
  }

  // ---------- 4. the bunk bed ----------
  { const X0 = 2.75, X1 = 4.85, BZ = .65, MT = .45, FOOT = X1 - .05, xs = 4.15, zs = 1.12, zst = 1.55, MADE = 3.42, DOWN = 4.1, BLUE = 0x7fb2e0;
    for (const x of [X0, X1]) for (const z of [.15, 1.15]) box(IRON, x, 1.25, z, [.1, 2.5, .1]);
    for (const y of [.25, 2]) { box(IRON, (X0 + X1) / 2, y, BZ, [X1 - X0, .08, 1]); box(0xe6dcc6, (X0 + X1) / 2, y + .12, BZ, [X1 - X0 - .1, .16, .96]); }
    box(0xe07a7a, (MADE + FOOT) / 2, 2.235, BZ, [FOOT - MADE, .07, 1]); ball(WHITE, X0 + .32, 2.27, BZ, [.5, .16, .72]); for (const z of [.15, 1.15]) box(IRON, (X0 + X1) / 2, 2.42, z, [X1 - X0, .05, .05]);
    for (const y of [.7, 1.1, 1.5, 1.9]) box(IRON, X1, y, BZ, [.06, .05, 1]);          // the rungs at the foot of the bed
    K.solid((X0 + X1) / 2, BZ, X1 - X0 + .1, 1.1);
    P.pillow = K.live(ball(WHITE, X0 + .32, MT + .07, BZ, [.5, .16, .72])); P.quilt = K.live(box(BLUE, 4, MT + .04, BZ, [1, .07, 1])); P.fold = K.live(box(WHITE, 3.5, MT + .04, BZ, [.18, .08, 1.01]));
    P.zs = [.3, .38, .46].map(sz => { const s = keep(K.sign('z', X0 + .5, 1.3, BZ + .2, sz)); size(s, 0); return K.live(s); });
    K.sign('Bunk bed', (X0 + X1) / 2, 3.2, .3, .6); K.spot('in_bunk', (X0 + X1) / 2, 2, 1.8);
    // the blanket from x0 to the foot of the bed, h high. mess: 1 after a nap (the blanket and the pillow lie askew)
    const quilt = (x0, h, mess) => { P.quilt.position.set((x0 + FOOT) / 2 + .09, MT + h / 2, BZ); P.quilt.scale.set(Math.max(.05, FOOT - x0 - .18), h, 1); P.fold.position.set(x0 + .09, MT + h / 2 + .005, BZ); P.fold.scale.set(.18, h + .01, 1.01);
      P.quilt.rotation.y = P.fold.rotation.y = .05 * mess; P.pillow.rotation.y = .45 * mess; P.pillow.position.x = X0 + .32 + .06 * mess; };
    resets.push(() => { quilt(MADE, .07, 0); P.bed = 0; });
    // Take a nap: pull the blanket back, sit on the bed, lie down, pull the blanket up, and sleep. Then get up. The bed is not made after that.
    K.act('in_bunk:0', { at: [3.6, zst], look: [3.6, 0], dur: 7.6, cam: -.6, dist: 6, pitch: .32, low: -.5, fwd: .3, still: true,
      move: t => { const lie = hold(t, 1.9, 2.7, 6.3, 7), sit = hold(t, 1.2, 1.9, 7, 7.5);
        return [mix(mix(3.6, xs, seg(t, .45, .95)), 4.78, lie), mix(mix(zst, zs, sit), BZ, lie), mix(.31 * sit, .8, lie) + .02, PI + PI * seg(t, 1.2, 1.8) + PI / 2 * lie]; }, run(c) {
      const t = c.t, a = c.a, lie = hold(t, 1.9, 2.7, 6.3, 7), sit = hold(t, 1.2, 1.9, 7, 7.5) * (1 - lie); if (a.was === undefined) a.was = P.bed || 0;
      const back = a.was ? 1 : seg(t, .45, .95), up = hold(t, 2.9, 3.5, 5.8, 6.3), x0 = mix(mix(MADE, DOWN, back), 3.5, up), h = mix(mix(.07, .16, back), .68 + .025 * Math.sin(t * 2.6) * hold(t, 3.5, 3.8, 5.3, 5.5), up);
      quilt(x0, h, t < 5.8 ? a.was * (1 - lie) : seg(t, 5.8, 6.3));
      if (!a.was) { c.lean(.5 * hold(t, .05, .4, .95, 1.2)); c.hand(1, [x0 + .06, MT + h + .03, 1.06], hold(t, .05, .42, .95, 1.15)); }
      shuffle(c, hold(t, .45, .55, .85, .95) + hold(t, 1.2, 1.3, 1.6, 1.7));
      for (const i of [0, 1]) c.leg(i, -1.45 * sit); c.down(.28 * sit); c.lean(-PI / 2 * lie); if (lie > 0) c.head(.22 * lie);
      const grab = hold(t, 2.75, 2.95, 3.5, 3.75) + hold(t, 5.6, 5.8, 6.3, 6.45); for (const i of [0, 1]) c.hand(i, [x0 + .08, MT + h, BZ + (i ? -.22 : .22)], grab);
      c.eyes(t > 3.35 && t < 5.5);
      P.zs.forEach((m, i) => { const g = (t - 3.7 - i * .45) / 1.3, k = g - Math.floor(g); size(m, t > 3.7 + i * .45 && t < 5.4 ? Math.sin(k * PI) : 0); m.position.set(X0 + .5 - k * .25 + i * .08, 1.25 + k * .6, BZ + .2); });
      c.at(7.5, () => { P.bed = 1; });
    } });
    // Make the bed: pull the blanket flat with both hands, put the pillow straight and pat it, and smooth the blanket.
    K.act('in_bunk:1', { at: [4.2, zst], look: [4.2, 0], dur: 4.4, cam: -1.25, dist: 4.6, pitch: .3, low: -.5, fwd: .3, still: true,
      move: t => [ramp(t, [[.5, 4.2], [1.3, 3.52], [1.7, 3.52], [2.05, 3.2], [3, 3.2], [3.7, 3.9]]), zst, .02, PI], run(c) {
      const t = c.t, a = c.a; if (a.was === undefined) a.was = P.bed || 0;
      const k = a.was ? seg(t, .5, 1.3) : 1, x0 = mix(DOWN, MADE, k), h = mix(.16, .07, k), tuck = a.was ? x0 : mix(DOWN, MADE, seg(t, .5, 1.3)), pat = hold(t, 2.3, 2.38, 2.42, 2.5) + hold(t, 2.6, 2.68, 2.72, 2.8), fix = a.was ? seg(t, 2.05, 2.3) : 1;
      quilt(x0, h, 1 - k); P.pillow.rotation.y = .45 * (1 - fix); P.pillow.position.x = X0 + .32 + .06 * (1 - fix); P.pillow.scale.y = .16 * (1 - .3 * pat);
      c.lean(.5 * hold(t, 0, .4, 3.75, 4.2));
      const w1 = hold(t, .1, .45, 1.3, 1.6); c.hand(0, [tuck + .22, MT + h + .03, 1.06], w1); c.hand(1, [tuck + .02, MT + h + .03, 1], w1);
      const w2 = hold(t, 1.7, 2.05, 2.85, 3.1); for (const i of [0, 1]) c.hand(i, [X0 + .32 + (i ? -.17 : .17), MT + .17 - .04 * pat, 1], w2);
      c.hand(0, [c.p.x - c.R.ox + .2, MT + .1, 1.02], hold(t, 2.95, 3.15, 3.7, 3.95));
      shuffle(c, hold(t, .5, .6, 1.2, 1.3) + hold(t, 1.7, 1.8, 1.95, 2.05) + hold(t, 3, 3.1, 3.6, 3.7));
      c.sfx(2.36, 'step', .5); c.sfx(2.66, 'step', .5); c.at(4.3, () => { P.bed = 0; });
    } });
  }

  // ---------- 5. the gear: big boots and a heavy coat ----------
  { const zc = 6.6, zb = 8, hx = -11.68, bx = -11.25, xo = -10.95;
    box(WOOD, -11.95, 1.45, 7.3, [.08, .3, 3.2]); for (const z of [zc, 7.3, zb]) cyl(DARK, -11.86, 1.42, z, [.05, .18, .05]).rotation.z = PI / 2; box(DARK, bx - .05, .012, zb, [.7, .024, .7]);
    K.sign('Gear', -11.8, 2.7, 7.3, .6); K.spot('in_gear', -10.5, 7.3, 2.2);
    const sleeve = (up, fore) => [ball(YEL, 0, -.04, 0, [.27, .31, .27], up), cyl(YEL, 0, -.12, 0, [.21, .28, .21], up), cyl(YEL, 0, -.1, 0, [.2, .3, .2], fore), cyl(SILVER, 0, -.2, 0, [.21, .05, .21], fore)];
    const body = o => { box(YEL, 0, .8, 0, [.6, .64, .5], o); for (const y of [.58, .92]) box(SILVER, 0, y, 0, [.61, .05, .51], o); box(BLACK, 0, 1.13, -.02, [.5, .06, .44], o); box(BLACK, 0, .82, .255, [.04, .6, .01], o); return o; };
    // the coat on its hook, in the shape that it has on a kid, so that a kid can step back into it
    const coat = P.coat = body(K.group(hx, 0, zc)); coat.rotation.y = PI / 2; for (const s of [-1, 1]) { const up = K.group(s * .256, 1.02, 0, coat); up.rotation.z = s * .22; sleeve(up, K.group(0, -.24, 0, up)); } K.live(coat);
    const wearCoat = u => [body(K.group(0, 0, 0, u.inner)), ...u.arms.flatMap(arm => sleeve(arm, arm.children[2]))];
    const boots = P.boots = K.group(bx, 0, zb); boots.rotation.y = -PI / 2; for (const s of [-1, 1]) { cyl(BLACK, s * .13, .16, 0, [.24, .24, .24], boots); cyl(YEL, s * .13, .27, 0, [.26, .05, .26], boots); ball(BLACK, s * .13, .07, .05, [.3, .18, .45], boots); } K.live(boots);
    const wearBoots = u => u.legs.flatMap(l => [cyl(BLACK, 0, -.12, 0, [.24, .24, .24], l.children[2]), cyl(YEL, 0, -.01, 0, [.26, .05, .26], l.children[2]), ball(BLACK, 0, 0, 0, [.3, .3, .3], l.children[1])]);
    const hop = (t, a) => Math.min(1, Math.max(0, (t - a) / .5));
    // Put on the big boots: jump into them with both feet, turn round, and stamp three times.
    K.act('in_gear:0', { at: [bx + .65, zb], look: [-12, zb], dur: 3.6, cam: -1.5, dist: 4.5, low: -.7, fwd: 0, still: true,
      move: t => { const j = hop(t, .4); return [t < 1.8 ? mix(bx + .65, bx, j) : mix(bx, bx + .8, seg(t, 1.8, 3.3)), zb, .02 + .5 * 4 * j * (1 - j), -PI / 2 + PI * seg(t, 1.15, 1.75)]; }, run(c) {
      const t = c.t, tuck = hold(t, .42, .55, .75, .9);
      squat(c, .16 * hold(t, .05, .35, .4, .5) + .12 * hold(t, .88, .95, 1, 1.2)); for (const i of [0, 1]) c.leg(i, -.9 * tuck, 1.3 * tuck);
      if (t >= .9 && !c.wears('boots')) { boots.visible = false; c.wear('boots', wearBoots); }
      shuffle(c, hold(t, 1.15, 1.25, 1.65, 1.75));
      for (let n = 0; n < 3; n++) { const s = 1.8 + n * .5, up = hold(t, s, s + .2, s + .3, s + .45); c.leg(n % 2, -1.05 * up, 1.2 * up); c.sfx(s + .45, 'kick', .5); }
      const out = hold(t, 1.8, 2.1, 3.2, 3.5); c.u.arms[0].rotation.z -= .5 * out; c.u.arms[1].rotation.z += .5 * out;
      c.sfx(.4, 'jump', .5); c.sfx(.9, 'kick', .6);
    } });
    // Try the heavy coat: walk back into it, arms into the sleeves, and step out with it on. The sleeves are long.
    K.act('in_gear:1', { at: [xo, zc], look: [-9, zc], dur: 3.4, dist: 4, low: -.4, still: true, move: t => [ramp(t, [[.25, xo], [1.1, hx], [1.4, hx], [2.1, xo]]), zc, .02, PI / 2], run(c) {
      const t = c.t, show = hold(t, 2.2, 2.6, 3, 3.35), back = hold(t, .5, .9, 1.15, 1.4);
      shuffle(c, hold(t, .25, .35, 1, 1.1) + hold(t, 1.4, 1.5, 2, 2.1));
      if (t >= 1.1 && !c.wears('coat')) { coat.visible = false; c.wear('coat', wearCoat); }
      for (const arm of c.u.arms) arm.rotation.x += .4 * back;
      c.u.arms[0].rotation.z -= .9 * show; c.u.arms[1].rotation.z += .9 * show; c.head(.25 * show, .5 * Math.sin((t - 2.2) * 5) * show); c.turn(.3 * Math.sin((t - 2.2) * 5) * show);
      c.sfx(1.1, 'plop', .5);
    } });
    // Hang the gear back up: step back to the hook and out of the coat, go to the mat, and jump out of the boots.
    K.act('in_gear:2', { at: [xo, zc], look: [-9, zc], dur: 4.3, dist: 4.6, low: -.5, still: true,
      move: t => { const j = hop(t, 3.1); return [ramp(t, [[.1, xo], [.85, hx], [1, hx], [1.6, xo], [2.5, bx], [3.1, bx], [3.6, bx + .7]]), ramp(t, [[1.6, zc], [2.5, zb]]), .02 + .45 * 4 * j * (1 - j), ramp(t, [[1.5, PI / 2], [1.75, -.21], [2.3, -.21], [2.55, -PI / 2]])]; }, run(c) {
      const t = c.t, tuck = hold(t, 3.12, 3.25, 3.45, 3.6);
      shuffle(c, hold(t, .1, .2, .75, .85) + hold(t, 1, 1.1, 2.4, 2.5));
      if (t >= .85 && c.wears('coat')) { c.unwear('coat'); coat.visible = true; }
      if (t >= 3.12 && c.wears('boots')) { c.unwear('boots'); boots.visible = true; }
      squat(c, .16 * hold(t, 2.75, 3.05, 3.1, 3.2) + .12 * hold(t, 3.58, 3.65, 3.7, 3.9)); for (const i of [0, 1]) c.leg(i, -.9 * tuck, 1.3 * tuck);
      c.sfx(.85, 'plop', .5); c.sfx(3.1, 'jump', .5); c.sfx(3.6, 'plop', .6);
    } });
  }

  // ---------- 6. the kitchen: a pot of chili on the stove, and the long table ----------
  { const EX = -11.3, pot = [EX - .2, TOP, 12.4], xk = EX + .32, zk = 12.45, knob = [EX - .05, TOP + .035, 12.78], base = [pot[0], TOP + .16, pot[2]], CHILI = 0x9c2416;
    box(0xdad6cc, -11.65, TOP / 2, 12.5, [.7, TOP, 2.2]); K.solid(-11.65, 12.5, .7, 2.2); box(DARK, -11.65, TOP + .01, 12.4, [.62, .02, .8]); box(0x8a8f98, EX + .005, .34, 12.4, [.02, .4, .7]); box(DARK, EX + .02, .56, 12.4, [.03, .03, .5]);
    P.flame = K.live(cyl(0xff9a2e, pot[0], TOP + .03, pot[2], [1e-3, .03, 1e-3]));
    cyl(RED, pot[0], TOP + .13, pot[2], [.4, .2, .4]); cyl(0xb82a22, pot[0], TOP + .225, pot[2], [.43, .02, .43]); cyl(CHILI, pot[0], TOP + .222, pot[2], [.36, .02, .36]); for (const s of [-1, 1]) box(DARK, pot[0], TOP + .2, pot[2] + s * .23, [.08, .025, .06]);
    P.knob = K.group(...knob); cyl(DARK, 0, 0, 0, [.07, .05, .07], P.knob); box(WHITE, 0, .028, .02, [.012, .006, .03], P.knob); K.live(P.knob);
    const spoon = P.spoon = K.group(...base); box(WOOD, 0, .16, 0, [.03, .32, .03], spoon); ball(WOOD, 0, 0, 0, [.08, .04, .06], spoon); P.sauce = keep(ball(CHILI, 0, .02, 0, [.06, .035, .05], spoon)); size(P.sauce, 0); K.live(P.sauce); K.live(spoon);
    P.steam = [0, 1, 2].map(() => K.live(ball(0xf4f1ea, pot[0], TOP + .3, pot[2], [1e-4, 1e-4, 1e-4]))); P.bub = [0, 1, 2, 3].map(i => K.live(ball(0xb5341f, pot[0] + Math.cos(i * 1.7) * .09, TOP + .235, pot[2] + Math.sin(i * 1.7) * .09, [1e-4, 1e-4, 1e-4])));
    K.sign('Kitchen', -11.8, 2.7, 12.5, .6); K.spot('in_firekitchen', -10.4, 12.5, 1.8);
    const REST = [.48, .88, 0]; resets.push(() => { set(spoon, base); aim(spoon, REST); });
    // Stir the chili: turn the knob, stir three times round, taste from the spoon, and turn the knob back.
    K.act('in_firekitchen:0', { at: [xk, zk], look: [-12, zk], dur: 5.1, cam: -1.5, dist: 3.4, pitch: .34, low: -.55, fwd: .3, run(c) {
      const t = c.t, on = hold(t, .6, 1, 4.6, 4.9), a = seg(t, 1.1, 3.3) * PI * 6, mid = hold(t, 1, 1.15, 3.25, 3.4), taste = hold(t, 3.4, 3.9, 4.2, 4.7);
      c.lean(.16 * hold(t, 0, .35, 4.7, 5.1)); c.head(.25 * hold(t, .1, .5, 3.3, 3.6));
      P.knob.rotation.y = -1.3 * on; P.flame.scale.set(.3 * Math.max(on, 1e-3), .03, .3 * Math.max(on, 1e-3)); c.hand(1, add(knob, [.02, .04, 0]), hold(t, .1, .5, .9, 1.2) + hold(t, 4.3, 4.6, 4.85, 5.05));
      let b = base, d = mix3(REST, [Math.sin(.3) * Math.cos(a), Math.cos(.3), Math.sin(.3) * Math.sin(a)], mid), grip = .3;
      if (taste > 0) { const mouth = c.body(0, 1.27, .47), hand = c.body(-.17, 1.1, .34), dm = [hand[0] - mouth[0], hand[1] - mouth[1], hand[2] - mouth[2]], L = Math.hypot(...dm); b = arc(base, mouth, taste, .1); d = mix3(d, dm.map(v => v / L), taste); grip = mix(.3, L, taste); }
      set(spoon, b); aim(spoon, d); const n = Math.hypot(...d); c.hand(0, [b[0] + d[0] / n * grip, b[1] + d[1] / n * grip - .02, b[2] + d[2] / n * grip], hold(t, .5, 1, 4.7, 5));
      size(P.sauce, hold(t, 3.38, 3.45, 3.98, 4.05)); c.mouth(t > 3.85 && t < 4.08);
      P.steam.forEach((m, i) => { const g = ((t - 1.3 - i * .4) % 1.2) / 1.2; m.scale.setScalar(t > 1.3 + i * .4 && t < 4.6 ? Math.sin(g * PI) * .16 : 1e-4); m.position.set(pot[0] - .16 - g * .2, TOP + .3 + g * .6, pot[2] + (i - 1) * .06); });
      P.bub.forEach((m, i) => m.scale.setScalar(on > .9 ? Math.sin(((t * 1.7 + i * .37) % 1) * PI) * .05 : 1e-4));
      c.sfx(.6, 'blip', .5); for (let i = 0; i < 3; i++) c.sfx(1.5 + i * .7, 'pop', .3); c.sfx(4, 'pop', .5);
    } });

    // the long table: four stools under it, and a stack of four plates at its end
    const tx = -5.5, tz = 13.6, TT = .7, zA = tz - .45 - .36, zB = tz + .45 + .36, home = [tx - 1.22, TT, tz - .22], PL = [[-6, tz - .22], [-5, tz - .22], [-5, tz + .22], [-6, tz + .22]], DEAL = [1.2, 2.3, 4.8, 5.9];
    box(WOOD, tx, TT - .03, tz, [3, .06, .9]); for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0x8a6b45, tx + sx * 1.38, (TT - .06) / 2, tz + sz * .36, [.08, TT - .06, .08]); K.solid(tx, tz, 3, .9);
    for (const x of [-6, -5]) for (const s of [-1, 1]) { cyl(RED, x, .22, tz + s * .37, [.34, .44, .34]); K.seat(x, tz + s * .42, s < 0 ? 0 : PI); }
    P.plates = [0, 1, 2, 3].map(i => { const g = K.group(home[0], TT + .012 + i * .026, home[2]); cyl(WHITE, 0, 0, 0, [.3, .024, .3], g); cyl(0x3f8fe0, 0, .009, 0, [.2, .01, .2], g); cyl(WHITE, 0, .011, 0, [.16, .01, .16], g); return K.live(g); });
    K.spot('in_firekitchen', tx, zA - .5, 2); resets.push(() => { P.set = 0; });
    const kx = t => ramp(t, [[.7, home[0]], [1.2, PL[0][0] + .2], [1.8, PL[0][0] + .2], [2.3, PL[1][0] + .2], [2.9, PL[1][0] + .2], [3.5, tx + 1.95], [4.1, tx + 1.95], [4.8, PL[2][0] - .2], [5.4, PL[2][0] - .2], [5.9, PL[3][0] - .2]]);
    // Set the long table: take the stack of plates, walk round the table, and put a plate at each place.
    K.act('in_firekitchen:1', { at: [home[0], zA], look: [home[0], tz], dur: 7, cam: -1.4, dist: 5.6, pitch: .42, low: -.5, fwd: 0,
      move: t => [kx(t), ramp(t, [[3.5, zA], [4.1, zB]]), .02, ramp(t, [[2.9, 0], [3.1, PI / 2], [3.4, PI / 2], [3.6, 0], [4, 0], [4.2, -PI / 2], [4.65, -PI / 2], [4.85, -PI]])], run(c) {
      const t = c.t; if (c.prev < 0 && t < .5 && P.set) { P.set = 0; P.plates.forEach((g, i) => g.position.set(home[0], TT + .012 + i * .026, home[2])); }
      const carry = c.spot(.02, .97, .34), stack = t < .8 ? arc(home, carry, seg(t, .5, .8), .05) : carry; let lean = .3 * hold(t, 0, .25, .6, .8);
      c.hand(0, add(stack, rel(c, -.14, .03, -.02)), hold(t, .2, .5, .8, 1)); c.hand(1, add(stack, rel(c, .06, -.01, .02)), hold(t, .2, .5, DEAL[3] + .1, DEAL[3] + .4));
      P.plates.forEach((g, i) => { const n = 3 - i, s = DEAL[n], k = seg(t, s + .05, s + .45), from = [stack[0], stack[1] + .012 + i * .026, stack[2]], at = k <= 0 ? from : arc(from, [PL[n][0], TT + .012, PL[n][1]], k, .1);
        g.position.set(at[0], at[1], at[2]); c.hand(0, add(at, rel(c, 0, .015, -.11)), hold(t, s - .15, s + .05, s + .45, s + .6)); lean += .3 * hold(t, s, s + .25, s + .45, s + .65); c.sfx(s + .45, 'step', .6); });
      c.lean(Math.min(.32, lean)); c.at(6.9, () => { P.set = 1; });
    } });
  }

  const rest0 = K.rest; K.rest = () => { rest0(); for (const f of resets) f(); }; K.rest();
  K.hello = () => 'Slide down the pole, ring the alarm bell and try on the gear!';
}
