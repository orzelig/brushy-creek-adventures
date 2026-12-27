// Shared road-vehicle trim. The six car silhouettes and two large vehicles
// each reuse one detail mesh, two rolling axles and a pair of brake lights.
import * as THREE from 'three';
import { toon } from './geo.js';
import { Acc, C, appendExtrude, box, blob } from './geo.js';

const paint = toon({ vertexColors: true });
const enamel = new THREE.MeshBasicMaterial({ vertexColors: true });
const ink = C(0x152940), silver = C(0xc2e0ed), gold = C(0xffbf23);
const orange = C(0xff681d), sky = C(0x42dcff), white = C(0xfffcee), red = C(0xff342d);
const shapes = new Map();
const ACTION_TIME = 2.6;
const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');

function part(parent, key, build, material = paint) {
  if (!shapes.has(key)) {
    const a = new Acc();
    build(a);
    shapes.set(key, a.geometry());
  }
  const mesh = new THREE.Mesh(shapes.get(key), material);
  parent.add(mesh);
  return mesh;
}

function solid(a, geometry, color) {
  // appendExtrude converts z-up coordinates to the world's y-up axes.
  appendExtrude(a, geometry.rotateX(Math.PI / 2), color);
}

// Both tires on one axle share the rotation. The painted spokes and the
// orange valve mark rotate with the tread, including when backing up.
function axle(a, x, r) {
  for (const s of [-1, 1]) {
    const disk = (radius, width, offset, color) => solid(a, new THREE.CylinderGeometry(
      radius * r, radius * r, width, 18).rotateZ(Math.PI / 2).translate((x + offset) * s, 0, 0), color);
    disk(1, .28, -.13, C(0x1e2132));
    disk(.71, .035, .01, silver);
    disk(.57, .04, .02, ink);
    for (let i = 0; i < 5; i++) {
      const angle = 2 * Math.PI * i / 5;
      solid(a, new THREE.BoxGeometry(.035, r * .46, r * .14)
        .translate((x + .043) * s, r * .34, 0).rotateX(angle), i ? silver : orange);
    }
    disk(.21, .04, .055, gold);
  }
}

function coach(a, bus) {
  const end = bus ? -4.21 : -3.82, nose = bus ? 5.86 : 4.02;
  const trim = bus ? gold : silver;
  for (const s of [-1, 1]) {
    // Rear marker lights and the high-visibility side stripe.
    box(a, s * .98, 1.47, end, .37, .55, .15, 0, ink);
    box(a, s * .98, 1.61, end - .08, .27, .15, .05, 0, orange);
    box(a, s * .98, 1.39, end - .08, .27, .15, .05, 0, red);
    box(a, s * 1.26, .82, 0, .045, .11, bus ? 8.3 : 7.6, 0, ink);
    box(a, s * 1.39, 2.37, 3.85, .28, .13, .09, 0, ink);
    box(a, s * 1.51, 2.23, 3.85, .19, .4, .15, 0, ink);
    box(a, s * 1.51, 2.23, 3.77, .13, .32, .04, 0, silver);
    if (bus) {
      for (let z = -3.72; z <= 3.8; z += .93) box(a, s * 1.31, 2.25, z, .04, .79, .11, 0, trim);
      box(a, s * 1.30, 1.79, 0, .05, .11, 8.4, 0, ink);
      box(a, s * .48, 1.73, end - .06, .075, 1.9, .06, 0, ink);
      box(a, s * .96, 2.76, end, .31, .18, .09, 0, red);
    } else {
      // Side shutters and rear safety chevrons.
      for (const z of [-1.8, .31]) {
        box(a, s * 1.26, 1.95, z, .07, .96, 1.82, 0, ink);
        for (let j = 0; j < 5; j++) box(a, s * 1.3, 1.62 + j * .16, z, .05, .12, 1.7, 0, trim);
      }
      for (let j = 0; j < 4; j++) solid(a, new THREE.BoxGeometry(.27, .14, .1)
        .rotateZ(s * .61).translate(s * (.16 + .24 * j), .99 + .16 * j, end - .12), gold);
    }
  }
  box(a, 0, .65, end, 2.55, .2, .31, 0, ink);
  box(a, 0, 1.27, nose, 1.09, .55, .1, 0, ink);
  for (let i = 0; i < 4; i++) box(a, 0, 1.08 + i * .12, nose + .06, 1, .044, .08, 0, silver);
  if (bus) {
    box(a, 0, 2.25, end - .05, .08, .75, .08, 0, trim);
    box(a, 0, 1.18, end - .08, .62, .17, .08, 0, ink);
    for (let i = -2; i <= 2; i++) box(a, i * .32, 2.76, end, .17, .09, .09, 0, orange);
  } else {
    for (const r of [.16, .32, .48]) solid(a, new THREE.TorusGeometry(r, .078, 6, 20)
      .translate(0, 1.95, end - .16), gold);
    box(a, 0, 2.87, 1.24, .47, .56, .39, 0, ink);
    box(a, -.41, 3.19, 1.24, 1.2, .2, .24, 0, silver);
    box(a, -1.05, 3.19, 1.24, .27, .32, .34, 0, gold);
  }
}

