// Game logic: the local player, friends, rideable things, balls, backpack items and ambient life.
import * as THREE from 'three';
import { startTune, poseBreathToy, BUBBLE_LIMIT, soapFilm } from './breath.js';
import { LOOP, LOOP_TIME, launchKite, flyKite } from './kite.js';
import { FOOT, RUN_DELAY, runTime, runBoost } from './sprint.js';
import * as S from './solids.js';
import { W, cell, nearest, parkAt, zoneAt, whereAmI, textSprite, BOUNDS } from './world.js';
import { THINGS, TOOLS, ALL, TOTAL, thingsDone as countThings } from './things.js';
import { removeDrawing, removeKite, removeThrow } from './effects.js';
import { poseSmallRide } from './smallrides.js';
import { poseMotorSeat, updateMotor } from './motors.js';
import { launchPlane, putAwayPlane, updatePlane } from './glider.js';
import { route } from './roads.js';
import { duckSnacks, fishingRig } from './shore.js';
import { destinationCode, destinationName } from './destinations.js';
const LAWN = .1;      // where the feet stand on grass: the ground layers (park, grass, wood floor, shade) lie from .05 to .15, and shoes must not sink into them
import { makeKid, poseKid, airPose, bendLeg, VEH, TESLA, makeVehicle, makeBall, makeCar, makeDuck, makeDog, makeKite, makeRod, gardenTool } from './models.js';
import { hyp, clamp, angDiff, rng, at, aOrAn } from './util.js';
import { showFind } from './finds.js';
import { poseGarden, startBloom, POUR, SWEEP } from './garden.js';
import { nearEntry, enterRoom, doorAt, doorOpen, goOut, roomFree, indoorAction, updateIndoor, playAct, friendAct, actMe, actFriend, poseAct, wornCheck, poseWorn } from './indoor.js';
import { paintChalk, walkOnChalk } from './chalk.js';
import { drive, isDriver, rideLabel } from './driving.js';
import { loadProgress } from './progress.js';
import { TRAILS } from './trails.js';
import { howFar, howLong, howBig } from './units.js';
import { SKIP, SKIPS, SKIP_TIME, TRICKS, TRICK_TIME } from './stringtoys.js';
import { poseOptic, SCAN, SNAP, INSPECT } from './optics.js';
import { showFieldCard, developPrint } from './fieldcard.js';
import { initSports, sportBusy, sportAction, updateSports, sportFx, hoopTap, kicked, zoneGame, cancelSports } from './sports.js';

export const EMOTES = [
  { icon: '👋', label: 'Wave', gesture: 'wave' }, { icon: '💃', label: 'Dance', anim: 5 }, { icon: '🎉', label: 'Cheer', anim: 7 }, { icon: '😀', label: 'Hi!', say: 'Hi!', gesture: 'hello' },
  { icon: '🧭', label: 'Follow me', say: 'Follow me!', gesture: 'beckon' }, { icon: '👀', label: 'Look!', say: 'Look at this!', gesture: 'point' }, { icon: '🏁', label: 'Race you', say: 'Race you!', gesture: 'ready' }, { icon: '💛', label: 'Thanks', say: 'Thank you!', gesture: 'bow' },
];
export const ITEMS = [
  { icon: '✋', label: 'Hands' }, { icon: '🪁', label: 'Kite' }, { icon: '🎣', label: 'Fishing rod' }, { icon: '⛏️', label: 'Shovel' }, { icon: '🌾', label: 'Duck food' }, { icon: '🫧', label: 'Bubbles' }, { icon: '🦋', label: 'Bug net' }, { icon: '🔭', label: 'Binoculars' },
  { icon: '🖍️', label: 'Chalk' }, { icon: '📷', label: 'Camera' }, { icon: '💧', label: 'Watering can' }, { icon: '🔍', label: 'Magnifier' }, { icon: '🎵', label: 'Harmonica' }, { icon: '🪢', label: 'Jump rope' }, { icon: '✈️', label: 'Paper plane' }, { icon: '🪀', label: 'Yo-yo' },
];
const FISH = ['Largemouth Bass', 'Bluegill', 'Channel Catfish', 'Guadalupe Bass', 'Sunfish', 'Rio Grande Cichlid', 'Tiny Minnow', 'Old Boot', 'Rubber Duck'];
const FINDS = ['Shiny Rock', 'Arrowhead', 'Old Coin', 'Fossil Shell', 'Dinosaur Tooth', 'Wiggly Worm', 'Bottle Cap', 'Lost Marble', 'Acorn', 'Tiny Toy Car'];
const BUGS = ['Ladybug', 'Grasshopper', 'Monarch Butterfly', 'Roly-Poly', 'Honeybee', 'Dragonfly', 'Fuzzy Caterpillar', 'Cicada', 'Firefly', 'Walking Stick'];
const BIRDS = ['Mockingbird', 'Northern Cardinal', 'Blue Jay', 'Carolina Chickadee', 'Red-tailed Hawk', 'Roadrunner', 'Scissor-tailed Flycatcher', 'Painted Bunting', 'Barn Owl'];
const WATERBIRDS = ['Mallard', 'Great Egret', 'Great Blue Heron', 'Turtle on a Log', 'Belted Kingfisher', 'Osprey'];
// Keep the turtle in the shared sighting list for older players' network indexes.
const WET_BIRDS = WATERBIRDS.filter(name => name !== 'Turtle on a Log');
export const DISCOVERIES = { dig: FINDS, bug: BUGS, bird: [...BIRDS, ...WET_BIRDS], fish: FISH };
// The first valid try always finds something. Later visits keep their usual odds.
const firstTry = kind => !DISCOVERIES[kind].some(name => G.journal[name]);
// Things you can get at the door of a real place, and the button label for each kind of spot (spots are set out in places.js).
const TREATS = { sample: ['Cheese Cube', 'Tortilla Chip', 'Slice of Peach', 'Tiny Cookie', 'Cup of Lemonade', 'Strawberry'], lunch: ['Chicken Taco', 'Mac and Cheese', 'Cheese Quesadilla', 'Turkey Sandwich', 'Bean Burrito', 'Fruit Cup'], treat: ['Ice Cream Cone', 'Taco', 'French Fries', 'Lemonade', 'Cookie', 'Slice of Pizza', 'Hot Cocoa'], lolly: ['Lollipop'], sticker: ['Star Sticker', 'Armadillo Sticker', 'Rainbow Sticker', 'Bluebonnet Sticker', 'Smiley Sticker', 'Rocket Sticker'] };
const SPOT = { lunch: 'Pick a lunch', sample: 'Try a sample', treat: 'Get a treat', lolly: 'Say hello', sticker: 'Get a sticker', bell: 'Ring the bell', horn: 'Honk the horn', bus: 'Honk the bus', wash: 'Car wash!', air: 'Pump the tires', read: 'Read the sign', hoop: 'Shoot!', disc: 'Throw disc', slide: 'Slide!', zip: 'Ride the zipline' };
const TINY = ['Ant Trail', 'Dewdrop', 'Tiny Mushroom', 'Snail', 'Spider Web', 'Sparkly Pebble', 'Blue Feather', 'Four Ants Carrying a Crumb', 'Seed Pod', 'Tiny Frog'];
// How the scrapbook sorts finds. Anything not listed here goes under More fun.
export const FIND_GROUPS = [
  ['🎣', 'Fish', FISH], ['🐞', 'Bugs', BUGS], ['🐦', 'Birds', [...BIRDS, ...WATERBIRDS]], ['⛏️', 'Dug up', FINDS],
  ['🔍', 'Tiny things', TINY], ['🍦', 'Yummy treats', [...TREATS.sample, ...TREATS.lunch, ...TREATS.treat, ...TREATS.lolly]], ['⭐', 'Stickers', TREATS.sticker],
];
const SWIM = 2.6, B = BOUNDS;

const progress = loadProgress();
export const G = { me: null, others: new Map(), ents: new Map(), input: { x: 0, y: 0, jump: false }, cam: { yaw: 0, pitch: .32, dist: 8.5 }, net: null, t: 0, online: false,
  toast: () => {}, sfx: () => {}, onPlayers: () => {}, progress, journal: progress.journal };
const reducePlaneMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
let scene, sendAcc = 0, entAcc = 0;
const balls = [], ducks = [], cars = [], walkers = [], bigEnts = [], kites = new Map(), bubbles = [];
let nearEnts = [];
let bubbleMesh, feeding, snacks, drawFishing, shot = null, lookAcc = 0;

// ---------- setup ----------
export function initGame(sc) {
  scene = sc; initSports({ G, W, scene, thing, note, east: BOUNDS[2] });
  G.me = { id: 0, name: 'Explorer', look: {}, x: W.spawn.x, z: W.spawn.z, y: .2, vy: 0, h: W.spawn.yaw + Math.PI, speed: 0, anim: 0, veh: null, item: 0, sit: null, fish: null, busy: 0, emote: null, model: null };
  G.cam.yaw = W.spawn.yaw; setLook({ skin: 0, hair: 0, shirt: 0, pants: 0, hat: 0 });
  // rideable things and balls come from fixed spots on the map, so every player agrees where they start
  const S = W.seeds, seen = new Set();
  const place = (id, type, x, z, h, kind) => { const k = Math.round(x / 3) + ',' + Math.round(z / 3); if (seen.has(k) || x < B[0] + 10 || x > B[2] - 10 || z < B[1] + 10 || z > B[3] - 10) return; if (type !== 'kayak' && (cell(x, z) === 1 || cell(x, z) === 2)) { const p = nearest(x, z, c => c === 0 || c === 3, 14); if (!p) return; x = p[0]; z = p[1]; } if (type !== 'ball' && VEH[type].big) for (const o of bigEnts) if (hyp(o.x - x, o.z - z) < (VEH[type].long || VEH[o.type].long ? 7 : 4.6)) return;      // two parked cars never share a space
    seen.add(k); const e = { id, type, x, z, h: h || 0, hx: x, hz: z, hh: h || 0, idle: 0, holder: 0, kind, n: G.ents.size, model: null }; G.ents.set(id, e); if (type === 'ball') { e.vx = e.vz = 0; e.by = 0; e.bvy = 0; balls.push(e); } else if (VEH[type].big) bigEnts.push(e); };
  S.wheels.forEach(([x, z], i) => { place('w' + i, i % 3 === 2 ? 'scooter' : 'bike', x, z, i); place('v' + i, i % 3 === 0 ? 'scooter' : 'bike', x + 1.6, z + .5, i + 1); });
  S.carts.forEach(([x, z], i) => place('c' + i, 'cart', x, z, i));
  (S.big || []).forEach(([x, z, h, type], i) => place('g' + i, type, x, z, h));
  S.cars.forEach(([x, z, h], i) => place('a' + i, 'car', x, z, h));
  { let i = 0; const cab = (x, z, h) => { const p = nearest(x, z, c => c === 3, 30); if (p) place('x' + i, 'cab', p[0], p[1], h || 0); i++; }; cab(W.spawn.x - 14, W.spawn.z + 10); S.cabs.forEach(([x, z, h]) => cab(x, z, h)); for (const d of W.doors.values()) cab(d[0] + 6, d[1] + 6); }
  S.trolleys.forEach(([x, z, h], i) => place('t' + i, 'trolley', x, z, h));
  S.kayaks.forEach(([x, z, h], i) => place('k' + i, 'kayak', x, z, h));
  S.boards.forEach(([x, z], i) => place('b' + i, 'board', x, z, 0));
  S.balls.forEach(([x, z, kind], i) => place('s' + i, 'ball', x, z, 0, kind));
  place('s_home', 'ball', W.spawn.x + 4, W.spawn.z + 3, 0, 0); place('w_home', 'bike', W.spawn.x - 3, W.spawn.z + 4, 1); place('v_home', 'scooter', W.spawn.x - 5, W.spawn.z + 4, 1); place('c_home', 'cart', W.spawn.x - 9, W.spawn.z + 6, 1);
  for (let i = 0; i < 6; i++) { const d = makeDuck(i); d.visible = false; scene.add(d); ducks.push({ m: d, x: 0, z: 0, tx: 0, tz: 0, h: 0, on: false, next: 0 }); }
  for (let i = 0; i < 8; i++) { const m = makeCar(i); m.visible = false; scene.add(m); cars.push({ m, r: null, d: 0, dir: 1, v: 0, top: 6 + i % 4, off: .24, x: 0, z: 0, h: 0, fx: 0, fz: 1 }); }
  for (let i = 0; i < 7; i++) { const grown = i % 3 !== 0, m = makeKid({ skin: (i * 2) % 5, hair: (i * 3) % 5, shirt: (i * 5 + 1) % 8, pants: (i + 2) % 5, hat: i % 4 === 1 ? 2 : i % 4 === 3 ? 1 : 0 }, grown); m.visible = false; scene.add(m); let dog = null; if (i % 2 === 0) { dog = makeDog(i); dog.visible = false; scene.add(dog); } walkers.push({ model: m, dog, r: null, d: 0, dir: 1, x: 0, z: 0, h: 0, v: 1.2 + (i % 3) * .25, on: false, hi: 0 }); }
  bubbleMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), soapFilm(), BUBBLE_LIMIT); bubbleMesh.name = 'Soap bubbles'; bubbleMesh.count = 0; bubbleMesh.frustumCulled = false; scene.add(bubbleMesh);
  // the ring of ripples round a swimmer, and the diving gear waiting at the end of the fishing dock
  dropMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xeaf8fc }), 240); dropMesh.name = 'Splashes'; dropMesh.count = 0; dropMesh.frustumCulled = false; scene.add(dropMesh);
  crownMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(.5, 1, 5).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color: 0xdff4fb }), 36); crownMesh.name = 'Splash crown'; crownMesh.count = 0; crownMesh.frustumCulled = false; scene.add(crownMesh);
  ripple = new THREE.Mesh(new THREE.RingGeometry(.75, .95, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .6, depthWrite: false })); ripple.rotation.x = -Math.PI / 2; ripple.visible = false; scene.add(ripple);
  { const d = W.dock, lam = c => new THREE.MeshLambertMaterial({ color: c }), part = (g, c, x, y, z, sx, sy, sz) => { const m = new THREE.Mesh(g, lam(c)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; diveBag.add(m); return m; }, ball = new THREE.SphereGeometry(.5, 14, 10);
    G.gear = progress.gear; G.me.depth = 0; diveBag = new THREE.Group(); G.gearAt = { x: d.x + d.inx * 14.3 - d.inz * .6, z: d.z + d.inz * 14.3 + d.inx * .6 }; diveBag.position.set(G.gearAt.x, .95, G.gearAt.z);
    part(ball, 0xe2392f, 0, 0, 0, .8, .5, .5); part(ball, 0xffffff, 0, 0, 0, .82, .12, .52); part(ball, 0x1f4f8f, 0, .3, .05, .5, .22, .3); part(ball, 0xa8e6ff, 0, .3, .13, .44, .17, .2); part(new THREE.CylinderGeometry(.03, .03, .45, 8), 0xffd23f, .22, .45, 0, 1, 1, 1);
    for (const sd of [-1, 1]) part(ball, 0xffd23f, sd * .2, -.28, .22, .2, .06, .55);
    const tag = G.gearTag = textSprite('Diving gear', '#17384a', '#ffffff');
    // A wayfinding marker over the treetops, even if a branch crosses the dock.
    tag.material.depthTest = false; tag.renderOrder = 1;
    tag.center.y = 0; tag.position.y = .74; diveBag.add(tag); scene.add(diveBag); }
  drawFishing = fishingRig(scene, makeDuck(0));
  snacks = duckSnacks(scene, (x, z) => cell(x, z) === 2);
}
export function setLook(look) {
  const me = G.me; me.look = look; if (me.model) scene.remove(me.model);
  me.model = makeKid(look); scene.add(me.model); me.vehModel = null; me.hand = null; me.handItem = null; setHand(me, me.item); if (me.veh) attachVeh(me, me.veh);
}
function attachVeh(p, ent) { detachVeh(p); if (!ent) return; const m = makeVehicle(ent.type, ent.n); m.position.y = -VEH[ent.type].seat; m.position.x = VEH[ent.type].off || 0; p.model.add(m); p.vehModel = m; p.vehType = ent.type; }
function detachVeh(p) { if (p.vehModel) { p.model.remove(p.vehModel); p.vehModel = null; p.vehType = null; } }
function setHand(p, item) {
  if (p.handItem === item) return;
  p.handItem = item;
  p.hand?.removeFromParent();
  p.hand = item === 2 ? makeRod() : gardenTool(item);
  if (p.hand) {
    p.hand.position.set(0, -.4, .05);
    p.model.userData.arms[1].add(p.hand);
  }
}
export function note(name) {
  G.journal[name] = (G.journal[name] || 0) + 1;
  progress.saveJournal();
  if (G.journal[name] === 1) G.onDiscovery?.();
}

