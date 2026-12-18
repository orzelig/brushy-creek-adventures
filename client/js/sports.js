// Real ball games: soccer goals, basketball shots, rallies over a net and ping-pong.
// Alone, the ball comes back by itself. With a friend at the same court you play each other.
// Nobody loses: goals, baskets and rallies are counted, and the next serve is always yours to take.
// Friends hear about a goal, a shot or a hit through the small 'fx' numbers the server already passes on.
import * as THREE from 'three';
import { THINGS } from './things.js';
import { hyp, clamp } from './util.js';
import { howLong } from './units.js';

export const FX = { goal: 20, save: 21, shot: 22, hit: 23, miss: 24, tether: 25, bat: 26, caught: 27, race: 28, finish: 29 };
let G, W, scene, thing, note, EAST = 1e9;
const tally = new Map(), best = new Map(), rallies = new Map(), shots = [];
let aim = null, ring = null, pulseRing = null, touches = 0, lastTouch = 0, lastBall = null, jumped = 0, hinted = 0;

// G.did(name) tells a treasure hunt (trail.js) that a real game was played: goal, hit, catch, hopscotch.
export function initSports(o) { ({ G, W, scene, thing, note } = o); EAST = o.east; }
const send = (k, d) => G.net && G.online && G.net.send({ t: 'fx', k, d });
const tick = (kind, i) => { if (!G.journal['✅ ' + THINGS[kind].list[i][0]]) thing(kind, i); };
function count(key, who) { let m = tally.get(key); if (!m) tally.set(key, m = new Map()); m.set(who, (m.get(who) || 0) + 1); return [...m].map(([n, c]) => `${n} ${c}`).join(' · '); }
const lam = c => new THREE.MeshLambertMaterial({ color: c });
function ball(r, c) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), lam(c)); m.castShadow = true; scene.add(m); return m; }
function gone(m) { if (!m) return; scene.remove(m); m.geometry.dispose(); m.material.dispose(); }

// ---------- soccer ----------
// A ball that rolls between the posts is a goal for whoever touched it last. Stand still in its way to make a save.
export function kicked(b) { b.mine = 1; if (b.kind) return; touches = lastBall === b && G.t - lastTouch < 3 ? touches + 1 : 1; lastBall = b; lastTouch = G.t; if (touches === 7) tick('goal', 2); }
function soccer(balls) {
  const me = G.me;
  for (const b of balls) {
    if (b.kind) continue;
    if (b.back && G.t > b.back) { b.back = 0; b.x = b.hx; b.z = b.hz; b.vx = b.vz = 0; G.net && G.online && G.net.send({ t: 'ball', id: b.id, x: b.x, z: b.z, vx: 0, vz: 0 }); }
    if (b.back) { b.vx = b.vz = 0; continue; }                                   // it stays in the net until it goes back to the middle
    const sp = Math.abs(b.vx) + Math.abs(b.vz); if (sp < .3) continue;
    if (sp > 4 && !b.cool && b.by < 1.6 && me.speed <= 1 && !me.veh && !me.ride && hyp(b.x - me.x, b.z - me.z) < .8) {       // a save
      b.vx *= -.45; b.vz *= -.45; b.cool = .4; b.mine = 1; G.sfx('kick'); G.net && G.online && G.net.send({ t: 'ball', id: b.id, x: b.x, z: b.z, vx: b.vx, vz: b.vz });
      if (W.courts.some(g => g.t === 'goal' && hyp(g.x - me.x, g.z - me.z) < 9)) { if (G.journal['✅ ' + THINGS.goal.list[1][0]]) G.toast('What a save!'); else thing('goal', 1); send(FX.save, 0); }
      continue;
    }
    for (const g of W.courts) {
      if (g.t !== 'goal') continue; const dx = b.x - g.x, dz = b.z - g.z; if (Math.abs(dx) > 5 || Math.abs(dz) > 5) continue;
      const cs = Math.cos(g.r), sn = Math.sin(g.r), u = dx * cs - dz * sn, v = dx * sn + dz * cs;
      if (Math.abs(u) > 2.9 || v > -.15 || v < -1.7 || b.by > 2.2 || b.vx * sn + b.vz * cs > 0) continue;
      b.vx = b.vz = 0;                                                         // the net catches it
      if (b.mine) { b.back = G.t + 2.5; const n = count(b.id, 'You'); G.sfx('win'); G.did?.('goal'); if (G.journal['✅ ' + THINGS.goal.list[0][0]]) { G.toast(`GOAL! ⚽ ${n}`); me.emote = { anim: 7, until: G.t + 1.5 }; } else thing('goal', 0); send(FX.goal, +b.id.slice(1) || 0); }
      break;
    }
  }
}

