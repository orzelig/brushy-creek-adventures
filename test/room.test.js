import test from 'node:test';
import assert from 'node:assert/strict';
import { createRoom } from '../client/js/room.js';

let n = 0;
const key = () => (++n).toString(16).padStart(32, '0');
const conn = () => { const c = { got: [], closed: false, send: s => c.got.push(JSON.parse(s)), close: () => { c.closed = true; } }; c.last = t => c.got.filter(m => m.t === t).at(-1); return c; };

test('two iPads in a nearby room see each other, move and share a ball', () => {
  const room = createRoom({ code: 'NEAR', max: 4, newKey: key, taken: 'nearby' });
  const a = conn(), b = conn();
  room.handle(a, { t: 'join', name: 'Maya', look: { shirt: 3 } });
  room.handle(b, { t: 'join', name: 'Leo' });
  assert.equal(a.last('joined').code, 'NEAR');
  assert.deepEqual(b.last('joined').players.map(p => p.name), ['Maya']);
  assert.equal(a.last('in').name, 'Leo');
  room.handle(a, { t: 's', s: [1, 2, 0, 0, 0, 0, 0] });
  room.handle(b, { t: 's', s: [5, 6, 0, 0, 0, 0, 0] });
  room.tick();
  assert.deepEqual(Object.keys(b.last('u').p), ['1', '2']);
  room.handle(b, { t: 'ball', id: 'ball1', x: 1, z: 1, vx: 2, vz: 0 });
  assert.equal(a.last('ball').vx, 2);
  assert.equal(b.last('ball'), undefined);           // nobody hears their own kick back
});

test('the same name on two iPads asks for a different one, said for nearby play', () => {
  const room = createRoom({ max: 4, newKey: key, taken: 'nearby' });
  room.handle(conn(), { t: 'join', name: 'Maya' });
  const b = conn(); room.handle(b, { t: 'join', name: 'maya' });
  assert.match(b.last('err').m, /Someone nearby is already called maya/);
});

test('a full room says so, and a player who drops can come back with their key', () => {
  const room = createRoom({ max: 1, newKey: key, full: 'Full!' });
  const a = conn(); room.handle(a, { t: 'join', name: 'Maya' });
  const b = conn(); room.handle(b, { t: 'join', name: 'Leo' });
  assert.equal(b.last('err').m, 'Full!');
  const k = a.last('joined').key;
  room.leave(a);
  const a2 = conn(); room.handle(a2, { t: 'join', key: k });
  assert.equal(a2.last('joined').id, 1);
});

test('only a held thing can be dropped, and someone else cannot take it', () => {
  const room = createRoom({ max: 4, newKey: key });
  const a = conn(), b = conn();
  room.handle(a, { t: 'join', name: 'Maya' }); room.handle(b, { t: 'join', name: 'Leo' });
  room.handle(a, { t: 'take', id: 'cab1' });
  room.handle(b, { t: 'take', id: 'cab1' });
  assert.equal(b.last('deny').id, 'cab1');
  room.handle(b, { t: 'drop', id: 'cab1', x: 0, z: 0, h: 0 });
  assert.equal(a.got.filter(m => m.t === 'ent' && m.holder === 0).length, 0);
});