// ---------- actions ----------
const walkable = c => c === 0 || c === 3 || c === 5;
function nearEnt() { const me = G.me; let best = null, bd = 2.8; for (const e of G.ents.values()) { if (e.holder || e.type === 'ball') continue; const d = hyp(e.x - me.x, e.z - me.z) - (VEH[e.type].long ? 2.4 : VEH[e.type].big ? 1.3 : 0); if (d < bd) { bd = d; best = e; } } return best; }
function nearSpot() { const me = G.me; let best = null, bd = 2.2; for (const s of W.sitSpots) { const d = hyp(s.x - me.x, s.z - me.z); if (d < bd && !s.taken) { bd = d; best = s; } } return best; }
// ---------- the big list of small things to do (see things.js) ----------
const thingIx = {}, marks = [];
export const thingsDone = () => countThings(G.journal);
function thingFor(kind) { const g = THINGS[kind]; if (!g) return null; const i = (thingIx[kind] || 0) % g.list.length; return { kind, i, t: g.list[i] }; }
// The count only shows up now and then, so a new thing to do never feels like a chore list.
export const MILESTONES = [10, 25, 50, 75, 100, 150];
function ticked(label, msg, quiet) { const k = '✅ ' + label, first = !G.journal[k]; note(k); if (first) { const n = thingsDone(); G.toast(MILESTONES.includes(n) || n === TOTAL ? `${msg} That's ${n} things done!` : msg); } else if (!quiet) G.toast(msg); return first; }
// acted: the kid has just done it for real at the thing (an activity of a room), so no extra move is needed and friends have seen it already
function doThing(q, quiet, acted) {
  const me = G.me, [label, icon, anim, msg, fx] = q.t; thingIx[q.kind] = q.i + 1; bubble(me, icon);
  if (anim && !acted && !me.veh && !me.sit) { me.emote = { anim, until: G.t + 2.2 }; me.busy = Math.max(me.busy, .9); }
  if (me.vehModel) me.vehModel.userData.rideTrick = { name: label, start: G.t };
  const first = ticked(label, msg, quiet); G.sfx(!acted && (fx === 'bell' || fx === 'horn' || fx === 'plop') ? fx : first ? 'win' : 'blip');
  if (fx === 'chalk') emojiMark('☀️', true);
  if (fx === 'sunfish') me.sunfish = true;
  if (!acted && me.veh?.type !== 'firetruck' && (fx === 'splash' || fx === 'bubbles')) { const heading = me.h; for (let i = 0; i < 3; i++) { me.h += 2.1; blow(me); } me.h = heading; }
  if (!acted) G.net && G.net.send({ t: 'fx', k: 7, d: ALL.findIndex(a => a.t === q.t) });
}
// Indoors, a thing with an activity is played out first (walk there, do it), and it counts at the end.
const actOr = q => { if (!(G.in && playAct(q.kind + ':' + q.i, 0, () => doThing(q, false, true)))) doThing(q); };
G.restart = keys => { for (const k of keys) { const kind = k.split(':')[0]; delete thingIx['@' + kind]; delete thingIx[kind]; } };
function zoneKind() {
  const me = G.me, c = cell(me.x, me.z), z = zoneAt(me.x, me.z);
  if (c === 2) return z === 'pool' ? 'pool' : me.dive ? 'dive' : 'swim'; if (c === 5) return 'dock';
  if (z === 'play' || z === 'ball' || z === 'track' || z === 'golf' || z === 'recess') return z;
  if (nearest(me.x, me.z, v => v === 2, 5)) return z === 'pool' ? '' : 'shore';
  return z === 'pool' ? '' : z;
}
function emojiMark(icon, flat) {
  const me = G.me, cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  // Offset the picture enough to see it past the backpack, but keep it
  // within a straight walk from here.
  const forward = flat ? 1.8 : 1.2, side = flat ? .7 : 0;
  const x = me.x + Math.sin(me.h) * forward + Math.cos(me.h) * side;
  const z = me.z + Math.cos(me.h) * forward - Math.sin(me.h) * side;
  const ground = cell(x, z);
  let m;
  if (flat) {
    paintChalk(cv, icon);
    m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    m.rotation.set(-Math.PI / 2, 0, me.h + Math.PI);
    // A pitch or playground can be as high as .16 even on open ground.
    const height = G.in ? .03 : ground === 5 ? .7 : ground === 3 ? .26 : .18;
    m.position.set(x, height, z);
    m.userData.icon = icon;
  } else {
    const c = cv.getContext('2d');
    c.font = '96px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(icon, 64, 70);
    m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex }));
    m.scale.setScalar(.8);
    m.position.set(x, ground === 3 ? .62 : .45, z);
  }
  scene.add(m); marks.push(m);
  if (marks.length > 40) removeDrawing(marks.shift());
}
const pick = a => a[Math.floor(Math.random() * a.length)];
function useTool(i) {
  const me = G.me;
  switch (i) {
    case 0: emojiMark(pick(['⭐', '🌈', '❤️', '☀️', '🐢', '🌻', '🦋', '😀']), true); me.emote = { fromTool: true, anim: 8, until: G.t + 1 }; me.busy = .8; ticked(TOOLS[0], 'Walk over it to smudge it. Walk back to erase it!', true); G.sfx('blip'); break;

    case 1: takePhoto(); break;

    case 2: waterPlants(); break;

    case 3: investigate(); break;

    case 4:
      if (me.wasSwim) return G.toast('Play your tune on land!');
      if (!(me.busy > 0) && startTune(me, G.t)) {
        me.busy = 1.6;
        ticked(TOOLS[4], 'A happy little tune.', true);
      }
      break;

    case 5: case 7: startTrick(i); break;
    case 6: {
      if (me.wasSwim) return G.toast('Swim to shore to fly your plane.');
      // Jump and Throw can land in the same frame, before the physics step.
      const jump = G.input.jump || me.vy !== 0;
      if (launchPlane(me, jump)) {
        G.sfx('pop');
        G.net?.send({ t: 'fx', k: 8, d: jump ? 1 : 0 });
      }
      break;
    }
  }
}

function startTrick(tool) {
  const me = G.me;
  if (me.emote?.toy || me.digging) return;
  if (cell(me.x, me.z) === 2) return G.toast('Try that on land!');
  const skip = tool === 5;
  const trick = TRICKS[thingIx.yoyo || 0];
  me.emote = { anim: skip ? SKIP : trick.anim, until: G.t + (skip ? SKIP_TIME : TRICK_TIME), toy: tool };
  if (!skip) G.toast(trick.name + '!');
  G.sfx(skip ? 'jump' : 'blip');
}

function finishTrick(tool) {
  if (tool === 5) ticked(TOOLS[tool], `You jumped ${SKIPS} times!`);
  else {
    thingIx.yoyo = ((thingIx.yoyo || 0) + 1) % TRICKS.length;
    ticked(TOOLS[tool], 'You caught the yo-yo!', true);
  }
  G.sfx('win');
}

function nearAct() { const me = G.me; let best = null, bd = 1e9; for (const s of W.spots) { if (s.real) continue; const d = hyp(s.x - me.x, s.z - me.z); if (d < (s.r || 3.2) && d < bd) { bd = d; best = s; } } return best; }
function doSpot(s) {
  const me = G.me, list = TREATS[s.k];
  if (list) { if (G.t < (s.next || 0)) return G.toast('Come back in a little while for another one.'); s.next = G.t + 25; const pick = Math.floor(Math.random() * list.length), it = list[pick];
    if (G.in && playAct(s.k, pick, () => { G.toast(`You got a ${it} at ${s.n || 'the shop'}. Yum!`); note(it); G.sfx('win'); })) return;
    G.toast(s.k === 'sticker' || s.k === 'lolly' ? `You got a ${it} at ${s.n || 'the shop'}!` : `You got a ${it} at ${s.n || 'the shop'}. Yum!`); note(it); G.sfx('win'); me.emote = { anim: 7, until: G.t + 1.5 }; return; }
  if (G.in && !s.acted && playAct(s.k, undefined, () => { s.acted = true; doSpot(s); s.acted = false; })) return;          // indoors, a spot with an activity is played out first
  switch (s.k) {
    case 'bell': G.sfx('bell'); bubble(me, '🔔'); G.toast('Ding dong!'); break;
    case 'horn': if (!s.acted) G.sfx('horn'); bubble(me, '🚒'); G.toast('Honk honk! The firefighters wave back.'); me.emote = { anim: 6, until: G.t + 1.5 }; break;
    case 'bus': G.sfx('horn'); bubble(me, '🚌'); G.toast('Beep beep! All aboard.'); break;
    case 'wash': for (let i = 0; i < 5; i++) { me.h += 1.26; blow(me); } G.toast('Squeaky clean!'); G.net && G.net.send({ t: 'fx', k: 3, d: 0 }); break;
    case 'air': me.boost = G.t + 60; G.sfx('pop'); G.toast('Tires pumped up! Your rides go faster for a minute.'); break;
    case 'read': if (/Granite/.test(s.n || '')) { G.toast('Long ago, trains came by here carrying pink granite to build the Texas State Capitol.'); note('History Marker'); } else G.toast(`A Texas historical marker: ${s.n}. It helps us remember the families who lived here long ago.`); break;
    case 'hoop': hoopTap(s); break;
    case 'disc': hoopTap(s); break;
    case 'slide': case 'zip': me.slide = { s, t: 0 }; me.sit = null; G.sfx('jump'); break;
  }
}
function throwAt(s) {
  const me = G.me, d = hyp(s.tx - me.x, s.tz - me.z); me.h = Math.atan2(s.tx - me.x, s.tz - me.z); me.emote = { anim: 7, until: G.t + .7 };
  const hit = Math.random() < (s.k === 'hoop' ? .55 : clamp(1.05 - d * .08, .25, .9)), off = hit ? 0 : .5 + Math.random() * .6, a = Math.random() * 6.28;
  if (shot) removeThrow(shot.m);
  const m = new THREE.Mesh(new THREE.SphereGeometry(.22, 12, 10), new THREE.MeshLambertMaterial({ color: s.k === 'hoop' ? 0xff8a2c : 0xffd23f })); if (s.k === 'disc') m.scale.set(1, .22, 1); scene.add(m);
  shot = { m, s, t: 0, hit, from: [me.x, me.y + 1.7, me.z], to: [s.tx + Math.cos(a) * off, s.ty, s.tz + Math.sin(a) * off], arc: s.k === 'hoop' ? 2.2 : .9 + d * .05, dur: s.k === 'hoop' ? .9 : .5 + d * .07 }; G.sfx('kick');
}
function updateShot(dt) {
  const landed = updatePlane(G.me, scene, dt, reducePlaneMotion?.matches, cell);
  if (landed) {
    const trick = landed.jump && !reducePlaneMotion?.matches ? 'Barrel roll! ' : '';
    ticked(TOOLS[6], `${trick}Your plane flew ${howLong(landed.distance)}!`);
    G.sfx('blip');
  }
  if (!shot) return; const q = shot, was = q.t; q.t += dt / q.dur; const t = Math.min(1, q.t);
  if (q.t <= 1.6) q.m.position.set(q.from[0] + (q.to[0] - q.from[0]) * t, q.t > 1 ? Math.max(.2, q.to[1] - (q.t - 1) * 4) : q.from[1] + (q.to[1] - q.from[1]) * t + q.arc * 4 * t * (1 - t), q.from[2] + (q.to[2] - q.from[2]) * t);
  if (was < 1 && q.t >= 1) { if (q.hit) { G.toast(q.s.k === 'hoop' ? 'Swish! Nice shot.' : 'Clink! Right in the basket.'); note(q.s.k === 'hoop' ? 'Basketball Shot' : 'Disc Golf Throw'); G.sfx('win'); } else { G.toast('So close! Try again.'); G.sfx('plop'); } }
  if (q.t > 2.4) { removeThrow(q.m); shot = null; }
}
function waterPlants() {
  const me = G.me;
  if (me.bloom) return;
  if (me.wasSwim) return G.toast('Try watering on land!');
  me.emote = { fromTool: true, anim: POUR, until: G.t + 1.2 };
  emojiMark(pick(['🌼', '🌷', '🌻', '🌸', '🌱']), false);
  startBloom(me, marks.at(-1), G.t);
  ticked(TOOLS[2], 'Watch your plant grow!', true);
  G.sfx('plop');
}
function bugs(monarch) {
  const me = G.me;
  if (cell(me.x, me.z) !== 0) return G.toast('Bugs hide in the grass. Try a lawn or a park.');
  if (me.busy > 0) return;
  me.busy = 1;
  if (monarch) W.monarchs.sweep(monarch, me.hand, G.t);
  me.emote = { fromTool: true, anim: SWEEP, until: G.t + 1 };
  me.then = () => {
    if (!monarch && !firstTry('bug') && Math.random() >= .65) return G.toast('It flew away. Try again!');
    const i = monarch ? BUGS.indexOf('Monarch Butterfly') : Math.floor(Math.random() * Math.random() * BUGS.length);
    if (monarch) monarch.away = G.t + 5; // The catch sticker shows the release.
    if (BUGS[i] === 'Monarch Butterfly') {
      const fact = (G.journal[BUGS[i]] || 0) % 2 ? 'Monarch caterpillars eat milkweed.' : 'Monarchs sip nectar from flowers.';
      G.toast(`Off it goes! ${fact}`);
    } else G.toast(`You caught ${aOrAn(BUGS[i])}! You let it go again.`);
    showFind(me, BUGS[i], G.t, true);
    note(BUGS[i]);
    G.sfx('win');
    G.net?.send({ t: 'fx', k: 4, d: i });
  };
}

function takePhoto() {
  const me = G.me, place = whereAmI(me.x, me.z);
  if (me.photo || G.shutter || me.busy > 0) return;
  me.photo = { ready: G.t + .38, place };
  if (!me.wasSwim) me.emote = { fromTool: true, anim: SNAP, until: G.t + .95 };
  if (me.bub) { removeDrawing(me.bub); me.bub = null; }
  note('Photo of ' + place);
  ticked(TOOLS[1], `Click! You photographed ${place}.`);
}
function preparePhoto(me) {
  const { place } = me.photo;
  me.photo = null;
  if (me.item !== 9 || me.bub) return;
  // Keep names out of the single frame copied from the game's WebGL canvas.
  const tags = [];
  for (const o of G.others.values()) {
    if (o.nameTag.visible) { o.nameTag.visible = false; tags.push(o.nameTag); }
  }
  G.shutter = frame => {
    G.shutter = null;
    for (const tag of tags) tag.visible = true;
    showFieldCard(me, G.t, place, frame);
    G.sfx('pop');
  };
}
function investigate() {
  const me = G.me;
  if (me.busy > 0) return;
  me.busy = 1.2;
  if (!me.wasSwim) me.emote = { fromTool: true, anim: INSPECT, until: G.t + me.busy };
  me.then = () => {
    const it = pick(TINY);
    showFieldCard(me, G.t, it);
    note(it); ticked(TOOLS[3], `Up close you found ${it}!`); G.sfx('win');
  };
}
function birds() {
  const me = G.me;
  if (me.busy > 0) return;
  me.busy = 1.4;
  if (!me.wasSwim) me.emote = { fromTool: true, anim: SCAN, until: G.t + me.busy };
  me.then = () => {
    const first = firstTry('bird'), wet = !!nearest(me.x, me.z, c => c === 2, 40) && Math.random() < .6;
    const list = wet ? (first ? WET_BIRDS : WATERBIRDS) : BIRDS;
    const i = Math.floor(Math.random() * Math.random() * list.length), sighting = list[i];
    if (!first && Math.random() >= .75) return G.toast('Nothing yet. Keep looking, or try near the water.');
    showFieldCard(me, G.t, sighting);
    G.toast(`You spotted ${aOrAn(sighting)}!`); note(sighting); G.sfx('win');
    G.net && G.net.send({ t: 'fx', k: 5, d: wet ? 100 + WATERBIRDS.indexOf(sighting) : i });
  };
}
// the passport: walking up to a real place for the first time adds it to the scrapbook
function found(n) { const k = '📍 ' + n; if (!n || G.journal[k] || !W.placeNames.has(n)) return; note(k); G.toast(`New place found: ${n}!`); G.sfx('win'); }
function lookAround() { const me = G.me; for (const l of W.labels) { const r = l.k === 'building' ? 60 : 75; if (Math.abs(l.x - me.x) < r && Math.abs(l.z - me.z) < r) found(l.n); } found(parkAt(me.x, me.z)); }
// Cues travel with the selected action. A ride or door can temporarily
// take priority over the item in hand, even if the item never changed.
const rideIcons = {
  bike: '🚲', scooter: '🛴', board: '🛹', cart: '🛺', trolley: '🛒',
  kayak: '🛶', car: '🚗', cab: '🚕', bus: '🚌', firetruck: '🚒',
};

