// Soft changes between states. The game sets each pose exactly, on every frame. When a player's state
// changes (walk to swim, onto a bike, sit down, dive...), this blends the body, the height and the heading
// from the pose that was last shown to the new one. It changes only what is drawn: the controls, the
// player's real place and the pose rules stay as they are, so a kid who moves on is never held back.
import * as THREE from 'three';

export const EASE = .34;                       // seconds for one change
const q = new THREE.Quaternion(), v = new THREE.Vector3();
const smooth = k => k * k * (3 - 2 * k);
const turn = a => Math.atan2(Math.sin(a), Math.cos(a));

function joints(u) {
  const list = [u.inner, u.head];
  for (const leg of u.legs) { list.push(leg); if (leg.children[2]) list.push(leg.children[1], leg.children[2]); }
  for (const arm of u.arms) { list.push(arm); if (arm.children[2]) list.push(arm.children[2]); }
  return list;
}

// key: any value that names the state (the pose number, the ride, the seat). Call once per frame, after all poses are set.
export function easeKid(p, key, t) {
  const model = p.model, u = model?.userData; if (!u || !u.legs) return;
  let e = u.ease;
  if (!e || e.model !== model) e = u.ease = { model, key, t, from: 0, nodes: joints(u), shown: null, start: null, pos: new THREE.Vector3(), off: new THREE.Vector3(), turn: 0, h: 0, hand: null, handAt: -9 };
  const fresh = !e.shown || t - e.t > .5 || t < e.t;          // first frame, or back after a pause
  if (!e.shown) e.shown = e.nodes.map(n => ({ q: n.quaternion.clone(), p: n.position.clone() }));
  // A jump into the water and a climb out are drawn frame by frame from their own start, so nothing is blended into them.
  if (/^(40|41)\|/.test(key)) e.start = null;
  else if (!fresh && key !== e.key) {
    e.from = t; e.start = e.shown.map(s => ({ q: s.q.clone(), p: s.p.clone() }));
    e.off.copy(e.pos).sub(model.position); if (e.off.length() > 4) e.off.set(0, 0, 0);            // a jump to another place is not a slide
    e.turn = turn(e.h - model.rotation.y);
  }
  e.key = key; e.t = t;
  const k = fresh || !e.start ? 1 : Math.min(1, (t - e.from) / EASE);
  if (k < 1) {
    const w = smooth(k);
    e.nodes.forEach((n, i) => { const s = e.start[i]; n.quaternion.copy(q.copy(s.q).slerp(n.quaternion, w)); n.position.copy(v.copy(s.p).lerp(n.position, w)); });
    model.position.addScaledVector(e.off, 1 - w); model.rotation.y += e.turn * (1 - w);
  } else e.start = null;
  e.nodes.forEach((n, i) => { e.shown[i].q.copy(n.quaternion); e.shown[i].p.copy(n.position); });
  e.pos.copy(model.position); e.h = model.rotation.y;
  // A tool grows into the hand; it does not pop in.
  if (p.hand !== e.hand) { e.hand = p.hand; e.handAt = fresh ? -9 : t; if (p.hand && !p.hand.userData.size) p.hand.userData.size = p.hand.scale.clone(); }
  if (p.hand?.userData.size) { const g = Math.min(1, (t - e.handAt) / .22); p.hand.scale.copy(p.hand.userData.size).multiplyScalar(.25 + .75 * smooth(g)); }
}

// The state of a player, as one value.
export const stateKey = p => `${p.anim || 0}|${p.vehType || p.veh?.type || ''}|${p.ride ? 1 : 0}|${p.sit ? 1 : 0}`;
