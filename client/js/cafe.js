// The restaurant: one long counter with an ice cream machine, an order window and a pizza table with an oven, and a jukebox.
// There are few things in the room, and each one can be used: the kid walks to it, the hands touch it, and it moves.
//
// Parents: x runs left to right (0 is the middle), z from the back wall (0) to the door. The counter top is at TOP.
// A kid's arm is short (43 cm). A thing that the hands touch must be near the front edge of the counter.
// Each activity is K.act(name, { at, look, dur, run }). run(c, P) is called for each picture with the time c.t in seconds.
import { seg, hold, mix, mix3, arc } from './acts.js';

const TOP = .68, EDGE = 1.5, Z0 = EDGE + .36, ZT = EDGE - .22;          // counter top, its front edge, where a kid stands at it, and the line of the things that the hands touch          // counter top, its front edge, and where a kid stands at it
const STEEL = 0xb9bec6, DARK = 0x33373f, WHITE = 0xf7f5ef, WOOD = 0xc99a5b, WAFER = 0xd9a55a, CREAM = 0xfff3d6, DOUGH = 0xf3e2b8, SAUCE = 0xc8321f, CHEESE = 0xffd23f, BRICK = 0xb5533c;
const BITS = [0xe2392f, 0x3f8fe0, 0x4fb043, 0xff7ab8, 0xffc93c, 0x8a6fe0];
const TREATS = 7, DRINK = [0, 0, 0, 1, 0, 0, 1];          // the same order as TREATS.treat in game.js; 1: a drink, sipped and put back
const set = (o, p) => { const q = o.parent.userData.room ? null : o.parent.position; if (q) o.position.set(p[0] - q.x, p[1] - q.y, p[2] - q.z); else o.position.set(p[0], p[1], p[2]); };      // put a thing at a point of the room (a thing on a tray is counted from the tray)
const keep = m => { m.userData.full = m.scale.clone(); return m; };          // remember the full size of a part
const size = (o, s) => { s = Math.max(s, 1e-4); if (o.userData.full) o.scale.copy(o.userData.full).multiplyScalar(s); else o.scale.setScalar(s); };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

// Bring a thing to the mouth with hand i (0 right, 1 left) from the point `from`, starting at second t0, and eat it in three bites.
// A drink is sipped three times instead and stays whole. The hand holds the thing from below, in front of the chin.
function eat(c, o, from, t0, i = 0, drink = false, both = false) {
  const s = i ? 1 : -1, t = c.t, k = seg(t, t0, t0 + .5), food = arc(from, c.body(s * .03, 1.25, .45), k, .06), bites = [t0 + .62, t0 + .94, t0 + 1.26], here = c.spot(0, 0, 0), off = (x, y, z) => { const q = c.spot(x, y, z); return [q[0] - here[0], q[1] - here[1], q[2] - here[2]]; };
  const w = drink ? 1 : 1 - seg(t, t0 + 1.4, t0 + 1.8);
  for (const j of both ? [i, 1 - i] : [i]) { const q = j === i ? s : -s; c.hand(j, add(food, mix3(both ? off(q * .17, .02, -.08) : off(q * .01, -.05, -.05), off(q * (both ? .13 : .1), -.14, -.06), k)), w); }
  c.head(.34 * hold(t, t0 + .25, t0 + .5, t0 + 1.3, t0 + 1.6));
  let left = 1, open = false; for (const b of bites) { left -= seg(t, b, b + .06) / 3; if (t > b - .14 && t < b + .04) open = true; c.sfx(b, 'pop', .5); }
  c.mouth(open); set(o, food);
  if (drink) o.rotation.x = .7 * Math.max(...bites.map(b => hold(t, b - .14, b, b + .08, b + .2))); else size(o, Math.max(0, left));
  return food;
}

