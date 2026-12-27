// Solid things with a shape and a height.
// Before, each solid thing was a circle on the ground with no height: a kid walked into the end of a log, and could not stand on a bench.
// Now each thing is a round post, a round top, a box or a dome, and each has a height. A kid on foot
//  - is kept out of a thing that is higher than the feet,
//  - stands on a thing that is at the feet or below them (a jump lands on it),
//  - walks up a small step without a jump.
// A list holds N numbers for each shape: x, z, bounding radius, height of the top, kind, a, b, rotation.
// For a box, a and b are half the width and half the depth. For a dome, a is the height of its centre and b is its radius up.
export const N = 8;
export const POST = 0, ROUND = 1, WALL = 2, BOX = 3, DOME = 4;      // POST and WALL are not for standing on
export const STEP = .3;          // a step this high needs no jump
export const REACH = 1.35;       // the highest edge that a kid can climb
const FOOT = .08, hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export const post = (l, x, z, r, h = 99) => { l.push(x, z, r, h, POST, 0, 0, 0); };
export const round = (l, x, z, r, h) => { l.push(x, z, r, h, ROUND, 0, 0, 0); };
// w lies along the local x axis and d along the local z axis, with the same rotation as box() in geo.js.
export const box = (l, x, z, w, d, rot, h, stand = true) => { l.push(x, z, hyp(w, d) / 2, h, stand ? BOX : WALL, w / 2, d / 2, rot); };
export const dome = (l, x, z, r, cy, ry) => { l.push(x, z, r, cy + ry, DOME, cy, ry, 0); };
export const standable = (l, i) => l[i + 4] === ROUND || l[i + 4] === BOX || l[i + 4] === DOME;

// The height of the top of shape i below the point (x, z), or -1 when the point is not above it or nobody can stand on it.
export function surface(l, i, x, z) {
  const k = l[i + 4]; if (k === POST || k === WALL) return -1; const dx = x - l[i], dz = z - l[i + 1];
  if (k === BOX) { const cs = Math.cos(l[i + 7]), sn = Math.sin(l[i + 7]); return Math.abs(dx * cs - dz * sn) <= l[i + 5] + FOOT && Math.abs(dx * sn + dz * cs) <= l[i + 6] + FOOT ? l[i + 3] : -1; }
  const d2 = dx * dx + dz * dz, r = l[i + 2]; if (k === ROUND) return d2 <= (r + FOOT) * (r + FOOT) ? l[i + 3] : -1;
  return d2 >= r * r ? -1 : l[i + 5] + l[i + 6] * Math.sqrt(1 - d2 / (r * r));
}
// The highest top below the point that feet at height y can stand on: at the feet, below them, or one step up. -1 when there is none.
export function floorAt(l, x, z, y, step = STEP) {
  let f = -1; for (let i = 0; i < l.length; i += N) { if (Math.abs(l[i] - x) > l[i + 2] + FOOT || Math.abs(l[i + 1] - z) > l[i + 2] + FOOT) continue; const s = surface(l, i, x, z); if (s > f && s <= y + step + (l[i + 4] === DOME ? .06 : 0)) f = s; }      // a slope gets a little more, so that feet at its edge find it
  return f;
}
// Is a body (a circle of radius rad, with the feet at height y) inside shape i? If so, out.nx, out.nz is the way out and out.d is how far.
// A thing to stand on does not hold back a body with the feet at its top, or one step below it.
export function pushOut(l, i, x, z, rad, y, step, out) {
  const k = l[i + 4], stand = k !== POST && k !== WALL; if (y + (stand ? step : 0) >= l[i + 3]) return false;
  const dx = x - l[i], dz = z - l[i + 1];
  if (k === BOX || k === WALL) {
    const cs = Math.cos(l[i + 7]), sn = Math.sin(l[i + 7]), hx = l[i + 5], hz = l[i + 6], lx = dx * cs - dz * sn, lz = dx * sn + dz * cs, ex = lx - clamp(lx, -hx, hx), ez = lz - clamp(lz, -hz, hz), d = hyp(ex, ez);
    if (d >= rad) return false; let ux, uz;
    if (d > 1e-6) { ux = ex / d; uz = ez / d; out.d = rad - d; }
    else { const px = hx - Math.abs(lx), pz = hz - Math.abs(lz); if (px < pz) { ux = lx < 0 ? -1 : 1; uz = 0; out.d = px + rad; } else { ux = 0; uz = lz < 0 ? -1 : 1; out.d = pz + rad; } }      // the centre is inside: leave through the nearest side
    out.nx = ux * cs + uz * sn; out.nz = -ux * sn + uz * cs; return true;
  }
  let R = l[i + 2];
  if (k === DOME) { const t = (y + step - l[i + 5]) / l[i + 6]; if (t >= 1) return false; if (t > 0) R *= Math.sqrt(1 - t * t); rad = 0; }      // a dome is narrower higher up, and feet can stand on its slope
  const d = hyp(dx, dz); if (d >= R + rad) return false;
  out.nx = d > 1e-6 ? dx / d : 1; out.nz = d > 1e-6 ? dz / d : 0; out.d = R + rad - d; return true;
}
// Where a kid stands after a climb onto shape i: a point on the top, a little in from the edge that the kid faces.
// (x, z) is the kid and (nx, nz) points from the shape to the kid.
export function topSpot(l, i, x, z, nx, nz, out, inset = .62) {
  const k = l[i + 4], dx = x - nx * inset - l[i], dz = z - nz * inset - l[i + 1];
  if (k === BOX) { const cs = Math.cos(l[i + 7]), sn = Math.sin(l[i + 7]), lx = clamp(dx * cs - dz * sn, -Math.max(0, l[i + 5] - .14), Math.max(0, l[i + 5] - .14)), lz = clamp(dx * sn + dz * cs, -Math.max(0, l[i + 6] - .14), Math.max(0, l[i + 6] - .14)); out.x = l[i] + lx * cs + lz * sn; out.z = l[i + 1] - lx * sn + lz * cs; }
  else { const d = hyp(dx, dz) || 1, m = Math.min(d, Math.max(0, l[i + 2] * (k === DOME ? .6 : 1) - .16)); out.x = l[i] + dx / d * m; out.z = l[i + 1] + dz / d * m; }
  out.y = surface(l, i, out.x, out.z); return out;
}
// For things on wheels, each shape is one or more circles on the ground, as before: x, z, radius.
export function circles(l, i, cs) {
  const k = l[i + 4];
  if (k === DOME) { if (l[i + 2] > .77) cs.push(l[i], l[i + 1], l[i + 2] * .82); return; }      // wheels roll past small rocks
  if (k === POST || k === ROUND) { cs.push(l[i], l[i + 1], l[i + 2]); return; }
  const hx = l[i + 5], hz = l[i + 6], long = Math.max(hx, hz), r = Math.max(Math.min(hx, hz), .3), c = Math.cos(l[i + 7]), s = Math.sin(l[i + 7]), ax = hx >= hz ? c : s, az = hx >= hz ? -s : c;
  if (long <= r * 1.3) { cs.push(l[i], l[i + 1], Math.max(long, r)); return; }
  const n = Math.ceil((long - r) * 2 / (1.4 * r)); for (let j = 0; j <= n; j++) { const t = -(long - r) + j * 2 * (long - r) / n; cs.push(l[i] + ax * t, l[i + 1] + az * t, r); }
}
