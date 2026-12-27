// Park rides. Bake each rigid piece into one shared shape, leaving only
// wheels, pedals and other moving parts separate.
import * as THREE from 'three';
import { toon } from './geo.js';
import { updateKayakWake } from './kayakwake.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Acc, C, appendExtrude, blob, box } from './geo.js';

const shapes = new Map();
const paint = toon({ vertexColors: true, side: THREE.DoubleSide });
const tire = C(0x1b2034), ink = C(0x18324a), metal = C(0xabcade), cream = C(0xfff3cb);
const gold = C(0xffca29), teal = C(0x00a694), red = C(0xf33b43), white = C(0xffffff);
const sides = [-1, 1], tau = 2 * Math.PI;
const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');

function part(parent, key, draw) {
  if (!shapes.has(key)) {
    const a = new Acc();
    draw(a);
    shapes.set(key, a.geometry());
  }
  const m = new THREE.Mesh(shapes.get(key), paint);
  m.castShadow = true;
  parent.add(m);
  return m;
}

function bake(a, geo, color) {
  // Undo the map-to-world rotation in appendExtrude, which also disposes geo.
  appendExtrude(a, geo.rotateX(Math.PI / 2), color);
}

function block(a, color, x, y, z, w, h, d, r = 0) {
  if (r) bake(a, new RoundedBoxGeometry(w, h, d, 1, r).translate(x, y, z), color);
  else box(a, x, y, z, w, h, d, 0, color);
}

const up = new THREE.Vector3(0, 1, 0);
function tube(a, color, r, x, y, z, ex, ey, ez) {
  const v = new THREE.Vector3(ex - x, ey - y, ez - z);
  const geo = new THREE.CylinderGeometry(r, r, v.length(), 8);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, v.normalize()));
  bake(a, geo.translate((x + ex) / 2, (y + ey) / 2, (z + ez) / 2), color);
}

function wheel(parent, radius, width, x, z, open = false) {
  const m = part(parent, 'wheel' + radius, a => {
    if (open) {
      bake(a, new THREE.TorusGeometry(radius - .047, .047, 7, 24).rotateY(Math.PI / 2), tire);
      bake(a, new THREE.TorusGeometry(radius - .097, .019, 5, 24).rotateY(Math.PI / 2), cream);
    } else {
      bake(a, new THREE.CylinderGeometry(radius, radius, width, 16).rotateZ(Math.PI / 2), tire);
    }
    const r = radius * .74, offset = open ? 0 : width * .5 + .004;
    for (let i = 0; i < 8; i++) {
      const angle = i * tau / 8;
      for (const sign of open ? [0] : sides) {
        const d = offset * sign;
        tube(a, i === 0 ? gold : metal, radius * .048, d, 0, 0, d, r * Math.sin(angle), r * Math.cos(angle));
      }
    }
    tube(a, gold, radius * .22, -width * .65, 0, 0, width * .65, 0, 0);
  });
  m.position.set(x, radius, z);
  m.userData.radius = radius;
  return m;
}

const crankRadius = .145;
function bike(g, color, key) {
  const u = g.userData;
  u.wheels = sides.map(s => wheel(g, .36, .1, 0, s * .56, true));
  part(g, key, a => {
    for (const s of sides) {
      for (const y of [.43, .77]) tube(a, color, .029, s * .075, .36, -.56, 0, y, -.12);
      tube(a, metal, .027, s * .073, .36, .56, 0, .84, .39);
    }
    tube(a, color, .043, -.01, .45, .02, 0, .86, .37);
    tube(a, color, .037, 0, .74, -.14, 0, .86, .37);
    tube(a, ink, .044, 0, .43, .02, 0, .87, -.16);
    tube(a, ink, .032, 0, .84, .39, 0, 1.28, .23);
    tube(a, metal, .031, -.34, 1.28, .23, .34, 1.28, .23);
    for (const s of sides) tube(a, gold, .05, s * .17, 1.28, .23, s * .34, 1.28, .23);
    block(a, ink, 0, .86, -.16, .23, .09, .3, .04);
    blob(a, 0, 1.15, .37, .086, .086, .08, gold);
    blob(a, -.14, 1.33, .23, .055, .055, .055, red);
  });
  u.crank = part(g, 'crank', a => {
    tube(a, metal, .04, -.1, 0, 0, .1, 0, 0);
    for (const s of sides) {
      tube(a, ink, .026, s * .1, 0, 0, s * .1, s * crankRadius, 0);
    }
  });
  u.crank.position.set(0, .42, .02);
  u.pedals = sides.map(s => {
    const pedal = part(u.crank, 'pedal', a => {
      block(a, gold, 0, 0, 0, .145, .05, .18);
      block(a, ink, 0, 0, 0, .15, .018, .12);
    });
    pedal.position.set(s * .16, s * crankRadius, 0);
    return pedal;
  });
}

