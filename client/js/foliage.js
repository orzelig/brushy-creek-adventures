// Storybook trees: flat tiers of pointed leaves, light at the top and dark at the bottom. The saw-tooth hem of
// each tier gives a leafy outline from every side, and far fewer triangles than separate leaves would need.
import * as THREE from 'three';

// Every player must see the same tree, so the uneven teeth come from a fixed sequence.
const uneven = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;

class Leaves {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.idx = []; }
  v(x, y, z, tone) {
    const l = Math.hypot(x, y + 1.2, z) || 1;                  // normals lean upwards, so the light stays flat and even
    this.pos.push(x, y, z); this.nor.push(x / l, (y + 1.2) / l, z / l); this.col.push(tone, tone, tone);
    return this.pos.length / 3 - 1;
  }
  // One tier: a skirt from (r0, y0) down to (r1, y1), with teeth that end near (r2, y2).
  skirt([r0, y0], [r1, y1], [r2, y2], teeth, turn, tone, rand) {
    const top = [], hem = [], step = Math.PI * 2 / teeth;
    for (let i = 0; i < teeth; i++) {
      const a = turn + i * step;
      top.push(this.v(Math.cos(a) * r0, y0, Math.sin(a) * r0, tone)); hem.push(this.v(Math.cos(a) * r1, y1, Math.sin(a) * r1, tone));
    }
    for (let i = 0; i < teeth; i++) {
      const j = (i + 1) % teeth, a = turn + (i + .32 + rand() * .36) * step, reach = .6 + rand() * .65;
      const tip = this.v(Math.cos(a) * (r1 + (r2 - r1) * reach), y1 + (y2 - y1) * reach, Math.sin(a) * (r1 + (r2 - r1) * reach), tone);
      if (r0 > 0) this.idx.push(top[i], top[j], hem[i]);
      this.idx.push(top[j], hem[j], hem[i], hem[i], hem[j], tip);
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx); g.computeBoundingSphere();
    return g;
  }
}

// A ball of leaves, about one unit in radius.
export function leafBall() {
  const L = new Leaves(), rand = uneven(71), at = (phi, r) => [Math.sin(phi) * r, Math.cos(phi) * r];
  const tiers = [[0, .62, 1.13], [.5, 1.13, 1.0], [1.0, 1.62, .84], [1.5, 2.1, .7], [2.0, 2.55, .58]];
  tiers.forEach(([from, to, tone], i) => L.skirt(at(from, .95), at(to, 1.03), at(to + .24, 1.1), i ? 18 : 12, i * 1.7, tone, rand));
  const under = L.v(0, -.88, 0, .52), ring = [];                // close the underside
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; ring.push(L.v(Math.cos(a) * .6, -.8, Math.sin(a) * .6, .52)); }
  for (let i = 0; i < 12; i++) L.idx.push(under, ring[i], ring[(i + 1) % 12]);
  return L.geometry();
}

// One layer of a conifer: two skirts of needles, one unit wide and one unit high.
export function needleCone() {
  const L = new Leaves(), rand = uneven(29);
  L.skirt([.46, .54], [.94, .1], [1.06, -.05], 18, .4, .72, rand);
  L.skirt([0, 1], [.6, .46], [.7, .32], 13, 0, 1.06, rand);
  return L.geometry();
}

// Far away only the shape and the tones matter.
export function toned(g, low, high) {
  const p = g.attributes.position, c = []; g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  for (let i = 0; i < p.count; i++) { const t = low + (high - low) * (p.getY(i) - min.y) / (max.y - min.y); c.push(t, t, t); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return g;
}

// Only trees close to the player get the full leaves. Each chunk keeps all of its trees in simple shapes; the
// trees within reach move out of the chunk's meshes into shared detailed ones, and move back as the player leaves.
export function createNearFoliage(scene, shapes, materials, capacity = 3000) {
  const near = shapes.map((shape, i) => {
    const m = new THREE.InstancedMesh(shape, materials[i], capacity);
    m.name = ['Near leaves', 'Near needles'][i]; m.count = 0; m.castShadow = false; m.frustumCulled = false;
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
    scene.add(m); return m;
  });
  const chunks = new Map();
  let lastX = Infinity, lastZ = Infinity, lastReach = 0, stale = true;
  const copy = (from, i, to) => {
    const n = to.count++;
    to.instanceMatrix.array.set(from.matrix.subarray(i * 16, i * 16 + 16), n * 16);
    to.instanceColor.array.set(from.color.subarray(i * 3, i * 3 + 3), n * 3);
  };
  const send = m => { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; };
  return {
    near,
    add(chunk) {
      const parts = chunk.foliage.map(mesh => mesh && { mesh, total: mesh.count, tree: Float32Array.from(mesh.userData.tree),
        matrix: mesh.instanceMatrix.array.slice(0, mesh.count * 16), color: mesh.instanceColor.array.slice(0, mesh.count * 3) });
      const box = [Infinity, Infinity, -Infinity, -Infinity];
      for (const p of parts) if (p) for (let i = 0; i < p.tree.length; i += 2) {
        box[0] = Math.min(box[0], p.tree[i]); box[1] = Math.min(box[1], p.tree[i + 1]);
        box[2] = Math.max(box[2], p.tree[i]); box[3] = Math.max(box[3], p.tree[i + 1]);
      }
      chunks.set(chunk, { parts, box, split: false }); stale = true;
    },
    remove(chunk) { if (chunks.delete(chunk)) stale = true; },
    update(x, z, reach) {
      if (!stale && reach === lastReach && Math.hypot(x - lastX, z - lastZ) < 8) return;
      lastX = x; lastZ = z; lastReach = reach; stale = false;
      for (const m of near) m.count = 0;
      for (const c of chunks.values()) {
        const [a, b, d, e] = c.box, close = Math.hypot(Math.max(a - x, 0, x - d), Math.max(b - z, 0, z - e)) < reach;
        if (!close && !c.split) continue;                       // still all in simple shapes
        c.split = close;
        c.parts.forEach((p, k) => {
          if (!p) return;
          p.mesh.count = 0;
          for (let i = 0; i < p.total; i++) {
            const inReach = close && near[k].count < capacity && Math.hypot(p.tree[i * 2] - x, p.tree[i * 2 + 1] - z) < reach;
            copy(p, i, inReach ? near[k] : p.mesh);
          }
          send(p.mesh);
        });
      }
      near.forEach(send);
    },
  };
}
