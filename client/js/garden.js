// Garden tools share their shape and paint. Each explorer has an independent
// wrist pivot and a fixed number of drops or clods, reused on the next turn.
import * as THREE from 'three';
import { liftFind } from './finds.js';
import { bendLeg } from './models.js';
import { Acc, C, appendExtrude, blob, cyl } from './geo.js';

export const POUR = 25, SWEEP = 26;
const gold = C(0xffc535), coral = C(0xf45036), ink = C(0x16385a), aqua = C(0x0ec6ce);
const paint = new THREE.MeshLambertMaterial({ vertexColors: true });
const shapes = new Map();
const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');

function part(a, geo, color) {
  appendExtrude(a, geo.rotateX(Math.PI / 2), color);
}

function shovel(a) {
  // Open D grip, collar and a broad pointed scoop.
  part(a, new THREE.TorusGeometry(.14, .042, 6, 16).translate(0, .31, 0), coral);
  cyl(a, 0, -.49, 0, .045, .04, .70, gold);
  cyl(a, 0, -.54, 0, .064, .064, .17, ink);
  const scoop = new THREE.Shape();
  scoop.moveTo(-.21, -.49);
  scoop.lineTo(.21, -.49);
  scoop.quadraticCurveTo(.25, -.85, 0, -.94);
  scoop.quadraticCurveTo(-.25, -.85, -.21, -.49);
  const blade = new THREE.ExtrudeGeometry(scoop, { depth: .035, bevelSize: .016, bevelThickness: .02, bevelSegments: 1, curveSegments: 5 });
  part(a, blade, C(0x41b7f5));
  for (const z of [-.018, .054]) blob(a, 0, -.60, z, .04, .22, .028, C(0xd4f9ff));
}

const NET_RIM = 1.18;
function net(a) {
  cyl(a, 0, -.16, 0, .04, .04, 1, gold);
  cyl(a, 0, -.17, 0, .055, .055, .37, coral);
  // A tapered woven basket that you can see through from either side.
  const rim = .41, y = NET_RIM;
  part(a, new THREE.TorusGeometry(rim, .045, 8, 28).translate(0, y, 0), coral);
  for (let i = 1; i <= 4; i++) {
    const r = rim * Math.sqrt(1 - (i / 4.1) ** 2);
    part(a, new THREE.TorusGeometry(r, .012, 4, 16).translate(0, y, -.13 * i), C(0xfffcec));
  }
  for (let i = 0; i < 5; i++) {
    const rib = new THREE.TorusGeometry(rim, .012, 4, 12, Math.PI);
    part(a, rib.rotateX(-Math.PI / 2).scale(1, 1, 1.32).rotateZ(i * Math.PI / 5).translate(0, y, 0), C(0xa5f6ff));
  }
}

function wateringCan(a) {
  part(a, new THREE.TorusGeometry(.21, .038, 6, 18).rotateY(Math.PI / 2).translate(0, -.18, 0), gold);
  cyl(a, 0, -.47, 0, .24, .22, .36, aqua, 18);
  for (const y of [-.49, -.16]) cyl(a, 0, y, 0, .25, .25, .05, ink, 18);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const t = i * Math.PI / 3;
      blob(a, side * .23, -.30 + .075 * Math.cos(t), .075 * Math.sin(t), .023, .049, .049, C(0xfff8ea));
    }
    blob(a, side * .25, -.30, 0, .036, .06, .06, gold);
  }
  part(a, new THREE.CylinderGeometry(.054, .09, .49, 10).rotateX(1.06).translate(0, -.25, .36), aqua);
  part(a, new THREE.CylinderGeometry(.137, .065, .13, 12).rotateX(1.06).translate(0, -.105, .615), gold);
}

function droplets(a) {
  blob(a, 0, 0, 0, .043, .070, .043, C(0x249cff));
  blob(a, -.016, .024, .018, .021, .032, .021, C(0xeaffff));
}
// The place where the shovel goes in: a dark hole with a heap of dirt at its side.
function heap(a) { blob(a, 0, .012, 0, .3, .012, .24, C(0x4a2a17), 10); blob(a, .34, 0, .08, .25, .17, .22, C(0x8a4424), 8); blob(a, .22, 0, -.14, .16, .1, .15, C(0x9a4f2a), 7); }
function clod(a) { blob(a, 0, 0, 0, .068, .055, .06, C(0x994927), 6); }

function mesh(build) {
  if (!shapes.has(build)) {
    const a = new Acc();
    build(a);
    shapes.set(build, a.geometry());
  }
  return new THREE.Mesh(shapes.get(build), paint);
}

export function gardenTool(item) {
  const build = item === 3 ? shovel : item === 6 ? net : item === 10 ? wateringCan : null;
  if (!build) return null;
  const hand = new THREE.Group();
  hand.name = item === 3 ? 'Shovel' : item === 6 ? 'Bug net' : 'Watering can';
  hand.add(mesh(build));
  if (build === net) {
    const rim = new THREE.Object3D();
    rim.position.y = NET_RIM;
    hand.children[0].add(rim);
    hand.userData.rim = rim;
  } else {
    for (let i = 0; i < 9; i++) {
      const bit = mesh(build === shovel ? clod : droplets);
      bit.visible = false;
      hand.add(bit);
    }
  }
  return hand;
}

