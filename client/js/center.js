// The inside of a community center: the court (a ball and a hoop), the stage (a microphone, a curtain, lights),
// the ping-pong table (one half stands up, so that one kid can play), the craft table (paint, a paper airplane, beads)
// and the notice board.
// There are few things in the room, and each one can be used: the kid walks to it, the hands touch it, and it moves.
//
// Parents: x runs left to right (0 is the middle), z from the back wall (0) to the door. See cafe.js for how an activity is written.
import { seg, hold, mix, mix3, arc, path, set, size, add } from './acts.js';
import { squat } from './fire.js';
import { hoopShot } from './classroom.js';

const WHITE = 0xf7f5ef, STEEL = 0xb9bec6, DARK = 0x33373f, WOOD = 0xc99a5b, YEL = 0xffc93c, RED = 0xe2392f, GREEN = 0x4fb043, BLUE = 0x3f8fe0, PI = Math.PI;
const clamp = k => k < 0 ? 0 : k > 1 ? 1 : k;
// a smooth way through a list of points (k: 0 to 1)
const spline = (pts, k, out = []) => { const n = pts.length - 1, f = clamp(k) * n, i = Math.min(n - 1, Math.floor(f)), u = f - i, p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n, i + 2)];
  for (let j = 0; j < 3; j++) out[j] = .5 * (2 * p1[j] + (p2[j] - p0[j]) * u + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * u * u + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * u * u * u); return out; };