// ---------- basketball ----------
// Tap once and a ring starts to pulse over the hoop; tap again while it is green and the ball drops in.
const hoopKey = s => 'h' + Math.round(s.tx) + ',' + Math.round(s.tz);
function indoorHoop() { const R = G.in; if (!R) return null; if (R.hoop === undefined) R.hoop = R.kind === 'center' ? { tx: R.ox + 7, tz: R.oz + .72, ty: 2.62, ind: 'in_court' } : R.kind === 'school' ? { tx: R.ox + 14.38, tz: R.oz + 16.5, ty: 2.62, ind: 'in_gym' } : null; return R.hoop; }
const pulse = () => 1.55 + Math.cos((G.t - aim.t0) * 3), green = () => Math.abs(pulse() - 1) < aim.tol;
export function hoopTap(s) {
  const me = G.me;
  if (aim) { const err = pulse() - 1, hit = green(); throwBall(me, aim.s, hit, err > 0, true); send(FX.shot, (hit ? 1 : 0) + (err > 0 ? 2 : 0) + (aim.s.k === 'disc' ? 4 : 0)); me.emote = { anim: 7, until: G.t + .7 }; G.sfx('kick'); stopAim(); return; }
  aim = { s, t0: G.t, x: me.x, z: me.z, tol: s.k === 'disc' ? clamp(.5 - hyp(s.tx - me.x, s.tz - me.z) * .03, .2, .45) : .4 }; me.h = Math.atan2(s.tx - me.x, s.tz - me.z); me.speed = 0;
  if (!ring) {
    ring = new THREE.Group();
    const target = new THREE.Mesh(new THREE.TorusGeometry(.21, .017, 6, 28), new THREE.MeshBasicMaterial({ color: 0x143e55 }));
    pulseRing = new THREE.Mesh(new THREE.TorusGeometry(.21, .02, 6, 28), new THREE.MeshBasicMaterial({ color: 0xffdf55 }));
    ring.add(target, pulseRing); scene.add(ring);
  }
  ring.visible = true;
  ring.position.set(s.tx, s.ty + .52, s.tz);
  // Present the timing rings upright, facing the player, so the hole is visible.
  ring.rotation.y = Math.atan2(me.x - s.tx, me.z - s.tz);
  if (!hinted) { hinted = 1; G.toast('Match the two rings and tap when it says NOW!'); }
}
function stopAim() { aim = null; if (ring) ring.visible = false; }
function throwBall(p, s, hit, long, mine) {
  const d = hyp(s.tx - p.x, s.tz - p.z) || 1, nx = (s.tx - p.x) / d, nz = (s.tz - p.z) / d, off = hit ? 0 : long ? .55 : -.5;
  const disc = s.k === 'disc', m = ball(.2, disc ? 0xffd23f : 0xff8a2c); if (disc) m.scale.set(1.1, .22, 1.1);
  shots.push({ m, disc, arc: disc ? .5 + d * .04 : 2.2, s, hit, mine, who: mine ? 'You' : p.name, t: 0, dur: disc ? .5 + d * .07 : .75 + d * .04, from: [p.x, (p.y || 0) + 1.7, p.z], to: [s.tx + nx * off, s.ty + (hit ? 0 : .1), s.tz + nz * off], out: [nx * (long ? -1 : -1.6), nz * (long ? -1 : -1.6)] });
}
function basketball(dt) {
  if (aim) { const me = G.me, f = pulse(); pulseRing.scale.setScalar(f); pulseRing.material.color.setHex(green() ? 0x4af77a : 0xffdf55); if (hyp(me.x - aim.x, me.z - aim.z) > 1.2 || G.t - aim.t0 > 12 || me.veh) stopAim(); }
  for (let i = shots.length - 1; i >= 0; i--) {
    const q = shots[i], was = q.t; q.t += dt / q.dur; const t = Math.min(1, q.t), e = q.t - 1;
    if (e <= 0) q.m.position.set(q.from[0] + (q.to[0] - q.from[0]) * t, q.from[1] + (q.to[1] - q.from[1]) * t + q.arc * 4 * t * (1 - t), q.from[2] + (q.to[2] - q.from[2]) * t);
    else if (q.hit) q.m.position.set(q.to[0], Math.max(.2, q.to[1] - e * e * 9), q.to[2]);
    else q.m.position.set(q.to[0] + q.out[0] * e * 1.6, Math.max(.2, q.to[1] + e * 2.2 - e * e * 9), q.to[2] + q.out[1] * e * 1.6);
    if (was < 1 && q.t >= 1) {
      const near = hyp(q.to[0] - G.me.x, q.to[2] - G.me.z) < 30;
      if (q.hit) { const n = count(hoopKey(q.s), q.who); if (q.disc) { if (q.mine) { note('Disc Golf Throw'); G.sfx('win'); G.toast(`Clink! Right in the basket. 🥏 ${n}`); } else if (near) G.toast(`${q.who} landed a disc in the basket! 🥏 ${n}`); }
        else if (q.mine) { note('Basketball Shot'); G.sfx('win'); if (q.s.ind && !G.journal['✅ ' + THINGS[q.s.ind].list[0][0]]) thing(q.s.ind, 0); else G.toast(`Swish! 🏀 ${n}`); } else if (near) G.toast(`${q.who} scored a basket! 🏀 ${n}`); }
      else if (q.mine) { G.toast(q.disc ? 'Just past the basket! Try again.' : 'Off the rim! So close. Try again.'); G.sfx('plop'); }
    }
    if (q.t > 2.2) { gone(q.m); shots.splice(i, 1); }
  }
}

