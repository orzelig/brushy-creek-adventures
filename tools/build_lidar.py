#!/usr/bin/env python3
"""Measures the real world from the public USGS lidar survey and writes client/data/real.json:
  - for each building of map.json, the real height of its eaves and of its roof ridge;
  - the place and height of each real tree.
Run tools/fetch_lidar.py first. Needs: pip install laspy lazrs numpy scipy
Lidar: USGS 3DEP, US Government public domain. Buildings: (c) OpenStreetMap contributors (ODbL)."""
import glob, json, math, os, sys
import numpy as np, laspy
from multiprocessing import Pool
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'raw', 'lidar')
LAT0, LON0 = 30.50730725, -97.77215525          # the same origin as build_map.py
KX = math.cos(math.radians(LAT0)) * 111320; KZ = 110540
X0, Z0, X1, Z1 = -2400, -3760, 6450, 2840        # game metres, one cell for each metre
GW, GH = X1 - X0, Z1 - Z0

def part(files):
    ground = np.full(GW * GH, np.inf, np.float32); veg = np.full(GW * GH, -np.inf, np.float32); roof = np.full(GW * GH, -np.inf, np.float32)
    for f in files:
        try: las = laspy.read(f)
        except Exception as err: print('skipped', f, err); continue
        lon = np.asarray(las.x) * (180 / 20037508.34); lat = np.degrees(2 * np.arctan(np.exp(np.asarray(las.y) / 6378137)) - math.pi / 2)
        gx = np.floor((lon - LON0) * KX - X0).astype(np.int64); gz = np.floor(-(lat - LAT0) * KZ - Z0).astype(np.int64)
        ok = (gx >= 0) & (gx < GW) & (gz >= 0) & (gz < GH); k = (gz * GW + gx)[ok]; z = np.asarray(las.z, np.float32)[ok]; c = np.asarray(las.classification)[ok]
        m = c == 2; np.minimum.at(ground, k[m], z[m])
        m = (c >= 3) & (c <= 5); np.maximum.at(veg, k[m], z[m])
        m = c == 6; np.maximum.at(roof, k[m], z[m])
    return ground, veg, roof

def inside(p, x0, z0, w, h):                                 # cells whose centre is inside the polygon
    xs = x0 + .5 + np.arange(w); zs = z0 + .5 + np.arange(h); X, Z = np.meshgrid(xs, zs); hit = np.zeros(X.shape, bool)
    n = len(p) // 2
    for i in range(n):
        ax, az, bx, bz = p[i * 2], p[i * 2 + 1], p[(i + 1) % n * 2], p[(i + 1) % n * 2 + 1]
        if az == bz: continue
        cross = ((az > Z) != (bz > Z)) & (X < (bx - ax) * (Z - az) / (bz - az) + ax); hit ^= cross
    return hit

if __name__ == '__main__':
    files = sorted(glob.glob(os.path.join(SRC, '*.laz'))); print(len(files), 'lidar tiles')
    with Pool(4) as pool: parts = pool.map(part, [files[i::4] for i in range(4)])
    ground = np.minimum.reduce([p[0] for p in parts]).reshape(GH, GW); veg = np.maximum.reduce([p[1] for p in parts]).reshape(GH, GW); roof = np.maximum.reduce([p[2] for p in parts]).reshape(GH, GW)
    del parts
    # Fill the cells with no ground point (under roofs and thick trees) from the nearest cell that has one.
    gap = ~np.isfinite(ground); idx = ndimage.distance_transform_edt(gap, return_distances=False, return_indices=True); ground = ground[tuple(idx)]
    ground = ndimage.minimum_filter(ground, 3)
    print('ground from', float(ground.min()), 'to', float(ground.max()), 'm')

    M = json.load(open(os.path.join(HERE, '..', 'client', 'data', 'map.json')))
    heights = []; built = np.isfinite(roof); found = 0
    for b in M['buildings']:
        p = b['p']; xs, zs = p[0::2], p[1::2]
        x0, z0 = int(math.floor(min(xs))) - X0, int(math.floor(min(zs))) - Z0; x1, z1 = int(math.ceil(max(xs))) - X0, int(math.ceil(max(zs))) - Z0
        if x0 < 0 or z0 < 0 or x1 > GW or z1 > GH or x1 <= x0 or z1 <= z0: heights += [0, 0]; continue
        hit = inside(p, x0 + X0, z0 + Z0, x1 - x0, z1 - z0); r = roof[z0:z1, x0:x1]; g = ground[z0:z1, x0:x1]; use = hit & np.isfinite(r)
        if use.sum() < max(6, hit.sum() * .3): heights += [0, 0]; continue
        h = r[use] - float(np.median(g[hit])); eave, ridge = float(np.percentile(h, 12)), float(np.percentile(h, 97))
        if ridge < 2 or ridge > 60: heights += [0, 0]; continue
        heights += [round(max(2.2, eave), 1), round(ridge, 1)]; found += 1
    print(found, 'of', len(M['buildings']), 'buildings measured')

    # Trees: the tops of the leaf canopy. A tall tree keeps smaller tops away from its crown.
    crown = np.where(np.isfinite(veg) & ~ndimage.binary_dilation(built, iterations=1), veg - ground, 0).astype(np.float32); crown[crown > 40] = 0
    soft = ndimage.gaussian_filter(crown, 1.2); top = (soft == ndimage.maximum_filter(soft, 7)) & (soft > 2.2)
    zz, xx = np.nonzero(top); hh = ndimage.maximum_filter(crown, 5)[zz, xx]; order = np.argsort(-hh); taken = {}; trees = []
    for i in order:
        x, z, h = int(xx[i]), int(zz[i]), float(hh[i]); reach = max(3.5, min(9, h * .5)); cx, cz = x // 9, z // 9
        if any(math.hypot(x - a, z - c) < max(reach, r2) for dx in (-1, 0, 1) for dz in (-1, 0, 1) for a, c, r2 in taken.get((cx + dx, cz + dz), ())): continue
        taken.setdefault((cx, cz), []).append((x, z, reach)); trees += [x + X0, z + Z0, round(h)]
    print(len(trees) // 3, 'trees')
    out = os.path.join(HERE, '..', 'client', 'data', 'real.json')
    json.dump({'source': 'USGS 3DEP lidar, Central Texas 2017 (public domain)', 'heights': heights, 'trees': trees}, open(out, 'w'), separators=(',', ':'))
    print(os.path.getsize(out) // 1024, 'KB written')
