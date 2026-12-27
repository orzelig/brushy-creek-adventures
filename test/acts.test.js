import test from 'node:test';
import assert from 'node:assert/strict';
import { makeKid, poseKid } from '../client/js/models.js';
import { reach, handAt, toKid, seg, hold, path, UPPER, FORE } from '../client/js/acts.js';

test('the hand lands on the point it reaches for, with each arm', () => {
  const kid = makeKid(), u = kid.userData;
  for (const [i, p] of [[0, [-.2, 1.1, .3]], [1, [.2, 1.1, .3]], [0, [-.3, .8, .2]], [1, [.15, 1.3, .25]], [0, [-.25, .8, .15]]]) {
    poseKid(kid, 0, 1); reach(u, i, ...p);
    const h = handAt(u, i);
    assert.ok(Math.hypot(h.x - p[0], h.y - p[1], h.z - p[2]) < .005, `arm ${i} at ${p}: hand at ${h.toArray().map(n => n.toFixed(3))}`);
  }
});

test('a hand reaches the same point when the body leans', () => {
  const kid = makeKid(), u = kid.userData; poseKid(kid, 0, 1); u.inner.rotation.x = .3;
  reach(u, 0, -.2, 1.05, .55);
  const h = handAt(u, 0);
  assert.ok(Math.hypot(h.x + .2, h.y - 1.05, h.z - .55) < .005);
});

test('a point too far away gets a straight arm towards it, and no number that is not a number', () => {
  const kid = makeKid(), u = kid.userData; poseKid(kid, 0, 1);
  reach(u, 1, .3, 1.0, 3);
  const h = handAt(u, 1), sh = u.arms[1].position;
  assert.ok(Number.isFinite(h.x + h.y + h.z));
  assert.ok(Math.abs(h.distanceTo(sh) - (UPPER + FORE)) < .01);
  assert.ok(h.z > .4, 'the arm points to the front');
});

test('the elbow stays below the line from shoulder to hand in a reach to the front', () => {
  const kid = makeKid(), u = kid.userData; poseKid(kid, 0, 1);
  reach(u, 0, -.25, 1.05, .28);
  const arm = u.arms[0], elbow = arm.children[2].position.clone().applyQuaternion(arm.quaternion).add(arm.position);
  assert.ok(elbow.y < 1.03, 'elbow at ' + elbow.y.toFixed(3));
});

test('half weight leaves the arm between the pose and the reach', () => {
  const kid = makeKid(), u = kid.userData; poseKid(kid, 0, 1); const rest = handAt(u, 0).clone();
  reach(u, 0, -.2, 1.1, .3, .5); const h = handAt(u, 0);
  assert.ok(h.distanceTo(rest) > .05 && Math.hypot(h.x + .2, h.y - 1.1, h.z - .3) > .05);
});

test('a world point in front of a turned kid is in front in the kid frame', () => {
  const p = { x: 10, y: 0, z: 5, h: Math.PI / 2 };          // facing +x
  const k = toKid(p, 11, 1, 5);
  assert.ok(Math.abs(k[0]) < 1e-9 && Math.abs(k[2] - 1) < 1e-9 && k[1] === 1);
});

test('timing helpers start and stop softly and paths pass through their points', () => {
  assert.equal(seg(0, 1, 2), 0); assert.equal(seg(3, 1, 2), 1); assert.equal(seg(1.5, 1, 2), .5);
  assert.equal(hold(.5, 0, 1, 2, 3), .5); assert.equal(hold(1.5, 0, 1, 2, 3), 1); assert.equal(hold(3, 0, 1, 2, 3), 0);
  const keys = [[0, [0, 0, 0]], [1, [1, 0, 0]], [2, [1, 1, 0]]];
  assert.deepEqual(path(-1, keys), [0, 0, 0]); assert.deepEqual(path(1, keys), [1, 0, 0]); assert.deepEqual(path(9, keys), [1, 1, 0]);
  assert.ok(path(.5, keys, .2)[1] > .19, 'a lifted path rises in the middle');
});