export function currentAction() {
  const me = G.me;
  if (me.slide) return { label: 'Wheee!', fn: () => {} };
  if (me.ride) return { label: 'Get out', cue: 'exit', icon: '👟', fn: () => alight() };
  if (me.veh) { const s = nearAct(); if (s && (s.k === 'wash' || s.k === 'air')) return { label: SPOT[s.k], fn: () => doSpot(s) }; return { label: VEH[me.veh.type].big ? 'Get out' : 'Hop off', cue: 'exit', icon: '👟', fn: dismount }; }
  if (me.sit) { const q = thingFor(me.sit.tbl ? 'table' : me.sit.k); return q ? { label: q.t[0], icon: q.t[1], fn: () => doThing(q) } : { label: 'Stand up', fn: () => { me.sit = null; } }; }
  if (me.fish) {
    if (me.fish.state === 'bite') return { label: 'Reel in!', icon: '🐟', hot: true, fn: reel };
    // A bite can arrive between HUD refreshes. Honour a tap on the first
    // visible tug even when the previous button is still on screen.
    return { label: 'Stop fishing', cue: 'toy', icon: '🎣', fn: () => me.fish?.state === 'bite' ? reel() : stopFishing() };
  }
  { const sb = sportBusy(); if (sb) return sb; }
  if (!G.gear && !me.veh && hyp(me.x - G.gearAt.x, me.z - G.gearAt.z) < 2.8) return { label: 'Take the diving gear', icon: '🤿', hot: true, fn: takeGear };
  { const hunt = G.trailAction?.(); if (hunt) return hunt; }                       // a treasure chest or a clue (trail.js)
  { const board = G.boardAction?.(); if (board) return board; }                   // a play board (boards.js)
  { const book = G.bookAction?.(); if (book) return book; }                       // the nature box with the bird book (birdbook.js)
  { const mirror = G.mirrorAction?.(); if (mirror) return mirror; }               // the Mirror Lake easel (mirror.js)
  if (G.in) { const a = indoorAction(); if (a) return a; } else { const en = nearEntry(); if (en) return { label: 'Go inside', icon: '🚪', hot: true, fn: () => { if (doorAt(en) && !me.enter) me.enter = { e: en, t: 0, x0: me.x, z0: me.z }; else if (!me.enter) enterRoom(en); } }; }
  { const rd = G.online && nearRide(); if (rd) return { label: 'Ride with ' + rd.name, passenger: true, cue: 'ride', icon: rideIcons[G.ents.get(rd.v)?.type], hot: true, fn: () => board(rd) }; }
  // A big parked bus is wide: by its side, the little library or garden next to it comes first.
  const e = nearEnt(), beside = e && VEH[e.type].big && !me.item && nearAct();
  if (e && !(beside && beside.k !== e.type && THINGS[beside.k] && hyp(me.x - beside.x, me.z - beside.z) < hyp(me.x - e.x, me.z - e.z))) return { label: e.type === 'car' ? 'Drive ' + TESLA[e.n % 5] : VEH[e.type].label, cue: 'ride', icon: rideIcons[e.type], fn: () => mount(e) };
  const s = nearSpot(); if (s) return { label: s.k === 'swing' ? 'Swing' : 'Sit', fn: () => { if (me.hop) return; startHop({ x: me.x, z: me.z, y: me.y, h: me.h }, { x: s.x, z: s.z, y: s.k === 'swing' ? .75 : .3, h: s.r }, 0, s.k === 'swing' ? 4 : 3, () => { me.sit = s; }); if (!G.sat) { G.sat = 1; G.toast('Tap the button for things to do here. Move to stand up.'); } } };
  { const sp = sportAction(); if (sp) return sp; }
  const act = nearAct();
  if (act && !(act.k === 'disc' && me.item > 1) && (SPOT[act.k] || !me.item)) {       // the main thing first, then the extras from the list, round and round
    const ex = THINGS[act.k], n = (SPOT[act.k] ? 1 : 0) + (ex ? ex.list.length : 0), i = (thingIx['@' + act.k] || 0) % n;
    if (SPOT[act.k] && i === 0) return { label: SPOT[act.k], ...(act.k === 'hoop' || act.k === 'disc' ? { cue: 'sport', icon: act.k === 'hoop' ? '🏀' : '🥏' } : {}), fn: () => { doSpot(act); if (ex && !TREATS[act.k]) thingIx['@' + act.k] = 1; else if (ex && G.t < (act.next || 0)) thingIx['@' + act.k] = 1; } };
    const index = i - (SPOT[act.k] ? 1 : 0);
    const q = { kind: act.k, i: index, t: ex.list[index] };
    return { label: q.t[0], icon: q.t[1], fn: () => {
      // Move to the next activity even if the player closes the puzzle early.
      thingIx['@' + act.k] = i + 1;
      if (q.t[4] === 'sum') {
        me.speed = 0;
        G.solveSum(() => actOr(q));
      } else if (q.t[4] === 'story') {
        me.speed = 0;
        G.solveSum.stories(() => actOr(q));
      } else actOr(q);
    } };
  }
  if (me.item) return { ...itemAction(me), cue: 'toy', icon: ITEMS[me.item].icon };
  const q = thingFor(zoneKind());
  if (q) return { label: q.t[0], icon: q.t[1], fn: () => { if (zoneGame(q.kind, q.i)) thingIx[q.kind] = q.i + 1; else doThing(q); } };
  return { label: 'Wave', cue: 'plain', icon: '👋', fn: () => emote(0) };
}

function itemAction(me) {
  if (me.item >= 8) return { label: TOOLS[me.item - 8], fn: () => useTool(me.item - 8) };
  if (me.item === 6) {
    const monarch = !G.in && cell(me.x, me.z) === 0 && W.monarchs?.near(me);
    return { label: 'Catch a bug', status: monarch ? 'Monarch!' : '', fn: () => bugs(monarch) };
  }
  if (me.item === 7) return G.in ? { label: 'Find birds outside', fn: () => G.toast('Go outside to look for birds. Try the lake!') } : { label: 'Look for birds', fn: birds };
  if (me.item === 2) { const w = nearest(me.x + Math.sin(me.h) * 4, me.z + Math.cos(me.h) * 4, c => c === 2, 7); if (w) return { label: 'Cast line', fn: () => cast(w) }; return { label: 'Find water', fn: () => G.toast('Walk up to the lake or creek to fish.') }; }
  if (me.item === 3) return { label: 'Dig', fn: dig };
  if (me.item === 4) return { label: 'Feed ducks', fn: feed };
  if (me.item === 5) return { label: 'Blow bubbles', fn: () => {
    if (me.blowUntil > G.t + .55) return;
    blow(me);
    G.net?.send({ t: 'fx', k: 3, d: 0 });
  } };
  if (me.item === 1) return { label: 'Loop the kite', fn: () => {
    if (G.in || me.wasSwim) return G.toast('Fly your kite outside on land!');
    if (me.loopUntil > G.t) return;
    me.loopUntil = G.t + LOOP_TIME;
    G.sfx('blip');
  } };
}
// ---------- getting into and out of a car: walk to the door, the door opens, sit, the door closes ----------
const BOARD = 1.15, sm01 = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
const doorOf = e => VEH[e.type].door || CARDOOR, CARDOOR = { x: 1.85, z: -.55 }, hasDoors = e => !!(e.model && e.model.userData.doors && (e.type === 'car' || e.type === 'cab' || VEH[e.type].door));
const carPt = (e, lx, lz) => { const s = Math.sin(e.h), c = Math.cos(e.h); return { x: e.x + c * lx + s * lz, z: e.z - s * lx + c * lz }; };
function startBoard(e, out) {
  const me = G.me, dr = doorOf(e), a = carPt(e, -dr.x, dr.z), b = carPt(e, dr.x, dr.z), clear = p => walkable(cell(p.x, p.z));
  const side = dr.side || (out && !clear(a) && clear(b) ? 1 : -1), D = side < 0 ? a : b, S = carPt(e, -(VEH[e.type].off || 0), 0), I = dr.side ? carPt(e, 0, dr.z) : null;      // I: a bus or a fire truck is entered across, and the seat is along the aisle
  me.board = { e, out, side, I, t: G.t, x0: me.x, z0: me.z, h0: me.h, dx: D.x, dz: D.z, sx: S.x, sz: S.z, gy: cell(D.x, D.z) === 3 ? .2 : LAWN, sy: (cell(e.x, e.z) === 3 ? .2 : .03) + VEH[e.type].seat };
  me.speed = 0; me.sit = null; me.emote = null; G.sfx('pop');
}
const _via = { x: 0, z: 0 };
function via(b, ax, az, go) {      // from the door point to the seat: straight for a car, across and then along the aisle for a bus
  if (!b.I) { _via.x = ax + (b.sx - ax) * go; _via.z = az + (b.sz - az) * go; }
  else if (go < .55) { const g = go / .55; _via.x = ax + (b.I.x - ax) * g; _via.z = az + (b.I.z - az) * g; }
  else { const g = (go - .55) / .45; _via.x = b.I.x + (b.sx - b.I.x) * g; _via.z = b.I.z + (b.sz - b.I.z) * g; }
  return _via;
}
function boardStep(me, dt, inp) {
  const b = me.board, e = b.e, k = (G.t - b.t) / BOARD, door = e.model && e.model.userData.doors && e.model.userData.doors[b.side];
  if (hyp(inp.x, inp.y) < .3) b.rel = true; const skip = k > .12 && (b.rel && hyp(inp.x, inp.y) > .6 || inp.jump), turn = (from, to, t) => from + angDiff(to, from) * t;
  let open, go, walk = 0;      // go: 0 beside the door, 1 in the seat
  if (!b.out) { const w = sm01(k / .3), ax = b.x0 + (b.dx - b.x0) * w, az = b.z0 + (b.dz - b.z0) * w, far = hyp(b.dx - b.x0, b.dz - b.z0);
    open = sm01((k - .06) / .26) * (1 - sm01((k - .78) / .22)); go = sm01((k - .36) / .36); walk = w < 1 ? Math.min(4, far / (.3 * BOARD)) : 0;
    { const q = via(b, ax, az, go); me.x = q.x; me.z = q.z; } me.h = turn(turn(b.h0, far > .25 ? Math.atan2(b.dx - b.x0, b.dz - b.z0) : b.h0, sm01(k / .1)), e.h, sm01((k - .3) / .4)); }
  else { open = sm01(k / .26) * (1 - sm01((k - .78) / .22)); go = 1 - sm01((k - .28) / .4); { const q = via(b, b.dx, b.dz, go); me.x = q.x; me.z = q.z; } me.h = e.h; }
  let y = b.gy + (b.sy - b.gy) * go + (b.I ? .78 * sm01(go * 3.2) * (1 - sm01((go - .8) / .2)) : 0); me.anim = go > .78 ? VEH[e.type].anim : 0; me.speed = walk;
  if (door) door.userData.swing(open);
  if (k >= 1 || skip) { if (door) door.userData.swing(0); me.board = null; me.speed = 0;
    if (!b.out) { mountNow(e); me.x = b.sx; me.z = b.sz; me.y = b.sy - VEH[e.type].seat; me.anim = VEH[e.type].anim; y = b.sy; }
    else { me.x = b.dx; me.z = b.dz; me.h = e.h; me.y = y = b.gy; me.anim = 0; settle(e); } }
  else me.y = y;
  me.model.position.set(me.x, y, me.z); me.model.rotation.y = me.h; poseKid(me.model, me.anim, G.t, me.speed, true); groundShade(me.model, me.x, me.z, y, me.anim, 0, me.anim !== 0); share(dt);
  if (me.board) { const u = me.model.userData, mid = Math.sin(Math.PI * clamp(go, 0, 1)), big = !!b.I, r = e.type === 'cab' || big ? 0 : open * (1 - go), arm = u.arms[b.side < 0 ? 1 : 0];      // bend under the roof, and one hand on the door
    if (!big) { u.inner.rotation.x += .6 * mid; u.inner.position.y -= .24 * mid; u.head.rotation.x += .3 * mid; }
    arm.rotation.z = (b.side < 0 ? 1 : -1) * (.22 + 1.05 * r); arm.rotation.x -= .45 * r; }
}
// Friends: a car door opens while a friend on foot is at the door, and closes when the friend sits or goes away.
function otherDoors(dt) {
  for (const e of nearEnts) { const ds = hasDoors(e) && e.model.visible && e.model.userData.doors; if (!ds || G.me.board && G.me.board.e === e) continue;
    const dr = doorOf(e), S = dr.side ? carPt(e, 0, dr.z) : carPt(e, -(VEH.car.off || 0), 0);
    for (const sd of [-1, 1]) { if (!ds[sd]) continue; const H = carPt(e, sd * (dr.x - .35), dr.z + .25); let want = 0;
      for (const o of G.others.values()) if (o.has && !o.v && !o.ride) { const dS = hyp(o.x - S.x, o.z - S.z), dH = hyp(o.x - H.x, o.z - H.z); if (dS > .3 && dS < 1.75 && dH < 1.1) want = 1; }
      const d = ds[sd], cur = d.userData.k; if (!want) d.userData.since = 0; else if (!d.userData.since) d.userData.since = G.t; else if (G.t - d.userData.since > 1.1) want = 0;      // a friend who stays at the door does not hold it open
      if (!want && !cur) continue; d.userData.swing(cur + clamp(want - cur, -dt * 4.5, dt * 4.5)); } }
  const wings = m => { const f = m && m.userData.falcon, T = f && m.userData.falconT; if (!T) return; const k = (G.t - T) / 1.5, o = k >= 1 ? 0 : sm01(k / .3) * (1 - sm01((k - .7) / .3)); for (const sd of [-1, 1]) f[sd].userData.swing(o); if (k >= 1) m.userData.falconT = 0; };
  wings(G.me.vehModel); for (const o of G.others.values()) wings(o.vehModel);
}
// A friend gets into or out of the rear seats: the falcon-wing doors of a Model X lift and close again.
function falcon(id) { const me = G.me; let m = me.veh && me.veh.id === id ? me.vehModel : null; if (!m) for (const q of G.others.values()) if (q.v === id) m = q.vehModel; if (m && m.userData.falcon) m.userData.falconT = G.t; }
// ---------- hop on and hop off, for every other ride and seat. The parked ride stays in its place while the kid moves to or from the seat ----------
const landY = (x, z) => { const c = wcell(x, z); return c === 3 ? .2 : c === 5 ? .67 : .02; };
const rideY = e => (VEH[e.type].water ? .08 : cell(e.x, e.z) === 3 ? .2 : cell(e.x, e.z) === 5 ? .67 : .03) + VEH[e.type].seat;
function startHop(a, b, animA, animB, done, slide) { const me = G.me, d = hyp(b.x - a.x, b.z - a.z); me.hop = { t: G.t, T: clamp(.42 + .09 * d, .45, 1.1), a, b, animA, animB, done, slide, up: clamp(.25 + d * .08, .3, .7) }; me.speed = 0; me.emote = null; G.sfx('jump'); }
function hopStep(me, dt, inp) {
  const p = me.hop, k = Math.min(1, (G.t - p.t) / p.T), w = sm01(k); if (hyp(inp.x, inp.y) < .3) p.rel = true;
  const skip = k > .15 && (p.rel && hyp(inp.x, inp.y) > .6 || inp.jump);
  if (p.slide) { const s = p.slide, u = k >= 1 || skip ? 1 : sm01(k / .5); s.e.x = s.x0 + (s.x1 - s.x0) * u; s.e.z = s.z0 + (s.z1 - s.z0) * u; if (s.e.model) s.e.model.position.set(s.e.x, s.e.model.position.y, s.e.z); }      // a kayak slides into the water first
  me.x = p.a.x + (p.b.x - p.a.x) * w; me.z = p.a.z + (p.b.z - p.a.z) * w; me.h = p.a.h + angDiff(p.b.h, p.a.h) * w; me.speed = 0;
  let y = p.a.y + (p.b.y - p.a.y) * w + p.up * Math.sin(Math.PI * k); me.anim = k < .5 ? p.animA : p.animB;
  if (k >= 1 || skip) { me.hop = null; me.model.rotation.z = 0; me.x = p.b.x; me.z = p.b.z; me.h = p.b.h; y = p.b.y; me.anim = p.animB; if (p.done) p.done(); }
  me.y = y; me.model.position.set(me.x, y, me.z); me.model.rotation.y = me.h; poseKid(me.model, me.anim, G.t, 0, me.anim === 0); groundShade(me.model, me.x, me.z, y, me.anim, 0, false); share(dt);
  if (me.hop && p.leg) { const u = me.model.userData, air = Math.sin(Math.PI * Math.min(1, k * 1.15)), far = u.legs[p.leg > 0 ? 0 : 1], near = u.legs[p.leg > 0 ? 1 : 0];      // the far leg swings high to the side and over; the near leg stays straight
    if (k < .5) { far.rotation.set(-.25 * air, 0, 0); near.rotation.set(0, 0, 0); } far.rotation.z += p.leg * 1.25 * air; far.rotation.x -= .3 * air; me.model.rotation.z = -p.leg * .16 * air; for (const a of u.arms) a.rotation.x = -1.1 * sm01(k * 2); if (k >= 1) me.model.rotation.z = 0; }
  else if (me.hop && !me.anim) { const u = me.model.userData, air = Math.sin(Math.PI * k); for (const l of u.legs) { l.rotation.x = -.7 * air; } u.legs.forEach(l => bendLeg(l, 1.1 * air)); for (const a of u.arms) a.rotation.x = -.9 * air; }      // knees up in the air
}
function mount(e) {
  const me = G.me; if (me.board || me.hop) return;
  if (hasDoors(e) && hyp(me.x - e.x, me.z - e.z) < (VEH[e.type].door ? 11 : 7) && (!VEH[e.type].door || walkable(cell(carPt(e, VEH[e.type].door.side * VEH[e.type].door.x, VEH[e.type].door.z).x, carPt(e, VEH[e.type].door.side * VEH[e.type].door.x, VEH[e.type].door.z).z)))) return startBoard(e, false);
  if (e.model && hyp(me.x - e.x, me.z - e.z) < 9) {      // hop onto the seat of the parked ride, and only then take it
    const a = { x: me.x, z: me.z, y: me.y, h: me.h }, off = VEH[e.type].off || 0; let slide = null;
    if (e.type === 'kayak') { const w = nearest(e.x, e.z, c => c === 2, 14); if (!w) return G.toast('This kayak is too far from the water.'); slide = { e, x0: e.x, z0: e.z, x1: w[0], z1: w[1] }; }
    const tx = slide ? slide.x1 : e.x - Math.cos(e.h) * off, tz = slide ? slide.z1 : e.z + Math.sin(e.h) * off;
    startHop(a, { x: tx, z: tz, y: rideY(e), h: e.h }, 0, VEH[e.type].anim, () => { const yy = me.y; mountNow(e); me.x = tx; me.z = tz; me.y = yy - VEH[e.type].seat; }, slide);
    if (me.hop && (e.type === 'bike' || e.type === 'scooter')) { me.hop.leg = (a.x - tx) * Math.cos(e.h) - (a.z - tz) * Math.sin(e.h) > 0 ? -1 : 1; me.hop.up = .16; me.hop.T = Math.max(me.hop.T, .72); }      // one leg goes over the saddle; this is a step, not a jump
    return; }
  mountNow(e);
}
function mountNow(e) {
  const me = G.me;
  if (e.type === 'kayak') { const w = nearest(e.x, e.z, c => c === 2, 14); if (!w) return G.toast('This kayak is too far from the water.'); me.x = w[0]; me.z = w[1]; } else { me.x = e.x; me.z = e.z; }
  if (isDriver(e.type) && !G.driveTip) {
    G.driveTip = true;
    G.toast('Up to drive. Left or right to turn. Hold down to brake and back up.');
  }
  me.h = e.h; me.veh = e; e.holder = me.id || -1; if (e.model) e.model.visible = false; me.speed = 0; me.sit = null; attachVeh(me, e); G.sfx('pop'); G.net && G.net.send({ t: 'take', id: e.id });
}
// ---------- parking without piling up, and tidying away what was left behind ----------
// is there room for a car here? (no other car, cab, bus or truck within a car's length, parked or moving)
function roomAt(x, z, self) { for (const e of bigEnts) if (e !== self && hyp(e.x - x, e.z - z) < (VEH[e.type].long || self && VEH[self.type].long ? 7.5 : 5)) return false; return true; }
// a vehicle that stopped on top of another one rolls to the nearest free bit of road or grass
function settle(e) { if (!VEH[e.type].big || roomAt(e.x, e.z, e)) return; const fx = Math.sin(e.h), fz = Math.cos(e.h); for (const k of [6, -6, 12, -12, 18, -18, 24, -24]) for (const s of [0, 3, -3]) { const x = e.x + fx * k + fz * s, z = e.z + fz * k - fx * s, c = cell(x, z); if ((c === 3 || c === 0) && roomAt(x, z, e)) { e.x = x; e.z = z; return; } } }
// a cab stops short of its goal if another vehicle is already parked there
function freeEnd(a, self) { for (let d = a.L; d > Math.max(6, a.L - 70); d -= 3) { a.i = along(a, d, _o); if (roomAt(_o.x - _o.dz * 2.5, _o.z + _o.dx * 2.5, self)) { a.L = d; break; } } a.i = 0; }
// A vehicle or ball left far from where it lives goes back there once nobody has been near it for a few minutes,
// so the school bus is at the school again and nothing stays stuck in a pond or abandoned across town.
function tidy(e, px, pz) {
  if (e.holder || inUse.has(e.id) || hyp(e.x - e.hx, e.z - e.hz) < 15 || e.type === 'ball' && Math.abs(e.vx) + Math.abs(e.vz) > .05) { e.idle = 0; return; }
  if (!e.idle) { e.idle = G.t; return; }
  const c = cell(e.x, e.z), stuck = e.type !== 'kayak' && (c === 1 || c === 2);
  if (hyp(e.x - px, e.z - pz) < 80) { e.idle = G.t; return; }                                    // somebody is still around: the clock starts again
  for (const o of G.others.values()) if (o.has && hyp(o.x - e.x, o.z - e.z) < 80) { e.idle = G.t; return; }
  if (G.t - e.idle < (stuck ? 40 : 180)) return;
  if (e.type !== 'ball' && VEH[e.type].big && !roomAt(e.hx, e.hz, e)) return;
  e.x = e.hx; e.z = e.hz; e.h = e.hh; e.idle = 0;
  if (e.type === 'ball') { e.vx = e.vz = 0; if (G.net && G.online) G.net.send({ t: 'ball', id: e.id, x: e.x, z: e.z, vx: 0, vz: 0 }); }
  else if (G.net && G.online) { G.net.send({ t: 'take', id: e.id }); G.net.send({ t: 'drop', id: e.id, x: e.x, z: e.z, h: e.h }); }      // tell everyone it is back
}
function dismount(silent) {
  const me = G.me, e = me.veh; if (!e) return true; if (me.board || me.hop) return false;
  const a = { x: me.x, z: me.z, y: me.model.position.y, h: me.h }, animA = VEH[e.type].anim, ok = dismountNow(silent);
  if (ok && silent !== true && !me.board && !me.veh && hyp(me.x - a.x, me.z - a.z) > .05) {      // the ride stays, and the kid hops from the seat to the ground
    if (e.model) { e.model.visible = true; e.model.position.set(e.x, rideY(e) - VEH[e.type].seat, e.z); e.model.rotation.set(0, e.h, 0); }
    const b = { x: me.x, z: me.z, y: landY(me.x, me.z), h: me.h }; me.x = a.x; me.z = a.z; startHop(a, b, animA, 0, null); }
  return ok;
}
function dismountNow(silent) {
  const me = G.me, e = me.veh; if (!e) return true; if (me.board) return false;
  const bd = VEH[e.type].door, bq = bd && carPt({ x: me.x, z: me.z, h: me.h }, bd.side * bd.x, bd.z);
  if (silent !== true && (e.type === 'car' || e.type === 'cab' || bd && walkable(cell(bq.x, bq.z)))) {                // the car stays where it is, and the driver gets out through the door
    const off = VEH[e.type].off || 0; e.h = me.h; e.x = me.x + Math.cos(me.h) * off; e.z = me.z - Math.sin(me.h) * off; e.holder = 0; me.veh = null; detachVeh(me); entAcc = 1;
    if (e.model) { e.model.visible = true; e.model.position.set(e.x, cell(e.x, e.z) === 3 ? .2 : .03, e.z); e.model.rotation.set(0, e.h, 0); }
    G.net && G.net.send({ t: 'drop', id: e.id, x: e.x, z: e.z, h: e.h }); startBoard(e, true); return true; }
  let land = null;
  if (e.type === 'kayak') { land = nearest(me.x, me.z, walkable, 11); if (!land) { if (!silent) G.toast('Paddle closer to the shore first.'); return false; } }
  e.x = me.x; e.z = me.z; e.h = me.h; e.holder = 0; me.veh = null; detachVeh(me); entAcc = 1; settle(e); if (VEH[e.type].big) { me.x = e.x; me.z = e.z; }
  if (land) { me.x = land[0]; me.z = land[1]; } else { const off = VEH[e.type].long ? 2.7 : VEH[e.type].big ? 2.2 : 1.1, sx = me.x + Math.cos(me.h) * off, sz = me.z - Math.sin(me.h) * off; if (walkable(cell(sx, sz))) { me.x = sx; me.z = sz; } }
  me.speed = 0; G.net && G.net.send({ t: 'drop', id: e.id, x: e.x, z: e.z, h: e.h }); return true;
}
export function emote(k) {
  const me = G.me, e = EMOTES[k];
  if (!e) return;
  // Keep the finishing timer for a toy. Don't start a dance on a friend's
  // screen while this player is still catching the yo-yo or skipping.
  if (e.anim && me.emote?.toy) return G.toast('Finish your trick first!');
  showEmote(me, k);
  G.net?.send({ t: 'e', k });
}
function showEmote(p, k) {
  const e = EMOTES[k];
  if (!e) return;
  // Speech uses the free hand, so a friend can beckon while running ahead.
  if (p.emote?.fromSay) p.emote = null;
  if (e.anim) p.emote = { anim: e.anim, until: G.t + 2.6, fromSay: true };
  p.model.userData.gesture = e.gesture ? { name: e.gesture, start: G.t } : null;
  bubble(p, e.say || e.icon);
  if (e.say && p === G.me) p.bub.position.y = 2.52;
  G.sfx('blip');
}
function bubble(p, text) { if (p.bub) removeDrawing(p.bub); const s = p.bub = textSprite(text, '#ffffff', '#33413a', 46); s.scale.multiplyScalar(.6); s.position.y = 2.95; p.model.add(s); p.bubUntil = G.t + 3; }
export function setItem(i) {
  const me = G.me;
  if (me.item !== i) {
    // The dig and discovery timers belong to the old tool. Keep unrelated
    // actions, such as a wave or a plane that has already been thrown.
    if (me.digging || me.then || me.emote?.fromTool) {
      me.digging = false;
      me.then = null;
      me.busy = 0;
    }
    if (me.emote?.fromTool || me.emote?.toy) me.emote = null;
    me.photo = null;
  }
  me.item = i;
  if (me.fish) stopFishing();
  setHand(me, i);
}
function cast(w) { const me = G.me; me.h = Math.atan2(w[0] - me.x, w[1] - me.z); const dx = w[0] - me.x, dz = w[1] - me.z, l = hyp(dx, dz) || 1; me.fish = { state: 'wait', until: G.t + 2 + Math.random() * 4, x: w[0] + dx / l * 2.5, z: w[1] + dz / l * 2.5 }; if (cell(me.fish.x, me.fish.z) !== 2) { me.fish.x = w[0]; me.fish.z = w[1]; } G.sfx('plop'); }
function stopFishing() {
  if (!G.me.fish) return;
  if (G.me.hand) G.me.hand.rotation.x = .95;
  if (G.me.bub === G.me.fish.biteMark) G.me.bubUntil = G.t;
  G.me.fish = null;
  drawFishing(G.me, G.t);
}
function reel() {
  const me = G.me, f = me.fish;
  if (f?.state !== 'bite') return; // Two quick taps can reach the same action.
  const i = Math.floor(Math.random() * Math.random() * FISH.length);
  const size = i < 7 ? ` (${howBig((8 + Math.floor(Math.random() * 40)) / 100)})` : '';
  G.toast(`You caught ${aOrAn(FISH[i])}${size}!` + (i < 7 ? ' You let it swim away.' : ''));
  note(FISH[i]);
  G.sfx('win');
  G.net?.send({ t: 'fx', k: 1, d: i });
  if (me.bub === f.biteMark) me.bubUntil = G.t;
  f.caughtAt = G.t;
  f.catchName = FISH[i];
  f.state = 'wait';
  f.until = G.t + 2.5 + Math.random() * 4;
}