function deck(g, color, key, scooter) {
  const u = g.userData;
  u.deck = new THREE.Group();
  g.add(u.deck);
  u.deck.position.set(0, .16, scooter ? .38 : 0);
  u.wheels = [];
  if (scooter) {
    part(g, 'handle', a => {
      tube(a, ink, .039, 0, .14, .44, 0, 1.12, .37);
      tube(a, metal, .044, 0, .52, .41, 0, .95, .38);
      tube(a, gold, .052, -.34, 1.12, .37, .34, 1.12, .37);
      for (const s of sides) tube(a, red, .055, s * .18, 1.12, .37, s * .34, 1.12, .37);
    });
    u.wheels.push(wheel(g, .138, .1, 0, .45));
    u.wheels.push(wheel(u.deck, .138, .1, 0, -.83));
  } else {
    for (const s of sides) for (const t of sides) u.wheels.push(wheel(u.deck, .082, .08, s * .177, t * .4));
  }
  for (const w of u.wheels) if (w.parent === u.deck) w.position.y -= .16;
  part(u.deck, key, a => {
    const dz = scooter ? -.38 : 0, width = scooter ? .3 : .44;
    block(a, color, 0, 0, dz, width, .093, 1.06, .046);
    block(a, ink, 0, .048, dz, width * .86, .014, .9);
    for (const s of sides) {
      block(a, gold, 0, .058, dz + s * .35, width * .86, .009, .045);
      if (!scooter) {
        block(a, cream, 0, -.071, s * .4, .39, .05, .054);
        block(a, color, 0, .046, s * .54, width, .09, .16, .044);
      }
    }
    block(a, gold, 0, -.049, dz, width * .85, .012, .34);
    block(a, red, 0, -.057, dz, width * .55, .01, .18);
  });
}

function trolley(g, color, key) {
  part(g, key, a => {
    for (const s of sides) {
      const x = .33 * s;
      tube(a, metal, .035, x, .14, .49, x, 1.02, .37);
      tube(a, metal, .035, x, .16, 1.47, x, .16, .48);
      for (let i = 0; i < 7; i++) {
        const z = .49 + i * .155;
        tube(a, metal, .015, x, .46, z, x, .92, z);
      }
      for (const y of [.47, .69, .92]) {
        block(a, y === .92 ? color : metal, x, y, .955, .045, .052, .98);
        block(a, y === .92 ? color : metal, 0, y, .955 + s * .464, .68, .052, .04);
      }
      for (let i = -2; i <= 2; i++) block(a, metal, i * .11, .69, .955 + s * .464, .023, .46, .023);
    }
    block(a, color, 0, 1.02, .37, .74, .085, .085, .039);
    block(a, ink, 0, .45, .955, .68, .06, .98);
    block(a, color, 0, .14, .36, .66, .055, .31);
    for (let i = 0; i < 7; i++) {
      const x = Math.sin(i * 2) * .16, z = .64 + i * .092;
      const y = .61 + i % 3 * .134;
      blob(a, x, y, z, .14, .14, .14, [red, gold, teal][i % 3]);
      blob(a, x + .026, y + .14, z, .057, .032, .031, teal);
    }
  });
}

