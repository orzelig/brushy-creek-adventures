import test from 'node:test';
import assert from 'node:assert/strict';
import { aOrAn } from '../client/js/util.js';

test('finds that start with a vowel get "an"', () => {
  assert.equal(aOrAn('Old Boot'), 'an Old Boot');
  assert.equal(aOrAn('Acorn'), 'an Acorn');
  assert.equal(aOrAn('Osprey'), 'an Osprey');
  assert.equal(aOrAn('Ladybug'), 'a Ladybug');
  assert.equal(aOrAn('Rubber Duck'), 'a Rubber Duck');
});