function dig() {
  const me = G.me;
  if (cell(me.x, me.z) !== 0) return G.toast('Find some grass, sand or wood chips to dig in.');
  if (me.busy > 0) return;
  me.busy = 1.3;
  me.digging = true;
  G.sfx('dig');
}
function digDone() {
  const me = G.me;
  me.digging = false;
  if (me.item === 3 && !G.in && !me.veh && cell(me.x, me.z) === 0 && G.openFossil?.()) return;
  if (!firstTry('dig') && Math.random() >= .55) return G.toast('Just dirt this time. Try another spot.');
  const i = Math.floor(Math.random() * FINDS.length);
  G.toast(`You dug up ${FINDS[i]}!`);
  showFind(me, FINDS[i], G.t, false);
  note(FINDS[i]);
  G.sfx('win');
  G.net?.send({ t: 'fx', k: 2, d: i });
}

// Keep small props clear of the backpack in the rear view, without ever
// moving a valid landing point onto a bank or the dock.
function clearWater(x, z) {
  const rightX = Math.cos(G.cam.yaw), rightZ = -Math.sin(G.cam.yaw);
  const offset = (x - G.me.x) * rightX + (z - G.me.z) * rightZ;
  if (Math.abs(offset) < 1.5) {
    const tx = x + rightX * (1.5 - offset), tz = z + rightZ * (1.5 - offset);
    if (cell(tx, tz) === 2) return [tx, tz];
  }
  return [x, z];
}
function feed() {
  const me = G.me, x = me.x + Math.sin(me.h) * 4, z = me.z + Math.cos(me.h) * 4;
  const water = cell(x, z) === 2 ? [x, z] : nearest(me.x, me.z, c => c === 2, 14);
  if (!water) return G.toast('Ducks live on the water. Go closer to the lake or creek.');
  const [tx, tz] = clearWater(...water);
  feeding = { x: tx, z: tz, until: G.t + 14 };
  if (cell(x, z) !== 2) me.h = Math.atan2(tx - me.x, tz - me.z);
  me.emote = { fromTool: true, anim: 30, until: G.t + .8 };
  snacks.toss(me, tx, tz, G.t);
  for (const d of ducks) d.next = 0;
  G.toast('Here, ducks!');
  G.sfx('blip');
}

function blow(p) {
  const wand = p.item === 5 && !p.anim && !p.veh && !p.v;
  if (wand) p.blowUntil = G.t + 1;
  // Diving, washing cars and blowing soap bubbles all share this pool.
  const count = 9;
  if (bubbles.length + count > BUBBLE_LIMIT) bubbles.splice(0, bubbles.length + count - BUBBLE_LIMIT);
  for (let i = 0; i < count; i++) bubbles.push({
    x: p.x + Math.sin(p.h) * .5, y: p.y + 1.5, z: p.z + Math.cos(p.h) * .5,
    vx: Math.sin(p.h) * 1.5 + (Math.random() - .5) * 2.4,
    vz: Math.cos(p.h) * 1.5 + (Math.random() - .5) * 2.4,
    vy: .52 + Math.random() * .85, r: .1 + Math.random() * .17,
    age: wand ? -.21 - i * .06 : 0, life: 2.6 + Math.random() * 1.8
  });
  G.sfx('pop');
}
export function teleport(x, z) {
  cancelSports(); if (G.veil) G.veil();      // a short fade covers the jump to another place
  G.me.hop = G.me.board = null;
  G.me.runTime = 0;
  if (G.me.ride) alight();  // Leave the seat before moving, or the next frame puts us back in it.
  if (G.in) goOut(); const me = G.me; if (me.veh && !dismount(true)) { const e = me.veh; e.holder = 0; e.x = me.x; e.z = me.z; me.veh = null; detachVeh(me); G.net && G.net.send({ t: 'drop', id: e.id, x: e.x, z: e.z, h: me.h }); }
  const open = (px, pz) => { const c = cell(px, pz); if (c !== 0 && c !== 3) return false; for (let a = 0; a < 6.28; a += .785) for (const d of [3, 6, 9]) if (cell(px + Math.cos(a) * d, pz + Math.sin(a) * d) === 1) return false; return true; };
  let p = null; for (let r = 0; r <= 70 && !p; r += 4) for (let a = 0; a < 6.28 && !p; a += r ? 4 / r : 7) if (open(x + Math.cos(a) * r, z + Math.sin(a) * r)) p = [x + Math.cos(a) * r, z + Math.sin(a) * r];
  p = p || nearest(x, z, c => c === 3, 40) || nearest(x, z, walkable, 40) || [x, z]; me.x = p[0]; me.z = p[1]; me.sit = null; stopFishing(); me.speed = 0; W.tuftAt = [1e9, 1e9];
  for (let i = 0; i < 8; i++) { const y = G.cam.yaw + i * .785; let ok = true; for (let d = 2; d <= 10; d += 2) if (cell(me.x + Math.sin(y) * d, me.z + Math.cos(y) * d) === 1) ok = false; if (ok) { G.cam.yaw = y; me.h = y + Math.PI; break; } }
}

// ---------- network ----------
export function onNet(m) {
  switch (m.t) {
    case 'joined': G.me.id = m.id; G.me.name = m.name; G.netKey = m.key; G.online = true; for (const o of G.others.values()) dropOther(o); G.others.clear(); for (const p of m.players) addOther(p); for (const [id, e] of Object.entries(m.ents || {})) applyEnt(id, e); { const v = G.me.veh || G.summon && G.summon.e; if (v) { v.holder = m.id; G.net && G.net.send({ t: 'take', id: v.id }); } } G.onPlayers(); break;
    case 'in': addOther(m); G.toast(`${m.name} is here!`); G.sfx('win'); G.onPlayers(); break;
    case 'out': { for (const e of G.ents.values()) if (e.holder === m.id) e.holder = 0; const o = G.others.get(m.id); if (o) { G.toast(`${o.name} left.`); dropOther(o); G.others.delete(m.id); G.onPlayers(); } break; }
    case 'u': for (const id in m.p) { const o = G.others.get(+id); if (o) { const s = m.p[id]; if (!o.has) { o.x = s[0]; o.z = s[1]; o.y = s[2]; o.h = s[3]; o.has = true; o.model.visible = true; } o.tx = s[0]; o.tz = s[1]; o.ty = s[2]; o.th = s[3]; o.anim = s[4]; o.v = s[5]; o.item = s[6]; o.speed = s[7] || 0; o.ride = s[8] || 0; o.seat = typeof s[9] === 'number' ? s[9] : 0; o.dest = destinationName(s[9]); } } break;
    case 'e': { const o = G.others.get(m.id); if (o) showEmote(o, m.k); break; }
    case 'fx': { const o = G.others.get(m.id); if (!o) break;
      if (m.k >= 20 && m.k <= 29) { sportFx(o, m.k, m.d); break; }
      if (m.k === 9 && o.has && Number.isInteger(m.d) && m.d >= 0) { friendAct(o, m.d); break; }
      if (m.k === 8 && o.has && (m.d === 0 || m.d === 1)) launchPlane(o, m.d === 1);
      else if (m.k === 40 && TRAILS[m.d]) G.toast(`${o.name} solved a treasure hunt and found the ${TRAILS[m.d].treasure.name}!`);
      else if (m.k === 1 && FISH[m.d]) G.toast(`${o.name} caught ${aOrAn(FISH[m.d])}!`); else if (m.k === 2 && FINDS[m.d]) G.toast(`${o.name} dug up ${aOrAn(FINDS[m.d])}!`); else if (m.k === 3) blow(o); else if (m.k === 7 && Number.isInteger(m.d) && ALL[m.d]) {
        const [name, icon, anim] = ALL[m.d].t;
        bubble(o, icon);
        if (o.vehModel && o.v) o.vehModel.userData.rideTrick = { name, start: G.t };
        else if (!o.v && anim) o.emote = { anim, until: G.t + 2.2 };
      } else if (m.k === 4 && BUGS[m.d]) G.toast(`${o.name} caught ${aOrAn(BUGS[m.d])}!`); else if (m.k === 5) { const b = m.d >= 100 ? WATERBIRDS[m.d - 100] : BIRDS[m.d]; if (b) G.toast(`${o.name} spotted ${aOrAn(b)}!`); } break; }
    case 'ent': applyEnt(m.id, m); break;
    case 'ball': { const e = G.ents.get(m.id); if (e) { e.x = m.x; e.z = m.z; e.vx = m.vx; e.vz = m.vz; e.bvy = m.vx || m.vz ? 3 : 0; e.mine = 0; e.back = 0; } break; }
    case 'deny': if (G.summon && G.summon.e.id === m.id) { G.summon.e.holder = -2; G.summon = null; G.toast('A friend took that Cybercab. Call another one.'); }
      if (G.me.veh && G.me.veh.id === m.id) { const e = G.me.veh; G.me.veh = null; detachVeh(G.me); e.holder = -2; G.toast('A friend got there first!'); } break;
    // A dropped connection is usually back within seconds (the server restarts after an update), so friends stay on screen while it reconnects.
    case 'closed': G.online = false; G.onPlayers(); G.toast('Reconnecting to the online world…'); break;
    case 'gone': G.online = false; for (const o of G.others.values()) dropOther(o); G.others.clear(); G.onPlayers(); G.toast(m.m || 'Lost the connection. You can keep exploring on your own.'); break;
  }
}
function applyEnt(id, s) { const e = G.ents.get(id); if (!e) return; if (typeof s.x === 'number') { e.x = s.x; e.z = s.z; if (typeof s.h === 'number') e.h = s.h; } if (typeof s.vx === 'number') { e.vx = s.vx; e.vz = s.vz; } if (s.holder !== undefined && G.me.veh !== e) e.holder = s.holder; e.idle = 0; }
function addOther(p) { const o = { id: p.id, name: p.name, look: p.look, model: makeKid(p.look), x: 0, z: 0, y: 0, h: 0, tx: 0, tz: 0, ty: 0, th: 0, anim: 0, v: 0, item: 0, speed: 0, has: false }; const tag = o.nameTag = textSprite(p.name, '#ffffff', '#3c3489'); tag.scale.multiplyScalar(.5); tag.position.y = 2.35; o.model.add(tag); o.model.visible = false; scene.add(o.model); G.others.set(p.id, o); if (p.s) onNet({ t: 'u', p: { [p.id]: p.s } }); }
function dropOther(o) {
  scene.remove(o.model);
  putAwayPlane(o);
  removeDrawing(o.nameTag);
  if (o.bub) removeDrawing(o.bub);
  const k = kites.get(o);
  if (k) { removeKite(k); kites.delete(o); }
}