// ---------- tennis, pickleball, volleyball and ping-pong ----------
// A court has a net across its middle. u runs along the net, v away from it; the two players stand on opposite signs of v.
function court(p) { return p.c || (p.c = { key: 'n' + Math.round(p.x) + ',' + Math.round(p.z), x: p.x, z: p.z, cs: Math.cos(p.r || 0), sn: Math.sin(p.r || 0), hw: clamp((p.w || 10) / 2, 2.5, 5.5), D: clamp((p.l || 22) / 2 - 1, 4, 11), hi: p.hi, q: .25, arc: p.hi ? 3.6 : 2.2, y: 1.2, r: p.hi ? .2 : .13, col: p.hi ? 0xffffff : 0xd8f03a, kind: 'net', vmin: 1.8, vpad: .6, reach: 2.3, d0: 1.75, d1: 1.15, t0: 0, t1: 1, tn: 5 }); }
function school() { if (school.s === undefined) { const f = W.spots.find(q => q.k === 'foursquare'), h = W.spots.find(q => q.k === 'hopscotch'), t = W.spots.find(q => q.k === 'tether'); school.s = f && f.q ? { f, h, t, Q: f.q } : null; } return school.s; }
function square() { const S = school(); if (!S) return null; if (!S.c) { const [x, z] = S.Q(-6, -6), [x1, z1] = S.Q(-5, -6); S.c = { key: 'fs', x, z, cs: x1 - x, sn: -(z1 - z), hw: 2.8, D: 3, small: 1, q: .1, arc: 1.3, y: 1, r: .2, col: 0xe2392f, kind: 'foursquare', vmin: .6, vpad: .3, reach: 1.5, d0: 1.3, d1: .9, t0: 0, t1: 1, tn: 10 }; } return S.c; }
function table() { const R = G.in; if (!R || R.kind !== 'center') return null; return R.table || (R.table = { key: 'p' + R.ox + ',' + R.oz, x: R.ox - 8, z: R.oz + 9.4, cs: 1, sn: 0, hw: .7, D: 1.3, tap: 1, q: .05, arc: .32, y: 1.05, r: .06, col: 0xffffff, kind: 'in_pingpong', vmin: .3, vpad: .15, reach: 0, d0: .95, d1: .62, t0: 1, t1: 0, tn: 6 }); }
const local = (c, x, z) => [(x - c.x) * c.cs - (z - c.z) * c.sn, (x - c.x) * c.sn + (z - c.z) * c.cs];
const world = (c, u, v) => [c.x + u * c.cs + v * c.sn, c.z - u * c.sn + v * c.cs];
const onCourt = (c, x, z) => { const [u, v] = local(c, x, z), a = Math.abs(v); return c.tap ? Math.abs(u) < 1.7 && a > 1.25 && a < 3.4 : c.small ? Math.abs(u) < 3.6 && a > .3 && a < 3.6 : Math.abs(u) < c.hw + 1.5 && a > .8 && a < c.D + 2.5; };
function courtAt(x, z) { if (x >= EAST) { const c = table(); return c && hyp(c.x - x, c.z - z) < 6 ? c : null; } const f = square(); if (f && hyp(f.x - x, f.z - z) < 6) return f; let bd = 26, b = null; for (const p of W.courts) if (p.t === 'net') { const d = hyp(p.x - x, p.z - z); if (d < bd) { bd = d; b = p; } } return b && court(b); }
function myCourt() { const me = G.me; if (me.veh || me.ride || me.sit) return null; const c = courtAt(me.x, me.z); return c && onCourt(c, me.x, me.z) ? c : null; }
function partner(c, side) { let b = null, bd = 1e9; for (const o of G.others.values()) { if (!o.has || o.v || !onCourt(c, o.x, o.z)) continue; const [u, v] = local(c, o.x, o.z); if (Math.sign(v) !== side) continue; const d = Math.abs(u) + Math.abs(v); if (d < bd) { bd = d; b = o; } } return b; }
function land(c, side, near) {                           // where the next ball comes down: somewhere the receiver can run to
  let u, v; if (c.tap) { u = (Math.random() - .5) * c.hw * 1.4; v = side * (.35 + Math.random() * .75); }
  else if (c.small) { u = (Math.random() - .5) * 4.8; v = side * (.6 + Math.random() * 2); }
  else if (near) { const a = Math.random() * 6.28, d = 1 + Math.random() * 3.2; u = near[0] + Math.cos(a) * d; v = near[1] + Math.sin(a) * d; }
  else { u = (Math.random() - .5) * 2 * c.hw; v = side * c.D * (.4 + Math.random() * .5); }
  return [clamp(u, -c.hw + .4, c.hw - .4), side * clamp(Math.abs(v), c.vmin, c.D - c.vpad)];
}
function fly(c, from, uv, n, o) {                       // start one flight of the ball over the net
  let R = rallies.get(c.key); if (!R) { R = { c, m: ball(c.r, c.col), mark: null }; rallies.set(c.key, R); }
  const [x, z] = world(c, uv[0], uv[1]); Object.assign(R, { from, to: [x, c.tap ? .82 : .25, z], uv, n, t: 0, dur: Math.max(c.d1, c.d0 - n * (c.tap ? .02 : .04)), mine: false, solo: false, auto: false, owner: 0, rest: 0 }, o);
  if (!c.tap) { if (!R.mark) { R.mark = new THREE.Mesh(new THREE.RingGeometry(.9, 1.15, 28), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: .85, side: THREE.DoubleSide })); R.mark.rotation.x = -Math.PI / 2; scene.add(R.mark); } R.mark.position.set(x, .26, z); R.mark.scale.setScalar(c.small ? .65 : 1); R.mark.visible = !!R.mine; }
  return R;
}
const far = (c, side) => { const [x, z] = world(c, 0, side * c.D * .7); return [x, c.y, z]; };
const pack = (c, uv, n, solo, auto) => (clamp(Math.round(uv[0] / c.q) + 64, 0, 127)) | (clamp(Math.round(uv[1] / c.q) + 64, 0, 127) << 7) | (Math.min(n, 255) << 14) | (solo ? 1 << 22 : 0) | (auto ? 1 << 23 : 0);
function hit(c, n) {                                    // I serve or return
  const me = G.me, [, v] = local(c, me.x, me.z), side = -Math.sign(v) || 1, p = partner(c, side), uv = land(c, side, p && local(c, p.x, p.z));
  fly(c, [me.x, (me.y || 0) + c.y, me.z], uv, n + 1, { solo: !p, owner: -1 }); send(FX.hit, pack(c, uv, n + 1, !p, 0));
  me.h = Math.atan2(c.x - me.x, c.z - me.z); me.emote = { anim: 6, until: G.t + .35 }; G.sfx('kick');
  if (!n) tick(c.kind, c.t0); cheer(c, n + 1);
}
function cheer(c, n) { if (n === c.tn) tick(c.kind, c.t1); }
function over(R, mine) {                                 // the rally ends; anyone may serve again
  const c = R.c, n = R.n, top = Math.max(best.get(c.key) || 0, n); best.set(c.key, top);
  if (mine || onCourt(c, G.me.x, G.me.z)) { G.toast(n >= 2 ? `A rally of ${n}! ${top > n ? `Best today: ${top}. ` : n >= 4 ? 'That is the best today! ' : ''}Serve again.` : 'Serve again!'); G.sfx(n >= 4 ? 'win' : 'plop'); }
  gone(R.m); gone(R.mark); rallies.delete(c.key);
}
function rally(dt) {
  const me = G.me;
  for (const R of rallies.values()) {
    const c = R.c, was = R.t; R.t += dt / R.dur; const t = Math.min(1, R.t);
    R.m.position.set(R.from[0] + (R.to[0] - R.from[0]) * t, R.from[1] + (R.to[1] - R.from[1]) * t + c.arc * 4 * t * (1 - t), R.from[2] + (R.to[2] - R.from[2]) * t);
    if (R.t < 1) continue;
    if (R.t > 1) R.m.position.y = R.to[1] + Math.abs(Math.sin((R.t - 1) * 5)) * Math.max(0, .5 - (R.t - 1) * .4) * (c.tap ? .3 : 1);
    if (R.mine) {
      if (c.tap) { if (R.t > 1.16) { send(FX.miss, R.n); over(R, true); } }
      else if (was < 1) { if (hyp(me.x - R.to[0], me.z - R.to[2]) < c.reach && !me.veh) hit(c, R.n); else { send(FX.miss, R.n); over(R, true); } }
    } else if (R.owner === -1 && R.solo) {                // playing alone: the ball comes back to a spot near me
      if (!onCourt(c, me.x, me.z)) { over(R, false); continue; }
      const [u, v] = local(c, me.x, me.z), uv = land(c, Math.sign(v) || 1, [u, v]); fly(c, R.to.slice(), uv, R.n, { mine: true, auto: true, owner: -1, solo: true }); send(FX.hit, pack(c, uv, R.n, 1, 1));
    } else { R.rest += dt; if (R.rest > 3) { gone(R.m); gone(R.mark); rallies.delete(c.key); } }
  }
  if (!me.veh && me.y > .55 && G.t > jumped) { const c = courtAt(me.x, me.z); if (c && c.kind === 'net' && !c.hi) { const [u, v] = local(c, me.x, me.z); if (Math.abs(v) < .9 && Math.abs(u) < c.hw) { jumped = G.t + 6; tick('net', 2); } } }
}
function tapHit(R) { if (R.t > .5 && R.t < 1.16) hit(R.c, R.n); }