function trim(a, len, cab, truck) {
  const back = -len / 2, x = truck ? 1.02 : .94;
  box(a, 0, truck ? .79 : .58, back, .55, .19, .07, 0, white);
  box(a, 0, truck ? .8 : .59, back - .04, .32, .06, .04, 0, ink);
  for (const s of [-1, 1]) {
    box(a, s * x, truck ? .61 : .49, 0, .06, .1, len * .39, 0, ink);
    box(a, s * x, truck ? .65 : .53, 0, .07, .04, len * .37, 0, silver);
    box(a, s * .62, truck ? .72 : .52, back + .04, .3, .08, .09, 0, red);
  }
}

export function fitMotor(g, kind, length) {
  const bus = kind === 'bus', fire = kind === 'firetruck', large = bus || fire;
  const truck = kind === 'truck', cab = kind === 'cab', key = kind + length;
  const r = large ? .52 : truck ? .44 : .36;
  const spacing = large ? (bus ? [-2.6, 3.5] : [-2.4, 2.6]) : [-length * .31, length * .31];
  part(g, 'trim' + key, a => large ? coach(a, bus) : trim(a, length, cab, truck));
  const wheels = spacing.map(z => {
    const m = part(g, 'axle' + r, a => axle(a, large ? 1.35 : truck ? 1.08 : 1, r));
    m.position.set(0, r, z);
    return m;
  });
  const brake = part(g, 'brake' + key, a => {
    for (const s of [-1, 1]) box(a, s * (large ? .98 : .62), large ? 1.39 : truck ? 1.2 : .88,
      large ? (bus ? -4.35 : -3.96) : -.5 * length - .045, large ? .32 : .46, .16, .045, 0, red);
    box(a, 0, large ? 2.78 : truck ? 1.2 : .88, large ? (bus ? -4.29 : -3.84) : -.5 * length - .045, .72, .095, .04, 0, red);
  }, enamel);
  brake.visible = false;
  g.userData.motor = { kind, length, r, wheels, brake, speed: 0, braking: 0 };
}

// Effects are made on first use, then replayed in place. Their geometry is
// shared across riders, while timing and transforms belong to this vehicle.
function hose(g) {
  const spray = new THREE.Group();
  g.add(spray);
  spray.position.set(-1.16, 3.19, 1.24);
  for (let i = 0; i < 16; i++) {
    part(spray, 'droplet', a => {
      blob(a, 0, 0, 0, .21, .108, .108, sky);
      blob(a, 0, .055, 0, .14, .066, .068, white);
      blob(a, 0, -.13, .17, .08, .062, .056, sky);
    }, enamel);
  }
  return spray;
}

function notes(a) {
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * .93, y = .38 * Math.cos(3 * i), z = .65 * Math.sin(i);
    const color = [gold, sky, red, white, gold][i];
    blob(a, x, y, z, .22, .155, .15, color);
    box(a, x + .155, y + .34, z, .095, .69, .1, 0, color);
    box(a, x + .26, y + .64, z, .27, .13, .13, 0, color);
  }
}

function lightShow(a, length) {
  const colors = [C(0xff3eaa), gold, C(0x45ffaa), sky, C(0xb990ff)];
  for (const s of [-1, 1]) {
    for (let j = 0; j < 5; j++) {
      box(a, (j - 2) * .39, .73, s * (length / 2 + .08), .36, .16, .1, 0, colors[j]);
      box(a, s * (length > 5 ? 1.04 : .985), .73, (j - 2) * .35, .1, .16, .32, 0, colors[j]);
      // Each beam slopes down from a lamp toward the road.
      solid(a, new THREE.BoxGeometry(.16, .055, 3.17).translate(0, 0, 1.58)
        .rotateX(.17).rotateY(s * .215 * j).translate(s * .62, .73, length / 2 + .05), colors[j]);
    }
  }
}