// ---------- per-frame ----------
// ---------- riding along as a passenger (online) ----------
// One more friend fits in a Cybercab and four more in a car, the bus or the fire truck. Whoever got in first drives (or picks where the cab goes).
// A passenger does not hold the vehicle: they just say "I am riding in x, seat n" in their own state, and every screen seats them next to the driver.
const SEATS = { cab: [[.8, 0]], car: [[.8, 0], [0, -1.15], [.8, -1.15], [.4, -1.15]], bus: [[.7, -1.3], [-.7, -1.3], [.7, -2.7], [-.7, -2.7]], firetruck: [[.7, -1.2], [-.7, -1.2], [.7, -2.4], [-.7, -2.4]] };
const ridersOf = id => { const a = []; for (const o of G.others.values()) if (o.ride === id) a.push(o); return a; };
function seatAt(d, type, seat, out) { const q = SEATS[type][seat] || SEATS[type][0], c = Math.cos(d.h), sn = Math.sin(d.h); out.x = d.x + c * q[0] + sn * q[1]; out.z = d.z - sn * q[0] + c * q[1]; return out; }
function nearRide() { const me = G.me; let best = null, bd = 3.8; for (const o of G.others.values()) { if (!o.has || !o.v) continue; const ent = G.ents.get(o.v); if (!ent || !SEATS[ent.type]) continue; const d = hyp(o.x - me.x, o.z - me.z) - (VEH[ent.type].long ? 1.5 : 0); if (d < bd && ridersOf(ent.id).length < SEATS[ent.type].length) { bd = d; best = o; } } return best; }
function freeSeat(id, type) { const used = new Set(ridersOf(id).map(r => r.seat)); for (let i = 0; i < SEATS[type].length; i++) if (!used.has(i)) return i; return -1; }
function board(o) { const me = G.me, ent = G.ents.get(o.v); if (!ent) return; const seat = freeSeat(ent.id, ent.type); if (seat < 0) return G.toast('That one is full.'); if (me.hop) return; falcon(ent.id); me.sit = null; me.speed = 0; me.emote = null; stopFishing();
  const go = () => { me.ride = { o, id: ent.id, type: ent.type, seat }; G.sfx('pop'); G.toast(ent.type === 'cab' ? `You are riding with ${o.name}. They pick where the cab goes.` : `You are riding with ${o.name}. They are driving.`); };
  if ((o.speed || 0) < 1) { seatAt(o, ent.type, seat, _seat); startHop({ x: me.x, z: me.z, y: me.y, h: me.h }, { x: _seat.x, z: _seat.z, y: (o.y || 0) + VEH[ent.type].seat, h: o.h }, 0, 3, go); } else go(); }
function alight(why) { const me = G.me, r = me.ride; if (!r) return; falcon(r.id); me.ride = null; me.speed = 0; const a = { x: me.x, z: me.z, y: me.model.position.y, h: me.h };
  for (const side of [1, -1, 0]) { const d = VEH[r.type].long ? 2.6 : 2.1, x = r.o.x + Math.cos(r.o.h) * d * side, z = r.o.z - Math.sin(r.o.h) * d * side; if (!side || walkable(cell(x, z))) { me.x = x; me.z = z; break; } }
  if (why) G.toast(why); G.sfx('pop'); if (hyp(me.x - a.x, me.z - a.z) < 6) { const b = { x: me.x, z: me.z, y: landY(me.x, me.z), h: me.h }; me.x = a.x; me.z = a.z; startHop(a, b, 3, 0, null); } }
const _seat = {};
function rideAlong(dt) {
  const me = G.me, r = me.ride, now = G.online ? G.others.get(r.o.id) : null;
  if (now && now.v !== r.id && now.has) return alight(`${now.name} got out, so you hop out too.`);
  if (now && now.v === r.id) { r.o = now; r.lost = r.off = 0; }
  else {      // the driver's connection (or mine) dropped for a moment: stay in your seat while it comes back
    let back = null; if (G.online) for (const q of G.others.values()) if (q.v === r.id && q.has) back = q;      // they came back with a new number
    if (back) { r.o = back; r.lost = r.off = 0; }
    else if (!G.online) { r.lost = 0; if (!r.off) r.off = G.t; if (G.t - r.off > 60) return alight('The connection is lost, so you hop out.'); }
    else { r.off = 0; if (!r.lost) r.lost = G.t; if (G.t - r.lost > 8) return alight(`${r.o.name} got out, so you hop out too.`); }      // back online: give the driver a few seconds to come back too
  }
  const o = r.o;
  for (const q of ridersOf(r.id)) if (q.seat === r.seat && q.id < me.id) { r.seat = freeSeat(r.id, r.type); if (r.seat < 0) return alight('That one is full.'); }      // two friends picked the same seat
  const px = me.x, pz = me.z; seatMe(); me.vy = 0; me.anim = 3; me.dive = false; me.depth = 0;
  if (hyp(me.x - px, me.z - pz) > 120) { G.forceWorld = true; W.tuftAt = [1e9, 1e9]; G.cam.yaw = me.h + Math.PI; }      // the cab skipped ahead on a far trip
  G.input.jump = false; G.jumpLabel = 'Jump'; const ic = r.type === 'cab'; if (ic !== !!G.inCab) { G.inCab = ic; G.onCab && G.onCab(ic); }
  poseKid(me.model, 3, G.t, 0); poseMotorSeat(me.model, r.type); ripple.visible = false;
}
// Seat the passenger where the car is drawn this frame. It runs again after the driver moves, so the passenger never trails behind the car.
function seatMe() { const me = G.me, r = me.ride, o = r.o; seatAt(o, r.type, r.seat, _seat); me.x = _seat.x; me.z = _seat.z; me.h = o.h; me.y = o.y; me.speed = o.speed; me.model.position.set(me.x, me.y + VEH[r.type].seat, me.z); me.model.rotation.y = me.h; }
export function cabRide() { const r = G.me.ride; return r ? { name: r.o.name, dest: r.o.dest || '' } : null; }

// ---------- calling a Cybercab to where you are ----------
export function summonCab() {
  const me = G.me; if (G.in) return G.toast('Go outside first, then call a Cybercab.'); if (me.veh || me.ride) return G.toast('You already have a ride.'); if (G.summon) return G.toast('Your Cybercab is on its way.');
  let best = null, bd = 1e9; for (const e of G.ents.values()) if (e.type === 'cab' && !e.holder) { const d = hyp(e.x - me.x, e.z - me.z); if (d < bd) { bd = d; best = e; } }
  if (!best) return G.toast('All the Cybercabs are busy. Try again in a minute.'); if (bd < 14) return G.toast('There is a Cybercab right next to you!');
  const r = route(W.M, best.x, best.z, me.x, me.z); if (!r || r.L < 1 || r.miss > 220) return G.toast('A Cybercab cannot reach you here. Walk closer to a street and call again.');
  const s = { e: best, p: r.p, acc: r.acc, L: r.L, d: 0, v: 0, i: 0, on: false }; let bl = r.L, bm = 1e9;       // stop at the spot on the street closest to you, not at the next corner
  for (let d = Math.max(0, r.L - 300); d <= r.L; d += 2) { s.i = along(s, d, _o); const m = hyp(_o.x - me.x, _o.z - me.z); if (m < bm) { bm = m; bl = d; } } s.L = Math.max(1, bl); s.i = 0; s.far = bm; freeEnd(s, best);
  // a cab from far away joins its route 160 m before the end, so the wait is short
  s.d = Math.max(0, s.L - 160); s.v = s.d > 0 ? 12 : 0; G.summon = s; best.holder = me.id || -1; G.net && G.net.send({ t: 'take', id: best.id });
  G.sfx('blip'); bubble(me, '🚕'); G.toast('A Cybercab is on its way to the street nearest you!'); return true;
}
function updateSummon(dt) {
  const s = G.summon; if (!s) return; const e = s.e, left = s.L - s.d; s.v += clamp(Math.min(15, Math.sqrt(6 * Math.max(0, left - 1)) + 1.2) - s.v, -11 * dt, 4 * dt); s.d = Math.min(s.L, s.d + s.v * dt); s.i = along(s, s.d, _o);
  const off = left < 20 ? 2.5 : 1.5, tx = _o.x - _o.dz * off, tz = _o.z + _o.dx * off, k = s.on ? Math.min(1, dt * 5) : 1; s.on = true; e.x += (tx - e.x) * k; e.z += (tz - e.z) * k; e.h += angDiff(Math.atan2(_o.dx, _o.dz), e.h) * (k === 1 ? 1 : Math.min(1, dt * 4));
  if (e.model) { e.model.visible = true; e.model.position.set(e.x, .2, e.z); e.model.rotation.set(0, e.h, 0); }
  if (left < .2) { G.summon = null; e.holder = 0; settle(e); G.net && G.net.send({ t: 'drop', id: e.id, x: e.x, z: e.z, h: e.h }); G.sfx('win'); bubble(G.me, '🚕'); G.toast(s.far > 30 ? `Your Cybercab is waiting on the street, about ${howFar(s.far)} away.` : 'Your Cybercab is here! Walk up to it and hop in.'); }
}

