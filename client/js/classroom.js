// The inside of a school: the whiteboard (the marker draws each line), the xylophone (two mallets), the library
// (books that open), the gym (a ball, jumping jacks, a cartwheel on the mat) and the lunch counter.
// There are few things in the room, and each one can be used: the kid walks to it, the hands touch it, and it moves.
//
// Parents: x runs left to right (0 is the middle), z from the back wall (0) to the door. See cafe.js for how an activity is written.
import { seg, hold, mix, mix3, arc, path, set, size, add, eat } from './acts.js';
import { link, squat, shuffle } from './fire.js';

const WHITE = 0xf7f5ef, STEEL = 0xb9bec6, DARK = 0x33373f, WOOD = 0xc99a5b, BROWN = 0x8a6b45, YEL = 0xffc93c, RED = 0xe2392f, GREEN = 0x4fb043, BLUE = 0x3f8fe0, TAN = 0xe8c98a, PI = Math.PI;
const PROD = [0xe2392f, 0xffc93c, 0x4fb043, 0x3f8fe0, 0xff8a3c, 0x8a6fe0, 0xff7ab8, 0x3fd0c0];
const clamp = k => k < 0 ? 0 : k > 1 ? 1 : k;

// ----- letters and numbers as lines of a marker, on a grid 4 wide and 6 high -----
const O = '1,0 0,1 0,5 1,6 3,6 4,5 4,1 3,0 1,0', PP = '0,0 0,6 3,6 4,5 4,4 3,3 0,3';
const FONT = { A: ['0,0 2,6 4,0', '1,3 3,3'], B: ['0,0 0,6 3,6 4,5 3,3 0,3', '3,3 4,2 4,1 3,0 0,0'], C: ['4,5 3,6 1,6 0,5 0,1 1,0 3,0 4,1'], D: ['0,0 0,6 2,6 4,4 4,2 2,0 0,0'], E: ['4,6 0,6 0,0 4,0', '0,3 3,3'], F: ['4,6 0,6 0,0', '0,3 3,3'],
  G: ['4,5 3,6 1,6 0,5 0,1 1,0 3,0 4,1 4,3 2,3'], H: ['0,6 0,0', '4,6 4,0', '0,3 4,3'], I: ['2,6 2,0', '1,6 3,6', '1,0 3,0'], J: ['3,6 3,1 2,0 1,0 0,1'], K: ['0,6 0,0', '4,6 0,3 4,0'], L: ['0,6 0,0 4,0'], M: ['0,0 0,6 2,3 4,6 4,0'], N: ['0,0 0,6 4,0 4,6'],
  O: [O], P: [PP], Q: [O, '2,2 4,0'], R: [PP, '2,3 4,0'], S: ['4,5 3,6 1,6 0,5 0,4 1,3 3,3 4,2 4,1 3,0 1,0 0,1'], T: ['0,6 4,6', '2,6 2,0'], U: ['0,6 0,1 1,0 3,0 4,1 4,6'], V: ['0,6 2,0 4,6'], W: ['0,6 1,0 2,4 3,0 4,6'], X: ['0,6 4,0', '4,6 0,0'],
  Y: ['0,6 2,3 4,6', '2,3 2,0'], Z: ['0,6 4,6 0,0 4,0'], 1: ['1,5 2,6 2,0'], 2: ['0,5 1,6 3,6 4,5 4,4 0,0 4,0'], 3: ['0,5 1,6 3,6 4,5 4,4 3,3 1,3', '3,3 4,2 4,1 3,0 1,0 0,1'], 4: ['3,0 3,6 0,2 4,2'], 5: ['4,6 0,6 0,3 3,3 4,2 4,1 3,0 0,0'],
  '+': ['0,3 4,3', '2,5 2,1'], '=': ['0,4 4,4', '0,2 4,2'] };
const GW = .1, GH = .2, GAP = .05;
// the lines of a word that starts at x0: [{ pts: [[x, y], ...], home: the middle of the letter }]
const word = (text, x0, y0) => [...text].flatMap((ch, i) => (FONT[ch] || []).map(s => ({ home: x0 + i * (GW + GAP) + GW / 2, pts: s.split(' ').map(p => { const [a, b] = p.split(',').map(Number); return [x0 + i * (GW + GAP) + a / 4 * GW, y0 + b / 6 * GH]; }) })));
// a sun with a face
const sun = (x, y) => { const r = .1, ring = n => Array.from({ length: n + 1 }, (_, i) => [x + r * Math.cos(i / n * 2 * PI + PI / 2), y + r * Math.sin(i / n * 2 * PI + PI / 2)]), out = [{ home: x, pts: ring(14) }];
  for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * PI + PI / 2; out.push({ home: x, pts: [[x + (r + .03) * Math.cos(a), y + (r + .03) * Math.sin(a)], [x + (r + .075) * Math.cos(a), y + (r + .075) * Math.sin(a)]] }); }
  for (const s of [-1, 1]) out.push({ home: x, pts: [[x + s * .03, y + .035], [x + s * .03, y + .012]] });
  out.push({ home: x, pts: [-1, -.5, 0, .5, 1].map(k => [x + k * .042, y - .028 - .02 * (1 - k * k)]) }); return out; };