function frunk(g, rig) {
  const front = new THREE.Group();
  g.add(front);
  front.position.set(0, rig.kind === 'truck' ? 1.38 : 1.03, rig.length / 2 - 1);
  rig.lid = part(front, 'lid', a => {
    box(a, 0, 0, .5, 1.43, .085, 1, 0, ink);
    box(a, 0, 0, .95, 1.42, .096, .1, 0, silver);
  });
  rig.basket = part(front, 'basket', a => {
    box(a, 0, .17, .59, .78, .34, .52, 0, gold);
    box(a, 0, .34, .59, .84, .07, .6, 0, white);
    for (let i = -2; i <= 2; i++) box(a, i * .16, .35, .59, .08, .08, .61, 0, red);
    solid(a, new THREE.TorusGeometry(.21, .035, 5, 12, Math.PI).translate(0, .38, .59), ink);
  });
  return front;
}

function stars(a) {
  for (let i = 0; i < 7; i++) {
    const x = Math.cos(i * 2.4) * 1.2, y = .49 * Math.cos(4.1 * i), z = Math.sin(i * 2.4);
    for (let j = 0; j < 3; j++) solid(a, new THREE.OctahedronGeometry(.24)
      .scale(.31, 1, .31).rotateZ(j * Math.PI / 3).translate(x, y, z), i % 2 ? white : gold);
  }
}

function helmet(a) {
  blob(a, 0, 0, -.08, 1.21, .11, 1.36, red, 16);
  solid(a, new THREE.SphereGeometry(.96, 16, 8, 0, 2 * Math.PI, 0, Math.PI / 2), red);
  solid(a, new THREE.TorusGeometry(.96, .075, 6, 16, Math.PI).rotateY(Math.PI / 2), gold);
  for (const side of [-1, 1]) {
    blob(a, 0, .46, .84 * side, .36, .41, .15, gold);
    blob(a, 0, .46, .94 * side, .26, .3, .09, ink);
    box(a, 0, .46, 1.04 * side, .09, .34, .035, 0, white);
  }
}

function ladder(g, rig) {
  const section = (parent, width, finish) => part(parent, 'ladder' + width, a => {
    for (const side of [-1, 1]) {
      box(a, side * width, 0, -1.89, .105, .105, 3.78, 0, finish);
      box(a, side * width, 0, -3.75, .16, .16, .2, 0, orange);
    }
    for (let i = 0; i < 8; i++) box(a, 0, 0, -.23 - i * .47, width * 2, .088, .09, 0, white);
  });
  const base = section(g, .48, gold);
  base.position.set(0, 2.97, .69);
  rig.extension = section(base, .34, silver);
  return base;
}

// A folding school-bus paddle. The two faces read correctly from either
// direction, without downloading a font or making a new texture per rider.
function stopSign(a) {
  box(a, -.45, 0, 0, .92, .13, .13, 0, ink);
  const disk = (radius, depth, color) => solid(a, new THREE.CylinderGeometry(radius, radius, depth, 8)
    .rotateX(Math.PI / 2).rotateZ(Math.PI / 8).translate(-1.28, 0, 0), color);
  disk(.85, .09, white);
  disk(.77, .11, red);
  const letters = [
    '111 111 111 111', '100 010 101 101', '111 010 101 111', '001 010 101 100', '111 010 111 100',
  ];
  for (const side of [-1, 1]) for (let row = 0; row < letters.length; row++) {
    for (let i = 0; i < letters[row].length; i++) if (letters[row][i] === '1') {
      box(a, -1.28 + side * (i - 7) * .082, (2 - row) * .092, .073 * side, .084, .094, .024, 0, white);
    }
  }
}