// A flower stays in the same bounded list as chalk. Its base stays planted
// while its petals grow, even when the explorer changes tools and walks away.
export function startBloom(p, flower, t) {
  const side = 1.16;
  flower.position.x += Math.cos(p.h) * side - Math.sin(p.h) * .29;
  flower.position.z -= Math.sin(p.h) * side + Math.cos(p.h) * .29;
  flower.position.y -= .38;
  flower.center.y = 0;
  flower.scale.setScalar(0);
  p.bloom = { flower, start: t };
}

function spray(hand, age, tilt) {
  for (let i = 1; i < hand.children.length; i++) {
    const drop = hand.children[i];
    const u = ((age - .22) * 2.1 + i / 9) % 1;
    drop.visible = age > .22 && age < .98 && u <= (age - .22) * 2.1 && u >= (age - .57) * 2.1;
    if (!drop.visible) continue;
    drop.position.set(0, -.07, .67).applyQuaternion(tilt);
    drop.position.x += .24 * u + ((i % 3) - 1) * (.07 + u * .09);
    drop.position.y -= .26 * u + .34 * u * u;
    drop.position.z += u * (.21 + .055 * (i % 4));
  }
}

function scoop(hand, age, stroke) {
  const u = (age - .31) / .34;
  for (let i = 1; i < hand.children.length; i++) {
    const dirt = hand.children[i];
    dirt.visible = u > 0 && u < 1 && !calm?.matches;
    if (!dirt.visible) continue;
    const a = i * 2.4;
    dirt.position.set(.04 + Math.cos(a) * u * .68, -.66 - stroke * .19 + (2.2 + i % 3) * u * (1 - u), .67 + Math.sin(a) * u * .48);
    dirt.scale.setScalar(1.1 - u * .6);
  }
}

export function poseGarden(p, t) {
  if (p.heap) { const m = p.heap, age = t - m.userData.t0, k = Math.min(1, age / 1.2) * Math.min(1, Math.max(0, (9 - age) / 1.5)); m.scale.set(1, Math.max(.01, k), 1); if (age >= 9) { m.removeFromParent(); p.heap = null; } }
  if (p.find) liftFind(p, t, calm?.matches);
  if (p.bloom) {
    const u = THREE.MathUtils.smoothstep(t - p.bloom.start, .50, 1.15);
    p.bloom.flower.scale.setScalar(u * 1.1);
    if (u === 1) p.bloom = null;
  }
  // Keep pouring while walking. The ordinary emote is cancelled by movement,
  // but a friend still needs the upper-body pose in the movement update.
  if (p.bloom && p.item === 10 && !p.anim) p.anim = POUR;
  const { item, hand, anim } = p;
  if (!hand || (item !== 3 && item !== 6 && item !== 10)) return;
  const data = hand.userData, body = p.model.userData, arm = body.arms[1];
  const active = item === 3 ? anim === 8 : item === 6 ? anim === SWEEP : anim === POUR;
  hand.visible = active || !anim;
  if (!active) data.start = null;
  else if (data.start == null || t - data.start >= (item === 3 ? 1.3 : item === 6 ? 1 : 1.2)) data.start = t;
  if (!hand.visible) return;
  const age = active ? t - data.start : -1;
  // Hold each shape at the wrist but control its tilt separately from the arm.
  const tool = hand.children[0];
  if (item === 3) {
    const phase = age < 0 ? 0 : (age % .65) / .65;
    const stroke = Math.sin(Math.PI * phase) ** 2;
    if (active) { body.inner.rotation.x = .16 + .14 * stroke; body.inner.position.y -= .05 * stroke; body.head.rotation.x = .28; for (const l of body.legs) { l.rotation.x = -.5 * stroke; bendLeg(l, .95 * stroke); } body.arms[0].rotation.set(-.9 + .55 * stroke, 0, .5);
      if (!p.heap && p.model.parent) { const m = p.heap = mesh(heap); m.userData.t0 = t; m.position.set(p.x + Math.sin(p.h) * .75 + Math.cos(p.h) * .2, (p.y || 0) + .02, p.z + Math.cos(p.h) * .75 - Math.sin(p.h) * .2); m.rotation.y = p.h; m.scale.y = .01; p.model.parent.add(m); } }
    arm.rotation.set(-1.48 + .05 * stroke, 0, .66);
    tool.rotation.set(-.96 + .32 * stroke, 0, .14);
    scoop(hand, age < 0 ? -1 : age % .65, stroke);
  } else if (item === 6) {
    const reach = active ? Math.sin(Math.PI * Math.min(1, age)) ** 2 : 0;
    arm.rotation.set(-.87 - .48 * reach, 0, .70 - .22 * reach);
    tool.rotation.set(.61 + 1.21 * reach, .5 * reach, -.60 + .28 * reach, 'YXZ');
    body.head.rotation.y = .35 * (1 - reach);
  } else {
    const pour = THREE.MathUtils.smoothstep(age, 0, .22) - THREE.MathUtils.smoothstep(age, .8, 1.18);
    arm.rotation.set(-.69 - 1.07 * pour, 0, .82);
    tool.rotation.set(.04 + .65 * pour, .74, 0, 'YXZ');
    spray(hand, age, tool.quaternion);
  }
  hand.quaternion.copy(arm.quaternion).invert();
}
