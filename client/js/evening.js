// Sunset is a local view of the same world. Match the reflection and shadows
// to the sky, but lift the light above the horizon so faces stay readable.
import * as THREE from 'three';
import { cell } from './world.js';
import { hash2 } from './util.js';

const horizon = new THREE.Vector3(-.987, .041, .155).normalize();
const lightDir = horizon.clone().setY(.48).normalize();

export function initEvening({ scene, sky, sun, sunDir, ambient, world }) {
  const day = { dir: sunDir.clone(), sun: sun.color.clone(), sky: ambient.color.clone(),
    ground: ambient.groundColor.clone(), intensity: ambient.intensity, fog: scene.fog.color.clone() };
  // A zero vector selects the original daylight shaders.
  const sunset = { value: new THREE.Vector3() };
  sky.material.uniforms.uSunset = world.waterMat.uniforms.uSunset = sunset;
  let previous, outdoors, flies;

  return (enabled, me, t, pixelRatio) => {
    const active = enabled && sky.visible;
    if (active !== previous || sky.visible !== outdoors) {
      previous = active;
      outdoors = sky.visible;
      if (active) sunset.value.copy(horizon); else sunset.value.setScalar(0);
      sunDir.copy(active ? lightDir : day.dir);
      sun.color.set(active ? 0xffae6d : day.sun);
      ambient.color.set(active ? 0xf9deff : day.sky);
      ambient.groundColor.set(active ? 0xf4d5ff : day.ground);
      ambient.intensity = active ? 1.68 : day.intensity;
      for (const m of world.unlit || []) m.color.set(active ? 0xf2cfc4 : 0xffffff);      // trees and plants are drawn without light, so they get the evening tone here
      // Interiors hide the ground too. Only diving owns its own fog.
      if (outdoors || !world.ground.visible) scene.fog.color.set(active ? 0xd5a4d9 : day.fog);
    }
    if (active) sky.material.uniforms.uT.value = world.waterMat.uniforms.uT.value = t;
    const show = active && world.quality.tufts > 0;
    if (show && !flies) flies = createFireflies(scene);
    if (flies) flies(show, me, t, pixelRatio);
  };
}

// One depth-tested point cloud. Anchor the little lights to open ground so
// walking across a grid boundary doesn't move the ones already in view.
function createFireflies(scene) {
  const radius = 8, spacing = 4;
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array((2 * radius + 1) ** 2 * 3), 3);
  geometry.setAttribute('position', position);
  const uniforms = { uT: { value: 0 }, uScale: { value: 1 } };
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `uniform float uT, uScale;
      varying float glow;
      void main(){
        float phase = dot(position.xz, vec2(2.3, 1.7));
        vec3 p = position + vec3(.35 * sin(uT + phase), .18 * sin(1.3*uT + phase), .35 * cos(.7*uT + phase));
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        float d = length(mv.xyz);
        glow = (.65 + .35 * sin(1.8*uT + phase)) * smoothstep(2., 5., d) * (1. - smoothstep(16., 26., d));
        gl_PointSize = uScale * clamp(185. / max(d, 1.), 6., 28.);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying float glow;
      void main(){
        float r = length(gl_PointCoord - .5) * 2.;
        float core = 1. - smoothstep(.12, .32, r);
        vec3 color = mix(vec3(1., .58, .015), vec3(1., 1., .6), core);
        gl_FragColor = vec4(color, glow * (core + .6 * (1. - smoothstep(.0, 1., r))));
        #include <colorspace_fragment>
      }`
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);
  let lastX, lastZ;
  return (visible, me, t, scale) => {
    points.visible = visible;
    if (!visible) return;
    uniforms.uT.value = t;
    uniforms.uScale.value = scale;
    const cx = Math.floor(me.x / spacing), cz = Math.floor(me.z / spacing);
    if (cx === lastX && cz === lastZ) return;
    lastX = cx;
    lastZ = cz;
    let count = 0;
    for (let i = cx - radius; i <= cx + radius; i++) for (let j = cz - radius; j <= cz + radius; j++) {
      const x = (i + hash2(i + 21, j)) * spacing, z = (j + hash2(i, j + 47)) * spacing;
      if (cell(x, z) === 0) position.setXYZ(count++, x, .65 + hash2(i, j) * 1.65, z);
    }
    geometry.setDrawRange(0, count);
    position.needsUpdate = true;
  };
}
