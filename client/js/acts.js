// Activities with a start, an action and an end: the kid walks to a thing, the hands touch it, the thing moves.
// This file has the small tools for that: soft timing, paths, and an arm that puts its hand on a point.
// The activities of each room are in the room's own file (see cafe.js), and indoor.js runs them.
//
// Parents: an activity is a list of moments. seg(t, 1, 1.5) goes softly from 0 to 1 between second 1 and second 1.5.
// c.hand(0, point) puts the right hand on a point of the room, c.hand(1, point) the left hand.
import * as THREE from 'three';

export const sm = k => { k = k < 0 ? 0 : k > 1 ? 1 : k; return k * k * (3 - 2 * k); };
export const seg = (t, a, b) => sm((t - a) / (b - a));
// up between a and b, flat, and down again between c and d
export const hold = (t, a, b, c, d) => Math.min(seg(t, a, b), 1 - seg(t, c, d));
export const mix = (a, b, k) => a + (b - a) * k;
export const mix3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
// from a to b with a rise in the middle, as when a hand carries a thing over an edge
export const arc = (a, b, k, lift = .15) => [mix(a[0], b[0], k), mix(a[1], b[1], k) + lift * 4 * k * (1 - k), mix(a[2], b[2], k)];
// through a list of [time, point]: the point at time t, with a soft start and stop on each part
export function path(t, keys, lift = 0) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) { const k = seg(t, keys[i - 1][0], keys[i][0]); return lift ? arc(keys[i - 1][1], keys[i][1], k, lift) : mix3(keys[i - 1][1], keys[i][1], k); }
  return keys[keys.length - 1][1];
}

// a number through a list of [time, value], with a soft start and stop on each part
export function ramp(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) return mix(keys[i - 1][1], keys[i][1], seg(t, keys[i - 1][0], keys[i][0]));
  return keys[keys.length - 1][1];
}
// ----- small tools for the things of a room -----
export const set = (o, p) => { const q = o.parent.userData.room ? null : o.parent.position; if (q) o.position.set(p[0] - q.x, p[1] - q.y, p[2] - q.z); else o.position.set(p[0], p[1], p[2]); };      // put a thing at a point of the room (a thing on a tray is counted from the tray)
export const keep = m => { m.userData.full = m.scale.clone(); return m; };          // remember the full size of a part
export const size = (o, s) => { s = Math.max(s, 1e-4); if (o.userData.full) o.scale.copy(o.userData.full).multiplyScalar(s); else o.scale.setScalar(s); };
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

// Bring a thing to the mouth with hand i (0 right, 1 left) from the point `from`, starting at second t0, and eat it in three bites.
// A drink is sipped three times instead and stays whole. The hand holds the thing from below, in front of the chin.
export function eat(c, o, from, t0, i = 0, drink = false, both = false) {
  const s = i ? 1 : -1, t = c.t, k = seg(t, t0, t0 + .5), food = arc(from, c.body(s * .03, 1.25, .45), k, .06), bites = [t0 + .62, t0 + .94, t0 + 1.26], here = c.spot(0, 0, 0), off = (x, y, z) => { const q = c.spot(x, y, z); return [q[0] - here[0], q[1] - here[1], q[2] - here[2]]; };
  const w = drink ? 1 : 1 - seg(t, t0 + 1.4, t0 + 1.8);
  for (const j of both ? [i, 1 - i] : [i]) { const q = j === i ? s : -s; c.hand(j, add(food, mix3(both ? off(q * .17, .02, -.08) : off(q * .01, -.05, -.05), off(q * (both ? .13 : .1), -.14, -.06), k)), w); }
  c.head(.34 * hold(t, t0 + .25, t0 + .5, t0 + 1.3, t0 + 1.6));
  let left = 1, open = false; for (const b of bites) { left -= seg(t, b, b + .06) / 3; if (t > b - .14 && t < b + .04) open = true; c.sfx(b, 'pop', .5); }
  c.mouth(open); set(o, food);
  if (drink) o.rotation.x = .7 * Math.max(...bites.map(b => hold(t, b - .14, b, b + .08, b + .2))); else size(o, Math.max(0, left));
  return food;
}


export const UPPER = .24, FORE = .19;          // shoulder to elbow, elbow to the middle of the hand (see makeKid in models.js)
const v = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), x = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), XA = new THREE.Vector3(1, 0, 0);

// A point of the world in the kid's own frame (x to the kid's left, y up, z to the front).
export function toKid(p, wx, wy, wz, out = []) {
  const dx = wx - p.x, dz = wz - p.z, s = Math.sin(p.h), c = Math.cos(p.h);
  out[0] = dx * c - dz * s; out[1] = wy - p.y; out[2] = dx * s + dz * c; return out;
}
// Put the hand of arm i (0: right, 1: left) on a point of the kid's frame. The elbow bends down and out, as a real one does.
// w: 0 leaves the arm where the pose put it, 1 puts the hand on the point. Call after poseKid.
export function reach(u, i, px, py, pz, w = 1) {
  if (w <= 0) return; const arm = u.arms[i], fore = arm.children[2], side = arm.userData.side || (i ? 1 : -1);
  v.set(px, py, pz).sub(u.inner.position).applyQuaternion(q.copy(u.inner.quaternion).invert()).sub(arm.position);
  const far = UPPER + FORE - .004, d = Math.max(.1, Math.min(far, v.length())); v.normalize();
  const bendAt = Math.PI - Math.acos(Math.max(-1, Math.min(1, (UPPER * UPPER + FORE * FORE - d * d) / (2 * UPPER * FORE))));
  const lift = Math.acos(Math.max(-1, Math.min(1, (UPPER * UPPER + d * d - FORE * FORE) / (2 * UPPER * d))));
  y.copy(v).negate();                                           // the arm hangs along its own -y
  z.set(-side * .55, .75, .5); z.addScaledVector(y, -z.dot(y)); // the elbow goes to the arm's own -z: down, out and a little back
  if (z.lengthSq() < 1e-6) z.set(0, 0, 1); z.normalize(); x.crossVectors(y, z);
  q.setFromRotationMatrix(m.makeBasis(x, y, z)).multiply(q2.setFromAxisAngle(XA, lift));
  if (w >= 1) { arm.quaternion.copy(q); fore.rotation.x = -bendAt; } else { arm.quaternion.slerp(q, w); fore.rotation.x = mix(fore.rotation.x, -bendAt, w); }
}
// Where the middle of a hand is, in the kid's frame (for the tests, and to put a thing in a hand).
export function handAt(u, i, out = new THREE.Vector3()) {
  const arm = u.arms[i], fore = arm.children[2];
  out.set(0, -FORE, 0).applyAxisAngle(XA, fore.rotation.x); out.y -= UPPER; out.applyQuaternion(arm.quaternion).add(arm.position);
  return out.applyQuaternion(u.inner.quaternion).add(u.inner.position);
}