function action(g, rig, trick, t, reduced) {
  const age = trick ? t - trick.start : Infinity;
  const name = age >= 0 && age < ACTION_TIME ? trick.name : '';
  const car = rig.kind === 'truck' || rig.kind === 'car';
  const phase = reduced ? 0 : age;
  const open = reduced ? 1 : Math.min(1, age * 2.3, (ACTION_TIME - age) * 2.3);
  if (rig.effect) rig.effect.visible = false;
  let m;
  if (name === 'Try on a helmet' && rig.kind === 'firetruck') {
    m = rig.helmet ??= part(g, 'helmet', helmet);
    m.position.set(0, 3.41 + (1 - open) * .6, 2.79);
    m.rotation.z = Math.sin(phase * 4) * .075;
  } else if (name === 'Climb the ladder' && rig.kind === 'firetruck') {
    m = rig.ladder ??= ladder(g, rig);
    m.rotation.x = open * .49;
    rig.extension.position.set(0, .14, -2.2 * open * open);
  } else if (name === "Sit in the driver's seat" && rig.kind === 'bus') {
    m = rig.sign ??= part(g, 'stopSign', stopSign, enamel);
    m.position.set(-1.37, 2.03, 2.4);
    m.rotation.y = (open - 1) * Math.PI / 2;
  } else if (name === 'Spray the hose' && rig.kind === 'firetruck') {
    m = rig.water ??= hose(g);
    for (let i = 0; i < m.children.length; i++) {
      const q = (phase * 1.34 + i / m.children.length) % 1;
      const drop = m.children[i];
      drop.visible = reduced || (q < age * 1.34 && q > (age - 1.85) * 1.34);
      drop.position.set(-5.2 * q, 3.6 * q - 6.7 * q * q, .2 * Math.sin(i * 2.3) * q);
      drop.rotation.z = Math.atan((13.4 * q - 3.6) / 5.2);
    }
  } else if (name === 'Sing the bus song' && rig.kind === 'bus') {
    m = rig.notes ??= part(g, 'notes', notes, enamel);
    m.position.set(0, 4.25 + .27 * Math.sin(phase * 4), -1.85);
    m.rotation.y = phase * .87;
  } else if (name === 'Do a light show' && car) {
    m = rig.show ??= part(g, 'show' + rig.length, a => lightShow(a, rig.length), enamel);
    m.position.y = .09;
    m.scale.y = 1 + .13 * Math.sin(phase * 5);
  } else if (name === 'Open the frunk' && car) {
    m = rig.frunk ??= frunk(g, rig);
    rig.lid.rotation.x = -1.37 * open;
    rig.basket.scale.y = Math.max(.01, (open - .5) * 2);
  } else if (name === 'Turn on camp mode' && car) {
    m = rig.stars ??= part(g, 'stars', stars, enamel);
    m.position.y = 2.63 + .12 * Math.sin(phase * 3);
    m.rotation.y = phase * .74;
  }
  if (m) m.visible = true;
  rig.effect = m;
}

// Apply after poseKid to keep heads below the roof and shoes above the floor
// for every occupant. poseKid restores their usual stance on the next frame.
export function poseMotorSeat(model, type) {
  for (const leg of model.userData.legs) leg.rotation.x = -2.15;
  if (type === 'car' || type === 'cab') model.userData.inner.position.y = -.41;
}

export function updateMotor(p, time, dt, reduced = calm?.matches) {
  const g = p.vehModel, rig = g?.userData.motor;
  if (!rig) return;
  poseMotorSeat(p.model, rig.kind);
  const distance = (p.x - (rig.x ?? p.x)) * Math.sin(p.h) + (p.z - (rig.z ?? p.z)) * Math.cos(p.h);
  rig.x = p.x;
  rig.z = p.z;
  // Measure actual travel so autonomous rides roll and blocked wheels stop.
  // Ignore teleports and use the reported speed for interpolated peers.
  const moved = Math.abs(distance) <= 6 && dt > 0 ? distance : 0;
  if (!reduced) for (const w of rig.wheels) w.rotation.x = (w.rotation.x + moved / rig.r) % (2 * Math.PI);
  const speed = rig.kind === 'cab' ? p.auto?.v ?? (dt > 0 ? Math.abs(moved) / dt : 0) : Math.abs(p.speed);
  if (rig.speed > 1 && rig.speed - speed > dt * 1.5) rig.braking = time + .38;
  rig.speed = speed;
  rig.brake.visible = time < rig.braking;
  if (rig.effect || (g.userData.rideTrick && time - g.userData.rideTrick.start < ACTION_TIME)) action(g, rig, g.userData.rideTrick, time, reduced);
}