// ---------- swimming and diving ----------
const wcell = (x, z) => { const c = cell(x, z); return c === 5 && !W.deck(x, z) ? 2 : c; };          // beside the planks of a pier is water
// Getting in and out of the water is an action with a start and an end, not a line on the map.
// In: a jump from the bank or the dock, an arc, a splash, a short dip. Out: a push up onto the land.
const LEAP = .8, CLIMB = 1.1, DUNK = .8;
const dunk = me => { const k = (G.t - (me.dunkAt ?? -9)) / DUNK; return k > 0 && k < 1 ? .95 * Math.sin(Math.PI * Math.sqrt(k)) : 0; };
function waterMoves(me, mag) {
  if (me.veh || me.sit || G.in) { me.wet = false; me.leap = me.climb = null; return; }
  if (me.leap || me.climb || me.up) return;
  const c0 = wcell(me.x, me.z), fx = Math.sin(me.h), fz = Math.cos(me.h);
  if (me.wet && c0 !== 2) me.wet = false;                                   // carried out of the water some other way
  if (!me.wet) {
    if (c0 === 2 && W.open(me.x, me.z, .8)) { me.wet = true; return; }      // already out in the water: got off a kayak, or came here by map
    if (mag < .3 || me.y > (c0 === 5 ? .72 : .3)) return;
    const look = c0 === 5 ? .55 : 1;
    if (!W.open(me.x + fx * look, me.z + fz * look)) { if (c0 === 2 && W.open(me.x, me.z, .3)) me.wet = true; return; }
    for (const d of [3, 2.5, 2]) if (W.open(me.x + fx * d, me.z + fz * d, 1.1)) { me.leap = { t: G.t, x: me.x, z: me.z, y: me.y, dx: fx * d, dz: fz * d, h: me.h }; G.sfx('jump'); return; }
    if (c0 === 2 && W.open(me.x, me.z, .3)) me.wet = true;                  // a narrow creek: step in
  } else if (mag > .3 && !me.dive && me.depth < .2 && !W.open(me.x + fx * .9, me.z + fz * .9)) {
    for (const d of [1, 1.5, 2, 2.5, 3, 3.5]) { const x = me.x + fx * d, z = me.z + fz * d, c = wcell(x, z); if (c === 1) break;
      if (walkable(c) && !W.open(x, z)) { const e = walkable(wcell(x + fx * .6, z + fz * .6)) ? .6 : 0, tx = x + fx * e, tz = z + fz * e, tc = wcell(tx, tz);
        me.climb = { t: G.t, x: me.x, z: me.z, y: me.y, dx: tx - me.x, dz: tz - me.z, to: tc === 5 ? .67 : tc === 3 ? .2 : LAWN, h: me.h }; splashAt(me.x, me.z, .6); return; } }
  }
}
// While a jump or a climb runs, it carries the player along its own path. Returns the height, or null.
function waterPath(me) {
  const L = me.leap, Cl = me.climb, ease = k => k * k * (3 - 2 * k);
  if (L) { const k = Math.min(1, (G.t - L.t) / LEAP), run = k < .25 ? 0 : (k - .25) / .75;             // a crouch on the spot, then the arc
    me.x = L.x + L.dx * run; me.z = L.z + L.dz * run; me.h = L.h; me.speed = 0;
    if (k >= 1) { me.leap = null; me.wet = true; me.dunkAt = G.t; splashAt(me.x, me.z, 1.3); return .05; }
    return L.y + (.05 - L.y) * run * run + 4 * 1.25 * run * (1 - run); }
  if (Cl) { const k = Math.min(1, (G.t - Cl.t) / CLIMB), go = ease(Math.max(0, Math.min(1, (k - .46) / .46)));          // the body stays at the edge for the pull, then goes over it
    me.x = Cl.x + Cl.dx * go; me.z = Cl.z + Cl.dz * go; me.h = Cl.h; me.speed = 0;
    if (k >= 1) { me.climb = null; me.wet = false; return Cl.to; }
    return Cl.y + (Cl.to - Cl.y) * go; }
  return null;
}
// The soft shade stays on the ground or on the water while the body jumps, and it is the dark shape of the body under a swimmer.
function groundShade(m, x, z, y, anim, speed, riding) {
  const s = m.userData.shade; if (!s) return; let py = .03, sx = .44, sz = .44, pz = 0;
  if (!riding) { const c = wcell(x, z), water = c === 2 && W.open(x, z), gy = water ? .15 : Math.max(c === 3 ? .2 : c === 5 ? .67 : LAWN, G.in ? -1 : shapeFloor(x, z, y, .05));
    if (anim === 2 || anim === 18) { const w = Math.max(0, Math.min(1, (speed / 4 - .06) / .22)); py = .18 - y; sx = .4; sz = .4 + .45 * w; pz = .7 * w; }
    else if (anim === 41 || anim === 42 || anim === 43 || water || y > gy + .08) { const lift = Math.max(0, y - gy); py = gy + .03 - y; sx = sz = .44 * Math.max(.55, 1 - lift * .3); } }
  s.position.set(0, py, pz); s.scale.set(sx, 1, sz);
}
// Splashes: drops that fly up and fall, and rings that widen on the water. A wake follows a swimmer. All of it stays on open water.
const drops = [], rings = [], crowns = []; let dropMesh = null, crownMesh = null, wakeAt = 0;
function splashAt(x, z, size) {
  if (!dropMesh) return;
  if (size >= 1 && W.open(x, z, .6)) crowns.push({ x, z, t: G.t, s: size });
  if (W.open(x, z, 1.2)) for (const r of [.25, .7]) rings.push({ x, z, t: G.t - (r > .5 ? .12 : 0), r0: r * size, r1: (1.1 + r) * size, life: .9 });
  for (let i = 0; i < 12 * size && drops.length < 60; i++) { const a = i * 2.4, v = .7 + (i * 7 % 5) * .28; drops.push({ x, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 2.6 + (i * 3 % 4) * .7, t: G.t }); }
}
const _dm = new THREE.Object3D();
function updateSplashes(me, swimming) {
  if (!dropMesh) return;
  if (swimming && me.depth < .3 && me.speed > .8 && G.t > wakeAt && W.open(me.x, me.z, 1.4)) { wakeAt = G.t + .62; rings.push({ x: me.x + Math.sin(me.h) * .2, z: me.z + Math.cos(me.h) * .2, t: G.t, r0: .45, r1: 1.2, life: .8 }); }
  if (swimming && me.depth < .3 && me.speed > .8 && G.t > (me.kickAt || 0) && drops.length < 50) { me.kickAt = G.t + .16; const bx = me.x - Math.sin(me.h) * .15, bz = me.z - Math.cos(me.h) * .15, s = (G.t * 9 | 0) % 2 ? 1 : -1;          // the kick throws up a few drops behind the swimmer
    drops.push({ x: bx + Math.cos(me.h) * .13 * s, z: bz - Math.sin(me.h) * .13 * s, vx: -Math.sin(me.h) * .5 + s * .2, vz: -Math.cos(me.h) * .5, vy: 1.5 + (s > 0 ? .4 : 0), t: G.t }); }
  for (const o of G.others.values()) if (o.has) { const a = o.anim || 0; if (o.wasAnim === 40 && a !== 40) splashAt(o.x, o.z, 1); o.wasAnim = a; }
  let n = 0;
  for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i], k = G.t - d.t, y = .16 + d.vy * k - 6.5 * k * k; if (y < .1) { drops.splice(i, 1); continue; }
    _dm.position.set(d.x + d.vx * k, y, d.z + d.vz * k); _dm.scale.setScalar(.09 * (1 - k * .5)); _dm.rotation.set(0, 0, 0); _dm.updateMatrix(); dropMesh.setMatrixAt(n++, _dm.matrix); }
  for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i], k = (G.t - r.t) / r.life; if (k >= 1) { rings.splice(i, 1); continue; } if (k < 0) continue;
    const R = r.r0 + (r.r1 - r.r0) * Math.sqrt(k), wdt = .075 * (1 - k) + .015;
    for (let j = 0; j < 20 && n < 236; j++) { const a = j / 20 * 6.2832; _dm.position.set(r.x + Math.cos(a) * R, .175, r.z + Math.sin(a) * R); _dm.rotation.set(0, -a, 0); _dm.scale.set(wdt, .012, R * .19); _dm.updateMatrix(); dropMesh.setMatrixAt(n++, _dm.matrix); } }
  // the big splash: a white patch of foam on the water and a crown of flat water tongues that rise, lean out and fall
  let m = 0;
  for (let i = crowns.length - 1; i >= 0; i--) { const c = crowns[i], k = (G.t - c.t) / .62; if (k >= 1) { crowns.splice(i, 1); continue; }
    const up = Math.sin(Math.PI * Math.min(1, k * 1.08)), R = c.s * (.28 + .6 * k), F = c.s * .95 * Math.sin(Math.PI * Math.pow(k, .55));
    if (n < 240) { _dm.position.set(c.x, .172, c.z); _dm.rotation.set(0, 0, 0); _dm.scale.set(F, .012, F); _dm.updateMatrix(); dropMesh.setMatrixAt(n++, _dm.matrix); }
    for (let j = 0; j < 9 && m < 36; j++) { const a = j / 9 * 6.2832 + c.x, tall = j % 2 ? 1 : .62; _dm.position.set(c.x + Math.cos(a) * R, .16, c.z + Math.sin(a) * R); _dm.rotation.set(0, -a, -(.3 + .6 * k)); _dm.scale.set(.1 * c.s, Math.max(.01, 1.25 * c.s * up * tall), .3 * c.s * (1 - .45 * k)); _dm.updateMatrix(); crownMesh.setMatrixAt(m++, _dm.matrix); } }
  crownMesh.count = m; crownMesh.visible = m > 0; crownMesh.instanceMatrix.needsUpdate = true;
  dropMesh.count = n; dropMesh.visible = n > 0; dropMesh.instanceMatrix.needsUpdate = true;
}
const GEAR_HINT = 'To dive under you need diving gear: look for the red bag at the end of the fishing dock in Brushy Creek Lake Park.';
let ripple = null, diveBag = null;
function takeGear() { const me = G.me; G.gear = true; progress.saveGear(); G.sfx('win'); bubble(me, '🤿'); me.emote = { anim: 7, until: G.t + 1.5 }; G.toast('You found the diving gear: a mask, a snorkel and flippers! Swim out into the lake and tap Dive.'); }
function toggleDive() {
  const me = G.me; if (me.dive) { me.dive = false; G.sfx('plop'); return; }
  if (!G.gear) { bubble(me, '🤿'); return G.toast(GEAR_HINT); }
  if (zoneAt(me.x, me.z) === 'pool') return G.toast('The pool is too shallow for diving. Try the lake.');
  for (let a = 0; a < 6.2; a += .785) if (cell(me.x + Math.sin(a) * 5, me.z + Math.cos(a) * 5) !== 2) return G.toast('It is too shallow to dive here. Swim out to deeper water.');
  me.dive = true; G.sfx('plop'); bubble(me, '🤿'); if (!G.dived) { G.dived = 1; G.toast('Down you go! Tap the big button for things to do. Tap Surface to come back up.'); }
}
function canGo(x, z) {
  if (G.in) return roomFree(x, z);
  if (x < B[0] + 4 || x > B[2] - 4 || z < B[1] + 4 || z > B[3] - 4) return false;
  const c = cell(x, z), v = G.me.veh; if (v) return VEH[v.type].water ? c === 2 : c !== 1 && c !== 2; if (G.me.dive) return c === 2; return c !== 1;
}
// ---------- bumping into things ----------
// Everything solid is treated as one or more circles on the ground: tree trunks, lamp posts, parked cars, traffic, friends…
const _cs = [];
// ---------- standing on things, and climbing them ----------
// Things that do not move have a shape and a height (solids.js). A kid on foot stands on a thing that is at the feet or below,
// walks up a small step, is kept out of a higher thing, and climbs onto it after a short push against it.
const _ss = [], _po = {}, _ts = {}, HOP = .5, MANTLE = 1.05;
// The highest top that feet at height y can stand on at this point, or -1. It reads the lists of the chunks, so it works for friends too.
function shapeFloor(x, z, y, step) {
  const CH = W.CH, cx = Math.floor(x / CH), cz = Math.floor(z / CH), ux = x - cx * CH, uz = z - cz * CH; let f = -1;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (a < 0 && ux > 4 || a > 0 && ux < CH - 4 || b < 0 && uz > 4 || b > 0 && uz < CH - 4) continue; const l = W.solids.get((cx + a) + ',' + (cz + b)); if (l) f = Math.max(f, S.floorAt(l, x, z, y, step)); }
  return f;
}
// How high the edge in front of a kid is above the feet. A friend's climb uses it for the hands.
function riseAhead(o) { for (const d of [.5, .75, 1]) { const f = shapeFloor(o.x + Math.sin(o.h) * d, o.z + Math.cos(o.h) * d, o.y + S.REACH, 0); if (f - o.y > S.STEP) return f - o.y; } return .8; }
// Keep the body out of each thing that is higher than the feet. me.lean is the thing that the kid pushes against, if a kid can stand on it.
function bumpShapes(me, fx, fz) {
  const grounded = (me.lift ?? 0) < .03, step = grounded ? S.STEP : .05; let hard = 0;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < _ss.length; i += S.N) { if (!S.pushOut(_ss, i, me.x, me.z, .33, me.y, step, _po)) continue;
    const push = Math.min(_po.d, .6), into = -(fx * _po.nx + fz * _po.nz);
    if (canGo(me.x + _po.nx * push, me.z + _po.nz * push)) { me.x += _po.nx * push; me.z += _po.nz * push; }
    if (!pass && into > .25) { hard = Math.max(hard, me.speed * into); if (into > .55 && grounded && S.standable(_ss, i) && (!me.lean || into > me.lean.into)) me.lean = { i, nx: _po.nx, nz: _po.nz, into }; } }
  return hard;
}
// Start the way up onto the thing that the kid pushes against: a hop onto a low thing, a climb with the hands onto a high one.
function startUp(me) {
  const L = me.lean, i = L.i;
  for (const inset of [.62, .48]) { S.topSpot(_ss, i, me.x, me.z, L.nx, L.nz, _ts, inset); const rise = _ts.y - me.y; if (!(rise > S.STEP && rise <= S.REACH)) return;
    let free = canGo(_ts.x, _ts.z) && !W.wall(_ts.x, _ts.z, .5, _wall).hit; for (let j = 0; free && j < _ss.length; j += S.N) if (j !== i && S.pushOut(_ss, j, _ts.x, _ts.z, .2, _ts.y, S.STEP, _po)) free = false;      // something stands on it
    if (!free) continue;
    me.up = { t: G.t, x: me.x, z: me.z, y: me.y, dx: _ts.x - me.x, dz: _ts.z - me.z, to: _ts.y, h: Math.atan2(-L.nx, -L.nz), anim: rise > .62 ? 43 : 42 }; me.model.userData.rise = rise; me.vy = 0; if (me.up.anim === 42) G.sfx('jump'); return; }
}
// While the way up runs, it carries the player along its own path. Returns the height, or null.
function upPath(me) {
  const U = me.up; if (!U) return null; const sm = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }, k = Math.min(1, (G.t - U.t) / (U.anim === 43 ? MANTLE : HOP)), rise = U.to - U.y; let go, y;
  if (U.anim === 43) { go = sm((k - .5) / .42); y = U.y + rise * sm((k - .18) / .42); }                       // hands on the edge, the body goes up, then over the edge
  else { const q = Math.max(0, (k - .2) / .8); go = sm(q / .85); y = U.y + rise * sm(q / .6) + .14 * Math.sin(Math.PI * Math.min(1, q / .9)); }      // bend the knees, then one hop up
  me.x = U.x + U.dx * go; me.z = U.z + U.dz * go; me.h = U.h; me.speed = 0;
  if (k >= 1) { me.up = null; return U.to; }
  return y;
}
function vehCircles(type, x, z, h) {
  if (VEH[type].long) { const sx = Math.sin(h), sz = Math.cos(h); for (const k of XL) _cs.push(x + sx * k, z + sz * k, 1.25); }
  else if (VEH[type].big) { const sx = Math.sin(h) * 1.35, sz = Math.cos(h) * 1.35; _cs.push(x - sx, z - sz, 1, x, z, 1, x + sx, z + sz, 1); }
  else if (type === 'trolley') _cs.push(x + Math.sin(h), z + Math.cos(h), .45); else _cs.push(x, z, type === 'cart' ? .85 : type === 'kayak' ? .6 : .38);
}
function gather(x, z, R) {
  _cs.length = 0; _ss.length = 0; const me = G.me, CH = W.CH, shapes = !me.veh && !G.in;      // a kid on foot meets the real shapes; wheels meet circles
  for (let cz = Math.floor((z - R) / CH); cz <= Math.floor((z + R) / CH); cz++) for (let cx = Math.floor((x - R) / CH); cx <= Math.floor((x + R) / CH); cx++) { const a = W.solids.get(cx + ',' + cz); if (a) for (let i = 0; i < a.length; i += S.N) if (Math.abs(a[i] - x) < R && Math.abs(a[i + 1] - z) < R) { if (shapes) for (let j = 0; j < S.N; j++) _ss.push(a[i + j]); else S.circles(a, i, _cs); } }
  for (const e of nearEnts) if (!e.holder && e !== me.veh && Math.abs(e.x - x) < R + 3 && Math.abs(e.z - z) < R + 3) vehCircles(e.type, e.x, e.z, e.h);
  for (const c of cars) if (c.r && Math.abs(c.x - x) < R + 3 && Math.abs(c.z - z) < R + 3) vehCircles('car', c.x, c.z, c.h);
  for (const o of G.others.values()) if (o.has && !o.ride && Math.abs(o.x - x) < R + 3 && Math.abs(o.z - z) < R + 3) { const ent = o.v ? G.ents.get(o.v) : null; if (ent) vehCircles(ent.type, o.x, o.z, o.h); else _cs.push(o.x, o.z, .33); }
  for (const w of walkers) if (w.on) { _cs.push(w.x, w.z, .36); if (w.dog) _cs.push(w.dog.position.x, w.dog.position.z, .3); }
}
function fits(x, z, h) { const fx = Math.sin(h), fz = Math.cos(h), lg = G.me.veh && VEH[G.me.veh.type].long; for (const k of lg ? [-4.1, -2, 0, 2, 4, 5.7] : [-1.7, 0, 1.7]) for (const s of lg ? [-1.1, 1.1] : [-.8, .8]) if (!canGo(x + fx * k + fz * s, z + fz * k - fx * s)) return false; return true; }
function thud(v) { const me = G.me; if (G.t < (me.thudT || 0)) return; me.thudT = G.t + .45; G.sfx('bump', Math.min(1, v / 12)); }
const ONE = [0], LONG = [-1.35, 0, 1.35], XL = [-3.2, -1.6, 0, 1.6, 3.2, 4.8];
function bump() {
  const me = G.me, type = me.veh ? me.veh.type : '', big = !!type && VEH[type].big, lg = big && VEH[type].long, offs = lg ? XL : big ? LONG : ONE, r = lg ? 1.25 : big ? 1 : type === 'cart' ? .85 : type ? .42 : .33;
  gather(me.x, me.z, 7); me.lean = null; const fx = Math.sin(me.h), fz = Math.cos(me.h); let hard = 0;
  for (let pass = 0; pass < 2; pass++) for (const k of offs) { const cx = me.x + fx * k, cz = me.z + fz * k;
    for (let i = 0; i < _cs.length; i += 3) { const dx = cx - _cs[i], dz = cz - _cs[i + 1], rr = r + _cs[i + 2], d2 = dx * dx + dz * dz; if (d2 >= rr * rr) continue;
      if (!type && me.y > .9 && _cs[i + 2] < .3) continue;                     // you can jump over small things
      const d = Math.sqrt(d2) || .001, nx = dx / d, nz = dz / d, push = Math.min(rr - d, .6), into = (me.reversing ? 1 : -1) * (fx * nx + fz * nz);
      if (canGo(me.x + nx * push, me.z + nz * push)) { me.x += nx * push; me.z += nz * push; }
      if (into > .25 && !pass) { hard = Math.max(hard, me.speed * into); me.speed *= 1 - Math.min(1, into) * (type ? .55 : .3); } } }
  if (!type && !G.in && !me.up) hard = Math.max(hard, bumpShapes(me, fx, fz));
  if (hard > 4) thud(hard);
  if (!type && !G.in) { W.wall(me.x, me.z, .62, _wall); if (_wall.hit && canGo(_wall.x, _wall.z)) { me.x = _wall.x; me.z = _wall.z; } }      // the full body stays out of walls and window sills
}
const _wall = {};
function share(dt) { const me = G.me; sendAcc += dt; if (G.net && G.online && sendAcc > .1) { sendAcc = 0; const r = v => Math.round(v * 100) / 100; G.net.send({ t: 's', s: [r(me.x), r(me.z), r(me.y), r(me.h), me.anim, me.veh ? me.veh.id : 0, me.item, r(me.speed), me.ride ? me.ride.id : 0, me.ride ? me.ride.seat : me.auto ? destinationCode(me.auto.name) : 0] }); } }
function updateMe(dt) {
  const me = G.me, inp = G.input; let mag = Math.min(1, hyp(inp.x, inp.y));
  if (me.board) { boardStep(me, dt, inp); inp.jump = false; return; }
  if (me.hop) { hopStep(me, dt, inp); inp.jump = false; return; }
  if (me.slide || me.ride) me.runTime = 0;
  if (me.enter) {                                             // go into a building: walk to the door, the door slides open, walk in
    const q = me.enter, d = doorAt(q.e); q.t += dt; const a = clamp(q.t / .5, 0, 1), b = clamp((q.t - .55) / .45, 0, 1), fx = d.x + d.nx * 1.3, fz = d.z + d.nz * 1.3, tx = d.x - d.nx * .5, tz = d.z - d.nz * .5;
    if (G.in) { me.enter = null; doorOpen(null); return; }
    const px = me.x, pz = me.z; me.x = q.x0 + (fx - q.x0) * a + (tx - fx) * b; me.z = q.z0 + (fz - q.z0) * a + (tz - fz) * b; const mv = hyp(me.x - px, me.z - pz);
    if (mv > .001) me.h += angDiff(Math.atan2(me.x - px, me.z - pz), me.h) * Math.min(1, dt * 12); me.speed = mv / Math.max(dt, .001); me.anim = 0; me.vy = 0; inp.jump = false;
    doorOpen(q.e, clamp((q.t - .2) / .4, 0, 1)); if (q.t > .8 && !q.go) { q.go = true; enterRoom(q.e); } if (q.t > 2) { me.enter = null; doorOpen(null); }
    me.model.position.set(me.x, me.y, me.z); me.model.rotation.y = me.h; poseKid(me.model, 0, G.t, Math.min(me.speed, 3.2)); groundShade(me.model, me.x, me.z, me.y, 0, me.speed, false); share(dt); return;
  }
  if (me.act) {                                               // an activity in a room: walk to the thing, then the hands do it (indoor.js)
    me.y = .02; me.speed = actMe(dt); me.anim = 0; me.vy = 0; inp.jump = false;
    me.model.position.set(me.x, me.y, me.z); me.model.rotation.y = me.h; poseKid(me.model, 0, G.t, me.speed); poseAct(me); groundShade(me.model, me.x, me.z, me.y, 0, me.speed, false); share(dt); return;
  }
  if (me.slide) {                                             // climb the ladder, then whoosh down
    if (me.emote?.toy) me.emote = null;
    // a zipline (s.top, s.long) climbs higher and rides longer, hanging below the cable
    const q = me.slide, s = q.s, top = s.top || 1.95, long = s.long || 1.1; q.t += dt; const up = Math.min(1, q.t / .7), dn = clamp((q.t - .9) / long, 0, 1);
    if (q.t < .9) { me.x = s.x + (s.ax - s.x) * up; me.z = s.z + (s.az - s.z) * up; me.y = (s.top ? 1.5 : 1.95) * up; me.anim = 0; } else { me.x = s.ax + (s.bx - s.ax) * dn; me.z = s.az + (s.bz - s.az) * dn; me.y = s.top ? .75 - .55 * dn : 1.95 - 1.75 * dn; me.anim = 3; }
    me.h = Math.atan2(s.bx - s.ax, s.bz - s.az); me.speed = q.t < .9 ? 3 : 0; me.vy = 0; inp.jump = false;
    if (q.t > .95 + long) { me.slide = null; if (me.model.userData.zipSeat) me.model.userData.zipSeat.visible = false; me.model.rotation.x = 0; if (s.top) { me.y = 0; G.toast('Zoom! What a ride!'); note('Zipline Ride'); } else { G.toast('Wheee!'); note('Slide Ride'); } G.sfx('win'); }
    me.model.position.set(me.x, me.y, me.z); me.model.rotation.y = me.h; poseKid(me.model, me.anim, G.t, me.speed); if (me.worn) poseWorn(me);
    // The zipline: the kid sits on a round seat that hangs on a rope from the cable, with two hands on the rope.
    if (s.top) { let z = me.model.userData.zipSeat; if (!z) { z = me.model.userData.zipSeat = new THREE.Group();
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 2.05, 6), new THREE.MeshBasicMaterial({ color: 0x6b5a48 })); rope.position.set(0, 1.33, .2);
        const seat = new THREE.Mesh(new THREE.CylinderGeometry(.27, .27, .07, 14), new THREE.MeshBasicMaterial({ color: 0xe9483f })); seat.position.set(0, .3, .1);
        const car = new THREE.Mesh(new THREE.BoxGeometry(.12, .16, .34), new THREE.MeshBasicMaterial({ color: 0x3f4650 })); car.position.set(0, 2.38, .2); z.add(rope, seat, car); me.model.add(z); }
      z.visible = q.t >= .9 && !!me.slide;
      if (z.visible) { const u = me.model.userData, sway = Math.sin(q.t * 4.5) * .1 * (1 - dn * .6); me.model.rotation.x = sway; for (const sd of [0, 1]) { u.arms[sd].rotation.x = -1.35; u.arms[sd].rotation.z = (sd ? 1 : -1) * .28; } } else me.model.rotation.x = 0; }
    share(dt); return;
  }
  if (me.ride) { rideAlong(dt); share(dt); return; }
  if (me.sit) { if (mag > .45 || inp.jump) { me.sit = null; } else mag = 0; }
  if (me.fish && mag > .3) stopFishing();
  if (me.busy > 0) { me.busy -= dt; mag = 0; if (me.busy <= 0 && me.digging) digDone(); if (me.busy <= 0 && me.then) { const f = me.then; me.then = null; f(); } }
  if (me.up) { mag = 0; me.speed = 0; }                      // on the way up onto a thing
  const spec = me.veh ? VEH[me.veh.type] : null, c0 = wcell(me.x, me.z);
  waterMoves(me, mag);
  let swimming = !me.veh && c0 === 2 && !!me.wet;
  me.runTime = runTime(me, inp, G.in, swimming, dt);
  if (me.runTime === RUN_DELAY) mag *= runBoost(inp);  // use the usual acceleration and braking
  if (!swimming || !me.dive) me.sunfish = false;
  if (!swimming) { me.dive = false; me.depth = 0; } else me.depth += ((me.dive ? 2.75 : 0) - me.depth) * Math.min(1, dt * 1.7);      // how far under the water you are
  { const ic = !!(spec && spec.auto); if (ic !== !!G.inCab) { G.inCab = ic; if (!ic) me.auto = null; G.onCab && G.onCab(ic); } if (ic) { mag = 0; me.speed = 0; if (me.auto) autoStep(dt); } }
  const top = spec ? spec.speed * (!spec.water && G.t < (me.boost || 0) ? 1.3 : 1) : swimming ? (me.dive ? 3.4 : SWIM) : FOOT;
  const h0 = me.h, x0 = me.x, z0 = me.z;
  if (me.veh && isDriver(me.veh.type)) {
    drive(me, me.busy > 0 ? { x: 0, y: 0 } : inp, top, spec.turn, dt);
  } else {
    me.reversing = false;
    me.speed += (mag * top - me.speed) * Math.min(1, dt * (spec ? 3 : 8));
    if (mag > .05) { const yaw = G.cam.yaw, mx = -Math.sin(yaw) * inp.y + Math.cos(yaw) * inp.x, mz = -Math.cos(yaw) * inp.y - Math.sin(yaw) * inp.x, dh = angDiff(Math.atan2(mx, mz), me.h), rate = spec ? spec.turn * (.35 + .65 * Math.min(1, me.speed / 4)) : 12; me.h += clamp(dh, -rate * dt, rate * dt); }
  }
  const distance = me.speed * dt * (me.reversing ? -1 : 1);
  const sx = Math.sin(me.h) * distance, sz = Math.cos(me.h) * distance, pad = .45;
  if (spec && spec.big) {                                     // a car is long: its nose and tail must fit too
    const free = !fits(me.x, me.z, h0), v0 = me.speed;
    if (fits(me.x + sx, me.z, me.h) || free && canGo(me.x + sx, me.z)) me.x += sx; else me.speed *= .5;
    if (fits(me.x, me.z + sz, me.h) || free && canGo(me.x, me.z + sz)) me.z += sz; else me.speed *= .5;
    if (!free && !fits(me.x, me.z, me.h)) me.h = h0;          // do not swing the nose into a wall
    if (v0 > 5 && me.speed < v0 * .6) thud(v0);
  } else {
    // Keep collision probes close together even on a slow frame at 2×.
    const steps = !spec && me.speed > FOOT ? Math.max(1, Math.ceil(me.speed * dt / pad)) : 1;
    for (let i = 0; i < steps; i++) {
      if (canGo(me.x + sx / steps + Math.sign(sx) * pad, me.z)) me.x += sx / steps; else me.speed *= .6;
      if (canGo(me.x, me.z + sz / steps + Math.sign(sz) * pad)) me.z += sz / steps; else me.speed *= .6;
      if (i + 1 < steps) bump();
    }
  }
  me.lean = null; if (!me.sit && !(spec && spec.auto)) bump();
  if (!spec && !swimming && !G.in && dt > 0) me.speed = Math.min(me.speed, hyp(me.x - x0, me.z - z0) / dt + .3);      // a kid that a thing holds back does not walk on the spot
  if (me.lean && mag > .5 && !spec && !swimming && !me.up && !me.sit && !me.leap && !me.climb && !(me.busy > 0)) { me.leanT = (me.leanT || 0) + dt; if (me.leanT > .18) { me.leanT = 0; startUp(me); } } else me.leanT = 0;
  if (me.runTime && hyp(me.x - x0, me.z - z0) < 3 * dt) me.runTime = 0;
  if (me.veh) { me.veh.x = me.x; me.veh.z = me.z; me.veh.h = me.h; }
  const moved = waterPath(me) ?? upPath(me); if (!swimming && !me.veh && !me.leap && me.wet && wcell(me.x, me.z) === 2) swimming = true;      // the jump ended in the water during this frame
  const c = wcell(me.x, me.z), ground = me.sit ? (me.sit.k === 'swing' ? .75 : .3) : me.veh ? (spec.water ? .08 : c === 3 ? .2 : c === 5 ? .67 : .03) : swimming ? .05 - me.depth - dunk(me) : G.in ? .02 : Math.max(c === 3 ? .2 : c === 5 ? .67 : LAWN, S.floorAt(_ss, me.x, me.z, me.y, (me.lift ?? 0) < .03 ? S.STEP : .05));      // on foot: the ground, or the top of the thing below the feet
  if (inp.jump && me.veh && !spec.auto && me.y <= ground + .05) { const q = thingFor(me.veh.type === 'firetruck' ? 'horn' : me.veh.type); if (spec.long) G.sfx('horn', .5); if (q) { doThing(q, true); if (me.veh.type === 'board' || me.veh.type === 'scooter') me.vy = 4.6; } }
  if (inp.jump && swimming) toggleDive();                    // in the water the Jump button dives and comes back up
  if (inp.jump && !me.veh && !swimming && !me.sit && !me.leap && !me.climb && !me.up && me.y <= ground + .02) { me.vy = 6.8; G.sfx('jump'); } inp.jump = false;
  if (me.veh && !spec.auto) {
    const kind = me.veh.type === 'firetruck' ? 'horn' : me.veh.type;
    G.jumpLabel = rideLabel(kind, (thingIx[kind] || 0) % THINGS[kind].list.length);
  } else G.jumpLabel = swimming ? (me.dive ? 'Surface' : 'Dive') : 'Jump';
  me.vy -= 19 * dt; me.y += me.vy * dt; if (me.y <= ground) { me.y += (ground - me.y) * Math.min(1, dt * 14); if (me.y < ground - .6) me.y = ground - .6; me.vy = Math.max(0, me.vy); }
  if (moved !== null) { me.y = moved; me.vy = 0; }
  me.lift = me.y - ground;
  if (me.emote?.toy && (me.veh || me.sit || swimming)) me.emote = null;
  if (me.emote && (G.t > me.emote.until || (mag > .2 && !me.emote.toy))) {
    if (me.emote.toy) finishTrick(me.emote.toy);
    me.emote = null;
  }
  me.anim = me.leap ? 40 : me.climb ? 41 : me.up ? me.up.anim : me.sit ? (me.sit.k === 'swing' ? 4 : 3) : me.veh ? spec.anim : swimming ? (me.emote ? me.emote.anim : me.depth > .4 ? 18 : 2) : me.digging ? 8 : me.fish ? 11 : me.emote ? me.emote.anim : 0;
  me.model.position.set(me.x, me.y + (spec ? spec.seat : 0), me.z); me.model.rotation.y = me.h; poseKid(me.model, me.anim, G.t, me.speed, !spec);
  if (swimming && !me.leap && !me.climb) { const want = ((me.dive ? 2.75 : 0) - me.depth) / 2.75; me.tip = (me.tip || 0) + (want - (me.tip || 0)) * Math.min(1, dt * 6); me.model.userData.inner.rotation.x += me.tip * .95; } else me.tip = 0;      // a dive goes head first, and the way up to the surface is head first too
  { const up = me.y - ground, foot = !spec && !swimming && !me.sit && me.anim === 0; if (foot && me.wasUp > .2 && up < .03) me.land = 1; me.wasUp = foot ? up : 0; me.land = Math.max(0, (me.land || 0) - dt * 4); if (foot) airPose(me.model, up, me.vy, me.land); }      // a jump has its own pose, and the knees give at the landing
  groundShade(me.model, me.x, me.z, me.y, me.anim, me.speed, !!spec);
  updateMotor(me, G.t, dt);
  poseSmallRide(me, G.t, dt);
  if (swimming && !me.wasSwim) { G.sfx('plop'); G.sfx('splash', .6); if (!G.swimTip) { G.swimTip = 1; G.toast(G.gear ? 'You are swimming! Tap Dive to go under the water.' : 'You are swimming! ' + GEAR_HINT); } } me.wasSwim = swimming;
  { const mk = me.model.userData.mask; if (mk) mk.visible = G.gear && swimming; const up = swimming && me.depth < .4 && W.open(me.x, me.z, 1.6); ripple.visible = up; updateSplashes(me, swimming); if (up) { const k = (G.t * .9) % 1; ripple.position.set(me.x + Math.sin(me.h) * .5, .185, me.z + Math.cos(me.h) * .5); ripple.scale.setScalar(.7 + k * (1.1 + me.speed * .25)); ripple.material.opacity = .65 * (1 - k); }
    if (me.depth > 1 && G.t > (me.nextBub || 0)) { me.nextBub = G.t + 2.6; blow(me); } diveBag.rotation.y = G.t * .8; diveBag.position.y = .95 + Math.sin(G.t * 2) * .08; }
  // fishing
  if (me.fish) {
    const f = me.fish;
    if (f.castAt === undefined) {
      f.castAt = G.t;
      [f.x, f.z] = clearWater(f.x, f.z);
    }
    if (G.t > f.until) {
      if (f.state === 'wait') {
        f.state = 'bite';
        f.until = G.t + 3.2;
        bubble(me, '❗');
        f.biteMark = me.bub;
        G.sfx('bite');
      } else {
        f.state = 'wait';
        f.until = G.t + 2 + Math.random() * 4;
        G.toast('It got away! Keep waiting.');
      }
    }
    drawFishing(me, G.t);
  }
  if (marks.length && mag > .05 && !me.veh && !me.sit && !me.vy && !swimming && c !== 2) {
    if (walkOnChalk(marks, me.x, me.z, me.x - x0, me.z - z0)) G.sfx('pop');
  }
  if (me.item !== 1) me.loopUntil = 0;
  else if (!me.anim && me.loopUntil > G.t) me.anim = LOOP;
  // kick balls
  for (const b of balls) { const d = hyp(b.x - me.x, b.z - me.z); if (d < (spec && spec.big ? 2.3 : .85) && me.speed > 1 && !b.cool) { const s = Math.max(7, me.speed * 1.7); b.vx = Math.sin(me.h) * s; b.vz = Math.cos(me.h) * s; b.bvy = 3.2; b.cool = .3; kicked(b); G.sfx('kick'); G.net && G.net.send({ t: 'ball', id: b.id, x: b.x, z: b.z, vx: b.vx, vz: b.vz }); } }
  poseGarden(me, G.t);
  // share my state 10x a second
  poseOptic(me, G.t);
  developPrint(me.bub, G.t);
  if (me.photo && G.t >= me.photo.ready) preparePhoto(me);
  share(dt);
}
function updateOthers(dt) {
  const k = 1 - Math.exp(-dt * 10);
  for (const o of G.others.values()) { if (!o.has) continue;
    if (hyp(o.tx - o.x, o.tz - o.z) > 30) { o.x = o.tx; o.z = o.tz; } o.x += (o.tx - o.x) * k; o.z += (o.tz - o.z) * k; o.y += (o.ty - o.y) * k; o.h += angDiff(o.th, o.h) * k;
    const ent = o.v ? G.ents.get(o.v) : null; let type = ent ? ent.type : null; if (type !== o.vehType) attachVeh(o, ent); if (o.vid && o.vid !== o.v) { const pe = G.ents.get(o.vid); if (pe && pe.holder === o.id) pe.holder = 0; } o.vid = o.v;
    if (ent) { ent.x = o.x; ent.z = o.z; ent.h = o.h; if (!ent.holder) ent.holder = o.id; if (ent.model) ent.model.visible = false; }
    if ((o.ride || 0) !== (o.wasRide || 0)) { falcon(o.ride || o.wasRide); o.wasRide = o.ride || 0; }
    if (o.ride && !ent) { const re = G.ents.get(o.ride), me = G.me; let d = me.veh && me.veh.id === o.ride ? me : null; if (!d) for (const q of G.others.values()) if (q.v === o.ride) d = q; if (d && re && SEATS[re.type]) { seatAt(d, re.type, o.seat, o); o.h = d.h; o.y = d.y; type = re.type; } }      // a passenger sits beside whoever drives
    if (o.emote && G.t > o.emote.until) o.emote = null;
    o.model.position.set(o.x, o.y + (type ? VEH[type].seat : 0), o.z); o.model.rotation.y = o.h; if ((o.anim === 42 || o.anim === 43) && o.upAnim !== o.anim) o.model.userData.rise = riseAhead(o); o.upAnim = o.anim; poseKid(o.model, o.anim || (o.emote ? o.emote.anim : 0), G.t, o.speed, !type); if (!type && !o.anim && !o.emote) { const oc = cell(o.x, o.z), up = o.y - Math.max(oc === 3 ? .2 : oc === 5 ? .67 : LAWN, G.in ? -1 : shapeFloor(o.x, o.z, o.y, .12)), vy = (o.y - (o.py ?? o.y)) / Math.max(dt, .001); if (o.wasUp > .2 && up < .04) o.land = 1; o.wasUp = up; o.land = Math.max(0, (o.land || 0) - dt * 4); if (oc !== 2) airPose(o.model, up, vy, o.land); } o.py = o.y; groundShade(o.model, o.x, o.z, o.y, o.anim || 0, o.speed, !!type); setHand(o, o.item); if (o.act) { actFriend(o, dt); poseAct(o); } else if (o.worn) poseWorn(o); if (o.worn) wornCheck(o);
    if (o.ride && !ent && type) poseMotorSeat(o.model, type);
    updateMotor(o, G.t, dt);
    poseSmallRide(o, G.t, dt);
    updatePlane(o, scene, dt, reducePlaneMotion?.matches, cell);
    poseOptic(o, G.t);
    if (o.bub && G.t > o.bubUntil) { removeDrawing(o.bub); o.bub = null; }
    poseGarden(o, G.t);
  }
  const me = G.me; if (me.ride) seatMe(); if (me.bub && G.t > me.bubUntil) { removeDrawing(me.bub); me.bub = null; }
}
const inUse = new Set();                                    // vehicles somebody is sitting in right now
// Three.js hides a mesh only for literal false. A missing summon used to
// leave a second copy of the vehicle at the curb while the driver moved.
export function showParked(e, summon, occupied) {
  return (!e.holder || summon?.e === e) && !occupied.has(e.id);
}

