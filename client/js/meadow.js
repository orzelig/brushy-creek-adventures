// Local, decorative spring wildflowers and prairie grasses. No collision or
// discovery state depends on these plants, and their positions are seeded.
import * as THREE from 'three';
import { Acc, C, cyl, disc } from './geo.js';
import { bbox, hash2, pip } from './util.js';

const SPACING = 2, TILE = 12, CAPACITY = 1200;
const TAU = 2 * Math.PI;
const LEAF = C(0x398e50), STEM = C(0x549c4e);
const BLUE = C(0x425dd7), BLUE_LIGHT = C(0x7186ee), CREAM = C(0xfff4db);
const RED = C(0xf75c35), ORANGE = C(0xff8550), GOLD = C(0xffdb52);
const GRASS = [0x5a9c46, 0x66a94e, 0x71b356, 0x4f8f40];

// Plant shapes are deliberately simple, with enough relief for side views.
// Each petal/leaf is a folded, shaded diamond, made of four triangles.
function leaf(acc, x, y, z, angle, span, width, rise, edge, ridge = edge) {
  const dx = Math.cos(angle), dz = Math.sin(angle);
  const i = acc.count;
  acc.v(x, y, z, 0, 1, 0, edge);
  acc.v(x + dx * span * .55 - dz * width, y + rise * .48, z + dz * span * .55 + dx * width, 0, 1, 0, edge);
  acc.v(x + dx * span, y + rise, z + dz * span, 0, 1, 0, edge);
  acc.v(x + dx * span * .55 + dz * width, y + rise * .48, z + dz * span * .55 - dx * width, 0, 1, 0, edge);
  acc.v(x + dx * span * .53, y + rise * .65 + .023, z + dz * span * .53, 0, 1, 0, ridge);
  acc.idx.push(i, i + 1, i + 4, i + 1, i + 2, i + 4, i + 2, i + 3, i + 4, i + 3, i, i + 4);
}
function bluebonnet() {
  const a = new Acc();
  cyl(a, 0, 0, 0, .017, .009, .57, STEM, 4, false);
  for (let i = 0; i < 5; i++) leaf(a, 0, .075, 0, i * TAU / 5, .19, .038, .075, LEAF);
  for (let tier = 0; tier < 4; tier++) {
    const y = .24 + tier * .091, length = .126 - tier * .018;
    for (let i = 0; i < 4; i++) leaf(a, 0, y, 0, i * TAU / 4 + tier * .8,
      length, length * .59, .046, tier === 3 ? CREAM : BLUE, tier === 3 ? CREAM : BLUE_LIGHT);
  }
  return a.geometry();
}
function paintbrush() {
  const a = new Acc();
  cyl(a, 0, 0, 0, .012, .008, .49, STEM, 4, false);
  for (let i = 0; i < 5; i++) leaf(a, 0, .048 + i * .048, 0, i * 2.4, .122, .023, .085, LEAF);
  for (let i = 0; i < 7; i++) leaf(a, 0, .27 + i * .024, 0, i * 2.4, .107 - i * .008, .05 - i * .003, .116, RED, ORANGE);
  return a.geometry();
}
function firewheel() {
  const a = new Acc();
  cyl(a, 0, 0, 0, .012, .009, .35, STEM, 4, false);
  for (let i = 0; i < 3; i++) leaf(a, 0, .06 + i * .06, 0, i * 2.4, .16, .041, .065, LEAF);
  for (let i = 0; i < 8; i++) {
    const angle = i * TAU / 8, dx = Math.cos(angle), dz = Math.sin(angle);
    leaf(a, dx * .035, .35, dz * .035, angle, .15, .054, -.023, GOLD);
    leaf(a, 0, .356, 0, angle, .109, .038, -.011, RED);
  }
  disc(a, 0, .382, 0, .052, C(0x8f3e28), 8);
  disc(a, 0, .39, 0, .025, GOLD, 6);
  return a.geometry();
}
// A clump of broad, pointed blades that share the greens of the lawn.
function grass() {
  // A group of tall pointed blades, each one flat tone, standing nearly straight up.
  const a = new Acc(), tone = [C(0xffffff), C(0xe9f2dc), C(0xd3e6c2)];
  for (let i = 0; i < 9; i++) {
    const angle = i * 2.4, out = .05 + .04 * i, x = Math.cos(angle) * out, z = Math.sin(angle) * out;
    const h = .78 - (i % 4) * .13, width = .06, lean = (i % 3 - 1) * .06, k = a.count, c = tone[i % 3], dx = Math.cos(angle * 1.7), dz = Math.sin(angle * 1.7);
    a.v(x - dz * width, 0, z + dx * width, 0, 1, 0, c);
    a.v(x + dz * width, 0, z - dx * width, 0, 1, 0, c);
    a.v(x + lean, h, z + lean * .5, 0, 1, 0, c);
    a.idx.push(k, k + 1, k + 2);
  }
  return a.geometry();
}

