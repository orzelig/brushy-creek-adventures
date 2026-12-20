// Play boards: little wooden boards a child finds out in the world, each next to one
// of the treasure hunts. A board lists a few mini games to try nearby, in any order.
// There is no story to follow and nothing to finish: every game tried gets a tick,
// and a board with every tick earns its stamp. Ideas first came from the Adventure
// Club missions by maxf09 (PR #34).
// The scrapbook is the only saved state: '🪧 id' means the board was found, and the
// games are the scrapbook's own entries, so past play counts straight away.
import * as THREE from 'three';
import { Acc, C, box } from './geo.js';
import { note } from './game.js';

const activity = (label, title, hint, icon, item) => ({ key: '✅ ' + label, title, hint, icon, item });

// x, z: where the board stands (game metres). Keep it on open ground, off roads and
// paths, and at least 15 m from a treasure chest.
export const BOARDS = [
  {
    id: 'ranger', title: 'Lake Ranger', icon: '🐢', color: 'teal', x: -76, z: 108,
    steps: [
      { group: 'bird', title: 'Spot a bird', hint: 'Look with your binoculars anywhere outside. Water birds like the lake.', icon: '🐦', item: 7 },
      { group: 'fish', title: 'Catch a fish', hint: 'Stand by the water and cast your line. Tap Reel in! when a fish bites.', icon: '🎣', item: 2 },
      activity('Follow a fish', 'Follow a fish', 'Get the red diving bag at the end of the dock. Dive with empty hands and follow a fish.', '🐠', 0),
    ],
  },
  {
    id: 'maker', title: 'Toy Lab', icon: '🎨', color: 'purple', x: -877, z: 180,
    steps: [
      activity('Draw with chalk', 'Draw with chalk', 'Draw on the ground. Walk across it to smudge the colours.', '🖍️', 8),
      activity('Jump rope', 'Jump rope', 'Find a clear spot and skip.', '🪢', 13),
      activity('Throw the plane', 'Fly your plane', 'Throw it and watch it land. Try jumping as you throw!', '✈️', 14),
      activity('Do a yo-yo trick', 'Do a yo-yo trick', 'Try a trick and let the yo-yo come back to your hand.', '🪀', 15),
    ],
  },
  {
    id: 'rider', title: 'Ride Rally', icon: '🛴', color: 'blue', x: 1305, z: -244,
    steps: [
      activity('Ring the bell', 'Ring a bike bell', 'Hop on a bike in the park. Tap Bell.', '🚲'),
      activity('Bunny hop', 'Hop your scooter', 'Get on a scooter and tap Hop. Both wheels lift up!', '🛴'),
      activity('Splash your paddle', 'Splash your paddle', 'Find a kayak by the creek and tap Splash.', '🛶'),
    ],
  },
  {
    id: 'helper', title: 'Good Neighbor', icon: '🌱', color: 'orange', x: 3244, z: 1273,
    steps: [
      activity('Water the school garden', 'Water the garden', 'The raised beds are right next to this board. Use empty hands and tap Water the school garden.', '💧', 0),
      activity('Pull a weed', 'Pull a weed', 'Stay in the school garden and tap the big button again.', '🌿', 0),
      activity('Leave a book for a friend', 'Share a book', 'The little library is by the front door. Borrow a book, then leave one for a friend.', '📚', 0),
    ],
  },
];

export const foundKey = board => '🪧 ' + board.id;
const SEE = 220, REACH = 3;

export function boardProgress(journal, discoveries) {
  const has = key => Object.hasOwn(journal, key) && Number.isSafeInteger(journal[key]) && journal[key] > 0;
  return BOARDS.map(board => {
    const steps = board.steps.map(step => ({
      ...step,
      done: step.group ? discoveries[step.group].some(has) : has(step.key),
    }));
    const count = steps.filter(step => step.done).length;
    return { ...board, steps, count, found: has(foundKey(board)), stamped: count === steps.length };
  });
}

// What the scrapbook shows: only boards already found, never where the others are.
export function boardBook(journal, discoveries) {
  return boardProgress(journal, discoveries).filter(b => b.found)
    .map(b => b.stamped ? `${b.icon} ${b.title} stamp` : `🪧 ${b.title}: ${b.count} of ${b.steps.length} tried`);
}

const paint = new THREE.MeshLambertMaterial({ vertexColors: true });
const wood = C(0xa86a3c), dark = C(0x6e4524), cream = C(0xfff4d6);
const TINT = { teal: 0x5bbf95, purple: 0xa77bd8, blue: 0x5c9fd6, orange: 0xf0a14a };
function makeBoard(color) {
  const a = new Acc();
  box(a, -.75, .9, 0, .14, 1.8, .14, 0, dark); box(a, .75, .9, 0, .14, 1.8, .14, 0, dark);   // two posts
  box(a, 0, 1.35, 0, 1.7, 1, .1, 0, wood);                                                     // the board
  for (const z of [.06, -.06]) box(a, 0, 1.3, z, 1.45, .7, .02, 0, cream);                      // paper on both sides
  for (const z of [.075, -.075]) for (const y of [1.5, 1.35, 1.2]) box(a, 0, y, z, 1.1, .05, .01, 0, dark);   // lines of writing
  box(a, 0, 1.92, 0, 1.9, .14, .3, 0, C(TINT[color]));                                          // a coloured roof
  const m = a.mesh(paint);
  m.visible = false;
  return m;
}

