// Mirror Lake: a little easel on the south shore of Brushy Creek Lake. Kids find it by
// exploring, pick any of the three pictures, and finish each one by tapping the twin of
// the starred tile across the line. Nothing to unlock, no count, nothing saved.
import * as THREE from 'three';
import { Acc, C, box } from './geo.js';
import { mirrorTile, turtle } from './builderart.js';

export const MIRROR_SPOT = { x: -168, z: 72 };
const REACH = 3.2, SEE = 90;

export const pictures = [
  { title: 'Pine tree', side: 'right', rows: ['..g', '.gg', '..g', '.gg', 'ggg', '..w'],
    gaps: [3, 10, 29], fact: 'The tree has two matching halves. That’s symmetry!' },
  { title: 'Water lily', side: 'bottom', rows: ['..ff..', '.fwwf.', 'fwggwf'],
    gaps: [20, 28, 18, 33, 25], fact: 'Each pair is the same distance from the line.' },
  { title: 'Butterfly', side: 'left', rows: ['f..', 'fgs', '.fs', '.gs', 'gfs', 'f..'],
    gaps: [7, 26, 0, 19, 14, 30, 24], fact: 'Both wings match. Can you spot more symmetry in the park?' }
];

export function twin(i, side) {
  const row = Math.floor(i / 6), col = i % 6;
  return side === 'bottom' ? (5 - row) * 6 + col : row * 6 + 5 - col;
}

// A dot is water. Unfinished squares look just like the rest of the lake.
export function pictureAt({ rows, gaps, side }, step) {
  return Array.from({ length: 36 }, (_, i) => {
    if (gaps.includes(i, step)) return '.';
    const j = Math.min(i, twin(i, side));
    return rows[Math.floor(j / 6)][j % 6];
  });
}

function position(i) {
  return 'Row ' + (1 + Math.floor(i / 6)) + ', column ' + (1 + i % 6);
}

// A small easel by the water with a picture of the lake and its reflection.
function makeEasel() {
  const a = new Acc(), wood = C(0x8a5a33), sky = C(0x9fdcf5), lake = C(0x2f8fc0), green = C(0x5aa64a), white = C(0xffffff);
  for (const x of [-.45, .45]) box(a, x, .75, .05, .08, 1.5, .08, 0, wood);   // two legs
  box(a, 0, .7, -.35, .07, 1.4, .07, 0, wood);                                // the back leg
  box(a, 0, 1.25, .1, 1.1, .8, .05, 0, wood);                                 // the board
  box(a, 0, 1.45, .13, .96, .3, .02, 0, sky);
  box(a, 0, 1.25, .135, .96, .1, .02, 0, green);                               // the shore
  box(a, 0, 1.06, .13, .96, .28, .02, 0, lake);                               // the water
  box(a, 0, 1.25, .14, .96, .025, .02, 0, white);                              // the mirror line
  const m = a.mesh(new THREE.MeshLambertMaterial({ vertexColors: true }));
  m.visible = false;
  return m;
}

export function initMirror({ game, scene, sound, resetControls, note }) {
  const $ = id => document.getElementById(id), book = $('mirrorBook'), grid = $('mirrorGrid');
  const help = $('mirrorHelp'), picks = $('mirrorPics'), cells = [], me = game.me;
  let level = 0, step = 0, target;
  const easel = makeEasel();
  easel.position.set(MIRROR_SPOT.x, 0, MIRROR_SPOT.z);
  easel.rotation.y = Math.PI;   // the picture faces the path, with the real lake behind it
  scene.add(easel);
  $('mirrorPip').innerHTML = turtle;
  $('mirrorPip').hidden = false;
  for (const [i, { title }] of pictures.entries()) {
    const b = document.createElement('button');
    b.textContent = title;
    b.onclick = () => { level = i; step = 0; draw(); };
    picks.append(b);
  }

  function draw() {
    const picture = pictures[level], { title, side, gaps, fact } = picture;
    const blocks = pictureAt(picture, step);
    const across = side !== 'bottom', done = step === gaps.length;
    target = gaps[step];
    const source = done ? null : twin(target, side);
    for (const [i, b] of [...picks.children].entries()) b.setAttribute('aria-pressed', String(i === level));
    $('mirrorTask').textContent = title + (done ? ' is finished!' : '');
    $('mirrorHint').textContent = done ? fact : 'Tap the star’s twin on the ' + side + '. Stay in the same ' + (across ? 'row.' : 'column.');
    $('mirrorPosition').textContent = done ? '' : 'Star at ' + position(source);
    help.textContent = done ? 'Again' : 'Hint';
    grid.classList.toggle('horizontal', !across);
    for (const [i, cell] of cells.entries()) {
      const reflected = i > twin(i, side);
      const playable = side === 'left' ? !reflected : reflected;
      cell.disabled = done || blocks[i] !== '.' || !playable;
      cell.classList.toggle('source', i === source);
      cell.classList.toggle('reflected', reflected);
      cell.classList.remove('answer', 'matched');
      if (cell.dataset.material !== blocks[i]) {
        cell.dataset.material = blocks[i];
        cell.innerHTML = mirrorTile(blocks[i]);
      }
    }
    if (done) help.focus({ preventScroll: true });
  }

  function hint() {
    const side = pictures[level].side;
    const axis = side === 'bottom' ? Math.floor(target / 6) : target % 6;
    const distance = Math.ceil(Math.abs(axis - 2.5));
    $('mirrorHint').textContent = 'Count ' + distance + (distance === 1 ? ' tile' : ' tiles') + ' from the line on each side.';
    $('mirrorPosition').textContent = 'Twin at ' + position(target);
    cells[target].classList.add('answer');
  }

  function choose(i) {
    if (i !== target) return hint();
    const from = cells[twin(i, pictures[level].side)], to = cells[i];
    step++;
    const done = step === pictures[level].gaps.length;
    sound(done ? 'win' : 'plop');
    if (done) note('Mirror Lake');
    draw();
    to.style.setProperty('--dx', from.offsetLeft - to.offsetLeft + 'px');
    to.style.setProperty('--dy', from.offsetTop - to.offsetTop + 'px');
    to.classList.add('matched');
  }

  function open() {
    resetControls();
    if (!cells.length) {
      for (let i = 0; i < 36; i++) {
        const cell = document.createElement('button');
        cell.setAttribute('aria-label', position(i));
        cell.onclick = () => choose(i);
        grid.append(cell);
        cells.push(cell);
      }
      draw();
    }
    book.showModal();
  }

  help.onclick = () => {
    if (target !== undefined) return hint();
    step = 0;
    draw();
  };
  $('mirrorClose').onclick = () => book.close();
  book.onkeydown = e => e.stopPropagation();

  // The orange button by the easel.
  game.mirrorAction = () => {
    if (game.in || me.veh || me.ride || me.dive) return null;
    if (Math.hypot(me.x - MIRROR_SPOT.x, me.z - MIRROR_SPOT.z) > REACH) return null;
    return { label: 'Play Mirror Lake', icon: '🪞', fn: open };
  };
  return { update() { easel.visible = !game.in && Math.hypot(me.x - MIRROR_SPOT.x, me.z - MIRROR_SPOT.z) < SEE; } };
}