function cart(g, color, key) {
  part(g, key, a => {
    block(a, color, 0, .53, 0, 1.36, .43, 2.18, .15);
    block(a, cream, 0, .5, 0, 1.38, .105, 2.2, .05);
    block(a, ink, 0, .36, 0, 1.15, .11, 2.32, .04);
    block(a, cream, 0, .835, -.27, 1.07, .19, .65, .085);
    block(a, cream, 0, 1.18, -.73, 1.07, .7, .13, .06);
    for (const s of sides) {
      for (const t of sides) tube(a, ink, .026, s * .62, .71, t * .8, s * .62, 2.34, t * .8);
      blob(a, s * .45, .66, 1.08, .122, .091, .07, gold);
      block(a, red, s * .47, .67, -1.081, .27, .12, .06, .025);
      block(a, gold, s * .48, 2.391, 0, .115, .017, 2.12);
    }
    block(a, white, 0, 2.32, 0, 1.5, .124, 2.16, .061);
    block(a, color, 0, 2.235, 0, 1.44, .063, 2.1);
    tube(a, ink, .045, 0, .7, .46, 0, 1.27, .26);
    bake(a, new THREE.TorusGeometry(.21, .036, 7, 18).rotateX(-1).translate(0, 1.27, .26), ink);
  });
  const lights = part(g, 'lamps', a => {
    for (const s of sides) blob(a, s * .45, .66, 1.14, .19, .155, .09, white);
  });
  lights.visible = false;
  g.userData.lights = lights;
}

function kayak(g, color, key) {
  const u = g.userData;
  part(g, key, a => {
    // Taper and lift both tips together, with a stripe along the waterline.
    for (const [height, radius, width, tint] of [[.16,.19,.52,color],[.235,.104,.534,cream],[.335,.113,.53,color]]) {
      const start = a.count;
      blob(a, 0, height, 0, width, radius, 2.1, tint, 22);
      for (let i = start; i < a.count; i++) {
        const end = Math.abs(a.pos[3 * i + 2]) / 2.1;
        a.pos[3 * i] *= 1 - end * .41;
        a.pos[3 * i + 1] += .21 * end ** 4;
      }
    }
    blob(a, 0, .412, 0, .355, .067, .71, ink, 18);
    block(a, ink, 0, .56, -.49, .56, .3, .1, .05);
    for (const s of sides) for (const t of sides) {
      tube(a, ink, .022, s * .235, .406, t * .89, -s * .14, .401, t * 1.39);
    }
  });
  u.paddle = part(g, 'paddle', a => {
    tube(a, ink, .03, -1.3, 0, 0, 1.3, 0, 0);
    for (const s of sides) {
      tube(a, cream, .036, .74 * s, 0, 0, 1.05 * s, 0, 0);
      blob(a, s * 1.25, 0, 0, .35, .135, .053, gold, 12);
      blob(a, s * 1.4, 0, 0, .154, .115, .058, red, 12);
    }
  });
  u.paddle.position.set(0, .87, .29);
}

export function makeSmallRide(type, color) {
  const g = new THREE.Group(), key = type + color, tint = C(color);
  g.userData.type = type;
  g.userData.smallRide = true;
  if (type === 'bike') bike(g, tint, key);
  if (type === 'board' || type === 'scooter') deck(g, tint, key, type === 'scooter');
  if (type === 'kayak') kayak(g, tint, key);
  if (type === 'cart' || type === 'trolley') {
    const drive = type === 'cart';
    if (drive) cart(g, tint, key); else trolley(g, tint, key);
    g.userData.wheels = [];
    for (const x of sides) for (const z of sides) {
      g.userData.wheels.push(drive ? wheel(g, .32, .22, x * .63, z * .72) : wheel(g, .113, .078, x * .3, .96 + z * .43));
    }
  }
  return g;
}

const down = new THREE.Vector3(0, -1, 0), target = new THREE.Vector3();
const across = new THREE.Vector3(1, 0, 0), turn = new THREE.Quaternion(), pivot = new THREE.Vector3();

function reach(arm, x, y, z) {
  target.set(x, y, z).sub(arm.position);
  arm.quaternion.setFromUnitVectors(down, target.normalize());
}

// The original legs are single rigid pieces. Bike and scooter share a pair
// of hinged legs, leaving the walking rig untouched when the rider gets off.
const trouser = new THREE.CapsuleGeometry(.086, .256, 4, 8);
function ridingLegs(u) {
  const legs = new THREE.Group();
  for (const leg of u.legs) {
    for (let i = 0; i < 2; i++) legs.add(new THREE.Mesh(trouser, leg.children[0].material));
    legs.add(leg.children[1].clone());
  }
  u.inner.add(legs);
  return legs;
}