// ---------- sports action cues ----------
const courtIcon = c => c.tap ? '🏓' : c.hi || c.small ? '🏐' : '🎾';
const sportCue = (label, icon, fn, readiness) => ({
  label, icon, fn, cue: 'sport',
  ...(readiness === undefined ? {} : { status: readiness ? 'Now!' : 'Wait…', hot: readiness }),
});
// while something is in play
export function sportBusy() { if (!G) return null;  // before initSports, e.g. in unit tests
  { const x = busyMore(); if (x) return x; }
  if (aim) return sportCue('Throw!', aim.s.k === 'disc' ? '🥏' : '🏀', () => hoopTap(aim.s), green());
  const c = rallies.size ? myCourt() : null, R = c && rallies.get(c.key); if (!R) return null;
  if (R.mine && c.tap) return sportCue('Hit!', courtIcon(c), () => tapHit(R), R.t > .5 && R.t < 1.16);
  return sportCue(R.mine ? 'Run to the ring!' : 'Nice hit!', courtIcon(c), () => {});
}
// when you could start something here
export function sportAction() { if (!G) return null;  // before initSports, e.g. in unit tests
  { const x = actionMore(); if (x) return x; }
  const me = G.me, c = myCourt(); if (c) return sportCue(c.tap ? 'Serve the ping-pong ball' : c.small ? 'Serve the four square ball' : c.hi ? 'Serve the volleyball' : 'Serve', courtIcon(c), () => hit(c, 0));
  const h = indoorHoop(); if (h && !me.veh && !me.sit) { const d = hyp(h.tx - me.x, h.tz - me.z); if (d > 1.6 && d < 5.8) return sportCue('Shoot!', '🏀', () => hoopTap(h)); }
  return null;
}

