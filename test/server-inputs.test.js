import test from 'node:test';
import assert from 'node:assert/strict';
import { requestPath, typedName, cleanLook, entityId, validState } from '../server/inputs.js';

test('malformed path escapes return a bad-request sentinel, while valid assets decode', () => {
  assert.equal(requestPath('/%ZZ'), null);
  assert.equal(requestPath('/%E0%A4%A'), null);
  assert.equal(requestPath('/a%20b.js?v=2'), '/a b.js');
  assert.equal(requestPath('/healthz'), '/healthz');
});

test('JSON objects in identity fields are ignored without coercion', () => {
  const malformed = { toString: null, valueOf: null };
  assert.equal(typedName(malformed), '');
  assert.equal(typedName('🌼 Willow!'), 'Willow');
  assert.deepEqual(cleanLook({ skin: malformed, hair: -1, shirt: 15, pants: 2.8, hat: '5' }),
    { skin: 0, hair: 0, shirt: 15, pants: 2, hat: 0 });
  assert.ok(entityId('w_home'));
  assert.ok(entityId('a142'));
  for (const id of [malformed, '', '__proto__', 'x'.repeat(17), 17]) assert.equal(entityId(id), false);
});

test('player packets require numeric positions and accept the old and current tuples', () => {
  const current = [5, -10, .02, 0, 0, 'w_home', 3, 12.4, 0, 0];
  assert.ok(validState(current));
  assert.ok(validState(current.slice(0, 7)));
  assert.ok(validState([5, -10, .02, 0, 3, 0, 0, 2, 'x0', 1]));
  assert.ok(validState([5, -10, .02, 0, 9, 'x0', 0, 2, 0, 'school']));
  assert.equal(validState([]), false);
  for (const [index, value] of [[0, 'five'], [1, Infinity], [2, null], [3, {}], [5, {}], [6, '3'], [7, '12'], [8, 2], [9, []]]) {
    const malformed = current.slice();
    malformed[index] = value;
    assert.equal(validState(malformed), false);
  }
});