export function center(K) {
  const P = K.P, resets = [], box = (c, x, y, z, s, p) => K.part('box', c, x, y, z, s, p), cyl = (c, x, y, z, s, p) => K.part('cyl', c, x, y, z, s, p), ball = (c, x, y, z, s, p) => K.part('ball', c, x, y, z, s, p);
  K.shell(0xd8d3c6, 0xeee6d2);

  // ---------- 1. the court: a ball and a hoop ----------
  { const KX = 7, KZ = 3.3;
    K.box(7, 0, 11, 13.6, .02, 21.6, 0xd9a55a); K.box(7, .02, 5.8, 3.6, .01, .1, WHITE); for (const s of [-1, 1]) K.box(7 + s * 1.8, .02, 3, .1, .01, 5.7, WHITE); K.hoop(7, .25, 0); K.sign('Court', 7, 3.3, .4, .6); K.spot('in_court', 7, 4.5, 3.6);
    const H = hoopShot(K, 'in_court:0', [KX, KZ], [7, 2.62, .72], { cam: -.95, dist: 6.2, pitch: .2, low: .1, fwd: 1.3 }), b = H.ball, R = H.R, T0 = 1.3, T1 = 6.1, BEAT = .42;
    // Dribble: pick the ball up, run down the court and back with the ball under the right hand, and put the ball back.
    K.act('in_court:1', { at: [KX, KZ], look: [7, .72], dur: 7.4, cam: -.6, dist: 6.4, pitch: .24, low: -.1, fwd: -1.5,
      move: t => [KX, KZ + 5.2 * hold(t, 1.3, 3.5, 3.9, 6.1), .02, PI + PI * seg(t, .85, 1.3) + PI * seg(t, 3.45, 3.95)], run(c) {
        const t = c.t, low = hold(t, 0, .4, .5, .85) + hold(t, 6.5, 6.85, 6.95, 7.3), run = hold(t, 1.05, T0, T1, T1 + .25), ph = ((t - T0) / BEAT) % 1, y = R + (.74 - R) * Math.abs(Math.cos(PI * ph));
        squat(c, .4 * low); c.lean(.36 * low + .14 * run);
        const chest = c.spot(0, 1.05, .3), drib = c.spot(-.24, y, .34), p = t < .85 ? mix3(H.HOME, chest, seg(t, .4, .85)) : t > 6.5 ? mix3(chest, H.HOME, seg(t, 6.5, 6.9)) : mix3(chest, drib, run);
        set(b, p); b.rotation.x = run * t * 9;
        const two = 1 - run, w = hold(t, .05, .4, 6.95, 7.3);
        c.hand(0, run > .5 ? [p[0], Math.max(p[1] + R, .62), p[2]] : add(add(p, H.side(0)), [0, .01, 0]), w); c.hand(1, add(add(p, H.side(1)), [0, .01, 0]), w * two);
        for (let n = 0; T0 + (n + .5) * BEAT < T1; n++) c.sfx(T0 + (n + .5) * BEAT, 'plop', .3);
      } });
  }

  // ---------- 2. the stage: steps, a curtain that opens, a microphone, and lights at the front ----------
  { const SX = -8, TOP = .45, ZS = 3.1, MZ = 2.5, KZ = 2.06, AZ = 4.4, NOTES = ['do', 'mi', 'sol', 'la', 'sol', 'mi', 'sol', 'do'];
    K.block(SX, 1.6, 6.4, TOP, 3, 0x7a4f9a); K.box(SX, TOP, .1, 6.4, 2.6, .06, 0x5a2030); K.sign('Stage', SX, 3.4, .5, .6); K.spot('in_stage', SX, 4.6, 2.2);
    for (let i = 0; i < 2; i++) K.box(SX, 0, ZS + .15 + i * .3, 3.2, .3 - i * .15, .3, 0x8f63ad);
    const cur = P.curtain = [-1, 1].map(s => K.live(box(0xb03a48, SX + s * 1.6, TOP + 1.3, .3, [3.2, 2.6, .1]))), lamps = P.lamps = [-2, -1, 0, 1, 2].map(i => { const m = ball(K.own(0x6b6455), SX + i * 1.2, TOP + .06, ZS - .12, [.16, .12, .16]); return m; });
    cyl(DARK, SX, TOP + .02, MZ, [.3, .04, .3]); cyl(STEEL, SX, TOP + .64, MZ, [.03, 1.22, .03]); const mic = ball(DARK, SX, TOP + 1.3, MZ - .02, [.1, .12, .1]);
    const notes = P.notes = [0, 1, 2, 3].map(i => { const o = K.group(SX, 2, MZ); ball([RED, YEL, BLUE, GREEN][i], 0, 0, 0, [.1, .075, .06], o); box(DARK, .042, .1, 0, [.014, .2, .014], o); o.scale.setScalar(1e-4); return K.live(o); });
    const show = (w, t) => { cur.forEach((m, i) => { const s = i ? 1 : -1; m.scale.x = 3.2 * (1 - .78 * w); m.position.x = SX + s * (1.6 + 1.25 * w); }); lamps.forEach((m, i) => m.material.color.setHex(w > .5 && (Math.floor(t * 3) + i) % 2 ? 0xffe27a : w > .5 ? 0xfff6c8 : 0x6b6455)); };
    resets.push(() => show(0, 0));
    // up the steps, turn to the room, and at the end down the steps again
    const walk = (x, end) => t => { const z = mix(mix(AZ, KZ, seg(t, 0, 1.2)), AZ, seg(t, end - 1.2, end)); return [x, z, .02 + TOP * (1 - seg(z, ZS - .1, ZS + .7)), PI + PI * seg(t, 1.2, 1.7)]; };
    // Sing: one hand on the microphone stand, the mouth sings, the other arm moves, and the notes go up.
    K.act('in_stage:0', { at: [SX, AZ], look: [SX, 0], dur: 7.6, cam: .45, dist: 5.2, pitch: .2, low: -.1, fwd: -.6, move: walk(SX, 7.6), run(c) {
      const t = c.t, w = hold(t, 1.8, 2.1, 5.9, 6.2), beat = (t - 2.1) / .45; show(hold(t, .5, 1.5, 6.3, 7.3), t);
      c.lean(.16 * w); c.turn(.12 * Math.sin(t * 3.5) * w); c.hand(0, [SX - .03, TOP + 1.08, MZ - .03], hold(t, 1.7, 2.05, 5.9, 6.3)); c.hand(1, c.spot(.4, 1.2 + .12 * Math.sin(t * 3.5), .12), w);
      c.mouth(w > .9 && beat % 1 < .6); NOTES.forEach((n, j) => c.sfx(2.1 + j * .45, n, .9));
      notes.forEach((o, i) => { const g = ((t - 2.2 - i * .9) / 3.6) % 1, on = t > 2.2 + i * .9 && t < 5.9 + i * .3; if (!on || g < 0) { o.scale.setScalar(1e-4); return; } o.position.set(SX + (i % 2 ? 1 : -1) * (.3 + g * .9) + .15 * Math.sin(g * 9), TOP + 1.45 + g * 1.3, MZ + .2); o.scale.setScalar(Math.sin(g * PI) * 2.4); o.rotation.z = .3 * Math.sin(g * 7); });
      mic.scale.y = .12 * (1 + .08 * w * Math.sin(t * 14));
    } });
    // Take a bow: two deep bows, one hand on the belly and one arm out
    K.act('in_stage:1', { at: [SX + 1.1, AZ], look: [SX + 1.1, 0], dur: 6, cam: .45, dist: 5.2, pitch: .2, low: -.1, fwd: -.6, move: (t => { const m = walk(SX + 1.1, 6)(t); m[1] = Math.max(m[1], KZ + .5); return m; }), run(c) {
      const t = c.t, bow = hold(t, 2, 2.4, 2.8, 3.2) + hold(t, 3.4, 3.8, 4.2, 4.6), w = hold(t, 1.8, 2.1, 4.5, 4.8); show(hold(t, .5, 1.5, 4.7, 5.7), 0);
      c.lean(.75 * bow); for (const i of [0, 1]) c.leg(i, -.75 * bow); c.head(.3 * bow); c.hand(0, c.body(-.04, .92, .2), w); c.hand(1, c.body(.44, 1.02 + .1 * bow, -.08), w); c.sfx(2.2, 'win', .4);
    } });
  }

  // ---------- 3. ping-pong: the far half of the table stands up, and the ball comes back ----------
  { const X = -8, ZN = 9.4, ZE = 10.78, TOP = .76, KZ = ZE + .36, BR = .04, PR = [X + .3, TOP + .015, ZE - .2], HOMEB = [X + .1, TOP + BR, ZE - .16], HZ = ZE + .1, HY = .98, LH = [X - .14, .96, ZE + .12];
    box(0x2f8f5b, X, TOP - .02, (ZN + ZE) / 2, [1.55, .04, ZE - ZN]); box(0x2f8f5b, X, TOP + .69, ZN - .02, [1.55, 1.38, .04]); for (const s of [-1, 1]) box(WHITE, X + s * .765, TOP + .001, (ZN + ZE) / 2, [.02, .004, ZE - ZN]); box(WHITE, X, TOP + .001, ZE - .01, [1.55, .004, .02]); box(WHITE, X, TOP + .69, ZN + .003, [.02, 1.38, .004]);
    for (const [a, z] of [[-1, ZN + .15], [1, ZN + .15], [-1, ZE - .15], [1, ZE - .15]]) box(DARK, X + a * .6, (TOP - .04) / 2, z, [.05, TOP - .04, .05]); K.solid(X, (ZN + ZE) / 2, 1.55, ZE - ZN + .1);
    K.sign('Ping-pong', X, 2.6, ZN, .6); K.spot('in_pingpong', X, 11.7, 1.9);
    const pad = P.paddle = K.group(...PR); cyl(RED, 0, 0, 0, [.17, .014, .17], pad); box(WOOD, 0, 0, .125, [.03, .016, .1], pad); K.live(pad);
    const pb = P.pball = K.group(...HOMEB); ball(WHITE, 0, 0, 0, [BR * 2, BR * 2, BR * 2], pb); ball(0xff8a3c, 0, BR * .6, 0, [BR, BR, BR], pb); K.live(pb);
    // the paddle stands up in the hand: its middle is at m
    const hold2 = (c, m, up, w) => { set(pad, m); pad.rotation.x = PI / 2 * up; c.hand(0, add(m, mix3([0, .02, .12], [0, -.12, .03], up)), w); };
    const HX = [X + .2, X - .02, X + .24], hit = n => [HX[n], HY, HZ], leg = (a, b, k, lift) => arc(a, b, clamp(k), lift);
    // one trip of the ball: from the paddle to the table, to the wall, to the table, and back to the place `to`
    const trip = (from, to, k) => { const xm = (from[0] + to[0]) / 2, b1 = [mix(from[0], xm, .6), TOP + BR, ZN + .62], wl = [xm, 1.06, ZN + BR], b2 = [mix(xm, to[0], .4), TOP + BR, ZN + .72];
      return k < .28 ? leg(from, b1, k / .28, .05) : k < .5 ? leg(b1, wl, (k - .28) / .22, .06) : k < .74 ? leg(wl, b2, (k - .5) / .24, .1) : leg(b2, to, (k - .74) / .26, .1); };
    K.act('in_pingpong:0', { at: [X, KZ], look: [X, 0], dur: 5.6, cam: 1.9, dist: 3.8, pitch: .3, low: -.35, fwd: .5, run(c) {
      const t = c.t, up = hold(t, .55, 1, 4.3, 4.8), w = hold(t, 0, .45, 4.85, 5.3); c.lean(.14 * hold(t, 0, .4, 4.6, 5.2));
      const keys = [[.5, PR], [1, add(hit(0), [.1, 0, .1])]]; for (let n = 0; n < 3; n++) keys.push([1.08 + n, add(hit(n), [0, 0, .09])], [1.2 + n, hit(n)], [1.36 + n, add(hit(n), [0, .03, -.07])]); keys.push([4.3, add(hit(2), [0, 0, .08])], [4.8, PR]);
      hold2(c, path(t, keys), up, w);
      let p; if (t < 1.2) p = arc(HOMEB, t < 1 ? LH : hit(0), t < 1 ? seg(t, .5, .95) : (t - 1) / .2, .06); else if (t < 4.2) { const n = Math.floor(t - 1.2), k = t - 1.2 - n; p = trip(hit(n), n < 2 ? hit(n + 1) : LH, k); } else p = arc(LH, HOMEB, seg(t, 4.3, 4.8), .08);
      if (t < 1 && t >= .5) p = arc(HOMEB, LH, seg(t, .5, .95), .06); else if (t < 1.2 && t >= 1) p = mix3(LH, hit(0), (t - 1) / .2);
      set(pb, p); pb.rotation.x = t * 12;
      c.hand(1, add(p, [0, -.03, .02]), Math.max(hold(t, .15, .5, 1, 1.15), hold(t, 3.95, 4.2, 4.8, 5.2)));
      for (let n = 0; n < 3; n++) { c.sfx(1.2 + n, 'pop', .6); c.sfx(1.48 + n, 'blip', .2); c.sfx(1.94 + n, 'blip', .2); }
    } });
    // Serve a spinner: throw the ball up, hit it, and it curves off the side of the table. It bounces on the floor into the left hand.
    K.act('in_pingpong:1', { at: [X, KZ], look: [X, 0], dur: 5, cam: 1.9, dist: 4, pitch: .3, low: -.35, fwd: .5, run(c) {
      const t = c.t, up = hold(t, .55, 1, 3.6, 4.1), w = hold(t, 0, .45, 4.2, 4.6), H0 = [X + .12, 1.02, HZ], CATCH = [X - .46, .72, ZE + .3]; c.lean(.14 * hold(t, 0, .4, 4, 4.6));
      hold2(c, path(t, [[.5, PR], [1, add(H0, [.16, -.02, .12])], [1.42, add(H0, [.14, 0, .14])], [1.5, H0], [1.66, add(H0, [-.16, .04, -.08])], [2.2, add(H0, [0, 0, .1])], [3.6, add(H0, [0, 0, .1])], [4.1, PR]]), up, w);
      const toss = [X - .1, .98, HZ];
      const p = t < .5 ? HOMEB : t < 1 ? arc(HOMEB, toss, seg(t, .5, .95), .06) : t < 1.5 ? [mix(toss[0], H0[0], (t - 1) / .5), .98 + .42 * 4 * ((t - 1) / .5) * (1 - (t - 1) / .5) + .04 * (t - 1) / .5, HZ]
        : t < 1.82 ? leg(H0, [X + .05, TOP + BR, ZN + .6], (t - 1.5) / .32, .04) : t < 2.02 ? leg([X + .05, TOP + BR, ZN + .6], [X - .2, 1.02, ZN + BR], (t - 1.82) / .2, .05)
        : t < 2.62 ? spline([[X - .2, 1.02, ZN + BR], [X - .62, 1.0, ZN + .5], [X - .98, .6, ZN + 1.0], [X - 1.05, BR, ZN + 1.35]], (t - 2.02) / .6) : t < 3.1 ? leg([X - 1.05, BR, ZN + 1.35], CATCH, (t - 2.62) / .48, .12) : arc(CATCH, HOMEB, seg(t, 3.3, 3.95), .25);
      set(pb, p); pb.rotation.y = t > 1.5 ? t * 30 : 0;
      const lh = t < 1.05 ? add(p, [0, -.03, .02]) : t < 3.1 ? mix3(add(toss, [0, -.05, .02]), add(CATCH, [0, -.03, 0]), seg(t, 1.3, 2.5)) : add(p, [0, -.03, 0]);
      c.hand(1, lh, hold(t, .15, .5, 3.95, 4.4)); c.lean(.1 * hold(t, 2.4, 2.9, 3.2, 3.6));
      c.sfx(1.5, 'pop', .7); c.sfx(1.82, 'blip', .2); c.sfx(2.62, 'plop', .3);
    } });
  }

  // ---------- 4. the craft table: paint, a paper airplane, and beads ----------
  { const TX = -8, TZ = 15.2, EDGE = TX + 1.7, TOP = .76, XK = EDGE + .3;
    K.table(TX, TZ, 3.4, 1.4, WHITE); for (let i = 0; i < 4; i++) K.box(-9.3 + i * .52, .76, TZ + (i % 2 ? .25 : -.25), .3, .05, .38, [RED, YEL, GREEN, BLUE][i]); for (const s of [-1, 1]) { K.chair(-8 + s * 1, 13.9, 0, YEL); K.chair(-8 + s * 1, 16.5, PI, YEL); }
    K.sign('Crafts', TX, 2.2, TZ, .6); K.spot('in_craft', -4.9, TZ, 2);
    // --- paint a picture ---
    { const ZK = 14.98, PX = EDGE - .15, PZ = ZK + .05, COL = [0x3f8fe0, 0x4fb043, 0xff8a3c], pot = j => [EDGE - .1, TOP + .05, ZK - .26 - j * .11], BRUSH = [EDGE - .22, TOP + .012, ZK - .42];
      box(0xfffdf5, PX, TOP + .004, PZ, [.24, .006, .3]); COL.forEach((col, j) => { const q = pot(j); cyl(WHITE, q[0], TOP + .025, q[2], [.085, .05, .085]); cyl(col, q[0], TOP + .046, q[2], [.07, .012, .07]); });
      const brush = P.brush = K.group(...BRUSH); cyl(WOOD, 0, .1, 0, [.016, .16, .016], brush); const tip = cyl(K.own(DARK), 0, .018, 0, [.026, .036, .026], brush); brush.rotation.x = PI / 2; K.live(brush);
      // the strokes: [colour, from, to, start, end, width]
      const S = [[0, [PX + .08, PZ + .12], [PX + .08, PZ - .12], 1.75, 2.25, .04], [0, [PX + .04, PZ - .12], [PX + .04, PZ + .12], 2.35, 2.85, .04], [1, [PX - .01, PZ + .13], [PX - .01, PZ - .13], 3.65, 4.25, .045], [1, [PX - .04, PZ - .1], [PX - .04, PZ + .02], 4.35, 4.75, .04], [2, [PX - .075, PZ - .08], [PX - .075, PZ - .03], 5.55, 5.95, .055]];
      const daub = P.daub = S.map(q => K.live(box(COL[q[0]], q[1][0], TOP + .009, q[1][1], [1e-4, 1e-4, 1e-4]))), sponge = P.sponge = K.live(box(0xf2d16b, PX + .02, TOP + .03, PZ + .24, [.1, .045, .07]));
      resets.push(() => { P.painted = 0; });
      K.act('in_craft:0', { at: [XK, ZK], look: [-15, ZK], dur: 7.6, cam: 1.6, dist: 2.5, pitch: .34, low: -.6, fwd: .35, run(c) {
        const t = c.t, a = c.a; if (a.was === undefined) a.was = P.painted || 0; c.lean(.2 * hold(t, 0, .4, 6.9, 7.5)); c.head(.2 * hold(t, .2, .6, 6.8, 7.3));
        // the left hand wipes the paper with the sponge
        const sz = PZ + .24 - .44 * hold(t, .3, .7, .75, 1.15), sp = [PX + .02, TOP + .03, sz]; set(sponge, sp); c.hand(1, add(sp, [.01, .04, 0]), hold(t, 0, .3, 1.15, 1.4));
        S.forEach((q, i) => { const m = daub[i], k = clamp((t - q[3]) / (q[4] - q[3])); if (t < q[3]) { if (a.was && m.position.z < sz + .03 || !a.was) { if (!a.was || t > .3) m.scale.setScalar(1e-4); } return; }
          const z0 = q[1][1], z1 = mix(z0, q[2][1], k); m.position.set(q[1][0], TOP + .009, (z0 + z1) / 2); m.scale.set(q[5], .004, Math.abs(z1 - z0) + q[5] * .8); });
        if (t > 1.75) P.painted = 1;
        // the brush: to a pot, then along each stroke
        const keys = [[1.25, BRUSH]]; let last = -1; for (const q of S) { if (q[0] !== last) { const pq = pot(q[0]), t0 = q[3] - .62; keys.push([t0, add(pq, [0, .12, 0])], [t0 + .18, add(pq, [0, .005, 0])], [t0 + .36, add(pq, [0, .12, 0])]); last = q[0]; } keys.push([q[3], [q[1][0], TOP + .012, q[1][1]]], [q[4], [q[2][0], TOP + .012, q[2][1]]]); }
        keys.push([6.3, add(BRUSH, [0, .1, 0])], [6.7, BRUSH]);
        const p = path(t, keys), up = hold(t, 1.25, 1.5, 6.3, 6.7); set(brush, p); brush.rotation.set(PI / 2 * (1 - up), 0, -.55 * up);
        for (const q of S) if (t > q[3] - .44) tip.material.color.setHex(COL[q[0]]);
        c.hand(0, add(p, mix3([0, .02, .1], [.055, .09, 0], up)), hold(t, .9, 1.25, 6.7, 7.1));
      } });
    }
    // --- fold a paper airplane, and throw it ---
    { const ZK = 15.56, SP = [EDGE - .13, TOP + .006, ZK], FOLD = 1.5, WAY = [[EDGE - .1, 1.42, ZK - .2], [-9.2, 2.0, 14.6], [-11.6, 1.9, 16.6], [-10.2, 1.6, 19.6], [-7, 1.5, 19.8], [-5.2, 1.5, 17.6], [-6.6, 1.25, 15.9], [-7.2, .95, 15.7], SP.map((v, i) => v + [-.12, .02, 0][i])];
      const sheet = P.sheet = K.live(box(0xfffdf5, ...SP, [.2, .006, .28])), plane = P.plane = K.group(...SP); const wing = K.part('cone', 0xfffdf5, 0, 0, 0, [.3, .4, .016], plane); wing.rotation.x = PI / 2; const keel = K.part('cone', 0xe6e0d0, 0, -.02, 0, [.03, .4, .07], plane); keel.rotation.x = PI / 2; plane.rotation.y = -PI / 2; plane.scale.setScalar(1e-4); K.live(plane);
      resets.push(() => { P.folded = 0; });
      const q = [];
      K.act('in_craft:1', { at: [XK, ZK], look: [-15, ZK], dur: 7, cam: .9, dist: 6.5, pitch: .3, low: 0, fwd: 2.2, run(c) {
        const a = c.a; if (a.was === undefined) a.was = P.folded || 0; const t = a.was ? FOLD + c.t * (7 - FOLD) / 7 : c.t;
        c.lean(.28 * hold(t, a.was ? FOLD : 0, a.was ? FOLD + .2 : .4, 1.9, 2.3)); c.head(.15 * hold(t, .2, .5, 1.8, 2.1));
        const f1 = seg(t, .5, 1), f2 = seg(t, 1.05, FOLD);
        if (!a.was) { sheet.scale.set(.2, .006, .28 * (1 - .5 * f1)); size(plane, f2); sheet.scale.x = .2 * (1 - f2) + 1e-4; if (f2 >= 1) sheet.scale.setScalar(1e-4); } else { sheet.scale.setScalar(1e-4); }
        if (t > FOLD) P.folded = 1;
        const lift = [EDGE + .12, 1.34, ZK - .26], fly = clamp((t - 2.55) / 3.6), w0 = a.was ? seg(c.t, 0, .3) : 1;
        let p = SP, yaw = -PI / 2, pitch = 0, roll = 0;
        if (t > FOLD + .1 && t <= 2.55) { p = t < 2.3 ? arc(SP, lift, seg(t, FOLD + .1, 2.2), .1) : mix3(lift, WAY[0], seg(t, 2.3, 2.55)); pitch = -.25 * seg(t, FOLD + .1, 2.2); }
        else if (t > 2.55) { p = spline(WAY, fly * (2 - fly) * .5 + fly * .5, q).slice(); const n = spline(WAY, Math.min(1, (fly * (2 - fly) * .5 + fly * .5) + .01), q); if (fly < 1) { yaw = Math.atan2(n[0] - p[0], n[2] - p[2]); pitch = -Math.atan2(n[1] - p[1], Math.hypot(n[0] - p[0], n[2] - p[2])); roll = .35 * Math.sin(fly * 7); } else { yaw = -PI / 2; } }
        set(plane, p); plane.rotation.set(pitch, yaw, roll, 'YXZ');
        // hands: both on the sheet for the folds, then the right hand lifts and throws
        const fz = .14 * (1 - f1) * (1 - f2);
        if (t <= 2.55) c.hand(0, t < FOLD + .1 ? [SP[0] + .02, TOP + .03 + .08 * Math.sin(f1 * PI), ZK - fz - .02 * f1] : add(p, [.03, -.02, 0]), w0 * seg(t, 0, .4)); else c.hand(0, add(WAY[0], [-.03, 0, 0]), (1 - seg(t, 2.6, 3.1)) * .97);
        c.hand(1, [SP[0] + .02, TOP + .03, ZK + .1 - .08 * f2], a.was ? 0 : hold(t, 0, .4, FOLD, FOLD + .3));
        c.head(-.2 * hold(t, 2.6, 3, 5.6, 6.1)); c.sfx(2.55, 'jump', .4); c.at(2.5, () => {});
      } });
    }
    // --- string a bead bracelet ---
    { const ZK = 15.27, BOWL = [EDGE - .12, TOP + .03, ZK - .15], bz = i => ZK + .06 + i * .042, SY = TOP + .016, SXX = EDGE - .12, BC = [BLUE, YEL, BLUE, YEL];
      cyl(0xe9e2cf, BOWL[0], TOP + .015, BOWL[2], [.15, .03, .15]); const inBowl = i => [BOWL[0] + [-.03, .03, 0, 0][i], TOP + .042, BOWL[2] + [0, 0, -.03, .03][i]];
      const string = P.string = K.live(box(RED, SXX, TOP + .006, ZK + .12, [.008, .006, .26])), beads = P.beads = BC.map((col, i) => K.live(ball(col, ...inBowl(i), [.036, .036, .036])));
      const bracelet = u => { const arm = u.arms[1].children[2], o = K.group(0, -.15, 0, arm), r = K.part('ring', RED, 0, 0, 0, [.1, .1, .09], o); r.rotation.x = PI / 2; BC.forEach((col, i) => K.part('ball', col, .055 * Math.cos(i * 1.57 + .8), 0, .055 * Math.sin(i * 1.57 + .8), [.045, .045, .045], o)); return [o]; };
      K.act('in_craft:2', { at: [XK, ZK], look: [-15, ZK], dur: 6.4, cam: 1.6, dist: 2.5, pitch: .34, low: -.6, fwd: .35, run(c) {
        const t = c.t, a = c.a; if (a.had === undefined) a.had = c.wears('bracelet');
        const wrist = c.spot(.14, 1.12, .3);
        if (a.had) {          // the bracelet is on already: lift the wrist and shake it
          const up = hold(t, .3, 1, 5.2, 6), sh = .05 * Math.sin(t * 13) * hold(t, 1.2, 1.4, 3.4, 3.6); c.hand(1, add(wrist, [0, .08 + sh, 0]), up); c.head(.12 * up, .2 * up); c.hand(0, add(wrist, [0, -.04, -.1]), hold(t, 3.8, 4.2, 4.8, 5.2)); for (const s of [1.3, 1.8, 2.3, 2.8]) c.sfx(s, 'blip', .25); return; }
        c.lean(.3 * hold(t, 0, .4, 4.3, 4.8)); c.head(.2 * hold(t, .2, .6, 4.2, 4.7));
        let rh = null; const done = t >= 5.1;
        beads.forEach((m, i) => { const t0 = .5 + i * .85, k = seg(t, t0 + .2, t0 + .6), home = inBowl(i), on = [SXX, SY, bz(i)], p = arc(home, on, k, .09); if (t >= t0 - .1 && t < t0 + .85) rh = add(t < t0 + .2 ? home : p, [.01, .035, 0]); if (!done) { set(m, p); m.scale.setScalar(.036); } });
        // both hands lift the string, and it goes round the left wrist
        const lift = seg(t, 4.2, 5.1);
        if (!done) { const mid = mix3([SXX, TOP + .006, ZK + .12], wrist, lift); set(string, mid); string.scale.set(.008, .006, .26 * (1 - .65 * lift)); if (lift > 0) beads.forEach((m, i) => set(m, add(mid, [0, .012, (i - 1.5) * .042 * (1 - .5 * lift)]))); }
        c.at(5.1, () => { c.wear('bracelet', bracelet); string.scale.setScalar(1e-4); beads.forEach(m => m.scale.setScalar(1e-4)); });
        if (t > 3.9) { const w = hold(t, 3.9, 4.2, 5.2, 5.6); c.hand(0, add(done ? wrist : string.position.toArray(), [0, .02, -.1 * (1 - lift) - .05]), w); c.hand(1, done ? add(wrist, [0, .06 * hold(t, 5.2, 5.5, 5.9, 6.3), 0]) : lift < .5 ? [SXX + .01, TOP + .04, ZK + .22] : wrist, hold(t, 3.9, 4.2, 6, 6.4)); }
        else if (rh) c.hand(0, rh, 1); else c.hand(0, add(inBowl(0), [.01, .06, 0]), seg(t, 0, .4));
        c.sfx(5.1, 'win', .3);
      } });
    }
  }

  // ---------- 5. the notice board: a finger goes along the lines ----------
  { const WX = -13.9, Z = 19.5, PXX = WX + .09, LZ = Z + .02, LY = [1.34, 1.27, 1.2];
    K.box(WX, 1, Z, .08, 1.3, 2.4, 0xb98a55); for (let i = 0; i < 6; i++) if (i !== 2) K.box(WX + .06, 1.2 + (i % 2) * .5, 18.6 + Math.floor(i / 2) * .8, .03, .36, .5, [WHITE, 0xffe08a, 0xbfe3ff][i % 3]);
    const note = P.notice = K.live(box(0xbfe3ff, WX + .06, 1.3, LZ, [.03, .42, .56])); LY.forEach((y, i) => box(DARK, PXX - .012, y, LZ + (i === 2 ? .08 : 0), [.004, .022, i === 2 ? .28 : .44])); ball(RED, PXX - .008, 1.47, LZ, [.03, .03, .03]);
    K.sign('Notices', -13.6, 2.8, Z, .6); K.spot('in_notice', -12.4, Z, 1.9);
    K.act('in_notice:0', { at: [WX + .55, Z + .22], look: [-15, Z + .22], dur: 4.4, cam: .95, dist: 3, low: -.3, fwd: .3, run(c) {
      const t = c.t, w = hold(t, .2, .6, 3.4, 3.9); c.lean(.16 * w);
      const keys = [[.6, [PXX, LY[0], LZ + .22]]]; LY.forEach((y, i) => { const e = i === 2 ? .06 : .22; keys.push([.75 + i * .9, [PXX, y, LZ + .22]], [1.45 + i * .9, [PXX, y, LZ - e]]); });
      const p = path(t, keys); c.hand(0, add(p, [.03, -.03, 0]), w); c.head(.08 * w + .2 * hold(t, 3.5, 3.7, 3.8, 4), -.5 * (p[2] - Z + .12) * w);
    } });
  }

  K.hello = () => 'Shoot hoops, play ping-pong, make a craft or sing on the stage!';
  const rest0 = K.rest; K.rest = () => { rest0(); for (const f of resets) f(); }; K.rest();
}