// Blooms grow in loose, world-anchored drifts, instead of repeating a flower
// at every grid point. Different species can mingle at the fringes of a patch.
export function meadowSpecies(x, z) {
  const gx = Math.floor(x / TILE), gz = Math.floor(z / TILE);
  let nearest = 1, species = -1;
  for (let tz = gz - 1; tz <= gz + 1; tz++) for (let tx = gx - 1; tx <= gx + 1; tx++) {
    const seed = hash2(tx + 12, tz - 19);
    if (seed > .72) continue;
    const cx = (tx + .18 + hash2(tx - 64, tz) * .64) * TILE;
    const cz = (tz + .18 + hash2(tx, tz + 109) * .64) * TILE;
    const r = 3.5 + hash2(tx + 9, tz + 42) * 4.3;
    const d = Math.hypot(x - cx, z - cz) / r;
    if (d < nearest) { nearest = d; species = seed < .40 ? 0 : seed < .54 ? 1 : 2; }
  }
  return species;
}

// Decorations must not grow through sports courts, playground surfacing or
// parking lots. These are not always marked as occupied in the gameplay grid.
export function plantable(cell, map, streamWidths = {}) {
  const index = new Map(), shore = new Map();
  const key = (x, z) => Math.floor(x / 32) + ',' + Math.floor(z / 32);
  function insert(target, item) {
    const { a, b, c, d } = item;
    for (let iz = Math.floor(b / 32); iz <= Math.floor(d / 32); iz++) for (let ix = Math.floor(a / 32); ix <= Math.floor(c / 32); ix++) {
      const k = ix + ',' + iz;
      if (!target.has(k)) target.set(k, []);
      target.get(k).push(item);
    }
  }
  function addShore(p, width, closed) {
    for (let i = closed ? 0 : 2; i < p.length; i += 2) {
      const j = i ? i - 2 : p.length - 2;
      const x = p[j], z = p[j + 1], dx = p[i] - x, dz = p[i + 1] - z;
      const len2 = dx * dx + dz * dz;
      if (!len2) continue;
      insert(shore, { x, z, dx, dz, len2, width,
        a: Math.min(x, x + dx) - width, b: Math.min(z, z + dz) - width,
        c: Math.max(x, x + dx) + width, d: Math.max(z, z + dz) + width });
    }
  }
  for (const { p } of map.water || []) addShore(p, 3.25, true);
  for (const { p, k } of map.streams || []) addShore(p, (streamWidths[k] || 2) / 2 + 2.25, false);
  for (const name of ['parking', 'pitches', 'playgrounds', 'sand', 'shelters', 'pools', 'golf']) {
    for (const { p } of map[name] || []) {
      const [a, b, c, d] = bbox(p);
      insert(index, { p, a, b, c, d });
    }
  }
  return (x, z) => {
    if (cell(x, z) || cell(x - .45, z) || cell(x + .45, z) || cell(x, z - .45) || cell(x, z + .45)) return false;
    const tile = key(x, z);
    for (const { x: ax, z: az, dx, dz, width, len2 } of shore.get(tile) || []) {
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2));
      const sx = x - ax - dx * t, sz = z - az - dz * t;
      if (sx * sx + sz * sz < width * width) return false;
    }
    for (const { p, a, b, c, d } of index.get(tile) || []) {
      if (x >= a && x <= c && z >= b && z <= d && pip(p, x, z)) return false;
    }
    return true;
  };
}
export function meadowSamples(px, pz, limit, accepts, put, edge) {
  if (!limit) return;
  const high = limit > 3000, radius = high ? 90 : 65, flowerRadius = high ? 62 : 43;
  const maxFlowers = high ? CAPACITY : 550;
  let grassCount = 0;
  const flowers = [0, 0, 0];
  for (let gz = Math.floor((pz - radius) / SPACING); gz <= (pz + radius) / SPACING; gz++) {
    for (let gx = Math.floor((px - radius) / SPACING); gx <= (px + radius) / SPACING; gx++) {
      const h = hash2(gx, gz);
      const x = (gx + hash2(gx + 91, gz)) * SPACING;
      const z = (gz + hash2(gx, gz + 57)) * SPACING;
      const distance = Math.hypot(x - px, z - pz);
      // Fewer plants, in clear groups: tall grass and flowers grow in patches, and the lawn between them stays calm.
      // Groups also grow at the edge of a path, so that a path has a border of plants and is not a bare line.
      let patch = hash2(Math.floor(gx / 7) + 11, Math.floor(gz / 7) - 7) < .3;
      if (distance > radius || h > .72) continue;
      if (!patch && h > .05 && edge && hash2(Math.floor(gx / 3) - 5, Math.floor(gz / 3) + 17) < .42 && edge(x, z)) patch = true;
      if (h > (patch ? .72 : .05) || !accepts(x, z)) continue;
      if (grassCount < limit) {
        put(-1, x, z, .72 + h * .94, h * 40, GRASS[(h * 97 | 0) % 4]);
        grassCount++;
      }
      if (distance > flowerRadius || h > .59 || !patch) continue;
      const species = meadowSpecies(x, z);
      if (species < 0) continue;
      for (let k = 0; k < 3; k++) {
        const fx = x + (hash2(gx * 3 + k, gz) - .5) * 1.65;
        const fz = z + (hash2(gx, gz * 3 + k) - .5) * 1.65;
        const variety = hash2(gx + k + 48, gz - k - 28);
        const type = variety < .18 && species === 0 ? 1 : species;
        if (flowers[type] >= maxFlowers || !accepts(fx, fz)) continue;
        put(type, fx, fz, .85 + variety * .56, variety * TAU, 0xffffff);
        flowers[type]++;
      }
    }
  }
}