// the way of the marker through all the lines: parts with ink, and short parts in the air between them
function plan(lines) {
  const segs = []; let L = 0, last = null, lh = 0, x1 = -1e9;
  for (const s of lines) { if (last) { const l = Math.hypot(s.pts[0][0] - last[0], s.pts[0][1] - last[1]) * .7 + .03; segs.push({ a: last, b: s.pts[0], ink: 0, s0: L, l, h0: lh, h1: s.home }); L += l; }
    for (let i = 0; i + 1 < s.pts.length; i++) { const a = s.pts[i], b = s.pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); segs.push({ a, b, ink: 1, s0: L, l, h0: s.home, h1: s.home }); L += l; x1 = Math.max(x1, a[0], b[0]); }
    last = s.pts[s.pts.length - 1]; lh = s.home; }
  return { segs, L, x1 };
}
function penAt(pl, s, out) {
  let g = pl.segs[pl.segs.length - 1], f = 1; for (const q of pl.segs) if (s <= q.s0 + q.l) { g = q; f = clamp((s - q.s0) / q.l); break; }
  out.x = mix(g.a[0], g.b[0], f); out.y = mix(g.a[1], g.b[1], f); out.lift = g.ink ? 0 : Math.sin(f * PI); out.home = mix(g.h0, g.h1, f); return out;
}

// A ball on the floor in front of the kid, and a hoop. Shoot: pick the ball up with both hands, bend the knees, jump and throw.
// The ball goes through the hoop, bounces, and rolls back to its ring. Returns the ball, its place, and the direction to the hoop.
export function hoopShot(K, key, kid, rim, view) {
  const R = .13, dx0 = rim[0] - kid[0], dz0 = rim[2] - kid[1], D = Math.hypot(dx0, dz0), dx = dx0 / D, dz = dz0 / D, pt = (s, y) => [kid[0] + dx * s, y, kid[1] + dz * s], side = i => [-dz * (i ? R : -R), 0, dx * (i ? R : -R)], HOME = pt(.36, R + .03), HY = rim[1];
  K.part('ring', DARK, HOME[0], .03, HOME[2], [.2, .2, .2]).rotation.x = PI / 2;
  const b = K.group(...HOME); K.part('ball', 0xf08a2c, 0, 0, 0, [R * 2, R * 2, R * 2], b); for (const r of [0, PI / 2]) { const m = K.part('ring', DARK, 0, 0, 0, [R * 2.02, R * 2.02, R * .5], b); m.rotation.y = r; } K.live(b);
  K.act(key, { at: kid, look: [rim[0], rim[2]], dur: 5.6, ...view, run(c) {
    const t = c.t, lift = seg(t, .55, 1.05), dip = hold(t, 1.05, 1.35, 1.4, 1.6), jump = hold(t, 1.45, 1.68, 1.72, 2), chest = pt(.3, 1.1), top = pt(.28, 1.5 + .16 * jump), REL = 1.68;
    squat(c, .4 * hold(t, 0, .45, .6, 1) + .12 * dip); c.lean(.36 * hold(t, 0, .45, .6, 1) - .12 * seg(t, 1.45, 1.68) * (1 - seg(t, 2, 2.4))); c.down(-.16 * jump);
    let p, s = .36;
    if (t < REL) p = t < 1.05 ? mix3(HOME, chest, lift) : mix3(mix3(chest, pt(.26, 1), dip), top, seg(t, 1.42, REL));
    else if (t < 2.6) { const k = (t - REL) / .92; s = mix(.28, D, k); p = arc(pt(.28, 1.66), pt(D, HY + .06), k, .62); }
    else if (t < 2.95) { const k = (t - 2.6) / .35; s = D - .1 * k; p = pt(s, mix(HY + .06, R, k * k)); }
    else if (t < 3.6) { const k = (t - 2.95) / .65; s = mix(D - .1, D - .9, k); p = pt(s, R + .75 * 4 * k * (1 - k)); }
    else if (t < 4.05) { const k = (t - 3.6) / .45; s = mix(D - .9, D - 1.35, k); p = pt(s, R + .28 * 4 * k * (1 - k)); }
    else { const k = seg(t, 4.05, 5.3); s = mix(D - 1.35, .36, k * (2 - k)); p = pt(s, mix(R, HOME[1], k)); }
    set(b, p); const roll = t > REL ? (s - .36) / R : 0; b.rotation.set(dz * roll, 0, -dx * roll);
    for (const i of [0, 1]) c.hand(i, t < REL ? add(add(p, side(i)), [-.02 * dx, .01, -.02 * dz]) : add(add(pt(.34, top[1] - .06), side(i)), [0, 0, 0]), t < REL ? seg(t, .05, .5) : (1 - seg(t, 1.8, 2.3)) * .97);
    c.head(-.3 * hold(t, 1.5, 1.8, 2.7, 3.1)); c.sfx(2.6, 'pop', .7); c.sfx(2.95, 'plop', .5); c.sfx(3.6, 'plop', .3);
    c.anim(7, hold(t, 2.75, 3, 3.7, 4.1));
  } });
  return { ball: b, HOME, R, pt, side };
}

