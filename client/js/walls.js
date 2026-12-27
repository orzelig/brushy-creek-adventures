// Exact distance to the walls of buildings.
// The world grid has 2 m cells, so the grid alone lets a kid stand with the head, the backpack or a foot inside a wall.
// wallIndex(buildings, cell) gives wall(x, z, r, out): it moves the point out until it is r metres from each wall,
// writes the result to out.x and out.z, and sets out.hit when the point moved. A point inside a building is not moved.
const WB = 16, hyp = Math.hypot;
export function wallIndex(buildings, cell) {
  const walls = new Map(), put = (k, ax, az, bx, bz) => { let l = walls.get(k); if (!l) walls.set(k, l = []); l.push(ax, az, bx, bz); };
  for (const b of buildings) { const p = b.p, n = p.length / 2 - 1; if (n < 3) continue;
    for (let i = 0; i < n; i++) { const ax = p[i * 2], az = p[i * 2 + 1], bx = p[i * 2 + 2], bz = p[i * 2 + 3]; if (hyp(bx - ax, bz - az) < .05) continue;
      for (let gx = Math.floor((Math.min(ax, bx) - 1) / WB); gx <= Math.floor((Math.max(ax, bx) + 1) / WB); gx++) for (let gz = Math.floor((Math.min(az, bz) - 1) / WB); gz <= Math.floor((Math.max(az, bz) + 1) / WB); gz++) put(gx + ',' + gz, ax, az, bx, bz); } }
  for (const [k, l] of walls) walls.set(k, new Float32Array(l));      // compact lists: half the memory of number lists
  return (x, z, r, out) => { out.x = x; out.z = z; out.hit = false; const l = walls.get(Math.floor(x / WB) + ',' + Math.floor(z / WB)); if (!l) return out;
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < l.length; i += 4) { const ax = l[i], az = l[i + 1], dx = l[i + 2] - ax, dz = l[i + 3] - az, k = Math.max(0, Math.min(1, ((out.x - ax) * dx + (out.z - az) * dz) / (dx * dx + dz * dz))), qx = ax + dx * k, qz = az + dz * k, ex = out.x - qx, ez = out.z - qz, d = hyp(ex, ez);
      if (d >= r - 1e-9 || cell(out.x, out.z) === 1) continue; let ux = ex / (d || 1), uz = ez / (d || 1);
      if (d < .02) { const len = hyp(dx, dz); ux = -dz / len; uz = dx / len; if (cell(qx + ux * 1.3, qz + uz * 1.3) === 1) { ux = -ux; uz = -uz; } }      // on the line itself: go to the open side
      out.x = qx + ux * r; out.z = qz + uz * r; out.hit = true; }
    return out; };
}
