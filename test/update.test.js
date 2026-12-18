import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanVersion, ownVersion, isNewer, shouldCheck, resumeMode, EVERY, MIN_GAP, FIRST } from '../client/js/update.js';

test('a page reads its own build from the stamped address, and has none at home', () => {
  assert.equal(ownVersion('https://example.github.io/game/js/update.js?v=b4919cbe'), 'b4919cbe');
  assert.equal(ownVersion('http://localhost:8080/js/update.js'), null);
  assert.equal(ownVersion('http://localhost:8080/js/update.js?v='), null);
  assert.equal(ownVersion('not an address'), null);
});

test('only a real build id counts', () => {
  assert.equal(cleanVersion('0a1b2c3d'), '0a1b2c3d');
  for (const bad of [undefined, null, 42, '', 'dev', 'B4919CBE', '<html>', 'abc', 'b4919cbe '.repeat(9)]) assert.equal(cleanVersion(bad), null);
});

test('the bubble is for a different live build, never for a missing or odd answer', () => {
  assert.equal(isNewer('b4919cbe', 'c2e9e5f0'), true);
  assert.equal(isNewer('b4919cbe', 'b4919cbe'), false);
  assert.equal(isNewer(null, 'c2e9e5f0'), false);          // localhost: no stamp
  assert.equal(isNewer('b4919cbe', undefined), false);     // version.json without "v"
  assert.equal(isNewer('b4919cbe', '<!DOCTYPE html>'), false);
});

test('the page asks politely', () => {
  const s = { mine: 'b4919cbe', found: false, hidden: false, online: true, last: null };
  assert.equal(shouldCheck(0, s), true);
  assert.equal(shouldCheck(1e6, { ...s, last: 1e6 - MIN_GAP + 1 }), false);   // just asked
  assert.equal(shouldCheck(1e6, { ...s, last: 1e6 - MIN_GAP }), true);
  assert.equal(shouldCheck(0, { ...s, hidden: true }), false);               // tab in the background
  assert.equal(shouldCheck(0, { ...s, online: false }), false);              // no connection
  assert.equal(shouldCheck(0, { ...s, online: undefined }), true);           // browser doesn't say
  assert.equal(shouldCheck(0, { ...s, found: true }), false);                // bubble already up
  assert.equal(shouldCheck(0, { ...s, mine: null }), false);                 // nothing to compare
  assert.ok(EVERY >= 5 * 60e3 && MIN_GAP >= 60e3 && FIRST >= 10e3 && EVERY >= MIN_GAP);
});

test('only a known way of playing is resumed after Refresh', () => {
  assert.equal(resumeMode('solo'), 'solo');
  assert.equal(resumeMode('online'), 'online');
  for (const v of [null, undefined, '', 'true', 'ONLINE', 1]) assert.equal(resumeMode(v), null);
});