// ---------- what friends are doing ----------
export function sportFx(o, k, d) {
  if (!Number.isInteger(d) || d < 0) return; const me = G.me, near = hyp(o.x - me.x, o.z - me.z) < 90;
  if (k >= FX.tether) return fxMore(o, k, d);
  if (k === FX.goal) { const b = G.ents.get('s' + d); if (!b || b.type !== 'ball' || !near) return; b.vx = b.vz = 0; G.toast(`${o.name} scored! ⚽ ${count(b.id, o.name)}`); G.sfx('win'); o.emote = { anim: 7, until: G.t + 1.5 }; }
  else if (k === FX.save) { if (near) G.toast(`What a save by ${o.name}!`); }
  else if (k === FX.shot) {
    let s = null; if (o.x >= EAST) { s = indoorHoop(); if (s && hyp(s.tx - o.x, s.tz - o.z) > 8) s = null; } else { const kind = d & 4 ? 'disc' : 'hoop'; let bd = 12; for (const q of W.spots) if (q.k === kind) { const dd = hyp(q.tx - o.x, q.tz - o.z); if (dd < bd) { bd = dd; s = q; } } }
    if (s && near) { throwBall(o, s, !!(d & 1), !!(d & 2), false); o.emote = { anim: 7, until: G.t + .7 }; }
  } else if (k === FX.hit) {
    const c = courtAt(o.x, o.z); if (!c || !near) return; const n = (d >> 14) & 255, solo = !!(d & 1 << 22), auto = !!(d & 1 << 23), side = ((d >> 7) & 127) >= 64 ? 1 : -1;
    const uv = [clamp(((d & 127) - 64) * c.q, -c.hw, c.hw), side * clamp(Math.abs((((d >> 7) & 127) - 64) * c.q), .2, c.D)], old = rallies.get(c.key);
    const [, mv] = local(c, me.x, me.z), mine = !solo && !auto && onCourt(c, me.x, me.z) && Math.sign(mv) === side && !me.veh;
    fly(c, auto ? (old ? old.to.slice() : far(c, -side)) : [o.x, (o.y || 0) + c.y, o.z], uv, n, { mine, solo, auto, owner: o.id });
    if (!auto) o.emote = { anim: 6, until: G.t + .35 }; if (mine) cheer(c, n);
  } else if (k === FX.miss) { const c = courtAt(o.x, o.z), R = c && rallies.get(c.key); if (R && !(R.owner === -1 && R.solo)) over(R, false); }
}