const ankle = new THREE.Vector3(), knee = new THREE.Vector3();
function segment(mesh, a, b) {
  mesh.position.lerpVectors(a, b, .5);
  mesh.quaternion.setFromUnitVectors(down, target.subVectors(b, a).normalize());
}

// Aim the knee forward from the midpoint of the hip and ankle. Each shoe
// has its own pitch, independent of the shin, so a planted sole stays flat.
function placeFoot(u, i, x, y, z, pitch = 0) {
  const parts = u.rideLegs.children, hip = u.legs[i].position;
  const shoe = parts[3 * i + 2];
  shoe.position.set(x, y, z);
  shoe.rotation.x = pitch;
  ankle.set(x, y, z - .025);
  const dy = ankle.y - hip.y, dz = ankle.z - hip.z;
  const bend = Math.sqrt(Math.max(0, .3 ** 2 - hip.distanceToSquared(ankle) / 4));
  knee.lerpVectors(hip, ankle, .5);
  const k = bend / (Math.hypot(dy, dz) || 1);
  knee.y += dz * k;
  knee.z -= dy * k;
  segment(parts[3 * i], hip, knee);
  segment(parts[3 * i + 1], knee, ankle);
}

function pedal(u, ride, angle) {
  ride.crank.rotation.x = angle;
  for (let i = 0; i < 2; i++) {
    // Counter-rotate the platform and put the sole on its top face.
    const pedal = ride.pedals[i];
    pedal.rotation.x = -angle;
    target.copy(pedal.position).applyQuaternion(ride.crank.quaternion)
      .add(ride.crank.position).add(ride.rest).sub(u.inner.position);
    placeFoot(u, i, target.x, target.y + .025 + .078, target.z + .025);
  }
}

// One push per 5.4 metres. On contact the shoe travels back exactly as
// far as the deck travels forward. It then lifts, coasts and swings back.
function scoot(u, ride, moving, airtime, reduced) {
  const { smoothstep } = THREE.MathUtils;
  const d = ride.distance % 5.4;
  const lift = smoothstep(d, .52, 1.35);
  const recover = smoothstep(d, 2.85, 4.96);
  const up = lift - smoothstep(d, 4.25, 5.4);
  const stride = (reduced ? 0 : moving) * (1 - airtime);
  const coast = reduced ? moving * (1 - airtime) : 0;
  const sweep = .23 - Math.min(d, .52) - .22 * lift + .74 * recover;
  const height = .078 + .26 * up * stride + .215 * coast + .39 * airtime;
  const z = THREE.MathUtils.lerp(-.12, sweep, stride) - .13 * coast - .18 * airtime;
  const body = u.inner;
  body.position.set(0, -.06 + .115 * (up * stride + coast) + .21 * airtime, -.014);
  const base = ride.rest.y - body.position.y;
  // The grip is .215 above the road. Shoe centres sit .078 above the sole.
  placeFoot(u, 0, -.012, base + .293 + .18 * airtime, .12 - body.position.z);
  placeFoot(u, 1, .34 - .328 * coast, base + height, z - body.position.z, .68 * (lift - recover) * stride);
  for (const arm of u.arms) reach(arm, .25 * arm.userData.side, base + 1.12, .37 - body.position.z);
}

// Rotate the rider and frame about one shared pivot. Tricks are visual,
// never a change to the driver's heading, collision box or saved position.
function pivotRide(g, body, axis, angle, y, z) {
  pivot.set(0, y, z);
  turn.setFromAxisAngle(axis, angle);
  for (const part of [g, body]) {
    part.position.sub(pivot).applyQuaternion(turn).add(pivot);
    part.quaternion.premultiply(turn);
  }
}

