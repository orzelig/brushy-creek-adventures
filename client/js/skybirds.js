// Birds in the sky: two small groups that fly slow circles high above the player. Each bird is two wings that flap.
// They are only a picture in the sky. They are not the birds of the bird book.
import * as THREE from 'three';

export function createSkyBirds(scene, count = 7) {
  const pos = new Float32Array(count * 18), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x40505f, side: THREE.DoubleSide, fog: true })); mesh.frustumCulled = false; mesh.name = 'Sky birds'; scene.add(mesh);
  const flocks = [{ x: 0, z: 0, r: 95, y: 21, w: .075, a: 0 }, { x: 0, z: 0, r: 130, y: 27, w: -.055, a: 2 }]; let first = true;
  return { mesh, update(px, pz, t, dt = .016) {
    for (let f = 0; f < flocks.length; f++) { const F = flocks[f]; if (first) { F.x = px; F.z = pz; } const k = Math.min(1, dt * .25); F.x += (px - F.x) * k; F.z += (pz - F.z) * k; } first = false;
    for (let i = 0; i < count; i++) { const F = flocks[i % 2], n = Math.floor(i / 2), ang = F.a + t * F.w - n * .045 * Math.sign(F.w), r = F.r + (n % 2 ? 2.2 : -1.6) * n, cx = F.x + Math.cos(ang) * r, cz = F.z + Math.sin(ang) * r, cy = F.y + Math.sin(t * .5 + i) * 1.2 + n * .5;
      const fx = -Math.sin(ang) * Math.sign(F.w), fz = Math.cos(ang) * Math.sign(F.w), sx = fz, sz = -fx, flap = Math.sin(t * 6.5 + i * 1.7), tip = .15 + flap * .8, o = i * 18, S = 1.5;
      // body point at the front, body point at the back, and one tip for each wing
      const ax = cx + fx * .7, az = cz + fz * .7, bx = cx - fx * .55, bz = cz - fz * .55;
      for (const [w, s] of [[0, 1], [9, -1]]) { pos[o + w] = ax; pos[o + w + 1] = cy; pos[o + w + 2] = az; pos[o + w + 3] = bx; pos[o + w + 4] = cy; pos[o + w + 5] = bz; pos[o + w + 6] = cx + sx * s * S - fx * .15; pos[o + w + 7] = cy + tip; pos[o + w + 8] = cz + sz * s * S - fz * .15; } }
    geo.attributes.position.needsUpdate = true; } };
}