export function createMeadow(scene, cell, map, streamWidths, monarchs) {
  const time = { value: 0 }, accepts = plantable(cell, map, streamWidths), edge = (x, z) => cell(x + 2.4, z) === 3 || cell(x - 2.4, z) === 3 || cell(x, z + 2.4) === 3 || cell(x, z - 2.4) === 3;
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = shader => {
    shader.uniforms.uPlantWind = time;
    shader.vertexShader = 'uniform float uPlantWind;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      float phase = instanceMatrix[3].x * .26 + instanceMatrix[3].z * .17;
      float movement = sin(phase + uPlantWind * 1.5) * position.y * position.y;
      transformed.x += movement * .18;
      transformed.z += movement * .11;
      #endif`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  const plants = [new THREE.InstancedMesh(grass(), material, 7000), ...[bluebonnet(), paintbrush(), firewheel()].map(g => new THREE.InstancedMesh(g, material, CAPACITY))];
  plants.forEach((plant, i) => {
    plant.name = ['Prairie grass', 'Bluebonnets', 'Paintbrush', 'Firewheels'][i];
    plant.visible = false;
    plant.count = 0;
    plant.frustumCulled = false;
    scene.add(plant);
  });
  const dummy = new THREE.Object3D(), color = new THREE.Color();
  const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  let lastX = Infinity, lastZ = Infinity, lastLimit = -1;
  return (x, z, t, limit) => {
    time.value = calm?.matches ? 0 : t;
    if (limit === lastLimit && Math.hypot(x - lastX, z - lastZ) < 17) return;
    lastX = x; lastZ = z; lastLimit = limit;
    plants.forEach(plant => { plant.count = 0; });
    monarchs?.reset();
    meadowSamples(x, z, limit, accepts, (species, x, z, size, angle, hex) => {
      if (species >= 0) monarchs?.perch(species, x, z, size);
      const plant = plants[species + 1];
      dummy.position.set(x, .05, z); dummy.rotation.y = angle; dummy.scale.setScalar(size);
      dummy.updateMatrix();
      plant.setMatrixAt(plant.count, dummy.matrix);
      plant.setColorAt(plant.count++, color.setHex(hex));
    }, edge);
    for (const plant of plants) {
      plant.visible = plant.count > 0;
      plant.instanceMatrix.needsUpdate = true;
      if (plant.instanceColor) plant.instanceColor.needsUpdate = true;
    }
  };
}