function updateEnts(dt) {
  const me = G.me; entAcc += dt; otherDoors(dt);
  if (entAcc > .35) {
    entAcc = 0;
    nearEnts = [];
    inUse.clear();
    if (me.veh) inUse.add(me.veh.id);
    for (const o of G.others.values()) if (o.has && o.v) inUse.add(o.v);
    const hm = G.in ? G.in.back : me;
    for (const e of G.ents.values()) {
      tidy(e, hm.x, hm.z);
      if (e.type !== 'ball' && Math.abs(e.x - me.x) < 60 && Math.abs(e.z - me.z) < 60) nearEnts.push(e);
      const show = showParked(e, G.summon, inUse)
        && hyp(e.x - me.x, e.z - me.z) < (VEH[e.type]?.big ? 170 : 230);
      if (show && !e.model) {
        e.model = e.type === 'ball' ? makeBall(e.kind) : makeVehicle(e.type, e.n);
        scene.add(e.model);
      }
      if (e.model) e.model.visible = show;
      if (show && e.type !== 'ball') {
        e.model.position.set(e.x, e.type === 'kayak' ? (cell(e.x, e.z) === 2 ? .05 : .12) : cell(e.x, e.z) === 3 ? .2 : .03, e.z);
        e.model.rotation.set(0, e.h, e.type === 'bike' ? .25 : 0);
      }
    }
  }
  for (const b of balls) { if (b.cool) b.cool = Math.max(0, b.cool - dt); const moving = Math.abs(b.vx) + Math.abs(b.vz) > .05 || b.by > 0 || b.bvy > 0;
    if (moving) { const nx = b.x + b.vx * dt, nz = b.z + b.vz * dt; if (cell(nx, b.z) === 1) b.vx *= -.6; else b.x = nx; if (cell(b.x, nz) === 1) b.vz *= -.6; else b.z = nz; const f = Math.exp(-dt * (cell(b.x, b.z) === 2 ? 2.5 : 1.1)); b.vx *= f; b.vz *= f; if (b.by < 1.2) for (const e of nearEnts) { if (!VEH[e.type].big || e.holder || Math.abs(e.x - b.x) > 3.2 || Math.abs(e.z - b.z) > 3.2) continue; const sx = Math.sin(e.h) * 1.35, sz = Math.cos(e.h) * 1.35; for (let k = -1; k <= 1; k++) { const dx = b.x - e.x - sx * k, dz = b.z - e.z - sz * k, d = hyp(dx, dz); if (d < 1.2 && d > .01) { const nx = dx / d, nz = dz / d, vn = b.vx * nx + b.vz * nz; b.x += nx * (1.2 - d); b.z += nz * (1.2 - d); if (vn < 0) { b.vx -= 1.6 * vn * nx; b.vz -= 1.6 * vn * nz; } } } }
      b.bvy -= 16 * dt; b.by += b.bvy * dt; if (b.by < 0) { b.by = 0; b.bvy = b.bvy < -2 ? -b.bvy * .45 : 0; } }
    if (b.model && b.model.visible) { const r = b.model.userData.r; b.model.position.set(b.x, r + .05 + b.by + (cell(b.x, b.z) === 3 ? .18 : 0), b.z); if (moving) { b.model.rotation.x += b.vz * dt / r; b.model.rotation.z -= b.vx * dt / r; } } }
}
const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
function updatePlayItems(dt) {
  updateBubbles(dt);
  for (const p of [G.me, ...G.others.values()]) {
    poseBreathToy(p, G.t, calm?.matches, p === G.me ? G.sfx : null);
    let k = kites.get(p);
    if (p.item === 1 && (p === G.me ? !G.in && !p.wasSwim : p.has && p.anim !== 2 && p.anim !== 18)) {
      if (!k) { k = launchKite(p, scene, makeKite(p.id)); kites.set(p, k); }
      flyKite(k, p, G.t, dt, calm?.matches);
    } else if (k) {
      removeKite(k);
      kites.delete(p);
    }
  }
}
const _o = {}, _d = new THREE.Object3D();
function updateAmbient(dt) {
  const me = G.me, t = G.t;
  // Ducks gather where the seeds landed, even when the player walks away.
  if (feeding) {
    if (t >= feeding.until || hyp(me.x - feeding.x, me.z - feeding.z) > 28) feeding = null;
    snacks.draw(t, ducks, feeding);
  }
  for (let i = 0; i < ducks.length; i++) { const d = ducks[i];
    if (t > d.next) { d.next = t + 2 + i * .37; const far = !d.on || hyp(d.x - me.x, d.z - me.z) > 90; if (far) { const w = nearest(me.x + Math.sin(i * 2.1) * 12, me.z + Math.cos(i * 2.1) * 12, c => c === 2, 60); if (w) { d.x = d.tx = w[0]; d.z = d.tz = w[1]; d.on = true; } else d.on = false; }
      if (d.on) {
        // Give each duck a place around the food instead of stacking them.
        const a = feeding ? i * Math.PI * 2 / ducks.length : Math.random() * Math.PI * 2;
        const r = feeding ? 1.1 : 4 + Math.random() * 8;
        const target = feeding || d;
        const w = nearest(target.x + Math.cos(a) * r, target.z + Math.sin(a) * r, c => c === 2, 4);
        if (w) { d.tx = w[0]; d.tz = w[1]; }
      }
    }
    d.m.visible = d.on; if (!d.on) continue; const dx = d.tx - d.x, dz = d.tz - d.z, l = hyp(dx, dz);
    if (l > .3) {
      const step = (feeding ? Math.min(5.5, 2.4 + .22 * l) : .9) * dt;
      d.x += dx / l * step;
      d.z += dz / l * step;
      d.h += angDiff(Math.atan2(dx, dz), d.h) * Math.min(1, dt * 4);
    }
    d.m.position.set(d.x, .1 + Math.sin(t * 2 + i) * .02, d.z);
    const eating = feeding && l < .6;
    if (eating) d.h += angDiff(Math.atan2(feeding.x - d.x, feeding.z - d.z), d.h) * Math.min(1, dt * 6);
    const peck = eating ? .35 + .35 * Math.sin(t * 6 + i) : 0;
    d.m.rotation.set(peck, d.h, 0, 'YXZ');
  }
  // friendly traffic that always stops for kids
  for (const c of cars) {
    if (!c.r || hyp(c.m.position.x - me.x, c.m.position.z - me.z) > 420) { c.r = null; const list = W.driveRoads; for (let k = 0; k < 12 && !c.r; k++) { const r = list[Math.floor(Math.random() * list.length)]; if (me.x > r.b[0] - 300 && me.x < r.b[2] + 300 && me.z > r.b[1] - 300 && me.z < r.b[3] + 300) { const d = Math.random() * r.L; at(r.p, d, _o); const dd = hyp(_o.x - me.x, _o.z - me.z); if (dd > 60 && dd < 380) { c.r = r; c.d = d; c.dir = Math.random() < .5 ? 1 : -1; c.v = c.top; } } } c.m.visible = !!c.r; if (!c.r) continue; }
    at(c.r.p, c.d, _o); const fx = _o.dx * c.dir, fz = _o.dz * c.dir, lx = _o.x - fz * c.r.w * .24, lz = _o.z + fx * c.r.w * .24;
    let dodge = false; for (const e of bigEnts) { if (e.holder || Math.abs(e.x - lx) > 16 || Math.abs(e.z - lz) > 16) continue; const rx = e.x - lx, rz = e.z - lz, ahead = rx * fx + rz * fz, side = Math.abs(-rx * fz + rz * fx); if (ahead > -7 && ahead < 15 && side < 2.5) dodge = true; }
    c.off += ((dodge ? -.13 : .24) - c.off) * Math.min(1, dt * 1.8); const px = _o.x - fz * c.r.w * c.off, pz = _o.z + fx * c.r.w * c.off;
    let stop = false; const wait = (qx, qz, far, wide) => { const rx = qx - px, rz = qz - pz, ahead = rx * fx + rz * fz, side = Math.abs(-rx * fz + rz * fx); if (ahead > -2 && ahead < far && side < wide) stop = true; };
    wait(me.x, me.z, me.veh && VEH[me.veh.type].big ? 13 : 11, 3.2); for (const p of G.others.values()) wait(p.x, p.z, 11, 3.2); for (const w of walkers) if (w.on) wait(w.x, w.z, 9, 2.6);
    for (const o of cars) if (o !== c && o.r && o.fx * fx + o.fz * fz > 0) { const rx = o.x - px, rz = o.z - pz, ahead = rx * fx + rz * fz; if (ahead > .5 && ahead < 11 && Math.abs(-rx * fz + rz * fx) < 2.2) stop = true; }
    c.v += ((stop ? 0 : c.top) - c.v) * Math.min(1, dt * (stop ? 6 : 1.5)); c.d += c.v * c.dir * dt; if (c.d > c.r.L) { c.d = c.r.L; c.dir = -1; } else if (c.d < 0) { c.d = 0; c.dir = 1; }
    c.x = px; c.z = pz; c.fx = fx; c.fz = fz; c.h = Math.atan2(fx, fz); c.m.position.set(px, .22, pz); c.m.rotation.y = c.h; }
  updateWalkers(dt);
}

