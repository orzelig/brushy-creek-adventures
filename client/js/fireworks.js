// New Year's fireworks across the lake, on December 31 and January 1.
// The show is worked out from the clock, not from chance, so friends who play
// together see the same shell open at the same moment. Nothing here can be
// touched or lost: it is only something pretty to look at.
import * as THREE from 'three';
import { hash2 } from './util.js';

const SLOT = 900;               // one place in the show, in milliseconds
const RISE = 1.1, GLOW = 2.7;   // seconds going up, then seconds open
const TAIL = 4;                 // lights that follow a shell on its way up
const STREAK = 3;               // lights in the short line that each spark draws
const SPARKS = 72, MOST = 18;   // sparks in one shell, and the most shells in the sky at once
const HUES = [.0, .08, .14, .33, .5, .58, .78, .9];

export const isNewYear = date => date.getMonth() === 11 && date.getDate() === 31 || date.getMonth() === 0 && date.getDate() === 1;
// The first minutes of the year get three shells at a time.
export const isMidnight = date => date.getMonth() === 0 && date.getDate() === 1 && date.getHours() === 0 && date.getMinutes() < 5;

// Every shell that is in the sky at this moment. `age` is in seconds from its launch.
export function shellsAt(now, busy = false) {
  const shells = [], last = Math.floor(now / SLOT);
  for (let slot = last - Math.ceil((RISE + GLOW) * 1000 / SLOT); slot <= last; slot++) {
    const key = slot % 1000003;
    const count = busy ? 3 : hash2(key, 5) < .1 ? 0 : hash2(key, 5) > .6 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const r = n => hash2(key * 7 + i, n);
      const age = (now - slot * SLOT - r(1) * SLOT * .8) / 1000;
      if (age < 0 || age >= RISE + GLOW) continue;
      shells.push({ id: slot * 3 + i, age, x: (r(2) - .5) * 200, z: (r(3) - .5) * 200, top: 56 + r(4) * 30, size: 26 + r(5) * 16,
        hue: HUES[Math.floor(r(6) * HUES.length)], hue2: HUES[Math.floor(r(7) * HUES.length)], kind: Math.floor(r(8) * 4), turn: r(9) * 6.28 });
    }
  }
  return shells;
}

// The shells go up on the far side of the lake, in the part of the sky a player sees first.
// It is the side where the sun sets (evening.js), a little to one side of the sun.
export const launchSpot = spawn => ({ x: spawn.x - 519, z: spawn.z + 36 });

// The same round shape for every shell: points spread evenly over a ball.
const BALL = [];
for (let i = 0; i < SPARKS; i++) {
  const y = 1 - 2 * (i + .5) / SPARKS, r = Math.sqrt(1 - y * y), a = i * 2.39996;
  BALL.push([Math.cos(a) * r, y, Math.sin(a) * r, .82 + .18 * hash2(i, 3)]);
}

export function initFireworks({ scene, sky, world, sound = () => {} }) {
  const spot = launchSpot(world.spawn);
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array(MOST * SPARKS * STREAK * 3), 3);
  const color = new THREE.BufferAttribute(new Float32Array(MOST * SPARKS * STREAK * 4), 4);
  const size = new THREE.BufferAttribute(new Float32Array(MOST * SPARKS * STREAK), 1);
  geometry.setAttribute('position', position).setAttribute('color', color).setAttribute('size', size);
  const uniforms = { uScale: { value: 1 } };
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `uniform float uScale;
      attribute vec4 color; attribute float size;
      varying vec4 tint;
      void main(){
        tint = color;
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        gl_PointSize = uScale * clamp(size * 6500. / max(-mv.z, 1.), 2., 42.);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying vec4 tint;
      void main(){
        float r = length(gl_PointCoord - .5) * 2.;
        float core = 1. - smoothstep(.0, .5, r);
        gl_FragColor = vec4(mix(tint.rgb, vec3(1.), core * .35), tint.a * (1. - smoothstep(.6, 1., r)));
        #include <colorspace_fragment>
      }`
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.visible = false;
  scene.add(points);
  const a = new THREE.Color(), b = new THREE.Color();
  let before = 0;

  // `now` is the clock in milliseconds. `busy` is true for the first minutes of the year.
  return (enabled, me, now, pixelRatio, busy = false) => {
    const show = enabled && sky.visible;
    points.visible = show;
    if (!show) { before = 0; return; }
    uniforms.uScale.value = pixelRatio;
    const few = world.quality.tufts === 0;      // Fast graphics draw every other spark
    let n = 0;
    const put = (x, y, z, c, alpha, s) => { position.setXYZ(n, x, y, z); color.setXYZW(n, c.r, c.g, c.b, alpha); size.setX(n++, s); };
    for (const shell of shellsAt(now, busy).slice(0, MOST)) {
      const x = spot.x + shell.x, z = spot.z + shell.z;
      a.setHSL(shell.hue, 1, .58);
      if (shell.age < RISE) {
        // A small gold light goes up, and slows as it gets to the top.
        b.setHSL(.12, 1, .75);
        for (let i = 0; i < TAIL; i++) { const k = Math.max(0, shell.age - i * .05) / RISE; put(x, shell.top * (1 - (1 - k) ** 2), z, b, 1 - i / TAIL, .55 - i * .1); }
        continue;
      }
      const age = shell.age - RISE, willow = shell.kind === 3;
      const fade = 1 - Math.min(1, Math.max(0, (age - GLOW * .45) / (GLOW * .55)));
      if (before && now - before < 1000 && (now - before) / 1000 > age) {
        const away = Math.hypot(me.x - x, me.z - z);
        if (away < 900) sound('bump', .3 * (1 - away / 900));
      }
      b.setHSL(shell.kind === 2 ? shell.hue2 : shell.hue, 1, .58);
      const cos = Math.cos(shell.turn), sin = Math.sin(shell.turn);
      for (let i = 0; i < SPARKS; i += few ? 2 : 1) {
        let [dx, dy, dz, reach] = BALL[i];
        // A ring is a flat shell, tipped to the side.
        if (shell.kind === 1) { const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; dy = dx * .35; reach = 1; }
        const blink = .75 + .25 * Math.sin(age * 14 + i * 1.7);
        // Each spark is followed by where it was a moment ago, smaller and paler.
        for (let k = 0; k < STREAK; k++) {
          const then = Math.max(0, age - k * (willow ? .14 : .07));
          const r = shell.size * (1 - Math.exp(-2.8 * then)) * reach * (shell.kind === 2 && i % 2 ? .55 : 1);
          put(x + (dx * cos - dz * sin) * r, shell.top + dy * r - (willow ? 3.2 : 2.2) * then * then, z + (dx * sin + dz * cos) * r, i % 2 ? b : a, fade * blink * (1 - k / STREAK), 1 - k * .25);
        }
      }
    }
    before = now;
    geometry.setDrawRange(0, n);
    position.needsUpdate = color.needsUpdate = size.needsUpdate = true;
  };
}
