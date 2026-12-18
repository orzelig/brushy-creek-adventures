import test from 'node:test';
import assert from 'node:assert/strict';
import { excavation, FOSSILS, nextFossil } from '../client/js/fossils.js';

test('fossil studies follow a stable order and respect browser scrapbook progress', () => {
  const journal = Object.create(null);
  assert.equal(nextFossil(journal), FOSSILS[0]);
  journal['Fossil Shell'] = 1; // a regular shovel find is not a completed study
  assert.equal(nextFossil(journal), FOSSILS[0]);
  for (const [i, specimen] of FOSSILS.entries()) {
    assert.equal(nextFossil(journal), specimen);
    journal[specimen.key] = 1;
    assert.equal(nextFossil(journal), FOSSILS[i + 1] || null);
  }
});

test('soil patches can be brushed in any order but each counts once', () => {
  const tray = excavation(FOSSILS[0]);
  for (const tile of [-1, 9, 2.5, NaN, '2', undefined]) assert.equal(tray.brush(tile), false);
  assert.equal(tray.uncovered.size, 0);
  for (const tile of [4, 0, 8, 1, 7, 2, 6, 3]) {
    assert.equal(tray.brush(tile), true);
    assert.equal(tray.brush(tile), false);
  }
  assert.equal(tray.complete, false);
  assert.equal(tray.brush(5), true);
  assert.equal(tray.complete, true);
  assert.equal(tray.brush(5), false);
  assert.equal(tray.uncovered.size, 9);
});
