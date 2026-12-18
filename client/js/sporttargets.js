// Open hoops and disc baskets use the same vertex-coloured geometry as world props.
import * as THREE from 'three';
import { C, appendExtrude, cyl } from './geo.js';

const orange = C(0xe95b24), net = C(0xfff7e2), metal = C(0xa1b1bf);
const up = new THREE.Vector3(0, 1, 0);
function ring(acc, x, y, z, r, thickness, color) {
  appendExtrude(acc, new THREE.TorusGeometry(r, thickness, 5, 20).translate(x, -z, y), color);
}

function rod(acc, from, to, radius, color) {
  // appendExtrude accepts x / -z / up coordinates.
  const start = new THREE.Vector3(from[0], -from[2], from[1]);
  const end = new THREE.Vector3(to[0], -to[2], to[1]);
  const direction = end.clone().sub(start), center = start.add(end).multiplyScalar(.5);
  const shape = new THREE.CylinderGeometry(radius, radius, direction.length(), 5, 1, true);
  shape.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, direction.normalize()));
  shape.translate(center.x, center.y, center.z);
  appendExtrude(acc, shape, color);
}

const point = (x, y, z, radius, angle) => [x + radius * Math.cos(angle), y, z + radius * Math.sin(angle)];

export function hoopRim(acc, x, y, z) {
  ring(acc, x, y, z, .29, .028, orange);
  ring(acc, x, y - .39, z, .18, .009, net);
  // Crisscrossed cords taper toward the open bottom.
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, top = point(x, y - .025, z, .28, a);
    for (const s of [-1, 1]) rod(acc, top, point(x, y - .39, z, .18, a + s * Math.PI / 8), .011, net);
  }
}

export function discTarget(acc, x, z) {
  const yellow = C(0xf2c21a);
  cyl(acc, x, 0, z, .045, .045, 1.47, metal, 8);
  cyl(acc, x, 1.35, z, .33, .33, .1, yellow, 12);
  cyl(acc, x, .68, z, .29, .29, .05, metal, 12);
  ring(acc, x, .73, z, .29, .022, metal);
  ring(acc, x, .98, z, .39, .03, yellow);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    // Inner hanging chains and outer catching cage.
    rod(acc, point(x, 1.35, z, .26, a), point(x, .76, z, .13, a), .014, metal);
    rod(acc, point(x, .98, z, .39, a), point(x, .73, z, .29, a), .018, metal);
  }
}
