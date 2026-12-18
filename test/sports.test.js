import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Acc } from '../client/js/geo.js';
import { hoopRim, discTarget } from '../client/js/sporttargets.js';
import { initSports, hoopTap, sportBusy, updateSports, zoneGame, cancelSports, canSwing } from '../client/js/sports.js';

test('the hoop has an open centre and a real rim and both targets have finite geometry', () => {
  const acc = new Acc();
  hoopRim(acc, 4, 2.8, -2);
  const mesh = acc.mesh(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const ray = new THREE.Raycaster(new THREE.Vector3(4, 4, -2), new THREE.Vector3(0, -1, 0));
  assert.equal(ray.intersectObject(mesh).length, 0);
  ray.ray.origin.x += .29;
  assert.ok(ray.intersectObject(mesh).length > 0);
  const basket = new Acc();
  discTarget(basket, 4, -2);
  for (const a of [acc, basket]) {
    assert.ok(a.count > 150 && a.count < 2000);
    assert.ok(a.pos.every(Number.isFinite));
    assert.ok(a.nor.every(Number.isFinite));
    assert.ok(a.idx.every(i => i < a.count));
  }
});

test('sports status changes on the same active action and travel cancels unfinished challenges', () => {
  const G = { me: { x: 0, z: 0, h: 0 }, t: 0, journal: {}, toast() {}, sfx() {}, input: { x: 0, y: 0 }, others: new Map() };
  const scene = new THREE.Scene();
  initSports({ G, W: { spots: [], courts: [] }, scene, thing() {}, note() {} });
  try {
    hoopTap({ tx: 0, tz: 3, ty: 2.8 });
    assert.equal(sportBusy().label, 'Throw!');
    assert.equal(sportBusy().icon, '🏀');
    assert.equal(sportBusy().status, 'Wait…');
    G.t = Math.acos(-.55) / 3;
    assert.equal(sportBusy().status, 'Now!');
    G.t += 1;
    assert.equal(sportBusy().status, 'Wait…');
    cancelSports();
    assert.equal(sportBusy(), null);

    zoneGame('track', 0);
    assert.equal(sportBusy().status, '3');
    G.t += 3.1;
    updateSports(.02, []);
    G.me.x += 17;
    assert.equal(sportBusy().status, '17/50m');
    sportBusy().fn();
    assert.equal(sportBusy(), null);
    zoneGame('track', 0);
    cancelSports();
    G.me.x += 100;
    updateSports(.02, []);
    assert.equal(sportBusy(), null);
    assert.deepEqual(G.journal, {});
  } finally {
    cancelSports();
  }
});

test('baseball status shares the same timing bounds as an accepted swing', () => {
  for (const t of [.77, .82, .93, 1.08]) assert.equal(canSwing(t), true);
  for (const t of [.6, .769, 1.091, 1.25]) assert.equal(canSwing(t), false);
});