function updateBubbles(dt) {
  if (!bubbles.length && !bubbleMesh.count) return;
  let n = 0;
  const drag = Math.exp(-dt * .8);
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i];
    b.age += dt;
    if (b.age >= b.life) { bubbles.splice(i, 1); continue; }
    if (b.age < 0) continue;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    b.vx *= drag; b.vz *= drag;
    _d.position.set(b.x, b.y, b.z);
    _d.scale.setScalar(b.r * Math.min(1, b.age * 5, (b.life - b.age) * 8));
    _d.updateMatrix();
    bubbleMesh.setMatrixAt(n++, _d.matrix);
  }
  bubbleMesh.count = n;
  bubbleMesh.instanceMatrix.needsUpdate = true;
}
// neighbours out for a walk, some with a dog. They wave when you come close.
function updateWalkers(dt) {
  const me = G.me, list = W.walkRoads; if (!list || !list.length) return;
  for (let i = 0; i < walkers.length; i++) { const w = walkers[i];
    if (!w.r || hyp(w.x - me.x, w.z - me.z) > 240) { w.r = null; w.on = false; for (let k = 0; k < 10 && !w.r; k++) { const r = list[Math.floor(Math.random() * list.length)]; if (me.x > r.b[0] - 200 && me.x < r.b[2] + 200 && me.z > r.b[1] - 200 && me.z < r.b[3] + 200) { const d = Math.random() * r.L; at(r.p, d, _o); const dd = hyp(_o.x - me.x, _o.z - me.z); if (dd > 35 && dd < 200) { w.r = r; w.d = d; w.dir = Math.random() < .5 ? 1 : -1; w.side = Math.random() < .5 ? 1 : -1; w.on = true; w.x = _o.x; w.z = _o.z; } } } w.model.visible = w.on; if (w.dog) w.dog.visible = w.on; if (!w.on) continue; }
    at(w.r.p, w.d, _o); const fx = _o.dx * w.dir, fz = _o.dz * w.dir, off = w.r.off ? w.r.off * w.side : .5, tx = _o.x - fz * off * w.dir, tz = _o.z + fx * off * w.dir, dm = hyp(me.x - w.x, me.z - w.z), near = dm < 4.5 && !me.veh;
    if (!near) { w.d += w.v * w.dir * dt; if (w.d > w.r.L) { w.d = w.r.L; w.dir = -1; } else if (w.d < 0) { w.d = 0; w.dir = 1; } w.hi = Math.max(0, w.hi - dt); }
    else if (!w.hi) { w.hi = 12; bubble(w, ['Hi!', 'Howdy!', 'Nice day!', 'Hello!', '👋'][i % 5]); w.bubUntil = G.t + 2.5; }
    const k = Math.min(1, dt * 4); w.x += (tx - w.x) * k; w.z += (tz - w.z) * k; w.h += angDiff(near ? Math.atan2(me.x - w.x, me.z - w.z) : Math.atan2(fx, fz), w.h) * Math.min(1, dt * 5);
    const c = cell(w.x, w.z); w.model.position.set(w.x, c === 3 ? .2 : c === 5 ? .67 : .03, w.z); w.model.rotation.y = w.h; poseKid(w.model, near ? 6 : 0, G.t + i, near ? 0 : w.v * 2.6);
    if (w.bub && G.t > w.bubUntil) { removeDrawing(w.bub); w.bub = null; }
    if (w.dog) { const g = w.dog, u = g.userData, gx = w.x + Math.sin(w.h) * 1.1 + Math.cos(w.h) * .55, gz = w.z + Math.cos(w.h) * 1.1 - Math.sin(w.h) * .55; g.position.x += (gx - g.position.x) * k; g.position.z += (gz - g.position.z) * k; g.position.y = w.model.position.y; g.rotation.y = w.h; u.tail.rotation.y = Math.sin(G.t * 12 + i) * .7; const sw = near ? 0 : Math.sin(G.t * 11 + i) * .6; u.legs.forEach((l, j) => { l.rotation.x = j % 2 ? sw : -sw; }); }
  }
}
export function updateGame(dt) { G.t += dt; updateMe(dt); updateOthers(dt); updateEnts(dt); updateSummon(dt); updateIndoor(dt); updatePlayItems(dt); updateSports(dt, balls); if (!G.in) updateAmbient(dt); updateShot(dt); lookAcc += dt; if (lookAcc > 1) { lookAcc = 0; if (!G.in) lookAround(); } }

// ---------- the self-driving cab ----------
// The cab follows its route like a careful driver: it pulls away gently, slows for bends, steers round parked cars
// and pulls over to the kerb at the end. On a far trip it skips the middle with a short "on the way" screen (see cab.js),
// so a phone never has to build kilometres of streets at speed.
const _q = {}, _r = {};
function along(a, d, out) {                                   // the point d metres along the route, found from where the cab already is
  const p = a.p, acc = a.acc, n = acc.length; d = clamp(d, 0, a.L); let i = a.i; if (acc[i] > d) i = 0; while (i < n - 2 && acc[i + 1] < d) i++;
  const L = acc[i + 1] - acc[i] || 1, t = clamp((d - acc[i]) / L, 0, 1), dx = p[i * 2 + 2] - p[i * 2], dz = p[i * 2 + 3] - p[i * 2 + 1]; out.x = p[i * 2] + dx * t; out.z = p[i * 2 + 1] + dz * t; out.dx = dx / L; out.dz = dz / L; return i;
}
function autoStep(dt) {
  const me = G.me, a = me.auto; if (a.wait) return; const left = a.L - a.d;
  along(a, a.d, _o); along(a, a.d + 10, _q); along(a, a.d + 12 + a.v * .9, _r); const h0 = Math.atan2(_o.dx, _o.dz), bend = Math.abs(angDiff(Math.atan2(_q.dx, _q.dz), h0)) + Math.abs(angDiff(Math.atan2(_r.dx, _r.dz), h0));
  let want = Math.min(Math.max(bend > 2 ? 4.5 : 8, a.top / (1 + bend * 1.2)), Math.sqrt(6 * Math.max(0, left - 1)) + 1.2); if (Math.abs(angDiff(h0, me.h)) > .7) want = Math.min(want, a.d < 12 ? .8 : 3);   // facing the wrong way: turn round first
  a.v += clamp(want - a.v, -11 * dt, 3.6 * dt); a.d = Math.min(a.L, a.d + a.v * dt);
  a.i = along(a, a.d, _o); along(a, a.d + a.v * .2, _o); const k = Math.min(1, dt * 5);
  // which way is "the right-hand side" changes smoothly, so the cab does not lurch sideways at a sharp corner
  { const ta = Math.atan2(_o.dx, _o.dz); if (a.na === undefined) a.na = ta; a.na += clamp(angDiff(ta, a.na), -2.4 * dt, 2.4 * dt); } const sx = -Math.cos(a.na), sz = Math.sin(a.na);
  const lx = _o.x + sx * 1.5, lz = _o.z + sz * 1.5; let dodge = false;
  const chk = (qx, qz) => { const rx = qx - lx, rz = qz - lz, ahead = rx * _o.dx + rz * _o.dz; if (ahead > -6 && ahead < 16 && Math.abs(-rx * _o.dz + rz * _o.dx) < 2.4) dodge = true; };
  for (const e of bigEnts) if (!e.holder && e !== me.veh && Math.abs(e.x - lx) < 18 && Math.abs(e.z - lz) < 18) chk(e.x, e.z); for (const c of cars) if (c.r && c.fx * _o.dx + c.fz * _o.dz > 0 && c.v < 2) chk(c.x, c.z);
  a.off += ((dodge ? -1.7 : left < 24 ? 2.5 : 1.5) - a.off) * Math.min(1, dt * 1.6) * Math.min(1, a.v / 6);      // it only moves sideways as fast as it rolls forward
  // setting off from the kerb or a parking spot, it merges into its lane over the first 25 m instead of jumping there
  if (a.ex === undefined) { a.ex = me.x - (_o.x + sx * a.off); a.ez = me.z - (_o.z + sz * a.off); if (hyp(a.ex, a.ez) > 14) a.ex = a.ez = 0; }
  const f0 = Math.max(0, 1 - a.d / 25), f1 = Math.max(0, 1 - (a.d + 5) / 25), e0 = f0 * f0, e1 = f1 * f1;
  const nx = me.x + (_o.x + sx * a.off + a.ex * e0 - me.x) * k, nz = me.z + (_o.z + sz * a.off + a.ez * e0 - me.z) * k; if (Number.isFinite(nx + nz)) { me.x = nx; me.z = nz; }
  along(a, a.d + 5, _q); const ax = _q.x + sx * a.off + a.ex * e1 - me.x, az = _q.z + sz * a.off + a.ez * e1 - me.z; { const cap = (1.8 + a.v * .3) * dt; me.h += clamp(angDiff(hyp(ax, az) > 1.5 ? Math.atan2(ax, az) : h0, me.h) * Math.min(1, dt * 4.5), -cap, cap); }     // a slow cab turns slowly: no spinning on the spot
  if (a.hop && a.d > a.hop[0]) { const to = a.hop[1]; a.hop = null; a.wait = true;
    const jump = () => { if (me.auto !== a) return; a.d = to; a.i = 0; a.i = along(a, a.d, _o); me.x = _o.x - _o.dz * 1.5; me.z = _o.z + _o.dx * 1.5; me.h = Math.atan2(_o.dx, _o.dz); a.v = 13; a.off = 1.5; a.na = me.h; a.ex = a.ez = 0; G.cam.yaw = me.h + Math.PI; W.tuftAt = [1e9, 1e9]; G.forceWorld = true; };
    if (G.onHop) G.onHop(a, jump, () => { a.wait = false; }); else { jump(); a.wait = false; } }
  if (left < .15) { me.auto = null; G.sfx('win'); const t = THINGS.cab.list[0]; ticked(t[0], `You have arrived at ${a.name}. ${t[3]}`); G.onArrive && G.onArrive(a.name); }
}
// The cab always drives the whole way at its usual speed. Teleporting ahead is the rider's own choice: see cabTeleport.
export function cabGo(x, z, name) { const me = G.me; if (!me.veh || me.veh.type !== 'cab') return false; const r = route(W.M, me.x, me.z, x, z); if (!r || r.L < 8) { G.toast(r ? 'You are already there!' : 'The cab cannot find a road to there.'); return false; }
  me.auto = { p: r.p, acc: r.acc, L: r.L, d: 0, v: 0, i: 0, off: 0, top: 23, name, hop: null, wait: false }; freeEnd(me.auto, me.veh); return true; }
// the rider asked to teleport: the screen shows the route and the cab comes back near the end of it
export const TELEPORT_MIN = 450;
export function cabTeleport() { const a = G.me.auto; if (!a || a.wait || a.hop || a.L - a.d < TELEPORT_MIN) return false; a.hop = [a.d - 1, a.L - 320]; return true; }
export function cabStop() { G.me.auto = null; }
export function cabInfo() { const a = G.me.auto; return a ? { name: a.name, left: a.L - a.d, L: a.L, v: a.v, top: a.top, p: a.p, acc: a.acc, d: a.d, hop: a.hop, wait: a.wait } : null; }
export function cabLeave() { if (G.me.ride) alight(); else if (G.me.veh && G.me.veh.type === 'cab') dismount(); }
export function thing(kind, i, acted) { doThing({ kind, i, t: THINGS[kind].list[i] }, false, acted); }      // for indoor.js: tick one thing off by hand
export function cabThing(i) { const t = THINGS.cab.list[i]; bubble(G.me, t[1]); return ticked(t[0], t[3], true); }
