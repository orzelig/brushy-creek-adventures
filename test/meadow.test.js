import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { createMeadow, meadowSamples, meadowSpecies, plantable } from '../client/js/meadow.js';

test('plants stay clear of roads, sports and shoreline surfacing', () => {
  const square = [0, 0, 10, 0, 10, 10, 0, 10, 0, 0];
  const allowed = plantable((x, z) => x > 30 && x < 36 ? 3 : 0, {
    pitches: [{ p: square }],
    water: [{ p: [50, 0, 80, 0, 80, 30, 50, 30, 50, 0] }],
    streams: [{ k: 'stream', p: [0, -50, 25, -50] }]
  }, { stream: 4.5 });
  for (const [x, z] of [[2, 2], [33, 20], [29.8, 20], [48, 12], [60, -2], [10, -47]]) {
    assert.equal(allowed(x, z), false);
  }
  for (const [x, z] of [[12, 5], [26, 20], [45, 10], [10, -44]]) assert.equal(allowed(x, z), true);
});

test('meadows are seeded and bounded for each quality', () => {
  const get = (limit, accepts = () => true) => {
    const points = [];
    meadowSamples(-63, 100, limit, accepts, (...args) => points.push(args));
    return points;
  };
  assert.deepEqual(get(0), []);
  for (const limit of [2500, 6000]) {
    const plants = get(limit);
    assert.deepEqual(plants, get(limit));
    assert.ok(plants.filter(p => p[0] === -1).length <= limit);
    for (let k = 0; k < 3; k++) {
      const count = plants.filter(p => p[0] === k).length;
      assert.ok(count > 0 && count <= (limit === 2500 ? 550 : 1200));
    }
    const restricted = get(limit, (x, z) => x < -65);
    assert.ok(restricted.every(p => p[1] < -65));
  }
  const species = new Set();
  for (let z = -40; z < 40; z++) for (let x = -40; x < 40; x++) species.add(meadowSpecies(x, z));
  assert.deepEqual([...species].sort(), [-1, 0, 1, 2]);
});

test('quality switching reuses all meshes and clears the fast-mode draw counts', () => {
  const scene = new Scene(), update = createMeadow(scene, () => 0, {});
  const meshes = [...scene.children];
  update(-63, 100, 0, 2500);
  assert.equal(meshes.length, 4);
  assert.ok(meshes.every(mesh => mesh.count > 0 && mesh.visible));
  const counts = meshes.map(m => m.count);
  update(-63, 100, 1, 0);
  assert.ok(meshes.every(mesh => mesh.count === 0 && !mesh.visible));
  update(-63, 100, 2, 2500);
  assert.deepEqual(meshes.map(m => m.count), counts);
  assert.deepEqual(scene.children, meshes);
  update(310, 230, 3, 6000);
  assert.ok(meshes.every(mesh => mesh.count <= mesh.instanceMatrix.count));
});