// ---------- tetherball ----------
// The ball swings round the pole. Tap “Hit!” as it passes you to send it back the other way, a little faster each time.
let T = null;
function tether() {
  const S = school(); if (!S || !S.t) return null;
  if (!T) { const [x, z] = S.Q(-6, 6); T = { x, z, th: 0, w: 0, n: 0, m: ball(.2, 0xffd23f), line: new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xf4f4f4 })) }; T.line.frustumCulled = false; scene.add(T.line); }
  return T;
}
const myAngle = t => Math.atan2(G.me.z - t.z, G.me.x - t.x), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
function tetherHit(t) {
  const start = !t.w; if (!start && (G.t < t.cool || Math.abs(wrap(t.th - myAngle(t))) > .75)) return; t.cool = G.t + .7;      // one hit each time it comes round
  if (start) { t.th = myAngle(t); t.w = 3.2; t.n = 1; } else { t.w = -Math.sign(t.w) * Math.min(7, Math.abs(t.w) + .5); t.n++; }
  G.me.emote = { anim: 6, until: G.t + .35 }; G.sfx('kick'); if (t.n === 5) tick('tether', 0);
  send(FX.tether, Math.round((wrap(t.th) + Math.PI) / 6.2832 * 255) | (t.w > 0 ? 256 : 0) | (Math.round(Math.abs(t.w) * 10) << 9) | (Math.min(t.n, 255) << 16));
}
function tetherball(dt) {
  const me = G.me; if (G.in || !school() || hyp(me.x - school().t.x, me.z - school().t.z) > 70) { if (T) { T.m.visible = T.line.visible = false; } return; }
  const t = tether(); t.m.visible = t.line.visible = true;
  if (t.w) { t.th += t.w * dt; t.w *= Math.exp(-dt * .14); if (Math.abs(t.w) < 1.5) { if (hyp(me.x - t.x, me.z - t.z) < 8) { G.toast(t.n >= 2 ? `${t.n} hits in a row! 🏐 Hit it again.` : 'Hit it again!'); G.sfx(t.n >= 5 ? 'win' : 'plop'); } t.w = 0; t.n = 0; } }
  const r = t.w ? 1.2 : .3, y = t.w ? 1.7 : 1.1; t.m.position.set(t.x + Math.cos(t.th) * r, y, t.z + Math.sin(t.th) * r);
  const p = t.line.geometry.attributes.position; p.setXYZ(0, t.x, 3, t.z); p.setXYZ(1, t.m.position.x, y, t.m.position.z); p.needsUpdate = true;
}

// ---------- hopscotch ----------
// Eight painted squares. Each tap is one hop; at the far end you can hop all the way back.
let hop = null;
function hopTo(i) { const S = school(), me = G.me, [x, z] = S.Q(4, -10.5 + i * 1.1 + .55); hop.from = [me.x, me.z]; hop.to = [x, z]; hop.t = 0; hop.i = i; me.vy = 5.2; me.h = Math.atan2(x - me.x, z - me.z); G.sfx('jump'); }
function hopStart() { const S = school(), me = G.me, [x, z] = S.Q(4, -11.6); me.x = x; me.z = z; me.speed = 0; hop = { i: -1, dir: 1, t: 1, from: [x, z], to: [x, z] }; G.toast('Tap “Hop!” for each square.'); }
function hopTap() {
  if (hop.t < 1) return; const n = hop.i + hop.dir;
  if (n > 7) { if (G.journal['✅ ' + THINGS.hopscotch.list[0][0]]) G.toast('All eight squares! Now hop back.'); else thing('hopscotch', 0); hop.dir = -1; G.me.h += Math.PI; return; }
  if (n < 0) { G.did?.('hopscotch'); if (G.journal['✅ ' + THINGS.hopscotch.list[1][0]]) { G.toast('There and back again. Well hopped!'); G.sfx('win'); } else thing('hopscotch', 1); hop = null; return; }
  hopTo(n);
}
function hopscotch(dt) {
  if (!hop) return; const me = G.me; if (Math.abs(G.input.x) + Math.abs(G.input.y) > .5 || me.veh) { hop = null; return; }
  if (hop.t < 1) { hop.t = Math.min(1, hop.t + dt / .42); me.x = hop.from[0] + (hop.to[0] - hop.from[0]) * hop.t; me.z = hop.from[1] + (hop.to[1] - hop.from[1]) * hop.t; me.speed = 0; }
}

