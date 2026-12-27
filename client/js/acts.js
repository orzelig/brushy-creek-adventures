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