export function cafe(K) {
  const P = K.P, box = (c, x, y, z, s, p) => K.part('box', c, x, y, z, s, p), cyl = (c, x, y, z, s, p) => K.part('cyl', c, x, y, z, s, p), ball = (c, x, y, z, s, p) => K.part('ball', c, x, y, z, s, p);
  K.shell(0xf1e3c8, 0xf7d9b0);
  for (let i = 0; i < 10; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) K.box(-9 + i * 2, 0, 1 + j * 2, 2, .012, 2, 0xe7cfa6);
  // the counter along the back wall, at the height of a kid's hands
  K.block(-1.5, EDGE / 2 - .03, 16.6, TOP - .06, EDGE - .06, 0x8a4b2a); box(0xfaf6ee, -1.5, TOP - .03, EDGE / 2, [16.7, .06, EDGE + .04]); box(0xf0a030, -1.5, .48, EDGE - .055, [16.6, .1, .02]); box(0x6b3a20, -1.5, .06, EDGE - .05, [16.6, .12, .03]);

  // ---------- 1. the ice cream machine ----------
  { const x = -7.4, xk = x - .46, holder = [x, TOP + .17, ZT], stack = [x - .42, TOP + .22, ZT + .06], knob = a => [x - .24, TOP + .34 - .26 * Math.sin(a), ZT - .28 + .26 * Math.cos(a)];
    // The body stands at the wall, and the nozzle is on a long arm. A kid stands to the left of the nozzle, so that the head has room.
    box(STEEL, x, TOP + .52, .45, [1, 1.04, .7]); box(0xff7ab8, x, TOP + 1.1, .45, [1.08, .12, .78]); box(0xfff3f8, x, TOP + .86, .805, [.78, .2, .02]);
    for (const [i, c] of [[-1, 0xff7ab8], [0, CREAM], [1, 0x8a4b2a]]) ball(c, x + i * .22, TOP + .86, .82, [.11, .11, .03]);          // three flavour dots on the panel
    box(0x8a8f98, x, TOP + .66, (ZT + .84) / 2, [.1, .1, ZT - .72]); cyl(0x8a8f98, x, TOP + .6, ZT, [.08, .08, .08]);                    // the arm and the nozzle
    box(DARK, x - .24, TOP + .34, (ZT + .5) / 2, [.05, .05, ZT - 1.06]);                                                                // the lever's support
    box(DARK, x, TOP + .012, ZT, [.3, .024, .3]); cyl(WHITE, x, TOP + .04, ZT, [.12, .06, .12]); K.part('ring', WHITE, x, TOP + .13, ZT, [.12, .12, .12]).rotation.x = Math.PI / 2;      // the drip tray and the cone holder on it
    P.lever = K.group(x - .24, TOP + .34, ZT - .28); box(DARK, 0, 0, .13, [.03, .03, .26], P.lever); ball(0xe2392f, 0, 0, .26, [.085, .085, .085], P.lever); P.lever.rotation.x = -.6; K.live(P.lever);
    cyl(WHITE, stack[0], TOP + .03, stack[2], [.16, .06, .16]); for (let i = 0; i < 2; i++) K.part('cone', WAFER, stack[0], TOP + .12 + i * .05, stack[2], [.13, .23, .13]).rotation.x = Math.PI;                  // a stack of cones, points down
    const cone = P.cone = K.group(...stack), PINK = 0xff9ec4; K.part('cone', WAFER, 0, 0, 0, [.13, .23, .13], cone).rotation.x = Math.PI;
    P.swirl = [[.13, .165, .09], [.195, .13, .085], [.255, .095, .08]].map(([y, d, h]) => ball(PINK, 0, y, 0, [d, h, d], cone)); P.swirl.push(K.part('cone', PINK, 0, .32, 0, [.065, .08, .065], cone));
    P.dots = [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i * 2.4, lv = i % 3, r = [.076, .06, .042][lv]; const m = box(BITS[(i + 1) % 6], Math.cos(a) * r, [.15, .215, .27][lv], Math.sin(a) * r, [.02, .02, .045], cone); m.rotation.set(i, a, 1); m.userData.at = m.position.clone(); m.userData.full = m.scale.clone(); return m; });
    const full = P.swirl.map(m => m.scale.clone()); for (const m of [...P.swirl, ...P.dots]) { m.scale.setScalar(1e-4); K.live(m); } K.live(cone);
    const home = [xk - .3, TOP + .07, ZT + .06]; P.shaker = K.group(...home); cyl(0xfff8e0, 0, 0, 0, [.075, .13, .075], P.shaker); for (let i = 0; i < 6; i++) box(BITS[i], Math.cos(i) * .03, -.04 + i * .012, Math.sin(i) * .03, [.016, .016, .016], P.shaker); K.part('dome', 0xe2392f, 0, .065, 0, [.08, .07, .08], P.shaker); K.live(P.shaker);
    K.sign('Ice cream', x, 2.75, .5, .6); K.spot('in_icecream', xk, Z0 + .5, 1.6);
    const swirled = () => { set(cone, holder); size(cone, 1); P.swirl.forEach((m, i) => m.scale.copy(full[i])); };
    // Swirl a cone: the right hand puts a cone in the holder and pulls the lever, and the ice cream comes out in four turns.
    K.act('in_icecream:0', { at: [xk, Z0 - .05], look: [xk, 0], dur: 3.6, cam: -2.25, run(c) {
      const t = c.t, pull = hold(t, 1.25, 1.45, 2.6, 2.8), a = mix(-.6, .5, pull);
      c.lean(.22 * hold(t, 0, .3, 3.1, 3.6)); c.turn(-.7 * hold(t, 0, .3, 3.1, 3.6)); c.head(.3 * hold(t, .1, .5, 3, 3.5), -.5 * hold(t, .1, .5, 3, 3.5));
      const at = arc(stack, holder, seg(t, .42, .9), .12); set(cone, at); size(cone, seg(t, 0, .25)); for (const m of P.dots) m.scale.setScalar(1e-4);
      c.hand(0, add(at, [-.02, -.02, .05]), hold(t, 0, .42, .9, 1.2)); c.hand(0, add(knob(a), [-.01, 0, .05]), hold(t, .95, 1.22, 2.82, 3.2)); P.lever.rotation.x = a;
      P.swirl.forEach((m, i) => { const g = seg(t, 1.45 + i * .29, 1.8 + i * .29); m.scale.copy(full[i]).multiplyScalar(Math.max(g, 1e-4)); m.rotation.y = (1 - g) * 5; });
      c.sfx(1.4, 'blip', .6); c.sfx(2.7, 'pop', .6);
    } });
    // Add sprinkles: the right hand holds the cone, the left hand shakes the shaker over it, the sprinkles fall one by one, and the kid eats the cone.
    K.act('in_icecream:1', { at: [xk, Z0 - .05], look: [xk, 0], dur: 4.8, cam: -2.25, run(c) {
      const t = c.t, near = c.spot(-.14, .86, .42), at = arc(holder, near, seg(t, .42, .9), .05), k = hold(t, .65, 1.1, 2.1, 2.6), shake = t > 1.1 && t < 2.1 ? Math.sin(t * 34) * .018 : 0;
      if (c.prev < 0 && t < 2.4) swirled();
      c.lean(.22 * hold(t, 0, .3, .5, .9)); c.turn(-.7 * hold(t, 0, .3, .5, .9)); c.lean(.12 * hold(t, .9, 1.1, 2.3, 2.6)); if (t < 2.7) c.head(.32 * hold(t, .1, .5, 2.3, 2.7));
      const sh = add(arc(home, add(near, [-.1, .42, 0]), k, .1), [0, shake, 0]); set(P.shaker, sh); P.shaker.rotation.z = -2.2 * k;
      c.hand(1, add(sh, [-.05 + .02 * k, -.01 + .03 * k, .04]), hold(t, .25, .65, 2.6, 2.95));
      P.dots.forEach((m, i) => { const g = seg(t, 1.18 + i * .11, 1.34 + i * .11), from = [-.06, .38, 0], to = m.userData.at; m.position.set(mix(from[0], to.x, g), mix(from[1], to.y, g * g), mix(from[2], to.z, g)); if (t >= 2.6 || g > 0) m.scale.copy(m.userData.full); else m.scale.setScalar(1e-4); c.sfx(1.18 + i * .11, 'step', .5); });
      if (t < 2.65) { set(cone, at); c.hand(0, add(at, [.02, -.03, .05]), seg(t, 0, .42)); } else eat(c, cone, near, 2.65, 0);
    } });
  }

  // ---------- 2. the order window: ring the bell, and a treat comes out on a tray ----------
  { const x = -3.2, bell = [x + .3, TOP, ZT + .02], inside = [x, TOP + .018, .3], out = [x, TOP + .018, ZT - .02];
    box(0x1c1f26, x, TOP + .3, .26, [.9, .6, .52]); for (const s of [-1, 1]) box(WHITE, x + s * .5, TOP + .65, .54, [.1, 1.3, .1]); box(0x2f3b46, x, TOP + .97, .575, [1.1, .66, .05]); box(0xf0a030, x, TOP + .63, .6, [1.1, .06, .04]);
    for (let i = 0; i < 6; i++) { box(BITS[i], x - .36 + (i % 3) * .36, TOP + 1.1 - Math.floor(i / 3) * .28, .605, [.16, .16, .012]); box(WHITE, x - .36 + (i % 3) * .36, TOP + .99 - Math.floor(i / 3) * .28, .605, [.2, .025, .012]); }          // the menu board: six coloured pictures, no words
    P.shutter = K.group(x, TOP + .3, .535); for (let i = 0; i < 5; i++) box(i % 2 ? 0xa7adb6 : STEEL, 0, -.24 + i * .12, 0, [.9, .12, .03], P.shutter); box(DARK, 0, -.24, .025, [.2, .03, .02], P.shutter); K.live(P.shutter);
    cyl(DARK, bell[0], TOP + .012, bell[2], [.17, .024, .17]); K.part('dome', 0xd9b24a, bell[0], TOP + .024, bell[2], [.15, .14, .15]); P.bell = K.live(cyl(DARK, bell[0], TOP + .105, bell[2], [.035, .03, .035]));
    const tray = P.tray = K.group(...inside); box(0xd8342c, 0, 0, 0, [.46, .03, .32], tray); box(0xb82a22, 0, .02, 0, [.4, .012, .26], tray); K.live(tray);
    // the seven treats, each with its own shape. They stand on the tray, and the hand takes them from below.
    const T = P.treats = [], g = () => { const o = K.group(0, .09, 0, tray); T.push(o); return o; };
    { const o = g(); K.part('cone', WAFER, 0, -.02, 0, [.09, .15, .09], o).rotation.x = Math.PI; ball(0xff9ec4, 0, .08, 0, [.115, .11, .115], o); ball(0xe2392f, .01, .145, 0, [.035, .035, .035], o); }             // ice cream cone
    { const o = g(); for (const s of [-1, 1]) { const h = cyl(0xf2c14e, 0, 0, s * .028, [.19, .012, .19], o); h.rotation.x = Math.PI / 2 + s * .28; } ball(0x4fb043, 0, .035, 0, [.16, .06, .05], o); ball(0xe2392f, -.04, .06, 0, [.04, .035, .04], o); ball(0xffc93c, .03, .062, 0, [.05, .03, .04], o); }      // taco
    { const o = g(); box(0xe2392f, 0, -.02, 0, [.1, .11, .05], o); box(WHITE, 0, -.02, .026, [.05, .04, .004], o); for (let i = 0; i < 6; i++) { const f = box(0xffd45a, -.035 + i * .014, .06 + (i % 3) * .012, (i % 2 ? .01 : -.01), [.013, .1, .013], o); f.rotation.z = (i - 2.5) * .09; } }      // fries
    { const o = g(); cyl(0xffe66b, 0, 0, 0, [.085, .14, .085], o); cyl(WHITE, 0, .074, 0, [.094, .012, .094], o); const s = cyl(0x4fb043, .015, .12, 0, [.012, .12, .012], o); s.rotation.z = -.2; ball(0xffd23f, 0, .0, .04, [.04, .04, .012], o); }      // lemonade
    { const o = g(); const k = cyl(0xc98a4b, 0, 0, 0, [.15, .022, .15], o); k.rotation.x = Math.PI / 2; for (let i = 0; i < 6; i++) ball(0x4a2c17, Math.cos(i * 1.1) * (.02 + (i % 2) * .028), Math.sin(i * 1.1) * (.02 + (i % 2) * .028), .012, [.024, .024, .012], o); }      // cookie
    { const o = g(); for (const [c, y, r, h] of [[0xe0a860, 0, .34, .02], [SAUCE, .012, .3, .008], [CHEESE, .018, .28, .008]]) K.part('wedge', c, 0, y, -.08, [r, h, r], o); box(0xe0a860, .06, .006, .078, [.15, .032, .03], o).rotation.y = -.39; for (const [px, pz] of [[.03, .02], [.06, -.02]]) cyl(0xb02a1c, px, .026, pz, [.035, .006, .035], o); o.rotation.y = -Math.PI / 8; }      // slice of pizza
    { const o = g(); cyl(WHITE, 0, 0, 0, [.1, .11, .1], o); box(0xe2392f, 0, 0, 0, [.104, .03, .104], o); K.part('ring', WHITE, .06, 0, 0, [.06, .06, .06], o); cyl(0x6b3a20, 0, .052, 0, [.085, .01, .085], o); box(WHITE, .01, .062, .01, [.03, .02, .03], o); box(WHITE, -.02, .06, -.012, [.028, .02, .028], o); }      // hot cocoa
    for (const o of T) K.live(o);
    K.sign('Order here', x, 2.75, .5, .6); K.spots.push({ k: 'treat', x, z: Z0 + .5, r: 1.6 });
    K.act('treat', { at: [x, Z0], look: [x, 0], dur: 4.7, pick: () => Math.floor(Math.random() * TREATS), run(c) {
      const t = c.t, o = T[c.v % TREATS], drink = DRINK[c.v % TREATS], press = hold(t, .4, .47, .5, .6), back = drink ? seg(t, 3.25, 3.65) : 0;
      if (c.prev < 0 && t < 1) T.forEach((q, i) => { q.visible = q === o; q.position.set(0, .09, 0); q.scale.setScalar(1); q.rotation.x = 0; });
      c.lean(.2 * hold(t, 0, .4, 4, 4.5)); if (t < 1.9) c.head(.22 * hold(t, .1, .5, 1.6, 1.9));
      P.bell.position.y = TOP + .105 - .018 * press; c.hand(0, [bell[0], TOP + .15 - .018 * press, bell[2] + .02], hold(t, 0, .4, .6, 1)); c.sfx(.45, 'bell');
      P.shutter.position.y = TOP + .3 + .6 * hold(t, .6, 1.1, 4.15, 4.65);
      const tr = mix3(inside, out, hold(t, 1, 1.7, 3.75, 4.25)); tray.position.set(...tr); c.sfx(1.68, 'plop', .4);
      const on = add(tr, [0, .09, 0]);
      if (t >= 1.6 && t < 2.05) c.hand(0, add(on, [.02, -.03, .06]), seg(t, 1.6, 2));
      if (t >= 2.05) { if (back < 1) { const at = eat(c, o, add(out, [0, .09, 0]), 2.05, 0, drink); if (back > 0) { set(o, mix3(at, on, back)); c.hand(0, add(mix3(at, on, back), [.02, -.03, .06]), 1); } } else { o.position.set(0, .09, 0); c.hand(0, add(on, [.02, -.03, .06]), 1 - seg(t, 3.65, 3.95)); } }
    } });
  }

  // ---------- 3. the pizza table: dough, sauce, cheese, and the oven ----------
  { const tubX = 2.05, cheeseX = 2.5, pinX = 2.9, bx = 3.3, potX = 3.75, peelX = 4.25, ovX = 5.75, bz = ZT - .02, board = [bx, TOP + .03, bz], ZP = 2.25, floor = [ovX, TOP + .03, .95];
    cyl(WOOD, bx, TOP + .015, bz, [.54, .03, .54]); cyl(0xfaf3e0, bx, TOP + .031, bz, [.47, .004, .47]);                                 // the floured board
    cyl(STEEL, tubX, TOP + .08, ZT, [.34, .16, .34]); for (const [dx, dz] of [[-.07, -.04], [.07, -.04], [0, .08]]) ball(DOUGH, tubX + dx, TOP + .14, ZT + dz, [.16, .14, .16]);      // the tub of dough
    K.part('dome', WHITE, cheeseX, TOP + .13, ZT, [.3, .26, .3]).rotation.x = Math.PI; K.part('dome', CHEESE, cheeseX, TOP + .1, ZT, [.26, .16, .26]);                                   // the bowl of cheese
    cyl(0xd8342c, potX, TOP + .1, ZT, [.3, .2, .3]); cyl(0x9c2416, potX, TOP + .185, ZT, [.27, .03, .27]); for (const s of [-1, 1]) box(DARK, potX + s * .17, TOP + .16, ZT, [.06, .025, .08]);            // the pot of sauce
    const pizza = P.pizza = K.group(tubX, TOP + .09, ZT);
    P.dough = keep(ball(DOUGH, 0, 0, 0, [.12, .12, .12], pizza)); P.crust = keep(ball(DOUGH, 0, .02, 0, [.42, .05, .42], pizza)); P.sauce = keep(cyl(SAUCE, 0, .043, 0, [.34, .008, .34], pizza)); P.melt = keep(cyl(0xffc233, 0, .049, 0, [.31, .008, .31], pizza));
    P.spots = [0, 1, 2, 3, 4].map(i => keep(cyl(0xe8892a, Math.cos(i * 1.3) * .08, .054, Math.sin(i * 1.3) * .08, [.05, .004, .05], pizza)));
    P.shreds = Array.from({ length: 14 }, (_, i) => { const a = i * 2.39, r = .03 + (i % 5) * .026, m = keep(box(i % 3 ? CHEESE : 0xffe27a, Math.cos(a) * r, .052, Math.sin(a) * r, [.055, .012, .016], pizza)); m.rotation.y = i * 1.7; m.userData.at = m.position.clone(); return m; });
    K.live(pizza); P.pinch = K.live(keep(ball(CHEESE, cheeseX, TOP + .16, ZT, [.09, .07, .09])));
    const pin = P.pin = K.group(pinX, TOP + .045, ZT); P.roller = cyl(0xd9a55a, 0, 0, 0, [.085, .3, .085], pin); P.roller.rotation.x = Math.PI / 2; for (const s of [-1, 1]) { const h = cyl(0x8a5a3a, 0, 0, s * .2, [.04, .12, .04], pin); h.rotation.x = Math.PI / 2; } K.live(pin);
    const ladle = P.ladle = K.group(potX, TOP + .12, ZT); K.part('dome', STEEL, 0, 0, 0, [.11, .1, .11], ladle).rotation.x = Math.PI; P.scoop = K.live(keep(cyl(SAUCE, 0, -.005, 0, [.095, .012, .095], ladle))); { const h = box(STEEL, 0, .1, .125, [.022, .32, .022], ladle); h.rotation.x = .9; } K.live(ladle);
    const peel = P.peel = K.group(peelX, TOP + .012, ZT); cyl(0xe0b67a, 0, 0, 0, [.5, .016, .5], peel); box(0xe0b67a, 0, 0, .52, [.05, .02, .6], peel); peel.rotation.y = Math.PI / 2; K.live(peel);          // the peel lies along the counter, its handle to the right
    // the oven: a brick dome on the counter with a door that slides up, and a short chimney
    K.part('dome', BRICK, ovX, TOP, .72, [1.3, 1.36, 1.3]); box(0xc9694f, ovX, TOP + .3, 1.3, [.9, .6, .1]); box(0x9a4332, ovX, TOP + .63, 1.3, [1, .08, .14]); box(0x1c1410, ovX, TOP + .15, 1.345, [.62, .3, .02]); box(0xff9a2e, ovX, TOP + .03, 1.35, [.5, .03, .02]); for (const s of [-1, 1]) box(0x9a4332, ovX + s * .37, TOP + .35, 1.36, [.05, .7, .03]);
    cyl(0x9a4332, ovX, TOP + .78, .6, [.22, .34, .22]); cyl(DARK, ovX, TOP + .96, .6, [.26, .04, .26]);
    P.door = K.group(ovX, TOP + .52, 1.37); box(0x5b6470, 0, 0, 0, [.68, .34, .03], P.door); box(DARK, 0, -.08, .03, [.24, .03, .03], P.door); for (const y of [.04, .1]) box(0x2a2e35, 0, y, .017, [.4, .02, .004], P.door); K.live(P.door);
    P.puffs = [0, 1, 2].map(() => K.live(ball(0xf4f1ea, ovX, TOP + 1, .6, [.001, .001, .001])));
     K.sign('Make a pizza', bx + .4, 2.75, .5, .6); K.spot('in_pizza', bx + .3, Z0 + .5, 2.3);
    // how the pizza looks after each step. An activity that starts in the wrong state puts the earlier steps in place first.
    const hide = m => m.scale.setScalar(1e-4), show = m => m.scale.copy(m.userData.full);
    const look = n => { (n >= 1 ? hide : show)(P.dough); P.dough.position.y = 0; (n >= 1 ? show : hide)(P.crust); P.crust.position.y = .02; (n >= 2 ? show : hide)(P.sauce); for (const m of P.shreds) { (n === 3 ? show : hide)(m); m.position.copy(m.userData.at); } (n >= 4 ? show : hide)(P.melt); for (const m of P.spots) (n >= 4 ? show : hide)(m); P.crust.material = K.paint(n >= 4 ? 0xd99a4a : DOUGH); size(pizza, 1); pizza.rotation.x = 0; set(pizza, n >= 1 ? board : [tubX, TOP + .09, ZT]); P.state = n; };
    look(0); const rest0 = K.rest; K.rest = () => { rest0(); look(0); };
    const need = (c, n) => { if (c.prev < 0 && c.t < .5 && P.state !== n) look(n); };

    // Roll the dough: take a ball from the tub, carry it to the board, and roll it flat with the pin, three times there and back.
    K.act('in_pizza:0', { at: [tubX + .25, Z0], look: [tubX + .25, 0], dur: 4.5, cam: -2.25, move: t => [mix(tubX + .25, bx, seg(t, .55, 1.15)), Z0], run(c) {
      const t = c.t, inTub = [tubX, TOP + .09, ZT], up = [tubX, TOP + .3, ZT + .04], k = seg(t, 1.95, 3.45), flat = seg(t, 2, 3.4);
      if (c.prev < 0) look(0);
      c.lean(.26 * hold(t, 0, .35, 4, 4.5) - .12 * hold(t, .5, .7, 1, 1.2) + .1 * hold(t, 1.8, 2, 3.5, 3.8)); c.head(.3 * hold(t, .1, .5, 3.9, 4.4));
      // the ball
      const carry = c.spot(.2, TOP + .3, .5), at = t < .5 ? mix3(inTub, up, seg(t, .28, .5)) : t < 1.15 ? mix3(up, carry, seg(t, .5, .7)) : arc(carry, add(board, [0, .1, 0]), seg(t, 1.15, 1.5), .05);
      set(pizza, t < 1.5 ? at : board); P.dough.scale.setScalar(mix(.12, .2, seg(t, .28, .5)) * (flat > 0 ? 1e-4 / .2 : 1)); P.dough.position.y = t < 1.5 ? 0 : .1;
      if (flat > 0) { const d = mix(.2, .42, flat), h = mix(.2, .05, flat); P.crust.scale.set(d, h, d); P.crust.position.y = h / 2 - .005; } else hide(P.crust);
      c.hand(1, add(at, [-.02, -.07, .04]), hold(t, 0, .3, 1.5, 1.75));
      // the pin: from its place, over the dough, there and back, and to its place again
      const lift = hold(t, 1.75, 2, 3.5, 3.95), roll = Math.sin(k * Math.PI * 6) * .08 * hold(t, 1.95, 2.1, 3.3, 3.45), top = TOP + .03 + mix(.2, .05, flat) + .04;
      const pc = [mix(pinX, bx, lift), mix(TOP + .045, top, lift) + .08 * Math.sin(lift * Math.PI), mix(ZT, bz + roll, lift)], ry = -Math.PI / 2 * lift;
      pin.position.set(...pc); pin.rotation.y = ry; P.roller.rotation.y = roll * 24;
      const grip = s => [pc[0] + Math.sin(ry) * s * .2, pc[1] + .01, pc[2] + Math.cos(ry) * s * .2];
      c.hand(1, grip(1), hold(t, 1.5, 1.78, 3.95, 4.3)); c.hand(0, grip(-1), hold(t, 1.8, 2, 3.5, 3.8));
      for (let i = 0; i < 6; i++) c.sfx(2.05 + i * .25, 'step', .5);
      if (t >= c.dur) P.state = 1;
    } });
    // Spread the sauce: a full ladle from the pot, poured in the middle and spread in a spiral to the edge.
    K.act('in_pizza:1', { at: [potX - .22, Z0], look: [potX - .22, 0], dur: 3.7, move: t => [mix(potX - .22, bx - .08, hold(t, .8, 1.25, 2.65, 3.1)), Z0], run(c) {
      const t = c.t, inPot = [potX, TOP + .12, ZT], up = [potX, TOP + .36, ZT + .03], over = hold(t, .8, 1.3, 2.65, 3.15), tip = hold(t, 1.3, 1.5, 2.45, 2.65), k = seg(t, 1.5, 2.45), a = k * Math.PI * 4;
      need(c, 1);
      c.lean(.26 * hold(t, 0, .35, 3.2, 3.7)); c.head(.3 * hold(t, .1, .5, 3.1, 3.6)); c.turn(.25 * over);
      const lift = hold(t, .42, .8, 3.1, 3.45), cup = add(mix3(mix3(inPot, up, lift), [bx, TOP + .26, bz], over), [Math.cos(a) * .09 * k * tip, 0, Math.sin(a) * .09 * k * tip]);
      ladle.position.set(...cup); ladle.rotation.x = -.75 * tip; const rx = .9 + ladle.rotation.x, grip = add(cup, [0, .3 * Math.cos(rx), .3 * Math.sin(rx)]);
      c.hand(0, grip, hold(t, 0, .4, 3.4, 3.7));
      size(P.scoop, 1 - k); const d = .34 * k; P.sauce.scale.set(Math.max(d, 1e-4), .008, Math.max(d, 1e-4));
      c.sfx(.75, 'plop', .5); c.sfx(1.5, 'splash', .3);
      if (t >= c.dur) P.state = 2;
    } });
    // Sprinkle the cheese: a handful from the bowl, and the shreds fall on the sauce one by one.
    K.act('in_pizza:2', { at: [cheeseX + .2, Z0], look: [cheeseX + .2, 0], dur: 3.4, cam: -2.25, move: t => [mix(cheeseX + .2, bx + .2, seg(t, .55, 1.1)), Z0], run(c) {
      const t = c.t, bowl = [cheeseX, TOP + .2, ZT], k = seg(t, 1.15, 2.55), a = k * Math.PI * 3;
      need(c, 2);
      c.lean(.26 * hold(t, 0, .35, 2.9, 3.4)); c.head(.3 * hold(t, .1, .5, 2.8, 3.3));
      const overP = [bx + Math.cos(a) * .09, TOP + .34 + Math.sin(t * 30) * .012 * hold(t, 1.15, 1.25, 2.45, 2.55), bz + Math.sin(a) * .09];
      const h = t < .55 ? bowl : t < 1.15 ? arc(bowl, overP, seg(t, .55, 1.15), .08) : overP;
      c.hand(1, add(h, [0, .04, .03]), hold(t, 0, .4, 2.6, 3)); P.pinch.position.set(h[0], h[1] - .03, h[2]); size(P.pinch, Math.min(seg(t, .3, .5), 1 - k));
      P.shreds.forEach((m, i) => { const s = 1.2 + i * .095, g = seg(t, s, s + .2), to = m.userData.at; if (t < s) hide(m); else { show(m); m.position.set(mix(overP[0] - board[0], to.x, g), mix(.3, to.y, g * g), mix(overP[2] - board[2], to.z, g)); } if (i % 3 === 0) c.sfx(s + .2, 'step', .4); });
      if (t >= c.dur) P.state = 3;
    } });
    // Bake your pizza: with the peel under the pizza, into the oven, the door comes down, smoke goes up, and out it comes. Then the kid eats it.
    // The times: 0 take the peel, 1.5 under the pizza, 2.3 to the oven, 3.4 in, 4.3 door, 5 baked, 5.7 door, 6 out, 6.9 back, 7.6 peel down, 8.3 eat.
    const px = t => t < 2 ? mix(peelX + .45, bx, seg(t, .85, 1.45)) : t < 6.5 ? mix(bx, ovX, seg(t, 2.3, 3.35)) : t < 7.95 ? mix(ovX, peelX + .45, seg(t, 6.9, 7.55)) : mix(peelX + .45, peelX, seg(t, 7.95, 8.3));
    const pz = t => mix(Z0, ZP, hold(t, .45, .85, 7.55, 7.95)) - .22 * (hold(t, 3.35, 3.8, 3.95, 4.3) + hold(t, 6, 6.4, 6.5, 6.85));
    K.act('in_pizza:3', { at: [peelX + .45, Z0], look: [peelX + .45, 0], dur: 10.3, dist: 4.2, cam: 1.65, pitch: .36, move: t => [px(t), pz(t)], run(c) {
      const t = c.t, restAt = [peelX, TOP + .012, ZT], held = hold(t, .4, .85, 7.55, 7.95), ry = Math.PI / 2 * (1 - held), out = ZP - .95;
      need(c, 3);
      // the peel: held in front of the kid, lower at the board and in the oven, and pushed to the front there
      const y = mix(TOP + .012, TOP + .3, held) - .25 * (hold(t, 1.45, 1.7, 1.95, 2.15) + hold(t, 3.35, 3.7, 4.1, 4.3) + hold(t, 6, 6.3, 6.5, 6.85));
      const z = mix(ZT, out, held) - (out - bz) * hold(t, 1.45, 1.95, 1.95, 2.25) - (out - floor[2]) * (hold(t, 3.35, 3.8, 3.95, 4.3) + hold(t, 6, 6.4, 6.5, 6.85));
      const pp = [mix(peelX, px(t), held), y, z]; peel.position.set(...pp); peel.rotation.y = ry;
      const on = add(pp, [0, .012, 0]);
      if (t < 1.95) set(pizza, board); else if (t < 3.9) set(pizza, on); else if (t < 6.45) set(pizza, floor); else if (t < 8.3) set(pizza, on);
      c.at(5, () => look(4)); if (c.prev < 0 && t > 5) look(4); 
      P.door.position.y = TOP + .52 - .35 * hold(t, 4.3, 4.6, 5.7, 6); c.sfx(4.55, 'kick', .4); c.sfx(5.65, 'bell', .7);
      P.puffs.forEach((m, i) => { const g = (t - 4.6 - i * .33) / 1.1, s = g > 0 && g < 1 ? Math.sin(g * Math.PI) * .2 : 1e-4; m.scale.setScalar(s); m.position.set(ovX + Math.sin(g * 5 + i) * .05, TOP + 1 + Math.max(0, g) * .7, .6); });
      c.lean(.2 * hold(t, 0, .4, .7, .9) + .22 * hold(t, 1.45, 1.75, 2, 2.2) + .1 * hold(t, 3.35, 3.6, 4.1, 4.3) + .1 * hold(t, 6, 6.2, 6.6, 6.85) + .24 * hold(t, 7.55, 7.95, 9.9, 10.3));
      c.head(.25 * hold(t, .1, .5, 8, 8.3));
      const grip = g => [pp[0] + Math.sin(ry) * g, y + .03, z + Math.cos(ry) * g];
      c.hand(0, add(grip(.74), [.03 * held, 0, 0]), hold(t, 0, .4, 7.95, 8.2)); c.hand(1, add(grip(.64), [-.03, 0, 0]), hold(t, .85, 1.1, 7.45, 7.7));
      // on its place again: both hands take the pizza, and it is eaten
      if (t >= 8) { const from = add(restAt, [0, .012, 0]), grab = seg(t, 8, 8.3);
        if (t < 8.3) { c.hand(0, add(from, [.17, .02, .08]), grab); c.hand(1, add(from, [-.17, .02, .08]), grab); }
        else { eat(c, pizza, from, 8.3, 0, false, true); pizza.rotation.x = .9 * seg(t, 8.3, 8.8); } }
      if (t >= c.dur) P.state = 0;
    } });
  }

  // ---------- 4. the jukebox ----------
  { const x = 9.3, z = 10.5, front = x - .38, SONGS = [['mi', 'sol', 'la', 'sol', 'mi', 'do', 're', 'mi'], ['do', 'do', 'sol', 'sol', 'la', 'la', 'sol'], ['sol', 'mi', 'mi', 're', 'do', 're', 'mi', 'sol']];
    K.solid(x, z, .8, 1.2); box(0x7a2f8f, x, .62, z, [.76, 1.24, 1.1]); { const top = cyl(0x7a2f8f, x, 1.24, z, [1.1, .76, 1.1]); top.rotation.z = Math.PI / 2; }
    { const w = cyl(0x1d2a52, front + .02, 1.24, z, [.84, .06, .84]); w.rotation.z = Math.PI / 2; }                                                                    // the round window
    P.disc = K.group(front - .02, 1.24, z); { const d = cyl(0x1b1b1f, 0, 0, 0, [.56, .02, .56], P.disc); d.rotation.z = Math.PI / 2; const l = cyl(0xffc93c, -.012, 0, 0, [.2, .02, .2], P.disc); l.rotation.z = Math.PI / 2; box(WHITE, -.024, .06, 0, [.01, .05, .03], P.disc); } K.live(P.disc);
    box(0xf0c040, front - .06, .86, z, [.2, .05, .9]).rotation.z = -.5;                                                                                                // the sloped panel with three buttons
    P.keys = [-1, 0, 1].map(i => K.live(cyl([0xe2392f, 0x4fb043, 0x3f8fe0][i + 1], front - .1, .915, z + i * .24, [.09, .04, .09])));
    box(0x2a1a33, front - .005, .4, z, [.02, .56, .8]); for (let i = 0; i < 5; i++) box(0x5a3a6a, front - .02, .2 + i * .1, z, [.02, .03, .7]);                       // the speaker
    P.lights = [0, 1, 2, 3, 4, 5, 6].map(i => { const a = (i - 3) * .42, m = K.part('ball', new (P.dough.material.constructor)({ color: BITS[i % 6] }), front - .02, 1.24 + Math.cos(a) * .5, z + Math.sin(a) * .5, [.1, .1, .1]); m.userData.c = BITS[i % 6]; return m; });
    P.notes = [0, 1, 2].map(i => { const n = K.group(x, 1.9, z); ball(DARK, 0, 0, 0, [.09, .07, .07], n); box(DARK, .04, .1, 0, [.016, .2, .016], n); box(DARK, .07, .185, 0, [.07, .03, .016], n); n.scale.setScalar(1e-4); return K.live(n); });
    K.sign('Jukebox', x - .2, 2.75, z, .6); K.spot('in_jukebox', x - 1.2, z, 1.8);
    // the music: the record turns, the lights go round, and notes rise from the top
    const music = (c, from, to, song) => { const t = c.t, on = hold(t, from, from + .5, to - .5, to); P.spin = (P.spin || 0) + on * .22; P.disc.rotation.x = P.spin;
      P.lights.forEach((m, i) => { const beat = .5 + .5 * Math.sin(t * 9 - i * .9); m.material.color.set(m.userData.c).multiplyScalar(mix(.45, mix(.6, 1.5, beat), on)); m.scale.setScalar(.1 * mix(1, mix(.9, 1.3, beat), on)); });
      SONGS[song % 3].forEach((n, i) => c.sfx(from + .1 + i * .19, n));
      P.notes.forEach((n, i) => { const g = ((t - from - i * .45) % 1.35) / 1.35, live = t > from + i * .45 && t < to - .2; n.scale.setScalar(live && g > 0 ? Math.sin(g * Math.PI) * 1.1 : 1e-4); n.position.set(x - .1 + Math.sin(g * 6 + i * 2) * .12, 1.95 + g * .9, z + (i - 1) * .3); n.rotation.z = Math.sin(g * 5 + i) * .3; }); };
    // Play a song: press one of the three buttons.
    K.act('in_jukebox:0', { at: [front - .52, z], look: [x, z], dur: 3.3, cam: 1, low: -.4, pick: () => Math.floor(Math.random() * 3), run(c) {
      const t = c.t, key = P.keys[c.v % 3], press = hold(t, .42, .5, .56, .68), kz = z + (c.v % 3 - 1) * .24;
      c.lean(.22 * hold(t, 0, .35, .7, 1.1)); key.position.y = .915 - .02 * press; c.hand(c.v % 3 ? 0 : 1, [front - .1, .965 - .02 * press, kz], hold(t, 0, .4, .68, 1.05)); c.sfx(.48, 'blip');
      music(c, .6, 3.3, c.v); const sway = hold(t, 1, 1.3, 2.9, 3.2); c.u.head.rotation.z = Math.sin(t * 6) * .16 * sway; c.u.inner.position.y += Math.abs(Math.sin(t * 6)) * .04 * sway;
    } });
    // Dance to the jukebox: the music plays again, and the kid dances in front of it.
    K.act('in_jukebox:1', { at: [front - 1.3, z], look: [x, z], dur: 4.2, dist: 5, cam: 1, low: -.3, pick: () => Math.floor(Math.random() * 3), run(c) {
      music(c, 0, 4.2, c.v); c.anim(5, hold(c.t, .1, .5, 3.7, 4.15));
    } });
  }

  // ---------- tables and chairs ----------
  for (const [x, z] of [[-5.5, 7.8], [0, 7.8], [-5.5, 12.2], [4.5, 12.6]]) {
    K.solid(x, z, 1.1, 1.1); cyl(0xd8342c, x, .7, z, [1.4, .06, 1.4]); cyl(WHITE, x, .665, z, [1.44, .02, 1.44]); cyl(DARK, x, .34, z, [.12, .66, .12]); cyl(DARK, x, .02, z, [.6, .04, .6]);
    for (const s of [-1, 1]) { const cx = x + s * 1.25; box(0x3f8fe0, cx, .36, z, [.46, .06, .46]); box(0x3f8fe0, cx + s * .21, .68, z, [.05, .5, .44]); for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) box(DARK, cx + a * .19, .165, z + b * .19, [.04, .33, .04]); K.seat(cx, z, -s * Math.PI / 2); }
  }
  K.hello = () => 'Order at the counter, make a pizza or play the jukebox!';
}
