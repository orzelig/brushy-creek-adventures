// The grocery store: a shopping list (take a basket, put four foods in it, and scan them at the checkout),
// the fruit stand (a scale, peaches, watermelons), the bakery (a tortilla machine, a cupcake, fresh bread),
// the flowers, and the table with free samples.
// Each thing is used with the hands: the kid walks to it, the hands touch it, and it moves.
//
// Parents: x runs left to right (0 is the middle), z from the back wall (0) to the door. See cafe.js for how an activity is written.
import { seg, hold, mix, mix3, arc, set, keep, size, add, eat } from './acts.js';

const TOP = .68, LEDGE = .78, RED = 0xd8342c, STEEL = 0xb9bec6, DARK = 0x33373f, WHITE = 0xf7f5ef, WOOD = 0xc99a5b, YEL = 0xffd23f, GREEN = 0x4fb043, TAN = 0xd9a55a, PEACH = 0xffb37a, PI = Math.PI;
const PROD = [0xe2392f, 0xffc93c, 0x4fb043, 0x3f8fe0, 0xff8a3c, 0x8a6fe0, 0xff7ab8, 0x3fd0c0], BITS = [0xe2392f, 0x3f8fe0, 0x4fb043, 0xff7ab8, 0xffc93c, 0x8a6fe0];
// the eight foods of the shopping lists, and where the one that a kid can take stands
const FOOD = [['apples', 13.2, 12.4], ['bread', -13.2, 12.4], ['milk', -10, 1.4], ['cheese', 0, 1.4], ['eggs', 10, 1.4], ['cereal', -7, 14.2], ['pasta', 0, 14.2], ['juice', 7, 14.2]];
const CARRY = [.4, .44, .1], UP = [.05, .6, .36], GRIP = .41, SLOTS = [[-.08, .03, -.05], [.08, .03, -.05], [-.08, .03, .06], [.08, .03, .06]];          // the basket beside the hip, the basket held up, the height of its handle, and the places in it
const rel = (c, x, y, z) => { const o = c.spot(0, 0, 0), q = c.spot(x, y, z); return [q[0] - o[0], q[1] - o[1], q[2] - o[2]]; };

// Bring a thing to the nose with hand i, smell it two times with closed eyes, and put it back. Starts at second t0 and takes 2.6 seconds.
function smell(c, o, home, t0, i = 0) {
  const t = c.t - t0, k = hold(t, .4, .95, 1.9, 2.4), at = arc(home, c.body((i ? 1 : -1) * .02, 1.3, .52), k, .08), s = i ? 1 : -1;
  set(o, at); c.hand(i, add(at, rel(c, s * .05, -.06, -.05)), hold(t, 0, .4, 2.4, 2.75));
  const sniff = hold(t, 1, 1.12, 1.2, 1.35) + hold(t, 1.45, 1.57, 1.65, 1.8); c.head(-.12 * sniff + .1 * hold(t, .9, 1, 1.85, 1.95)); c.eyes(t > .95 && t < 1.9); c.sfx(t0 + 1.05, 'step', .3); c.sfx(t0 + 1.5, 'step', .3);
}

