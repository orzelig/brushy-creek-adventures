import test from 'node:test';
import assert from 'node:assert/strict';
import { makeKid, poseKid } from '../client/js/models.js';
import { easeKid, EASE } from '../client/js/ease.js';

const frame = (p, anim, t, y = 0, h = 0) => { p.model.position.set(0, y, 0); p.model.rotation.y = h; poseKid(p.model, anim, t); easeKid(p, anim, t); };

test('a change from standing to swimming is blended, then lands on the exact pose', () => {
  const p = { model: makeKid() }, body = p.model.userData.inner;
  frame(p, 0, 1); frame(p, 0, 1.02);
  assert.equal(body.rotation.x, 0);
  frame(p, 2, 1.04, -.4);
  assert.ok(body.rotation.x < .1, 'the first frame of the change stays near the old pose');
  assert.ok(p.model.position.y > -.1, 'the height does not jump');
  frame(p, 2, 1.04 + EASE / 2, -.4);
  assert.ok(body.rotation.x > .3 && body.rotation.x < 1.1);
  assert.ok(p.model.position.y < -.1 && p.model.position.y > -.35);
  frame(p, 2, 1.06 + EASE, -.4);
  assert.ok(Math.abs(body.rotation.x - 1.28) < 1e-6);
  assert.equal(p.model.position.y, -.4);
});

test('a steady state is never changed, and a jump to another place is not a slide', () => {
  const p = { model: makeKid() }, u = p.model.userData;
  for (const t of [1, 1.02, 1.04]) { frame(p, 0, t); const want = u.legs[0].rotation.x; poseKid(p.model, 0, t); assert.equal(u.legs[0].rotation.x, want); }
  p.model.position.set(50, 0, 0); poseKid(p.model, 3, 1.06); easeKid(p, 3, 1.06);
  assert.equal(p.model.position.x, 50);
});

test('the heading turns the short way and a new tool grows into the hand', () => {
  const p = { model: makeKid() };
  frame(p, 0, 1, 0, 3); frame(p, 0, 1.02, 0, 3);
  frame(p, 3, 1.04, 0, -3);
  assert.ok(Math.abs(p.model.rotation.y) > 2.9, 'no spin through zero');
  frame(p, 3, 1.4, 0, -3); p.hand = makeKid(); frame(p, 3, 1.42, 0, -3);
  assert.ok(p.hand.scale.x < .5);
  frame(p, 3, 1.8, 0, -3);
  assert.equal(p.hand.scale.x, 1);
});
