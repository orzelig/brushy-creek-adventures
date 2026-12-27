// Storybook trees: a leaf tree is a group of round leaf clusters in three tones; a conifer is tiers of needles
// with a saw-tooth hem. Both need far fewer triangles than separate leaves.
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

// A crown of leaves, about one unit in radius: round clusters that overlap. Each cluster has one flat tone, light at
// the top of the crown and dark below, and a dark underside with a clean edge. The material has no light, so a
// cluster shows as a flat shape with a leaf outline, as in a picture book, and not as a ball with faces.
export function leafBall() {
  const L = new Leaves(), rand = uneven(71), lobes = [[0, -.05, 0, .74, .9]];
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + .4 + rand() * .4; lobes.push([Math.cos(a) * .54, -.3 + rand() * .16, Math.sin(a) * .54, .4 + rand() * .08, i % 2 ? .72 : .8]); }
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 1.1 + rand() * .5; lobes.push([Math.cos(a) * .36, .2 + rand() * .12, Math.sin(a) * .36, .4 + rand() * .06, i % 2 ? 1.0 : 1.06]); }
  lobes.push([.06, .52, .04, .4, 1.2], [-.24, .44, .2, .27, 1.26]);
  const ico = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), M = new THREE.Vector3(), O = new THREE.Vector3();
  lobes.forEach(([lx, ly, lz, r, tone], li) => {
    O.set(lx, ly, lz);
    for (let f = 0; f < ico.count; f += 3) {
      const P = [A, B, C].map((v, k) => v.fromBufferAttribute(ico, f + k).multiplyScalar(r).add(O));
      M.copy(A).add(B).add(C).multiplyScalar(1 / 3); const ny = (M.y - ly) / r;
      if (lobes.some(([x, y, z, q], k) => k !== li && Math.hypot(M.x - x, M.y - y, M.z - z) < q * .9)) continue;      // hidden in another cluster
      if (M.y < -.6 && ny < -.5) continue;                                                                       // the open underside is not seen
      const t = ny < -.38 ? tone * .8 : tone, a = L.v(P[0].x, P[0].y, P[0].z, t), b = L.v(P[1].x, P[1].y, P[1].z, t), c = L.v(P[2].x, P[2].y, P[2].z, t); L.idx.push(a, b, c);
    }
  });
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
