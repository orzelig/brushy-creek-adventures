import test from 'node:test';
import assert from 'node:assert/strict';
import { TRAILS, bearing, quest, trailBook } from '../client/js/trails.js';

const BOUNDS = [-1700, -2500, 5700, 2200];
const lake = TRAILS.find(t => t.id === 'lake');
const play = (trail, journal = {}, random = () => 0) =>
  quest(trail, journal, key => { journal[key] = (journal[key] || 0) + 1; }, random);
// Stand in the right place, in the right way, with the right thing in hand, and solve the clue.
function solve(q, journal, wrong = false) {
  const s = q.step, me = { x: s.x, z: s.z, item: s.item };
  if (s.by === 'water') me.veh = { type: 'kayak' };
  if (s.kind === 'go') return q.walk(me);
  if (s.kind === 'use') return q.use(me);
  if (s.kind === 'do' && s.did) { if (wrong) assert.equal(q.did('wave'), undefined); return q.did(s.did[0]); }
  if (s.kind === 'do') { journal[s.keys[0]] = (journal[s.keys[0]] || 0) + 1; return q.walk({ x: 0, z: 0 }); }
  if (s.kind === 'ask') { if (wrong) assert.equal(q.answer((s.answer + 1) % s.choices.length), undefined); return q.answer(s.answer); }
  if (s.kind === 'tune') { if (wrong) assert.equal(q.play(q.tune.map(n => (n + 1) % 4)), undefined); return q.play([...q.tune]); }
}

test('every hunt is well formed, inside the map and written in short words', () => {
  assert.equal(new Set(TRAILS.map(t => t.id)).size, TRAILS.length);
  assert.equal(new Set(TRAILS.map(t => t.treasure.name)).size, TRAILS.length);
  const inside = p => p.x > BOUNDS[0] + 20 && p.x < BOUNDS[2] - 20 && p.z > BOUNDS[1] + 20 && p.z < BOUNDS[3] - 20;
  for (const t of TRAILS) {
    assert.match(t.id, /^[a-z]{1,12}$/);
    assert.ok(inside(t) && t.name && t.story && t.treasure.icon && t.treasure.story, t.id);
    assert.ok(t.steps.length >= 5, t.id + ' is a real challenge');
    for (const [i, s] of t.steps.entries()) {
      const where = `${t.id} clue ${i + 1}`;
      assert.ok(['go', 'use', 'ask', 'do', 'tune'].includes(s.kind), where);
      assert.ok(s.clue && s.win && s.hints.length >= 1, where);
      for (const text of [s.clue, s.win, s.q || '', ...s.hints]) {
        assert.ok(text.length <= 150, where + ' is short enough to read');
        for (const word of text.split(/[^A-Za-z]+/)) assert.ok(word.length <= 10, `${where}: “${word}” is a long word`);
      }
      const placed = s.x !== undefined;
      if (s.kind !== 'do' && !(s.kind === 'ask' && !placed)) assert.ok(placed, where + ' has a place');
      if (placed) assert.ok(inside(s) && s.r >= 3, where);
      if (s.peek) assert.ok(inside(s.peek) && s.peek.r >= 2 && placed, where);
      if (s.kind === 'use') assert.ok(Number.isInteger(s.item) && s.item > 0 && s.label, where);
      if (s.kind === 'ask') assert.ok(s.q && s.choices.length >= 3 && s.choices[s.answer] !== undefined, where);
      if (s.kind === 'do') assert.ok(s.keys?.length || s.did?.length, where);
      if (s.kind === 'tune') assert.ok(s.notes >= 3 && s.notes <= 5, where);
      if (s.from) assert.ok(inside(s.from), where);
    }
    assert.equal(t.steps.at(-1).mark, 'chest', t.id + ' ends at a chest');
  }
});

test('there are six hunts, each starting far from the others', () => {
  assert.equal(TRAILS.length, 6);
  for (const a of TRAILS) for (const b of TRAILS)
    if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 500, `${a.id} and ${b.id} are far apart`);
});

for (const trail of TRAILS) test(`the ${trail.id} hunt can be played from the chest to the treasure, wrong guesses and all`, () => {
  const journal = {}, q = play(trail, journal), first = trail.steps[0];
  assert.equal(q.walk({ x: first.x ?? 0, z: first.z ?? 0 }), undefined, 'nothing happens before the chest is opened');
  q.start();
  for (let i = 0; i < trail.steps.length; i++) {
    assert.equal(q.count, i);
    const r = solve(q, journal, true);
    assert.equal(r.step, trail.steps[i]);
    assert.equal(r.won, i === trail.steps.length - 1);
    assert.equal(journal['🧭 ' + trail.id], i + 1);
  }
  assert.equal(journal['💎 ' + trail.id], 1);
  assert.equal(q.active, false);
  assert.equal(q.done, true);
});

test('a mini game only counts for the clue that asks for it, after it is read', () => {
  const sports = TRAILS.find(t => t.id === 'sports'), journal = {}, q = play(sports, journal);
  assert.equal(q.did('goal'), undefined, 'not before the hunt starts');
  q.start();
  solve(q, journal);
  assert.deepEqual(q.step.did, ['goal']);
  assert.equal(q.did('hit'), undefined, 'a hit is not a goal');
  assert.ok(q.did('goal'));
  const fire = TRAILS.find(t => t.id === 'fire'), fj = {}, f = play(fire, fj);
  f.start();
  while (f.step.x !== undefined || f.step.kind !== 'ask') assert.ok(solve(f, fj));
  assert.ok(f.here({ x: 0, z: 0 }), 'a memory question can be answered anywhere');
});