// ---------- baseball ----------
// A pitch comes in; tap “Swing!” as it arrives. The better the timing, the farther it flies. A friend on the field can run under it and catch it.
let bat = null; const flies = [];
function pitch() { const me = G.me; if (!bat) bat = { n: 0, m: ball(.11, 0xffffff) }; bat.t = 0; bat.n++; bat.m.visible = true; bat.from = [me.x + Math.sin(me.h) * 14, 1.3, me.z + Math.cos(me.h) * 14]; bat.at = [me.x + Math.sin(me.h) * .6, 1.1, me.z + Math.cos(me.h) * .6]; bat.x = me.x; bat.z = me.z; }
function endBat() { if (bat) { gone(bat.m); bat = null; } }
export const canSwing = t => t >= .77 && t <= 1.09;
function swing() {
  const me = G.me, err = Math.abs(bat.t - .93); if (bat.t < .6) return;                     // far too early: wait for it
  if (!canSwing(bat.t)) { G.toast(bat.n < 3 ? 'Swing and a miss! Here comes another one.' : 'Good swings! Come back for more pitches.'); G.sfx('plop'); me.emote = { anim: 12, until: G.t + .5 }; if (bat.n < 3) pitch(); else endBat(); return; }
  const dist = Math.round(22 + (1 - err / .16) * 68), a = me.h + (Math.random() - .5) * .9, code = Math.round(wrap(a) / 6.2832 * 255 + 127.5) | (dist << 8);
  fly2([me.x, 1.2, me.z], a, dist, { by: 'me' }); send(FX.bat, code); G.sfx('kick'); me.emote = { anim: 7, until: G.t + 1.2 }; endBat();
}
function fly2(from, a, dist, o) {
  const to = [from[0] + Math.sin(a) * dist, .25, from[2] + Math.cos(a) * dist], f = { m: ball(.13, 0xffffff), from, to, t: 0, dur: 2.2 + dist * .04, arc: 4 + dist * .2, dist, mark: null, ...o };
  if (f.catcher) { f.mark = new THREE.Mesh(new THREE.RingGeometry(.9, 1.15, 28), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: .85, side: THREE.DoubleSide })); f.mark.rotation.x = -Math.PI / 2; f.mark.position.set(to[0], .3, to[2]); scene.add(f.mark); }
  flies.push(f);
}
function baseball(dt) {
  const me = G.me;
  if (bat) { bat.t += dt / 1.25; const t = Math.min(1.25, bat.t); bat.m.position.set(bat.from[0] + (bat.at[0] - bat.from[0]) * t, bat.from[1] + (bat.at[1] - bat.from[1]) * t + .6 * 4 * t * (1 - t), bat.from[2] + (bat.at[2] - bat.from[2]) * t);
    if (hyp(me.x - bat.x, me.z - bat.z) > 2 || me.veh) endBat(); else if (bat.t > 1.25) { if (bat.n < 3) { G.toast('It went by! Here comes another one.'); pitch(); } else { G.toast('Come back for more pitches any time.'); endBat(); } } }
  for (let i = flies.length - 1; i >= 0; i--) {
    const f = flies[i], was = f.t; f.t += dt / f.dur; const t = Math.min(1, f.t); f.m.position.set(f.from[0] + (f.to[0] - f.from[0]) * t, f.from[1] + (f.to[1] - f.from[1]) * t + f.arc * 4 * t * (1 - t), f.from[2] + (f.to[2] - f.from[2]) * t);
    if (was < 1 && f.t >= 1) {
      const got = f.catcher && !me.veh && hyp(me.x - f.to[0], me.z - f.to[2]) < 3;
      if (got) { f.m.visible = false; G.sfx('win'); G.did?.('catch'); me.emote = { anim: 7, until: G.t + 1.5 }; if (G.journal['✅ ' + THINGS.ball.list[2][0]]) G.toast(f.by === 'drill' ? 'Got it! Right in the glove. 🧤' : `You caught ${f.by}'s hit! 🧤`); else thing('ball', 2); if (f.by !== 'drill') send(FX.caught, 0); }
      else if (f.by === 'me') { G.did?.('hit'); if (f.dist >= 60) { if (G.journal['✅ ' + THINGS.ball.list[0][0]]) G.toast(`HOME RUN! ⚾ It flew ${howLong(f.dist)}.`); else thing('ball', 0); G.sfx('win'); } else G.toast(`Crack! ⚾ It flew ${howLong(f.dist)}. Swing right as it arrives for a home run.`); }
      else if (f.by === 'drill') { G.toast('It dropped just out of reach. Try again!'); G.sfx('plop'); }
    }
    if (f.t > 1.5) { gone(f.m); gone(f.mark); flies.splice(i, 1); }
  }
}
function flyDrill() { const me = G.me, a = Math.random() * 6.28; fly2([me.x, 1.4, me.z], a, 7 + Math.random() * 8, { by: 'drill', catcher: true, dur: 3, arc: 9 }); G.toast('Pop fly! Run to the yellow ring.'); G.sfx('kick'); }

