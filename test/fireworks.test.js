import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { initFireworks, isNewYear, isMidnight, launchSpot, shellsAt } from '../client/js/fireworks.js';

function park() {
  const scene = new THREE.Scene(), sky = { visible: true }, sounds = [];
  const world = { spawn: { x: 200, z: -10 }, quality: { tufts: 2500 } };
  const update = initFireworks({ scene, sky, world, sound: (name, vol) => sounds.push(vol) });
  return { points: scene.children[0], sky, world, sounds, update };
}

test('the show is on for New Year\'s Eve and New Year\'s Day only', () => {
  assert.ok(isNewYear(new Date(2026, 11, 31, 19)));
  assert.ok(isNewYear(new Date(2027, 0, 1, 9)));
  assert.ok(!isNewYear(new Date(2026, 11, 30, 23, 59)));
  assert.ok(!isNewYear(new Date(2027, 0, 2)));
  assert.ok(isMidnight(new Date(2027, 0, 1, 0, 4)));
  assert.ok(!isMidnight(new Date(2027, 0, 1, 0, 5)));
  assert.ok(!isMidnight(new Date(2026, 11, 31, 0, 1)));
});

test('two players with the same clock see the same shells', () => {
  const now = +new Date(2026, 11, 31, 20, 15, 7, 300);
  assert.deepEqual(shellsAt(now), shellsAt(now));
  let most = 0, seen = 0;
  for (let t = now; t < now + 60000; t += 250) { const n = shellsAt(t).length; most = Math.max(most, n); seen += n > 0; }
  assert.ok(seen > 200, 'the sky is rarely empty');
  assert.ok(most <= 18);
  for (let t = now; t < now + 20000; t += 250) assert.ok(shellsAt(t, true).length <= 18);
  assert.ok(shellsAt(now, true).length > shellsAt(now).length);
});

test('shells go up across the lake from the start', () => {
  const spot = launchSpot({ x: 200, z: -10 });
  assert.equal(Math.round(Math.hypot(spot.x - 200, spot.z + 10)), 520);
  assert.ok(spot.x < 200);
});

test('sparks stay above the lake, hide indoors, and Fast draws fewer', () => {
  const { points, sky, world, update } = park();
  assert.equal(points.visible, false);
  const now = +new Date(2026, 11, 31, 23, 0, 0);
  let full = 0;
  for (let t = now; t < now + 8000; t += 100) {
    update(true, { x: 200, z: -10 }, t, 1);
    const n = points.geometry.drawRange.count, p = points.geometry.attributes.position;
    full = Math.max(full, n);
    const c = points.geometry.attributes.color;
    for (let i = 0; i < n; i++) assert.ok(p.getY(i) >= 0 && p.getY(i) < 140);
  }
  assert.ok(points.visible && full > 72 * 3);
  world.quality.tufts = 0;
  let fast = 0;
  for (let t = now; t < now + 8000; t += 100) { update(true, { x: 200, z: -10 }, t, 1); fast = Math.max(fast, points.geometry.drawRange.count); }
  assert.ok(fast < full);
  sky.visible = false;
  update(true, { x: 200, z: -10 }, now, 1);
  assert.equal(points.visible, false);
  sky.visible = true;
  update(false, { x: 200, z: -10 }, now, 1);
  assert.equal(points.visible, false);
});

test('each shell makes one soft sound, and none after a long pause', () => {
  const { sounds, update } = park();
  const now = +new Date(2026, 11, 31, 23, 0, 0), me = { x: 200, z: -10 };
  const opened = new Set();
  for (let t = now; t < now + 10000; t += 16) {
    update(true, me, t, 1);
    if (t > now) for (const s of shellsAt(t)) if (s.age >= 1.1 && s.age - 1.1 < .016) opened.add(s.id);
  }
  assert.ok(sounds.length > 3);
  assert.equal(sounds.length, opened.size);
  for (const vol of sounds) assert.ok(vol > 0 && vol <= .3);
  const count = sounds.length;
  update(true, me, now + 60000, 1);
  assert.equal(sounds.length, count);
});