test('a clue only counts in the right place, the right way, with the right tool', () => {
  const journal = {}, q = play(lake, journal);
  q.start();
  const dock = lake.steps[0];
  assert.equal(q.walk({ x: dock.x + dock.r + .5, z: dock.z }), undefined);
  for (const key of ['veh', 'ride', 'dive']) assert.equal(q.walk({ x: dock.x, z: dock.z, [key]: {} }), undefined);
  assert.ok(q.walk({ x: dock.x + dock.r - .5, z: dock.z, sit: {} }));
  const look = q.step;
  assert.equal(q.use({ x: look.x, z: look.z, item: 3 }), undefined, 'a shovel is not binoculars');
  assert.equal(q.use({ x: look.x + 30, z: look.z, item: look.item }), undefined);
  assert.ok(q.use({ x: look.x, z: look.z, item: look.item }));
  const raft = q.step;
  assert.equal(raft.by, 'water');
  assert.equal(q.walk({ x: raft.x, z: raft.z }), undefined, 'the raft cannot be reached on foot');
  assert.ok(q.walk({ x: raft.x, z: raft.z, wasSwim: true }), 'a swimmer may reach it too');
  solve(q, journal);
  const dig = q.step;
  assert.ok(dig.hidden && dig.from);
  assert.equal(Math.round(Math.hypot(dig.x - dig.from.x, dig.z - dig.from.z)), 30, 'thirty steps, as the clue says');
  assert.ok(dig.z < dig.from.z && dig.x === dig.from.x, 'north is towards smaller z');
});

test('a wrong guess gives a gentler hint, then an arrow, and never takes anything away', () => {
  const journal = {}, q = play(lake, journal);
  q.start();
  while (q.step.kind !== 'ask') solve(q, journal);
  const ask = q.step, before = { ...journal };
  for (let i = 0; i < ask.hints.length + 3; i++) {
    assert.deepEqual(q.hints, ask.hints.slice(0, i));
    assert.equal(q.needle, i > ask.hints.length);
    assert.equal(q.answer((ask.answer + 1) % ask.choices.length), undefined);
  }
  assert.equal(q.needle, true);
  assert.equal(q.moreHints, false);
  assert.deepEqual(journal, before);
  assert.ok(q.answer(ask.answer));
  assert.deepEqual(q.hints, [], 'the next clue starts without hints');
});

test('the music lock gets shorter after two misses, but never shorter than three notes', () => {
  const notes = [3, 1, 2, 0, 1], trail = { id: 'song', steps: [{ kind: 'tune', notes: 5, x: 0, z: 0, r: 4, hints: ['Listen.'] }] };
  let i = 0;
  const q = play(trail, {}, () => notes[i++ % notes.length] / 4);
  q.start();
  assert.deepEqual(q.tune, notes);
  for (const length of [5, 4, 4, 3, 3, 3, 3]) { q.play([0]); assert.equal(q.tune.length, length); }
  assert.ok(q.play([3, 1, 2]).won);
});

test('progress resumes from the scrapbook, and a replay never doubles or erases it', () => {
  const journal = { '🧭 lake': 3, Mallard: 2 };
  const q = play(lake, journal);
  assert.equal(q.count, 3);
  assert.equal(q.active, false);
  q.start();
  while (q.active) solve(q, journal);
  const saved = { ...journal };
  const again = play(lake, journal);
  assert.equal(again.done, true);
  assert.equal(again.step, undefined);
  again.start();
  assert.equal(again.count, 0);
  solve(again, journal); solve(again, journal);
  assert.equal(again.saved, lake.steps.length, 'the finished hunt stays finished');
  assert.deepEqual(journal, saved);
  while (again.active) solve(again, journal);
  assert.equal(journal['🧭 lake'], lake.steps.length);
  assert.equal(journal['💎 lake'], 1);
  // A longer hunt in a later version keeps a treasure that was already won.
  assert.equal(play({ ...lake, steps: [...lake.steps, lake.steps[0]] }, journal).done, true);
});

test('something a clue asks you to do must be done after the clue is read', () => {
  const trail = { id: 'slide', steps: [{ kind: 'do', keys: ['Slide Ride'], hints: ['Slide.'] }] };
  const journal = { 'Slide Ride': 4 }, q = play(trail, journal);
  q.start();
  assert.equal(q.walk({ x: 0, z: 0 }), undefined);
  journal['Slide Ride']++;
  assert.ok(q.walk({ x: 0, z: 0 }).won);
});

test('the scrapbook counts hunts without saying where the others are', () => {
  assert.deepEqual(trailBook({}), { found: 0, total: TRAILS.length, treasures: [], going: [] });
  assert.deepEqual(trailBook({ '🧭 lake': 2 }).going, [`${lake.name}: clue 3 of 8`]);
  const done = trailBook({ '🧭 lake': 8, '💎 lake': 1 });
  assert.equal(done.found, 1);
  assert.deepEqual(done.treasures, ['🏮 Lake lantern']);
  assert.deepEqual(done.going, []);
});

test('the arrow points straight up when the camera faces the clue', () => {
  for (const yaw of [-2.7, -1.5, 0, 1.2, 3]) {
    const target = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
    assert.ok(Math.abs(bearing({ x: 0, z: 0 }, target) + yaw) < 1e-8);
  }
});
