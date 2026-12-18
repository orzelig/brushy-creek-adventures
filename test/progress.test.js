import test from 'node:test';
import assert from 'node:assert/strict';
import { loadProgress } from '../client/js/progress.js';

test('a valid scrapbook and diving gear round trip with the existing keys', () => {
  const data = new Map([['bca_journal', '{"Mallard":2}']]);
  const storage = () => ({ getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) });
  const game = loadProgress(storage);
  game.journal.Ladybug = 1;
  assert.equal(game.trail, '');
  game.saveJournal(); game.saveGear(); game.saveTrail('lake');
  const saved = loadProgress(storage);
  assert.equal(saved.canSave, true);
  assert.equal(saved.gear, true);
  assert.equal(saved.trail, 'lake');
  data.set('bca_trail', '<b>Not a hunt</b>');
  assert.equal(loadProgress(storage).trail, '');
  assert.deepEqual({ ...saved.journal }, { Mallard: 2, Ladybug: 1 });
});

test('unreadable saves are preserved, including any recoverable finds', () => {
  for (const raw of ['{', 'null', '[]', '42', '{"Mallard":1,"Ladybug":false}']) {
    const writes = [];
    const game = loadProgress(() => ({
      getItem: k => k === 'bca_journal' ? raw : '1',
      setItem: (...args) => writes.push(args),
    }));
    assert.equal(game.canSave, false);
    assert.equal(game.gear, true);
    if (raw.includes('Mallard')) assert.deepEqual({ ...game.journal }, { Mallard: 1 });
    game.journal.Bluegill = 1;
    game.saveJournal(); game.saveGear();
    assert.deepEqual(writes, []);
  }
});

test('denied or full storage leaves the backpack usable for this session', () => {
  const unavailable = () => { throw new Error('No storage'); };
  for (const storage of [unavailable, () => ({ getItem: () => null, setItem: unavailable })]) {
    const game = loadProgress(storage);
    game.journal.Mallard = 1;
    game.saveJournal(); game.saveGear();
    assert.equal(game.canSave, false);
    assert.equal(game.journal.Mallard, 1);
  }
});