export function initBoards(game, scene, discoveries, items, resetControls, equip) {
  const $ = id => document.getElementById(id);
  const me = game.me, book = $('playBook');
  const list = $('playList'), detail = $('playDetail');
  const cardFor = board => list.querySelector(`[data-board="${board.id}"]`);
  let progress = boardProgress(game.journal, discoveries), selected = null, t0;
  const signs = BOARDS.map(board => {
    const m = makeBoard(board.color);
    m.position.set(board.x, 0, board.z);
    m.rotation.y = board.turn || 0;
    scene.add(m);
    return { board, m, met: false };
  });

  function element(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  }

  function stamp(board) {
    const art = element('span', 'playStamp', board.icon);
    art.dataset.color = board.color;
    art.setAttribute('aria-hidden', 'true');
    if (board.stamped) art.classList.add('stamped');
    return art;
  }

  function ticks(board) {
    const strip = element('span', 'playPips');
    strip.setAttribute('aria-hidden', 'true');
    for (const step of board.steps) strip.append(element('i', step.done ? 'done' : ''));
    return strip;
  }

  function renderList() {
    const found = progress.filter(b => b.found);
    $('playMore').hidden = found.length === BOARDS.length;
    for (const board of progress) {
      let card = cardFor(board);
      if (!board.found) { card?.remove(); continue; }
      if (!card) {
        card = element('button', 'playCard');
        card.dataset.board = board.id;
        card.onclick = () => show(board.id);
        list.append(card);
      }
      card.dataset.color = board.color;
      card.replaceChildren(stamp(board), element('strong', '', board.title), ticks(board),
        element('span', 'playCardStatus', board.stamped ? '✓ Stamp!' : `${board.count} of ${board.steps.length} tried`));
      card.setAttribute('aria-label', `${board.title}, ${board.stamped ? 'stamp earned' : `${board.count} of ${board.steps.length} tried`}`);
    }
  }

  function leaveBook() {
    book.close();
    $('packMenu').hidden = true;
  }

  function renderDetail() {
    const board = progress.find(b => b.id === selected);
    if (!board) return;
    $('playHero').replaceChildren(stamp(board));
    $('playName').textContent = board.title;
    $('playStory').textContent = board.stamped ? 'You tried every game on this board. Play them again any time!' :
      'Games to try around here, in any order. Each one you try gets a tick.';
    $('playStepCount').textContent = `${board.count} of ${board.steps.length} tried`;
    $('playSteps').replaceChildren(...board.steps.map(step => {
      const row = element('li', step.done ? 'done' : '');
      const mark = element('span', 'playMark', step.done ? '✓' : step.icon);
      mark.setAttribute('aria-hidden', 'true');
      const words = element('div', 'playWords');
      words.append(element('strong', '', step.title), element('p', '', step.hint));
      if (!step.done && step.item !== undefined && me.item !== step.item) {
        const tool = element('button', '', step.item === 0 ? '✋ Free my hands' : items[step.item].icon + ' Take out ' + items[step.item].label.toLowerCase());
        tool.onclick = () => { leaveBook(); equip(step.item); };
        const shortcuts = element('div', 'playShortcuts');
        shortcuts.append(tool);
        words.append(shortcuts);
      }
      row.append(mark, words);
      return row;
    }));
  }

  function update() {
    const before = progress;
    progress = boardProgress(game.journal, discoveries);
    for (const [i, board] of progress.entries())
      if (board.found && board.stamped && before[i].found && !before[i].stamped) game.toast(`${board.icon} ${board.title} stamp! You tried every game on that board.`);
    renderList();
    if (book.open && selected) renderDetail();
  }

  function show(id) {
    selected = id;
    list.hidden = !!id;
    detail.hidden = !id;
    $('playIntro').hidden = !!id;
    $('playBack').hidden = !id || !progress.some(b => b.found && b.id !== id);
    if (id) renderDetail();
    $('playScroll').scrollTop = 0;
    (id ? $('playName') : list.querySelector('button') || $('playClose')).focus({ preventScroll: true });
  }

  function open(id) {
    resetControls();
    update();
    if (!book.open) book.showModal();
    show(id);
  }

  function read(board) {
    if (!game.journal[foundKey(board)]) note(foundKey(board));
    open(board.id);
  }

  const onDiscovery = game.onDiscovery;
  game.onDiscovery = () => { onDiscovery?.(); update(); };
  game.openBoard = open;   // the scrapbook's Stamps page opens a board from here
  book.onkeydown = e => e.stopPropagation();
  $('playClose').onclick = () => book.close();
  $('playBack').onclick = () => show(null);

  const outside = () => !game.in && !me.ride && !me.dive;
  game.boardAction = () => {
    if (!outside() || me.veh) return null;
    for (const { board } of signs) if (Math.hypot(me.x - board.x, me.z - board.z) < REACH) {
      const found = !!game.journal[foundKey(board)];
      return { label: 'Read the play board', icon: '🪧', hot: !found, fn: () => read(board) };
    }
    return null;
  };

  renderList();
  return {
    update() {
      t0 ??= game.t;
      for (const s of signs) {
        const d = Math.hypot(me.x - s.board.x, me.z - s.board.z);
        s.m.visible = d < SEE && !game.in;
        if (!s.met && d < 12 && outside() && !game.journal[foundKey(s.board)] && game.t > t0 + 8) {
          s.met = true;
          game.toast('A play board! Walk up to it to see what games you can play here.');
        }
      }
    },
  };
}