export function poseSmallRide(p, t, dt, reduced = calm?.matches) {
  const u = p.model.userData, body = u.inner, g = p.vehModel, type = p.vehType;
  const hinged = !!g && (type === 'bike' || type === 'scooter');
  if (hinged) u.rideLegs ??= ridingLegs(u);
  if (u.rideLegs) {
    u.rideLegs.visible = hinged;
    for (const leg of u.legs) leg.visible = !hinged;
  }
  if (!g?.userData.smallRide) return;
  const r = g.userData;
  const speed = Math.max(0, Math.min(20, Number(p.speed) || 0)), moving = Math.min(1, speed / 4);
  r.distance = (r.distance || 0) + speed * dt * (type === 'cart' && p.reversing ? -1 : 1);
  if (r.wheels) for (const w of r.wheels) w.rotation.x = r.distance / w.userData.radius;
  // Restore the frame before applying the next pose. The outer model is
  // positioned by game.js, including any actual jump height.
  r.rest ??= g.position.clone();
  g.position.copy(r.rest);
  g.rotation.set(0, 0, 0);
  const age = Math.max(0, t - (r.rideTrick?.start ?? -Infinity));
  const name = age < .94 ? r.rideTrick.name : null;
  const jump = Math.min(1, age / .46), airtime = jump < 1 ? Math.sin(jump * Math.PI) : 0;
  const spin = reduced ? 0 : tau * THREE.MathUtils.smoothstep(age, .03, .94);
  const pulse = name ? Math.sin(Math.PI * age / .94) : 0;
  switch (type) {
    case 'bike': {
      body.position.set(0, .04, -.14);
      pedal(u, r, r.distance * .98);
      for (const arm of u.arms) reach(arm, .25 * arm.userData.side, .92, .37);
      if (name === 'Ring the bell') reach(u.arms[0], -.25 + .11 * pulse, .92 + .05 * pulse, .37);
      if (name === 'Pop a wheelie') pivotRide(g, body, across, -(reduced ? .13 : .59) * pulse, .04, -.56);
      break;
    }
    case 'scooter': {
      scoot(u, r, moving, airtime, reduced);
      r.deck.rotation.y = name === 'Tailwhip' && !reduced ? tau * THREE.MathUtils.smoothstep(jump, .05, .96) : 0;
      break;
    }
    case 'board': {
      body.position.set(0, .09 + airtime * .17, 0);
      body.rotation.y = 1.2;
      u.head.rotation.y = -.86;
      for (let i = 0; i < 2; i++) {
        const side = u.arms[i].userData.side;
        u.legs[i].rotation.set(0, 0, side * .19);
        u.arms[i].rotation.set(0, 0, side * (.5 + moving * .48 + airtime * .7));
      }
      r.deck.rotation.z = name === 'Kickflip' && !reduced ? tau * THREE.MathUtils.smoothstep(jump, .05, .96) : 0;
      r.deck.rotation.x = name === 'Ollie' ? -.24 * airtime : 0;
      break;
    }
    case 'cart': {
      body.position.set(0, .03, -.115);
      for (const leg of u.legs) leg.rotation.x = -1.15;
      for (const arm of u.arms) reach(arm, .19 * arm.userData.side, .82, .375);
      r.lights.visible = name === 'Flash the lights' && age < .85 && (reduced || age < .32 || age > .53);
      if (name === 'Honk the cart') u.head.rotation.x = pulse * .24;
      break;
    }
    case 'trolley': {
      const coast = name === 'Hop on the back' ? pulse : 0;
      body.position.set(0, coast * .17, coast * .23);
      if (coast) for (const leg of u.legs) leg.rotation.x *= 1 - coast;
      for (const arm of u.arms) reach(arm, .25 * arm.userData.side, 1.02 - body.position.y, .37 - body.position.z);
      if (name === 'Spin the cart') pivotRide(g, body, up, spin, 0, .72);
      break;
    }
    case 'kayak': {
      body.position.set(0, -.112, -.08);
      const rowing = name === 'Splash your paddle';
      const phase = rowing ? age * 7 : r.distance * .88;
      const amount = (rowing ? 1 : moving) * (reduced ? .32 : 1);
      const stroke = Math.sin(phase) * amount, sweep = Math.cos(phase) * amount;
      r.paddle.rotation.set(0, sweep * .46, stroke * .72, 'YXZ');
      for (const arm of u.arms) {
        target.set(arm.userData.side * .27, 0, 0).applyQuaternion(r.paddle.quaternion).add(r.paddle.position);
        reach(arm, target.x, target.y + .092, target.z + .08);
      }
      if (name === 'Spin the kayak') pivotRide(g, body, up, spin, 0, 0);
      updateKayakWake(g, p.model, dt, reduced);
      break;
    }
  }
}