export function classroom(K) {
  const P = K.P, T = K.tools, resets = [], box = (c, x, y, z, s, p) => K.part('box', c, x, y, z, s, p), cyl = (c, x, y, z, s, p) => K.part('cyl', c, x, y, z, s, p), ball = (c, x, y, z, s, p) => K.part('ball', c, x, y, z, s, p);
  K.shell(0xd9d2c0, 0xf2ecd8);

  // ---------- 1. the classroom (back left): the whiteboard ----------
  { const BX = -9, ZB = .09, TRAY = .78, XL = -9.7, ZK = .52, YT = 1.0, W0 = 1.8, N = 110, MR = [XL + .02, TRAY + .035, ZB + .075], ER = [XL - .2, TRAY + .05, ZB + .075];
    box(WHITE, BX, 1.42, .05, [5.4, 1.3, .08]); box(STEEL, BX, 2.09, .06, [5.5, .05, .1]); box(STEEL, BX, .75, .1, [5.5, .05, .18]); for (const s of [-1, 1]) box(STEEL, BX + s * 2.72, 1.42, .06, [.05, 1.39, .1]);
    K.sign('Classroom', BX, 3, .3, .6); K.sign('Draw · Solve · Write', BX, 2.4, .24, .5); K.spot('in_board', BX, 1.7, 2.2);
    const ink = P.ink = Array.from({ length: N }, () => K.live(box(BLUE, BX, 1.4, ZB + .004, [1e-4, 1e-4, 1e-4])));
    const marker = P.marker = K.group(...MR); const mbody = cyl(K.own(BLUE), 0, .07, 0, [.03, .1, .03], marker), mtip = cyl(K.own(BLUE), 0, .012, 0, [.018, .024, .018], marker); cyl(WHITE, 0, .125, 0, [.032, .012, .032], marker); marker.rotation.z = PI / 2; K.live(marker);
    const eraser = P.eraser = K.group(...ER); box(0x4a5568, 0, .012, 0, [.13, .03, .06], eraser); box(0xe9e2cf, 0, -.012, 0, [.13, .02, .06], eraser); K.live(eraser);
    resets.push(() => { P.inkOn = 0; });
    const pen = {}, show = (pl, s, col) => { let j = 0; const m0 = K.paint(col); for (const q of pl.segs) { if (!q.ink || j >= N) continue; const m = ink[j++], f = clamp((s - q.s0) / q.l); if (f <= 0) { m.scale.setScalar(1e-4); continue; }
      const dx = (q.b[0] - q.a[0]) * f, dy = (q.b[1] - q.a[1]) * f; m.material = m0; m.position.set(q.a[0] + dx / 2, q.a[1] + dy / 2, ZB + .004); m.rotation.z = Math.atan2(dy, dx); m.scale.set(Math.hypot(dx, dy) + .02, .02, .004); } for (; j < N; j++) ink[j].scale.setScalar(1e-4); };
    // One activity for all three: wipe the board if there is something on it, take the marker, write, and put the marker back.
    const write = (key, lines, col, dur) => {
      const A = W0 + .8, B = dur - 1.3, state = (a, p, t) => { if (!a.pl) { a.pl = plan(lines(a.v, p)); a.was = P.inkOn ? P.inkX1 : 0; }
        const s = a.st || (a.st = {}), pl = a.pl, tt = a.was ? t : W0 + t * (dur - W0) / dur; s.T = tt; s.k = clamp((tt - A) / (B - A)); penAt(pl, s.k * pl.L, pen); s.px = pen.x; s.py = pen.y; s.lift = pen.lift;
        s.ex = a.was ? mix(mix(ER[0], a.was + .08, seg(tt, .35, 1.15)), ER[0], seg(tt, 1.15, 1.6)) : ER[0];
        s.kx = tt < W0 ? Math.max(XL - .3, s.ex - .3) : tt < A ? mix(XL - .3, pen.home - .36, seg(tt, W0 + .4, A)) : mix(pen.home - .36, XL - .3, seg(tt, B, dur - .7)); return s; };
      K.act(key, { at: [XL - .3, ZK], look: [XL - .3, 0], dur, cam: .95, dist: 2.9, pitch: .2, low: -.42, fwd: .3, move: (t, a, p) => [state(a, p, t).kx, ZK, .02, PI], run(c) {
        const a = c.a, s = state(a, c.p, c.t), t = s.T, pl = a.pl, up = hold(t, W0 + .4, A, dur - .7, dur - .35);
        c.lean(.16 * hold(t, 0, .3, dur - .4, dur)); c.head(.12 * hold(t, .3, .6, B, B + .4)); shuffle(c, hold(t, .4, .5, 1.5, 1.6) + hold(t, B, B + .1, dur - .8, dur - .7));
        if (t < W0) {          // the eraser goes over the old picture
          const lift = hold(t, .3, .45, 1.55, 1.75), e = [s.ex, mix(ER[1], YT + .09, lift), mix(ER[2], ZB + .03, lift)]; set(eraser, e); eraser.rotation.x = -PI / 2 * lift; eraser.scale.set(1, 1, 1 + 2.4 * lift);
          for (const m of ink) if (m.scale.x > .001 && m.position.x < s.ex + .05 && lift > .9) m.scale.setScalar(1e-4);
          c.hand(0, add(e, [0, .02, .06]), hold(t, 0, .3, W0 - .12, W0)); return; }
        set(eraser, ER); eraser.rotation.x = 0; eraser.scale.set(1, 1, 1);
        mbody.material.color.setHex(col); mtip.material.color.setHex(col); show(pl, s.k * pl.L, col); if (s.k > 0) { P.inkOn = 1; P.inkX1 = pl.x1; }
        const tip = [s.px, s.py, ZB + .012 + s.lift * .04], carry = [s.kx + .3, 1, ZB + .2], k1 = seg(t, B, dur - .7);
        const m = t < A ? arc(MR, tip, seg(t, W0 + .4, A), .05) : t < B ? tip : t < dur - .7 ? mix3(tip, carry, k1) : arc(carry, MR, seg(t, dur - .7, dur - .35), .04);
        set(marker, m); marker.rotation.set(PI / 2 * up, 0, PI / 2 * (1 - up));
        c.hand(0, add(m, mix3([-.065, .02, .01], [0, -.02, .075], up)), Math.min(seg(t, W0 + .02, W0 + .4), 1 - seg(t, dur - .35, dur - .1)));
        if (t > A && t < B && s.lift < .1) c.sfx(A + .01, 'blip', .25);
      } }); };
    write('in_board:0', () => sun(XL + .16, 1.15), 0xf28c1e, 7.4);
    write('in_board:1', v => word(['1+1=2', '2+1=3', '2+2=4', '3+2=5'][v & 3], XL + .08, YT), 0x2f9e5b, 8.2);
    write('in_board:2', (v, p) => word(((p.name || '').toUpperCase().replace(/[^A-Z]/g, ' ').trim().split(' ')[0] || 'ME').slice(0, 8), XL + .08, YT), 0x2f6fd0, 9.6);
    K.table(-13, 3.2, 1.6, .9, BROWN);
    for (let r = 0; r < 2; r++) for (let q = 0; q < 3; q++) { const x = -12 + q * 3, z = 5.6 + r * 2.6; K.table(x, z, 1.1, .7, 0xf0c987); K.chair(x, z + .95, PI, [BLUE, RED, GREEN][q]); }
    K.block(-3, 4.5, .25, 1.25, 9, 0x9fb8cf);
  }

  // ---------- 2. the music corner (back middle): a xylophone and two mallets ----------
  { const X = 0, ZX = 1.96, ZKID = 1.36, BY = .7, NOTE = ['do', 're', 'mi', 'sol', 'la'], COL = [RED, 0xff8a3c, YEL, GREEN, BLUE], bx = i => X + (2 - i) * .13, TUNE = [0, 1, 2, 3, 4, 3, 2, 0], tj = j => 1.15 + j * .36;
    box(BROWN, X, BY - .06, ZX - .06, [.86, .05, .56]); for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) box(DARK, X + a * .38, (BY - .085) / 2, ZX - .06 + b * .23, [.05, BY - .085, .05]);
    for (const s of [-1, 1]) box(DARK, X, BY - .025, ZX + s * .1, [.74, .02, .03]);
    const bars = P.bars = NOTE.map((n, i) => K.live(box(COL[i], bx(i), BY, ZX, [.11, .03, .36 - i * .03])));
    const rest = i => [X + (i ? .2 : -.2), BY - .02, ZX - .26], sticks = P.sticks = [0, 1].map(i => K.live(cyl(TAN, ...rest(i), [.014, .24, .014]))), heads = P.heads = [0, 1].map(i => K.live(ball(i ? 0x8a6fe0 : 0xff7ab8, ...rest(i), [.05, .05, .05])));
    const dots = P.dots = [0, 1, 2].map(i => K.live(ball(WHITE, X, 1, ZX, [1e-4, 1e-4, 1e-4])));
    K.sign('Music', X, 2.6, .4, .6);
    // the head of a mallet: from its place of rest, up, down on each of its bars, and back
    const keys = i => { const r = add(rest(i), [0, 0, .12]), ready = [bx(i ? 1 : 3), BY + .17, ZX - .08], k = [[.45, r], [.95, ready]]; TUNE.forEach((b, j) => { if ((b < 3) !== !!i) return; const p = [bx(b), BY + .04, ZX - .08]; k.push([tj(j) - .15, add(p, [0, .13, 0])], [tj(j), p], [tj(j) + .13, add(p, [0, .12, 0])]); }); k.push([4.25, ready], [4.7, r]); return k; }, KEYS = [keys(0), keys(1)];
    const lay = (i, h, lift) => { const g = add(h, [(i ? .02 : -.02) * lift, .05 * lift, -.12 - .1 * lift]); link(sticks[i], g, h, .014); set(heads[i], h); return g; };
    K.act('in_music:0', { at: [X, ZKID], look: [X, 22], dur: 5.2, dist: 3.3, low: -.5, run(c) {
      const t = c.t; c.lean(.2 * hold(t, 0, .4, 4.6, 5.1)); c.head(.16 * hold(t, .2, .6, 4.4, 4.9));
      for (const i of [0, 1]) { const h = path(t, KEYS[i]), g = lay(i, h, hold(t, .45, .95, 4.25, 4.7)); c.hand(i, add(g, [0, .02, -.04]), hold(t, 0, .42, 4.72, 5.1)); }
      bars.forEach((m, b) => { let p = 0; TUNE.forEach((n, j) => { if (n === b) p = Math.max(p, hold(t, tj(j) - .02, tj(j) + .02, tj(j) + .08, tj(j) + .3)); }); m.position.y = BY - .012 * p; m.scale.x = .11 * (1 + .12 * p); });
      TUNE.forEach((b, j) => { c.sfx(tj(j), NOTE[b], .9); });
      dots.forEach((m, i) => { let on = 0; TUNE.forEach((b, j) => { if (j % 3 !== i) return; const g = (t - tj(j)) / .6; if (g > 0 && g < 1) { on = 1; m.position.set(bx(b), BY + .1 + g * .5, ZX); m.material = K.paint(COL[b]); m.scale.setScalar(.07 * Math.sin(g * PI)); } }); if (!on) m.scale.setScalar(1e-4); });
    } });
    K.station(X, 2.2, 1.7, () => 'Play the xylophone', () => { if (!T.playAct('in_music:0', 0, () => T.thing('in_music', 0))) { T.tune(TUNE.map(b => NOTE[b])); T.thing('in_music', 0); } });
    K.block(3.4, 4, .25, 1.25, 8, 0x9fb8cf);
  }

  // ---------- 3. the library (back right): books that come out of the shelf and open ----------
  { const BW = .26, BH = .34, TH = .05, LY = 1.05, ZF = .96, ZK = ZF + .4, SL = [8.82, 9.2, 9.58];
    for (const x of [6, 9.2, 12.4]) { K.block(x, .5, 2.8, 2, .8, BROWN); for (let lv = 0; lv < 3; lv++) for (let i = 0; i < 7; i++) if (!(x === 9.2 && lv === 1 && i > 1 && i < 5)) K.box(x - 1.14 + i * .38, .28 + lv * .6, .93, .3, .46, .12, PROD[(i * 5 + lv * 3 + x | 0) % 8]); }
    K.cyl(9.5, 0, 5.2, 2.1, .03, 0x7fb2e0); for (const [x, z, c] of [[8.2, 5.6, 0xff7ab8], [10.8, 5.6, YEL], [9.5, 6.9, 0x8a6fe0]]) { K.cyl(x, 0, z, .42, .3, c); K.seat(x, z, Math.atan2(9.5 - x, 4 - z)); }
    K.sign('Library', 9.2, 3, .5, .6); K.spot('in_library', 9.4, 2.6, 2.2);
    // a book: the spine is at the left edge, and the front cover swings open to the left
    const book = (i, col, art) => { const o = K.group(SL[i] - BW / 2, LY, ZF); o.rotation.order = 'YXZ'; const front = K.group(0, 0, 0, o), back = K.group(0, 0, 0, o), leaves = [0, 1].map(j => { const g = K.group(0, 0, 0, o); box(0xfffdf5, BW / 2, 0, -TH / 2 + .022 + j * .006, [BW - .02, BH - .03, .004], g); return g; });
      box(col, BW / 2, 0, TH / 2, [BW, BH, .012], front); box(WHITE, BW / 2, 0, TH / 2 - .012, [BW - .02, BH - .03, .012], front); box(col, BW / 2, 0, -TH / 2, [BW, BH, .012], back); box(WHITE, BW / 2, 0, -TH / 2 + .012, [BW - .02, BH - .03, .012], back); box(col, 0, 0, 0, [.012, BH, TH + .012], o);
      art(K.group(BW / 2, 0, TH / 2 + .008, front));
      for (const [g, z, c2] of [[front, TH / 2 - .019, GREEN], [back, -TH / 2 + .019, 0x7fb2e0]]) { box(c2, BW / 2, -.07, z, [BW - .06, .1, .002], g); ball(YEL, BW / 2 + .04, .07, z, [.06, .06, .002], g); for (let r = 0; r < 2; r++) box(DARK, BW / 2, -.005 + r * .025, z, [BW - .08, .006, .002], g); }
      o.userData = { front, back, leaves, home: [SL[i] - BW / 2, LY, ZF], wings: o.userData.wings }; return K.live(o); };
    const pose = (o, open, turned) => { const u = o.userData; u.front.rotation.y = -PI * .93 * open; u.back.rotation.y = PI * .07 * open; u.leaves.forEach((g, j) => { g.rotation.y = -PI * (.93 * clamp(turned - j) * open) + PI * .07 * open * (1 - clamp(turned - j)); }); };
    const B = P.books = [
      book(0, 0xff8a3c, g => { K.part('dome', 0x9a7b5b, 0, -.05, 0, [.15, .16, .02], g); ball(0x9a7b5b, .085, -.035, 0, [.06, .05, .02], g); for (const s of [-1, 0, 1]) box(0x6b543c, s * .035, -.01, .006, [.008, .09, .01], g); }),
      book(1, 0x7a4f9a, g => { ball(DARK, 0, 0, 0, [.06, .09, .02], g); const w = [-1, 1].map(s => { const m = K.part('cone', DARK, s * .06, .01, 0, [.1, .1, .014], g); m.rotation.z = s * -PI / 2; return m; }); for (const s of [-1, 1]) K.part('cone', DARK, s * .018, .055, 0, [.02, .03, .014], g); g.parent.parent.userData.wings = w; }),
      book(2, 0x3f8fe0, g => { ball(YEL, -.01, -.03, 0, [.12, .09, .02], g); ball(YEL, .05, .04, 0, [.07, .07, .02], g); K.part('cone', 0xff8a3c, .095, .035, 0, [.03, .04, .014], g).rotation.z = -PI / 2; ball(DARK, .06, .05, .008, [.012, .012, .01], g); })];
    resets.push(() => B.forEach(o => { pose(o, 0, 0); o.rotation.set(0, 0, 0); }));
    // the kid turns round with the book, and comes back to the shelf at the end (t0 to t1: the kid looks into the room)
    const turnTo = (x, t0, t1) => t => { const k = hold(t, t0, t0 + .7, t1, t1 + .7); return [x, ZK + .35 * k, .02, PI + PI * k]; };
    const grab = (c, o, t0, t1, w) => { const u = o.userData, k = hold(c.t, t0, t0 + .5, t1 + .75, t1 + 1.25); return mix3(u.home, c.spot(BW / 2 * (1 - w), 1.0, .3), k); };
    // Read a book (book 0, and book 2 for the pond story): take it out, open it, read two pages, close it, and put it back.
    const read = (key, i) => K.act(key, { at: [SL[i], ZK], look: [SL[i], 0], dur: 8, cam: .55, dist: 3.4, low: -.35, fwd: -.2, still: true, move: turnTo(SL[i], 1.05, 5.5), run(c) {
      const t = c.t, o = B[i], open = hold(t, 1.25, 1.85, 5.2, 5.7), at = grab(c, o, .5, 5.5, open), yaw = c.p.h - PI;
      set(o, at); o.rotation.set(-.75 * open, yaw, 0); pose(o, open, seg(t, 2.9, 3.5) + seg(t, 4.1, 4.7));
      c.lean(.12 * hold(t, 0, .4, .9, 1.2) + .12 * hold(t, 6.2, 6.5, 7.2, 7.6)); shuffle(c, hold(t, 1.05, 1.15, 1.65, 1.75) + hold(t, 5.5, 5.6, 6.1, 6.2));
      c.head(.3 * open, .16 * open * Math.sin(t * 2.2));
      const cy = Math.cos(yaw), sy = Math.sin(yaw), rim = (x, y, z) => [at[0] + x * cy + z * sy, at[1] + y, at[2] - x * sy + z * cy], flip = Math.max(hold(t, 2.8, 2.95, 3.45, 3.6), hold(t, 4, 4.15, 4.65, 4.8)), fa = PI * .93 * (t < 3.8 ? seg(t, 2.9, 3.5) : seg(t, 4.1, 4.7));
      const right = mix3(mix3(rim(BW - .03, 0, .04), rim(BW * .95, -.1, .12), open), rim(BW * .8 * Math.cos(fa), .06, BW * .8 * Math.sin(fa) + .05), flip);
      c.hand(0, right, hold(t, 0, .45, 7.3, 7.8)); c.hand(1, rim(-BW * .95, -.1, .12), hold(t, 1.2, 1.7, 5.3, 5.8));
    } });
    read('in_library:0', 0); read('in_library:2', 2);
    // Find the book about bats: a finger goes along the books, takes the right one, and the kid shows it.
    K.act('in_library:1', { at: [SL[1] - .8, ZK], look: [SL[1] - .8, 0], dur: 6.2, cam: .55, dist: 3.4, low: -.35, fwd: -.2,
      move: t => { const m = turnTo(SL[1], 2.25, 4.2)(t); m[0] = SL[1] - .8 * (1 - seg(t, .3, 1.5)); return m; }, run(c) {
        const t = c.t, o = B[1], u = o.userData, k = hold(t, 1.9, 2.4, 4.95, 5.45), up = hold(t, 2.9, 3.3, 3.9, 4.2), tn = seg(t, 2.25, 2.95) - seg(t, 4.2, 4.9), at = mix3(u.home, c.spot(BW / 2 * (1 - 2 * tn), 1.0 + .22 * up, .3), k);
        set(o, at); shuffle(c, hold(t, .3, .4, 1.4, 1.5)); c.lean(.12 * hold(t, 0, .3, 1.9, 2.2) + .12 * hold(t, 4.9, 5.1, 5.5, 5.9)); c.down(-.05 * up * Math.abs(Math.sin(t * 9)));
        if (u.wings) u.wings.forEach(m => { m.scale.y = .1 * (1 + .5 * up * Math.sin(t * 16)); });
        const run = t < 1.6 ? c.spot(-.24, 1.16 + .03 * Math.abs(Math.sin(t * 10.5)), ZK - ZF - .02) : null;
        if (run) c.hand(0, run, seg(t, 0, .3)); else c.hand(0, add(at, [mix(BW - .03, .03, tn), -.04, .04 - .08 * tn]), 1 - seg(t, 5.5, 6));
        c.hand(1, add(at, [mix(.03, BW - .03, tn), -.04, .04 - .08 * tn]), hold(t, 2.5, 2.9, 4.2, 4.6));
      } });
    // Whisper: a finger on the lips
    K.act('in_library:3', { at: [9.5, 3.9], look: [9.5, 22], dur: 3.4, dist: 3, low: -.2, run(c) {
      const t = c.t, w = hold(t, .7, 1.1, 2.7, 3.1), m = c.mouthAt(); c.lean(.1 * w); c.head(0, .3 * Math.sin((t - .7) * 3) * w); c.hand(0, add(m, [-.02, -.06, .08]), w); c.mouth(t > 1.3 && t < 2.5);
    } });
  }

  // ---------- 4. the gym (front right): a ball and a hoop, jumping jacks, and a mat ----------
  { const HX = 14.38, HY = 2.62, GZ = 16.5, KX = 12.1;
    K.box(9.6, 0, 16.5, 10.2, .02, 9.6, 0xd9a55a); K.box(9.6, .02, 16.5, .12, .01, 9.6, WHITE); K.hoop(14.85, 16.5, -1); K.sign('Gym', 9.6, 3, 12, .6); K.spot('in_gym', 11.6, 16.5, 3.3);
    hoopShot(K, 'in_gym:0', [KX, GZ], [HX, HY, GZ], { cam: -.95, dist: 6.2, pitch: .2, low: .1, fwd: 1.3 });
    // Jumping jacks
    K.act('in_gym:1', { at: [9, 15.2], look: [9, 0], dur: 3.6, dist: 4, low: -.2, still: true, run(c) { c.anim(14, hold(c.t, .1, .45, 3.1, 3.5)); } });
    // A cartwheel along the mat: the hands go down on the mat, and the legs go over
    { const MX = 6, MZ = 20, X0 = MX - 1.0, X1 = MX + 1.0, MT = .12, CY = .92;
      K.box(MX, 0, MZ, 2.9, MT, 1.6, BLUE); for (const s of [-1, 1]) K.box(MX + s * .72, MT, MZ, .04, .004, 1.6, 0x2f6fb0);
      K.act('in_gym:2', { at: [X0, MZ], look: [X0, 0], dur: 3.3, cam: 2.6, dist: 5, low: -.2, fwd: 0, still: true, move: t => [mix(X0, X1, seg(t, .7, 2.2)), MZ, .02 + MT * hold(t, 0, .25, 2.9, 3.2), PI], run(c) {
        const t = c.t, u = c.u, w = hold(t, .25, .7, 2.2, 2.6), k = clamp((t - .7) / 1.5), a = -2 * PI * (k * k * (3 - 2 * k));
        u.arms[0].rotation.z += -2.75 * w; u.arms[1].rotation.z += 2.75 * w; u.legs[0].rotation.z += -.55 * w * Math.sin(k * PI); u.legs[1].rotation.z += .55 * w * Math.sin(k * PI);
        u.inner.rotation.z += a; u.inner.position.x += -CY * Math.sin(a); u.inner.position.y += CY * (1 - Math.cos(a));
        c.anim(7, hold(t, 2.6, 2.8, 3, 3.25)); c.sfx(2.2, 'plop', .3);
      } }); }
  }

  // ---------- 5. the cafeteria (front left): six lunches on the counter ----------
  { const CX = -14.15, EDGE = -13.7, ZC = 16.5, TOP = .72, XK = EDGE + .36, at6 = i => [EDGE - .13 - Math.floor(i / 3) * .17, TOP + .012, ZC + (i % 3 - 1) * .25];
    K.block(CX, ZC, .9, TOP, 5, STEEL); box(0xffc93c, EDGE - .22, TOP + .004, ZC, [.42, .008, .86]); for (const s of [-1, 1]) for (let i = 0; i < 2; i++) box(PROD[i + (s > 0 ? 2 : 5)], CX, TOP + .04, ZC + s * (1.2 + i * .8), [.6, .08, .6]);
    K.sign('Lunch', -14.1, 2.5, ZC, .6); K.spots.push({ k: 'lunch', x: -12.6, z: ZC, r: 2 });
    const S = P.lunch = [0, 1, 2, 3, 4, 5].map(i => { const q = at6(i), o = K.group(...q); cyl(WHITE, q[0], q[1] - .006, q[2], [.16, .008, .16]);
      if (i === 0) { const m = cyl(TAN, 0, .05, 0, [.13, .035, .13], o); m.rotation.x = PI / 2; ball(GREEN, 0, .1, 0, [.1, .03, .03], o); ball(RED, .02, .105, 0, [.03, .03, .03], o); }
      else if (i === 1) { cyl(0x7fb2e0, 0, .025, 0, [.13, .05, .13], o); K.part('dome', 0xffc93c, 0, .05, 0, [.12, .09, .12], o); }
      else if (i === 2) { const m = K.part('wedge', TAN, 0, .012, -.06, [.24, .024, .24], o); m.rotation.y = -PI / 8; const n = K.part('wedge', 0xffc93c, 0, .012, -.055, [.2, .03, .2], o); n.rotation.y = -PI / 8; }
      else if (i === 3) { box(TAN, 0, .012, 0, [.11, .022, .11], o); box(0xf2a7a0, 0, .03, 0, [.115, .012, .115], o); box(GREEN, 0, .041, 0, [.12, .008, .12], o); box(TAN, 0, .056, 0, [.11, .022, .11], o); }
      else if (i === 4) { const m = cyl(TAN, 0, .035, 0, [.065, .15, .065], o); m.rotation.x = PI / 2; for (const s of [-1, 1]) ball(0xe0bb78, 0, .035, s * .072, [.06, .06, .02], o); }
      else { cyl(0xdfeef2, 0, .04, 0, [.09, .08, .09], o); ball(RED, -.02, .085, 0, [.04, .04, .04], o); ball(0xff8a3c, .02, .085, .012, [.04, .04, .04], o); ball(GREEN, 0, .088, -.022, [.035, .035, .035], o); }
      return K.live(o); });
    // Pick a lunch: the hand that is nearer takes it, and the kid eats it
    K.act('lunch', { at: [XK, ZC], look: [-15, ZC], dur: 2.7, cam: -1.5, dist: 3.4, pick: () => Math.floor(Math.random() * 6), run(c) {
      const t = c.t, v = c.v % 6, o = S[v], home = at6(v), i = v % 3 === 2 ? 1 : 0; if (c.prev < 0 && t < .5) S.forEach((m, j) => { set(m, at6(j)); m.scale.setScalar(1); });
      c.lean(.22 * hold(t, 0, .35, .5, .8));
      if (t < .45) c.hand(i, add(home, [.04, .06, 0]), seg(t, 0, .42)); else eat(c, o, add(home, [0, .03, 0]), .45, i);
    } });
    for (const z of [14.2, 18.8]) { K.table(-7.6, z, 4.6, 1); for (let i = 0; i < 3; i++) { K.chair(-9.1 + i * 1.5, z - 1.05, 0, GREEN); K.chair(-9.1 + i * 1.5, z + 1.05, PI, GREEN); } }
  }

  K.hello = () => 'Draw on the whiteboard, play the xylophone, read a book or shoot a basket!';
  const rest0 = K.rest; K.rest = () => { rest0(); for (const f of resets) f(); }; K.rest();
}