// ---------- a race and the long jump ----------
let race = null, leap = null; const bestRun = {};
function startRace(mine, kind, i) { const me = G.me; race = { go: G.t + 3, said: 0, x: me.x, z: me.z, kind, i }; G.toast(mine === true ? 'A 50 metre dash. Hold forward to run when it says GO!' : `${mine} says: race you! Ready…`); if (mine === true) send(FX.race, 0); }
function running() {
  const me = G.me;
  if (G.in || me.veh || me.ride || me.sit) { race = leap = null; return; }
  if (race) {
    if (G.t < race.go) { if (!race.said && G.t > race.go - 1.4) { race.said = 1; G.toast('Set…'); G.sfx('blip'); } race.x = me.x; race.z = me.z; }
    else { if (race.said < 2) { race.said = 2; G.toast('GO! 🏃'); G.sfx('bell'); }
      if (hyp(me.x - race.x, me.z - race.z) >= 50) { const s = Math.round((G.t - race.go) * 10) / 10, b = bestRun.t = Math.min(bestRun.t || 99, s), r = race; race = null; G.sfx('win'); me.emote = { anim: 7, until: G.t + 1.5 }; send(FX.finish, Math.round(s * 10)); if (r.kind && !G.journal['✅ ' + THINGS[r.kind].list[r.i][0]]) thing(r.kind, r.i); else G.toast(`50 metres in ${s} seconds! 🏅 ${b < s ? `Your best today: ${b}.` : 'Your best today!'}`); }
      else if (G.t - race.go > 45) race = null; }
  }
  if (leap) { const up = me.y > .25 && !me.veh;
    if (!leap.air && up) { leap.air = 1; leap.x = me.x; leap.z = me.z; }
    else if (leap.air && !up) { const d = Math.round(hyp(me.x - leap.x, me.z - leap.z) * 10) / 10; leap = null; if (!G.journal['✅ ' + THINGS.track.list[1][0]]) thing('track', 1); else G.toast(`You jumped ${howLong(d)}! 🦘`); G.sfx('win'); }
    else if (G.t > leap.until) leap = null; }
}
// a thing on a zone's list that is a real game. Returns true when it has started one.
export function zoneGame(kind, i) {
  const me = G.me; if (me.veh || me.sit) return false;
  if (kind === 'ball' && i === 0) { if (!bat) { G.toast('Here comes the pitch. Tap “Swing!” as the ball reaches you.'); pitch(); } return true; }
  if (kind === 'ball' && i === 2) { flyDrill(); return true; }
  if (kind === 'track' && i === 0 || kind === 'recess' && i === 1) { if (!race) startRace(true, kind, i); return true; }
  if (kind === 'track' && i === 1) { leap = { until: G.t + 20 }; G.toast('Take a run-up, then tap Jump!'); return true; }
  return false;
}

function busyMore() {
  if (bat) return sportCue('Swing!', '⚾', swing, canSwing(bat.t));
  if (hop) return sportCue(hop.dir > 0 ? 'Hop!' : 'Hop back!', '👟', hopTap, hop.t >= 1);
  if (race) {
    const progress = Math.min(50, Math.floor(hyp(G.me.x - race.x, G.me.z - race.z)));
    const status = G.t < race.go ? String(Math.ceil(race.go - G.t)) : progress + '/50m';
    return { ...sportCue('Stop race', '🏃', () => { race = null; G.toast('Race ended. Play again any time.'); }), status };
  }
  if (leap) return { ...sportCue('Stop jump', '🦘', () => { leap = null; }), status: 'Jump!' };
  return null;
}
function actionMore() {
  const me = G.me, S = !G.in && !me.veh && !me.sit && school(); if (!S) return null;
  if (T && S.t) { const d = hyp(me.x - T.x, me.z - T.z); if (d > .8 && d < 2.7) return T.w ? sportCue('Hit!', '🏐', () => tetherHit(T), G.t >= (T.cool || 0) && Math.abs(wrap(T.th - myAngle(T))) < .75) : sportCue('Hit the tetherball', '🏐', () => tetherHit(T)); }
  if (S.h && hyp(me.x - S.h.x, me.z - S.h.z) < S.h.r) return sportCue('Play hopscotch', '👟', hopStart);
  return null;
}
function fxMore(o, k, d) {
  const me = G.me, far = hyp(o.x - me.x, o.z - me.z);
  if (k === FX.tether) { const t = !G.in && school() && tether(); if (!t || far > 80) return; t.th = (d & 255) / 255 * 6.2832 - Math.PI; t.w = (d & 256 ? 1 : -1) * clamp(((d >> 9) & 127) / 10, 0, 7); t.n = (d >> 16) & 255; o.emote = { anim: 6, until: G.t + .35 }; if (t.n === 5 && hyp(me.x - t.x, me.z - t.z) < 3) tick('tether', 0); }
  else if (k === FX.bat) { if (far > 160 || G.in) return; fly2([o.x, 1.2, o.z], ((d & 255) - 127.5) / 255 * 6.2832, clamp(d >> 8, 5, 95), { by: o.name, catcher: true }); o.emote = { anim: 7, until: G.t + 1.2 }; if (far < 120) G.toast(`${o.name} hit the ball! Run to the yellow ring to catch it.`); }
  else if (k === FX.caught) { if (far < 160) G.toast(`${o.name} caught it! 🧤 Great catch.`); }
  else if (k === FX.race) { if (far < 12 && !race && !me.veh && !G.in) startRace(o.name); }
  else if (k === FX.finish) { if (far < 150 && d < 1000) G.toast(`${o.name} ran 50 metres in ${d / 10} seconds! 🏅`); }
}

// Map travel ends active challenges instead of completing them by accident.
export function cancelSports() {
  stopAim(); endBat();
  hop = race = leap = null;
}

export function updateSports(dt, balls) { soccer(balls); basketball(dt); rally(dt); tetherball(dt); hopscotch(dt); baseball(dt); running(); }