export function shop(K) {
  const P = K.P, T = K.tools, resets = [], box = (c, x, y, z, s, p) => K.part('box', c, x, y, z, s, p), cyl = (c, x, y, z, s, p) => K.part('cyl', c, x, y, z, s, p), ball = (c, x, y, z, s, p) => K.part('ball', c, x, y, z, s, p);
  K.shell(0xe9e4d8, 0xf3ead6);
  const st = { list: [], got: new Set() };

  // ---------- the shelves and the coolers ----------
  for (const [i, x] of [[0, -7], [1, 0], [2, 7]]) { K.block(x, 10, 1.1, 1.9, 8, 0xdad6cc);
    for (let lv = 0; lv < 3; lv++) for (let j = 0; j < 10; j++) for (const s of [-1, 1]) K.box(x + s * .52, .3 + lv * .55, 6.4 + j * .8, .14, .4, .62, PROD[(j * 3 + lv * 5 + i * 3 + (s > 0 ? 2 : 0)) % 8]);
    box(WHITE, x, LEDGE / 2, 14.2, [1.1, LEDGE, .4]); K.solid(x, 14.2, 1.1, .4); }
  for (const [n, x, c] of [['Milk', -10, 0xbfe3ff], ['Cheese', 0, 0xffe08a], ['Eggs', 10, 0xfff3d6]]) { K.block(x, .6, 7, 2.1, 1.2, WHITE); K.box(x, .9, 1.22, 6.4, 1, .04, c); box(WHITE, x, LEDGE / 2, 1.4, [7, LEDGE, .4]); K.solid(x, 1.4, 7, .4); K.sign(n, x, 2.7, 1.3); }

  // the foods, each with its own shape (the middle of the bottom is at the thing's own zero)
  const food = (i, parent) => { const o = K.group(0, 0, 0, parent); o.userData.food = true;
    if (i === 0) { for (const [x, z] of [[-.05, 0], [.05, .02], [0, -.06]]) ball(RED, x, .06, z, [.11, .11, .11], o); box(GREEN, 0, .13, 0, [.05, .012, .03], o); }
    else if (i === 1) { ball(TAN, 0, .055, 0, [.24, .12, .13], o); for (const x of [-.05, 0, .05]) box(0xf0d9a8, x, .11, 0, [.012, .012, .08], o); }
    else if (i === 2) { box(WHITE, 0, .08, 0, [.1, .16, .1], o); box(0x3f8fe0, 0, .08, 0, [.102, .05, .102], o); box(0x3f8fe0, 0, .175, 0, [.1, .03, .04], o); }
    else if (i === 3) { K.part('wedge', YEL, 0, .045, -.1, [.3, .09, .3], o); o.children[0].rotation.y = -PI / 8; }
    else if (i === 4) { box(0xe9dcb8, 0, .03, 0, [.2, .06, .12], o); for (const x of [-.06, 0, .06]) for (const z of [-.03, .03]) ball(WHITE, x, .06, z, [.05, .06, .05], o); }
    else if (i === 5) { box(0xff8a3c, 0, .1, 0, [.14, .2, .06], o); cyl(YEL, 0, .11, .031, [.09, .004, .09], o).rotation.x = PI / 2; }
    else if (i === 6) { box(0x3f8fe0, 0, .09, 0, [.12, .18, .05], o); box(0xf3e2b8, 0, .08, .026, [.07, .08, .004], o); }
    else { cyl(0xff9a2e, 0, .075, 0, [.09, .15, .09], o); cyl(GREEN, 0, .165, 0, [.05, .03, .05], o); }
    o.scale.setScalar(1.4); return keep(o); };
  // the basket: its own zero is the middle of its bottom
  const basket = parent => { const o = K.group(0, 0, 0, parent); box(RED, 0, .01, 0, [.34, .02, .26], o); for (const s of [-1, 1]) { box(RED, 0, .11, s * .13, [.34, .2, .02], o); box(RED, s * .17, .11, 0, [.02, .2, .26], o); box(DARK, s * .15, .3, 0, [.02, .2, .02], o); } box(DARK, 0, GRIP - .012, 0, [.32, .025, .025], o); return o; };
  const foodsIn = b => b.children.filter(m => m.userData.food);
  const wearBasket = c => { if (!c.wears('basket')) { c.wear('basket', u => { const b = basket(u.inner); b.position.set(...CARRY); return [b]; }, [1, CARRY[0], CARRY[1] + GRIP, CARRY[2]]); P.basket.visible = false; } return c.p.worn.basket; };
  const poseBasket = (c, p) => { const w = wearBasket(c); w[0].position.set(p[0], p[1], p[2]); w.hold = [1, p[0], p[1] + GRIP, p[2]]; return w[0]; };

  P.food = FOOD.map(([name, ix, iz], i) => {
    for (const dx of [-.56, -.28, .28, .56]) food(i, K.g).position.set(ix + dx, LEDGE, iz - .03);
    const item = food(i, K.g), home = [ix, LEDGE, iz], xk = ix - .12, zk = iz + .55; item.position.set(...home); K.live(item);
    K.station(xk, zk + .2, 1.5, () => !T.me().worn?.basket ? null : st.list.includes(name) && !st.got.has(name) ? 'Take the ' + name : null, () => T.playAct('take:' + i, 0, () => {
      st.got.add(name); T.sfx('pop'); const left = st.list.length - st.got.size; T.toast(left ? `Got the ${name}! ${left} more to find.` : `Got the ${name}! That is everything. Now pay at the checkout.`); }));
    // Take a food: the right hand takes it from the shelf, the left hand holds the basket up, and the food goes in.
    K.act('take:' + i, { at: [xk, zk], look: [xk, 0], dur: 1.9, cam: -1.35, dist: 3.4, low: -.5, run(c) {
      const t = c.t, a = c.a, up = hold(t, .5, 1, 1.35, 1.8), b = poseBasket(c, mix3(CARRY, UP, up));
      if (a.n === undefined) { a.n = Math.min(3, foodsIn(b).length); if (item.parent !== K.g) K.g.add(item); size(item, 1); }
      const slot = SLOTS[a.n], bp = b.position, goal = c.spot(bp.x + slot[0], bp.y + slot[1], bp.z + slot[2]), k = seg(t, .45, 1.15);
      c.lean(.2 * hold(t, 0, .35, .7, 1));
      if (t < 1.2) { if (item.parent !== K.g) K.g.add(item); const at = arc(home, [goal[0], goal[1] + .1 * (1 - seg(t, 1.1, 1.2)), goal[2]], k, .15); set(item, at); item.rotation.y = PI * k; c.hand(0, add(at, [.02, .08, .05]), hold(t, 0, .42, 1.15, 1.2)); }
      else { if (item.parent !== b) { b.add(item); item.position.set(...slot); item.rotation.y = 0; } c.hand(0, add(goal, [.02, .16, .05]), 1 - seg(t, 1.2, 1.5)); }
      c.sfx(1.2, 'step', .5);
    } });
    return item; });

  // ---------- the baskets, and the checkout ----------
  { const sx = 2.4, sz = 21.4;
    box(DARK, sx, .1, sz, [.42, .2, .34]); for (const y of [.2, .32]) basket(K.g).position.set(sx, y, sz);
    const b = P.basket = basket(K.g); b.position.set(sx, CARRY[1], sz); b.rotation.y = PI; K.live(b);
    K.sign('Baskets', sx, 1.9, sz, .55);
    K.station(sx + CARRY[0], sz + .3, 1.6, () => T.me().worn?.basket ? null : 'Take a basket', () => T.playAct('basket', 0, () => { T.sfx('pop'); T.toast('Shopping list: ' + st.list.join(', ') + '.'); }));
    // Take a basket: stand beside the stack, take the handle, and lift it off.
    K.act('basket', { at: [sx + CARRY[0], sz + CARRY[2]], look: [sx + CARRY[0], 0], dur: 1.2, cam: 2.6, dist: 3.6, low: -.6, run(c) {
      const t = c.t; c.lean(.08 * hold(t, 0, .3, .7, 1));
      if (t < .5 && !c.wears('basket')) c.hand(1, [sx, CARRY[1] + GRIP, sz], seg(t, 0, .4)); else poseBasket(c, add(CARRY, [0, .1 * hold(t, .5, .75, .85, 1.15), 0]));
    } });

    // the checkout: a counter with a scanner in the middle, and a paper bag
    const cz = 19.6, zk = cz + .35 + .36, on = [-.32, TOP, zk - .5], scan = [0, TOP + .16, zk - .5], bag = [.34, TOP, zk - .52];
    K.block(0, cz, 3.2, TOP, .7, 0x51606e); box(0x2a2e35, 0, TOP + .004, zk - .5, [.3, .008, .26]); box(0xe2392f, 0, TOP + .009, zk - .5, [.2, .004, .012]); box(0xe2392f, 0, TOP + .009, zk - .5, [.012, .004, .18]);
    box(DARK, -.02, TOP + .2, cz - .25, [.34, .4, .06]); P.lamp = K.part('box', K.own(0x3a4048), -.02, TOP + .43, cz - .25, [.34, .05, .07]);
    P.marks = [0, 1, 2, 3].map(i => K.part('box', K.own(0x3a4048), -.14 + i * .08, TOP + .24, cz - .215, [.06, .06, .01]));
    box(0xc9a36b, bag[0], TOP + .17, bag[2], [.28, .34, .2]); box(0x8a6b45, bag[0], TOP + .342, bag[2], [.24, .004, .16]); P.bag = K.live(box(0xc9a36b, bag[0], TOP + .17, bag[2], [.28, .34, .2]));
    K.sign('Checkout', 0, 2.6, cz, .6);
    K.station(0, zk + .2, 1.9, () => !T.me().worn?.basket ? null : st.got.size >= st.list.length ? 'Pay at the checkout' : 'Check my shopping list', () => {
      if (st.got.size < st.list.length) return T.toast('Shopping list: ' + st.list.map(n => st.got.has(n) ? n + ' ✔' : n).join(', ') + '.');
      T.playAct('pay', 0, () => { T.tune(['sol', 'sol', 'sol', 'do']); T.thing('in_shop', 0); K.reset(); T.toast('New shopping list: ' + st.list.join(', ') + '.'); }); });
    const lights = n => { P.marks.forEach((m, i) => m.material.color.setHex(i < n ? 0x4fd060 : 0x3a4048)); };
    resets.push(() => { lights(0); P.lamp.material.color.setHex(0x3a4048); });
    // Pay: put the basket on the counter. The left hand takes each food and holds it over the scanner (beep), and the right hand puts it in the bag.
    K.act('pay', { at: [0, zk], look: [0, 0], dur: 6.3, dist: 3.8, low: -.5, run(c) {
      const t = c.t, a = c.a, hip = c.spot(...CARRY), END = 5.3;
      if (!a.items) { const w = c.wears('basket') ? c.p.worn.basket[0] : null; a.items = w ? foodsIn(w) : []; for (const m of a.items) b.add(m); c.unwear('basket'); b.visible = true; b.rotation.y = PI; lights(0); }
      c.lean(.2 * hold(t, .1, .5, END, END + .4));
      if (t < END + .7) { const k = hold(t, 0, .7, END, END + .7), at = arc(hip, on, k, .12); set(b, at); c.hand(1, add(at, [0, GRIP, 0]), hold(t, -1, 0, .75, .95) + seg(t, END - .25, END)); }
      else if (!c.wears('basket')) { b.visible = false; poseBasket(c, CARRY); }
      let n = 0, flash = 0;
      a.items.forEach((m, j) => { const s = 1 + j * 1.05, u = t - s; if (u < .3) return; if (m.parent !== K.g) { const q = m.position; m.userData.from = [on[0] - q.x, on[1] + q.y, on[2] - q.z]; K.g.add(m); }
        const from = m.userData.from, over = add(bag, [0, .42, 0]), at = u < .7 ? arc(from, scan, seg(u, .3, .6), .1) : u < .95 ? arc(scan, over, seg(u, .7, .95), .04) : mix3(over, add(bag, [0, .2, 0]), seg(u, .95, 1.05));
        set(m, at); size(m, 1 - seg(u, .97, 1.05)); if (u >= .62) n++; flash = Math.max(flash, hold(u, .6, .64, .7, .85)); c.sfx(s + .62, 'blip', .7);
        c.hand(1, add(at, [-.05, .07, .03]), hold(u, 0, .3, .62, .8)); c.hand(0, add(at, [.05, .07, .03]), hold(u, .45, .62, .95, 1.1)); P.bag.scale.x = .28 * (1 + .08 * hold(u, .97, 1.03, 1.05, 1.2)); });
      a.items.forEach((m, j) => { if (t - 1 - j * 1.05 < .3) c.hand(1, add(add(on, [-m.position.x, m.position.y, -m.position.z]), [-.05, .07, .03]), hold(t - 1 - j * 1.05, 0, .28, .3, .31)); });
      lights(n); P.lamp.material.color.setHex(flash > .3 ? 0x4fd060 : 0x3a4048);
    } });
  }
  // a new shopping list: the foods are on their shelves again
  const restock = () => { for (const m of P.food) { if (m.parent !== K.g) K.g.add(m); m.rotation.y = 0; } };
  K.reset = () => { st.got.clear(); st.list = FOOD.map(f => f[0]).sort(() => Math.random() - .5).slice(0, 4); restock(); P.food.forEach((m, i) => { m.position.set(FOOD[i][1], LEDGE, FOOD[i][2]); size(m, 1); }); };
  K.hello = () => 'Take a basket. Shopping list: ' + st.list.join(', ') + '. Find them, then pay at the checkout!';

  // ---------- the fruit stand, along the right wall ----------
  { const EX = 12.2, xk = EX - .36, XT = EX + .22, h = PI / 2;
    K.block(13.4, 9.7, 2.4, TOP, 5, 0x4d8a3f); box(WOOD, 13.4, TOP + .01, 9.7, [2.44, .02, 5.04]); box(WHITE, 13.4, LEDGE / 2, 12.4, [2.4, LEDGE, .4]); K.solid(13.4, 12.4, 2.4, .4);
    for (const [z, c] of [[7.8, RED], [9.2, 0xffa733], [10.6, 0x7cc142]]) { box(WOOD, 13.9, TOP + .1, z, [.9, .2, 1.1]).rotation.z = .2; for (let i = 0; i < 9; i++) ball(c, 13.65 + (i % 3) * .24, TOP + .27 + (i % 3) * .05, z - .36 + Math.floor(i / 3) * .36, [.2, .2, .2]); }
    K.sign('Fruit', 13.6, 2.6, 9.7); K.spot('in_fruit', xk - .4, 9.7, 2.6);
    // the scale: a pan on a base, and a dial with a needle
    { const z = 8, pan = [XT, TOP + .13, z], home = [XT, TOP, z + .42];
      box(STEEL, XT + .05, TOP + .04, z, [.36, .08, .3]); P.pan = K.live(cyl(STEEL, ...pan, [.34, .02, .34])); cyl(DARK, XT, TOP + .1, z, [.05, .06, .05]);
      box(STEEL, XT + .42, TOP + .2, z, [.05, .4, .05]); cyl(WHITE, XT + .4, TOP + .5, z, [.4, .04, .4]).rotation.z = PI / 2; for (let i = 0; i < 5; i++) { const a = -1 + i * .5; box(DARK, XT + .375, TOP + .5 + Math.cos(a) * .16, z + Math.sin(a) * .16, [.01, .04, .012]).rotation.x = a; }
      P.needle = K.group(XT + .37, TOP + .5, z); box(RED, 0, .08, 0, [.012, .17, .02], P.needle); P.needle.rotation.x = -1; K.live(P.needle);
      const bag = P.apples = K.group(...home); for (const [x, zz] of [[-.06, 0], [.06, .03], [0, -.07]]) ball(RED, x, .07, zz, [.14, .14, .14], bag); ball(RED, 0, .17, -.01, [.14, .14, .14], bag); K.live(bag);
      // Weigh the apples: put them on the pan. The pan goes down, and the needle swings to the 1.
      K.act('in_fruit:0', { at: [xk, z + .1], look: [14, z + .1], dur: 4.2, cam: 2.25, run(c) {
        const t = c.t, on = hold(t, .5, 1.1, 3.1, 3.7), w = hold(t, 1.05, 1.15, 3.1, 3.2), sink = .03 * w, sw = t > 1.1 && t < 3.1 ? Math.sin((t - 1.1) * 9) * Math.exp(-(t - 1.1) * 2.5) * .5 : 0;
        const at = arc(home, add(pan, [0, .012 - sink, 0]), on, .14); set(bag, at); P.pan.position.y = pan[1] - sink; P.needle.rotation.x = -1 + (1 + sw) * w;
        c.lean(.22 * hold(t, 0, .35, 3.75, 4.2)); c.head(.25 * hold(t, .1, .5, 3.6, 4), -.25 * hold(t, 1.1, 1.4, 2.8, 3.1));
        c.hand(0, add(at, [-.06, .16, .02]), hold(t, 0, .45, 1.1, 1.4) + hold(t, 2.7, 3.1, 3.7, 4)); c.sfx(1.12, 'plop', .5); c.sfx(2, 'blip', .5);
      } }); }
    // Smell the peaches
    { const z = 9.7, home = [XT, TOP + .17, z + .12];
      K.part('dome', WOOD, XT, TOP + .13, z, [.4, .26, .4]).rotation.x = PI; for (const [x, zz] of [[-.07, -.06], [.08, -.04], [-.06, .1]]) ball(PEACH, XT + x, TOP + .12, z + zz, [.13, .13, .13]);
      const o = P.peach = K.group(...home); ball(PEACH, 0, 0, 0, [.14, .14, .14], o); ball(0xff8f6b, .02, .01, .02, [.12, .12, .12], o); box(GREEN, 0, .075, 0, [.05, .012, .03], o); K.live(o);
      K.act('in_fruit:1', { at: [xk, z], look: [14, z], dur: 3, run(c) { c.lean(.2 * hold(c.t, 0, .35, .5, .8) + .2 * hold(c.t, 2.2, 2.45, 2.6, 2.9)); smell(c, o, home, .1, 0); } }); }
    // Pick the biggest watermelon: knock on it two times, lift it with both hands, and put it back.
    { const z = 11.3, home = [XT + .04, TOP + .2, z], MEL = 0x2f8f4a;
      for (const [dz, d] of [[-.75, .24], [-.42, .3]]) { ball(MEL, XT + .05, TOP + d / 2, z + dz, [d * 1.25, d, d]).rotation.y = PI / 2; }
      const o = P.melon = K.group(...home); ball(MEL, 0, 0, 0, [.4, .4, .5], o); for (const a of [-.5, 0, .5]) ball(0x1f6b35, Math.sin(a) * .17, Math.cos(a) * .17 - .0, 0, [.05, .05, .46], o); K.live(o);
      K.act('in_fruit:2', { at: [xk, z], look: [14, z], dur: 4.6, run(c) {
        const t = c.t, knock = hold(t, .5, .58, .6, .7) + hold(t, .85, .93, .95, 1.05), up = hold(t, 1.8, 2.5, 3.3, 3.9), at = mix3(home, c.spot(0, .98, .43), up);
        set(o, at); o.rotation.z = .06 * Math.sin(t * 30) * hold(t, .55, .6, 1.1, 1.3);
        c.lean(.22 * hold(t, 0, .35, 1.7, 2.2) + .2 * hold(t, 3.4, 3.8, 4.1, 4.6) - .08 * hold(t, 2.4, 2.6, 3.2, 3.4)); c.head(.25 * hold(t, .1, .5, 1.6, 2));
        c.hand(0, add(home, [-.1, .2 + .05 * (1 - knock), .12]), hold(t, .1, .45, 1.1, 1.4));
        for (const i of [0, 1]) c.hand(i, add(at, rel(c, (i ? 1 : -1) * .2, -.02, 0)), hold(t, 1.35, 1.75, 3.95, 4.35));
        c.sfx(.58, 'kick', .5); c.sfx(.93, 'kick', .5); c.sfx(3.9, 'plop', .5);
      } }); }
  }

  // ---------- the bakery, along the left wall ----------
  { const EX = -12.2, xk = EX + .36, XT = EX - .22;
    K.block(-13.4, 9.7, 2.4, TOP, 5, WOOD); box(0xfaf6ee, -13.4, TOP + .01, 9.7, [2.44, .02, 5.04]); box(WHITE, -13.4, LEDGE / 2, 12.4, [2.4, LEDGE, .4]); K.solid(-13.4, 12.4, 2.4, .4);
    K.sign('Bakery', -13.6, 2.6, 9.7); K.spot('in_bakery', xk + .4, 9.7, 2.6);
    // the tortilla machine: balls of dough come out, a roller makes them flat, they puff up, and they slide on a plate
    { const z = 8.3, mx = -13.9, plate = [XT, TOP + .02, z], btn = [EX - .1, TOP + .03, z - .42];
      box(STEEL, mx, TOP + .3, z, [.9, .6, .9]); box(0x1c1f26, mx + .455, TOP + .14, z, [.02, .16, .4]); K.part('cone', STEEL, mx, TOP + .72, z, [.5, .3, .5]).rotation.x = PI; box(0x2a2e35, -13.05, TOP + .03, z, [.9, .04, .44]);
      P.roller = cyl(0xd9a55a, -13.15, TOP + .15, z, [.16, .5, .16]); P.roller.rotation.x = PI / 2; K.live(P.roller); for (const s of [-1, 1]) box(STEEL, -13.15, TOP + .12, z + s * .27, [.06, .2, .04]);
      cyl(WHITE, ...plate, [.34, .02, .34]); cyl(DARK, btn[0], TOP + .012, btn[2], [.13, .024, .13]); P.btn = K.live(cyl(RED, ...btn, [.09, .04, .09]));
      P.torts = [0, 1, 2].map(() => K.live(keep(ball(0xf3e2b8, mx, TOP + .1, z, [.1, .1, .1]))));
      const run1 = (m, u, n) => { const x = mix(mx + .3, XT, Math.min(1, Math.max(0, u / 1.6))), flat = seg(x, -13.3, -13.05), puff = hold(x, -12.95, -12.85, -12.8, -12.7), land = seg(x, -12.62, XT);
        m.position.set(x, TOP + .06 + mix(.05, .01, flat) + .03 * puff - .03 * land + land * n * .018, z); m.scale.set(mix(.1, .26, flat), mix(.1, .02, flat) + .05 * puff, mix(.1, .26, flat)); m.visible = u > 0; };
      resets.push(() => P.torts.forEach(m => { m.visible = false; }));
      K.act('in_bakery:0', { at: [xk, z - .12], look: [-14, z - .12], dur: 6.1, run(c) {
        const t = c.t, press = hold(t, .4, .48, .52, .62), go = hold(t, .5, .7, 4.2, 4.4);
        P.btn.position.y = btn[1] - .02 * press; c.hand(0, add(btn, [0, .05 - .02 * press, 0]), hold(t, 0, .4, .62, 1)); c.sfx(.48, 'blip');
        P.roller.rotation.z = t * 6 * go; c.lean(.2 * hold(t, 0, .35, .7, 1) + .15 * hold(t, 4, 4.2, 4.4, 4.6)); c.head(.22 * hold(t, .8, 1.2, 3.9, 4.2), .5 * hold(t, .9, 1.3, 2, 2.6) );
        P.torts.forEach((m, i) => { const u = t - .8 - i * .8; if (!(i === 2 && t >= 4.25)) { m.scale.copy(m.userData.full); run1(m, u, i); } c.sfx(.8 + i * .8 + 1.6, 'step', .5); });
        if (t >= 4.05) { const top = P.torts[2], from = [XT, TOP + .1, z]; if (t < 4.25) c.hand(1, add(from, [0, .03, .08]), seg(t, 4.05, 4.25)); else { top.userData.full.set(.26, .03, .26); eat(c, top, from, 4.25, 1); top.rotation.x = .9 * seg(t, 4.25, 4.7); } }
      } }); }
    // the cupcake: blue icing from the piping bag, and far too many sprinkles
    { const z = 10.3, cake = [XT, TOP + .02, z], bagH = [XT - .02, TOP + .06, z - .36], shH = [XT, TOP + .07, z + .36], BLUE = 0x5aa9ff;
      cyl(WHITE, XT, TOP + .01, z, [.3, .02, .3]); K.part('cone', 0xff7ab8, XT, TOP + .07, z, [.2, .14, .2]).rotation.x = PI; cyl(0xff7ab8, XT, TOP + .1, z, [.17, .08, .17]); K.part('dome', 0xe0a860, XT, TOP + .14, z, [.19, .1, .19]);
      P.icing = [[.165, .17, .07], [.21, .13, .06], [.25, .09, .05]].map(([y, d, hh]) => K.live(keep(ball(BLUE, XT, TOP + y, z, [d, hh, d])))); P.icing.push(K.live(keep(K.part('cone', BLUE, XT, TOP + .3, z, [.05, .06, .05]))));
      P.dots = Array.from({ length: 12 }, (_, i) => { const a = i * 2.4, r = .03 + (i % 3) * .022, m = keep(box(BITS[i % 6], XT + Math.cos(a) * r, TOP + [.265, .235, .2][i % 3], z + Math.sin(a) * r, [.02, .02, .04])); m.rotation.set(i, a, 1); m.userData.at = m.position.clone(); return K.live(m); });
      const pipe = P.pipe = K.group(...bagH); K.part('cone', WHITE, 0, 0, .09, [.11, .3, .11], pipe).rotation.x = -PI / 2; K.part('cone', BLUE, 0, 0, -.08, [.04, .06, .04], pipe).rotation.x = -PI / 2; K.live(pipe);
      const sh = P.shaker = K.group(...shH); cyl(0xfff8e0, 0, 0, 0, [.075, .13, .075], sh); K.part('dome', RED, 0, .065, 0, [.08, .07, .08], sh); K.live(sh);
      const clear = () => { for (const m of [...P.icing, ...P.dots]) size(m, 0); }; resets.push(clear);
      K.act('in_bakery:1', { at: [xk, z], look: [-14, z], dur: 4.8, run(c) {
        const t = c.t, over = hold(t, .45, .9, 2, 2.6), k2 = hold(t, 2.5, 2.9, 3.9, 4.4), a = seg(t, .95, 2) * PI * 6; if (c.prev < 0 && t < .5) clear();
        c.lean(.24 * hold(t, 0, .35, 4.3, 4.8)); c.head(.3 * hold(t, .1, .5, 4.2, 4.7));
        const pp = add(arc(bagH, add(cake, [.0, .44 - .1 * seg(t, .95, 2) * 0, 0]), over, .08), [Math.cos(a) * .03 * over, 0, Math.sin(a) * .03 * over]); set(pipe, pp); pipe.rotation.x = -PI / 2 * over * -1;
        c.hand(0, add(pp, [.04, .1 * over, 0]), hold(t, 0, .42, 2.6, 2.95));
        P.icing.forEach((m, i) => size(m, seg(t, 1 + i * .25, 1.3 + i * .25)));
        const shake = t > 2.9 && t < 3.9 ? Math.sin(t * 34) * .018 : 0, sp = add(arc(shH, add(cake, [0, .5, .1]), k2, .08), [0, shake, 0]); set(sh, sp); sh.rotation.x = -2.2 * k2;
        c.hand(1, add(sp, [.04, 0, .03]), hold(t, 2.15, 2.5, 4.4, 4.7));
        P.dots.forEach((m, i) => { const g = seg(t, 2.95 + i * .075, 3.1 + i * .075), to = m.userData.at; if (g <= 0) { size(m, 0); return; } size(m, 1); m.position.set(to.x, mix(cake[1] + .42, to.y, g * g), mix(to.z + .05, to.z, g)); if (i % 2) c.sfx(2.95 + i * .075, 'step', .4); });
      } }); }
    // Smell the fresh bread
    { const z = 11.6, home = [XT, TOP + .17, z];
      box(0xb98a55, XT - .06, TOP + .06, z, [.5, .12, .44]); for (const dz of [-.12, .12]) ball(TAN, XT - .08, TOP + .13, z + dz, [.34, .14, .17]);
      const o = P.loaf = K.group(...home); ball(TAN, 0, 0, 0, [.34, .15, .18], o); for (const x of [-.08, 0, .08]) box(0xf0d9a8, x, .07, 0, [.014, .014, .1], o); K.live(o);
      K.act('in_bakery:2', { at: [xk, z], look: [-14, z], dur: 3, run(c) { c.lean(.2 * hold(c.t, 0, .35, .5, .8) + .2 * hold(c.t, 2.2, 2.45, 2.6, 2.9)); smell(c, o, home, .1, 0); } }); }
  }

  // ---------- the flowers ----------
  { const fz = 19.3, zk = fz + .52, sun = -13, rose = -11.9, vase = [sun - .47, .64, fz + .02];
    K.block(-12.5, fz - .1, 2.6, .3, .9, 0x6b4a2b); K.sign('Flowers', -12.5, 2.3, fz - .2); K.spot('in_flowers', -12.4, zk + .5, 2);
    for (const x of [sun, rose]) cyl(STEEL, x, .47, x === rose ? fz - .3 : fz, [.36, .34, .36]); cyl(0x8fd0f5, vase[0], .42, vase[2], [.2, .24, .2]);
    const flower = (c, mid, tall, head = .16) => { const o = K.group(0, 0, 0); cyl(GREEN, 0, tall / 2, 0, [.022, tall, .022], o); const hd = K.group(0, tall, 0, o); for (let j = 0; j < 6; j++) ball(c, Math.cos(j * 1.047) * head * .45, 0, Math.sin(j * 1.047) * head * .45, [head * .6, .03, head * .6], hd); ball(mid, 0, .012, 0, [head * .5, .04, head * .5], hd); hd.rotation.x = .9; return o; };
    for (const [dx, dz] of [[-.1, -.08], [.1, -.1], [0, -.14]]) set(flower(YEL, 0x6b3a20, .62), [sun + dx, .5, fz + dz]);
    const HOME = [[-.06, .06], [.08, .05], [.01, .12]].map(([dx, dz]) => [sun + dx, .5, fz + dz]);
    P.suns = HOME.map((h, i) => { const o = flower(YEL, 0x6b3a20, .6 - i * .03); set(o, h); return K.live(o); });
    for (const [dx, dz, tall] of [[-.1, 0, .72], [.1, -.04, .78], [.02, .1, .66]]) set(flower(RED, 0xb82a22, tall, .13), [rose + dx, .5, fz - .3 + dz]);
    P.rose = flower(RED, 0xb82a22, .83, .14); set(P.rose, [rose, .5, fz - .3]); K.live(P.rose);
    // Pick a bouquet: three sunflowers, one by one, into the left hand. Smell them, and put them in the vase.
    K.act('in_flowers:0', { at: [sun - .15, zk], look: [sun - .15, 0], dur: 5, run(c) {
      const t = c.t, toNose = hold(t, 2.9, 3.4, 3.8, 4.1), inVase = seg(t, 3.95, 4.5); if (c.prev < 0 && t < .5) P.suns.forEach((o, i) => { set(o, HOME[i]); o.rotation.z = 0; });
      c.lean(.15 * hold(t, 0, .3, 2.7, 2.9) + .15 * hold(t, 4, 4.3, 4.5, 4.9));
      const bundle = mix3(mix3(c.spot(.14, .5, .36), c.body(.03, .78, .5), toNose), [vase[0], .42, vase[2]], inVase);
      P.suns.forEach((o, i) => { const s = .3 + i * .8, k = seg(t, s + .25, s + .45), g = seg(t, s + .45, s + .75), at = g <= 0 ? add(HOME[i], [0, .3 * k, 0]) : mix3(add(HOME[i], [0, .3, 0]), add(bundle, [(i - 1) * .035, 0, 0]), g);
        set(o, at); o.rotation.z = (i - 1) * .16 * g; c.hand(0, add(at, [.02, .36, .04]), hold(t, s, s + .25, s + .75, s + .85)); c.sfx(s + .3, 'step', .4); });
      c.hand(1, add(bundle, [0, .34, .03]), hold(t, .5, .9, 4.5, 4.8));
      const sniff = hold(t, 3.4, 3.5, 3.55, 3.7); c.head(-.1 * sniff); c.eyes(t > 3.35 && t < 3.8); c.sfx(4.5, 'plop', .4);
    } });
    // Smell the roses: lean to the tall rose, smell it, and sneeze
    K.act('in_flowers:1', { at: [rose, zk + .12], look: [rose, 0], dur: 3.2, run(c) {
      const t = c.t, down = hold(t, .2, .7, 1.9, 2.2), sneeze = hold(t, 2.2, 2.32, 2.36, 2.6), back = hold(t, 1.85, 2.15, 2.2, 2.3);
      c.lean(.3 * down - .15 * back + .3 * sneeze); c.head(.1 * down - .3 * back + .35 * sneeze); for (const arm of c.u.arms) arm.rotation.x += .5 * down;
      const sniff = hold(t, .9, 1, 1.08, 1.2) + hold(t, 1.35, 1.45, 1.53, 1.65); c.head(-.08 * sniff); c.eyes(t > .85 && t < 1.75 || sneeze > .2); c.mouth(back > .5 || sneeze > .3);
      P.rose.rotation.x = -.12 * sniff - .5 * hold(t, 2.3, 2.38, 2.4, 2.9) * Math.cos((t - 2.3) * 14); c.sfx(.95, 'step', .3); c.sfx(1.4, 'step', .3); c.sfx(2.32, 'pop', .9);
    } });
  }

  // ---------- the free samples ----------
  { const x = 8, z = 17.2, zk = z + .55 + .36, at6 = i => [x - .25 + (i % 3) * .25, .775, zk - .5 - Math.floor(i / 3) * .16];
    K.table(x, z, 1.8, 1.1, WHITE); box(0xffc93c, x, .765, zk - .56, [.9, .014, .42]); K.sign('Free samples', x, 2, z, .6); K.spots.push({ k: 'sample', x, z: zk + .4, r: 1.9 });
    const S = P.samples = [0, 1, 2, 3, 4, 5].map(i => { const o = K.group(...at6(i)); cyl(WHITE, 0, -.004, 0, [.13, .006, .13]).position.set(...add(at6(i), [0, -.004, 0]));
      if (i === 0) box(YEL, 0, .04, 0, [.08, .08, .08], o); else if (i === 1) { const w = K.part('wedge', TAN, 0, .01, -.05, [.2, .015, .2], o); w.rotation.y = -PI / 8; }
      else if (i === 2) ball(0xffa24a, 0, .03, 0, [.13, .05, .06], o); else if (i === 3) { cyl(0xc98a4b, 0, .012, 0, [.11, .022, .11], o); for (let j = 0; j < 4; j++) ball(0x4a2c17, Math.cos(j * 1.6) * .025, .024, Math.sin(j * 1.6) * .025, [.02, .012, .02], o); }
      else if (i === 4) { cyl(0xffe66b, 0, .045, 0, [.07, .09, .07], o); cyl(WHITE, 0, .092, 0, [.078, .008, .078], o); } else { K.part('cone', RED, 0, .04, 0, [.08, .09, .08], o).rotation.x = PI; ball(GREEN, 0, .088, 0, [.06, .02, .06], o); }
      return K.live(o); });
    // Try a sample: the hand that is nearer takes it, and the kid eats it (the lemonade is a drink)
    K.act('sample', { at: [x, zk], look: [x, 0], dur: 2.6, pick: () => Math.floor(Math.random() * 6), run(c) {
      const t = c.t, v = c.v % 6, o = S[v], home = at6(v), i = v % 3 === 0 ? 0 : v % 3 === 2 ? 1 : 0, drink = v === 4; if (c.prev < 0 && t < .5) S.forEach((m, j) => { set(m, at6(j)); m.scale.setScalar(1); m.rotation.x = 0; });
      c.lean(.2 * hold(t, 0, .35, .5, .8) + (drink ? .2 * hold(t, 2, 2.2, 2.3, 2.6) : 0));
      if (t < .45) c.hand(i, add(home, [0, .05, .05]), seg(t, 0, .42)); else if (!drink || t < 1.95) eat(c, o, add(home, [0, .03, 0]), .45, i, drink); else { const k = seg(t, 1.95, 2.3), at = mix3(c.body((i ? 1 : -1) * .03, 1.25, .45), home, k); set(o, at); o.rotation.x = 0; c.hand(i, add(at, [0, .05, .05]), 1 - seg(t, 2.3, 2.55)); }
    } });
  }

  const rest0 = K.rest; K.rest = () => { restock(); rest0(); for (const f of resets) f(); }; K.rest();
}
