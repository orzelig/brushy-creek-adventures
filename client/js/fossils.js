import { drawFossil } from './fossilart.js';

export const FOSSILS = [
  { id: 'shell', name: 'Spiral shell', key: '🪨 Spiral shell study', find: 'Fossil Shell',
    clue: 'It once curled around a sea creature.',
    fact: 'Many ammonites had coiled shells divided into chambers.' },
  { id: 'tooth', name: 'Dinosaur tooth', key: '🪨 Dinosaur tooth study', find: 'Dinosaur Tooth',
    clue: 'It is hard, curved and pointed.',
    fact: 'Hard parts, like teeth, can turn to stone and last for millions of years.' },
  { id: 'leaf', name: 'Leaf impression', key: '🪨 Leaf impression study',
    clue: 'Look for the outline and little veins.',
    fact: 'A leaf can leave its shape in soft sediment, which may later turn to rock.' },
];

export function nextFossil(journal) {
  return FOSSILS.find(specimen => !journal[specimen.key]) || null;
}

export function excavation(specimen) {
  const uncovered = new Set();
  return {
    specimen, uncovered,
    get complete() { return uncovered.size === 9; },
    brush(tile) {
      if (!Number.isInteger(tile) || tile < 0 || tile >= 9) return false;
      const fresh = !uncovered.has(tile);
      uncovered.add(tile);
      return fresh;
    },
  };
}

export function initFossils(game, record, equipShovel, resetControls) {
  const $ = id => document.getElementById(id);
  const dialog = $('fossilBook'), board = $('fossilBoard'), art = $('fossilCanvas');
  const tiles = $('fossilTiles'), progress = $('fossilProgress'), shelf = $('fossilShelf');
  const start = $('fossilStart'), cancel = $('fossilCancel'), choices = $('fossilChoices'), message = $('fossilMessage');
  let armed = false, tray = null, pointer = null, viewed = null;

  for (let i = 0; i < 9; i++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.tile = String(i);
    b.className = 'soil';
    b.setAttribute('aria-label', 'Brush soil patch ' + (i + 1));
    // Keyboard activation and a normal tap both use the same brush logic.
    b.onclick = () => brush(i);
    tiles.append(b);
  }

  function refreshShelf() {
    shelf.replaceChildren();
    const found = FOSSILS.filter(f => game.journal[f.key]);
    $('fossilTally').textContent = found.length + '/' + FOSSILS.length;
    for (const specimen of FOSSILS) {
      const b = document.createElement('button');
      const icon = document.createElement('canvas');
      icon.width = icon.height = 90;
      icon.setAttribute('aria-hidden', 'true');
      const label = document.createElement('span');
      const known = !!game.journal[specimen.key];
      label.textContent = known ? specimen.name : 'Mystery';
      if (known) {
        drawFossil(icon, specimen.id);
        b.onclick = () => { if (!tray) { viewed = specimen; render(); } };
      } else {
        b.disabled = true;
        icon.hidden = true;
        b.classList.add('unknown');
      }
      b.setAttribute('aria-label', known ? 'Study ' + specimen.name : 'Unknown specimen');
      b.append(icon, label);
      shelf.append(b);
    }
  }

  function render() {
    const specimen = tray?.specimen || viewed;
    const recovered = tray?.complete;
    board.hidden = !specimen;
    tiles.hidden = !tray || recovered;
    choices.hidden = !recovered;
    start.hidden = !!tray && !recovered;
    cancel.hidden = !armed;
    if (specimen) drawFossil(art, specimen.id);
    if (tray) {
      for (let i = 0; i < 9; i++) {
        const clear = tray.uncovered.has(i);
        tiles.children[i].classList.toggle('brushed', clear);
        tiles.children[i].setAttribute('aria-label', clear ? 'Soil patch ' + (i + 1) + ', clear' : 'Brush soil patch ' + (i + 1));
        tiles.children[i].setAttribute('aria-disabled', String(clear));
        tiles.children[i].tabIndex = clear ? -1 : 0;
      }
      progress.textContent = tray.uncovered.size + ' of 9 patches cleared';
      message.textContent = recovered ? 'What did you uncover? ' + specimen.clue : 'Tap or swipe the dirt to brush it away.';
      if (recovered) {
        start.hidden = true;
        choices.replaceChildren();
        for (const choice of FOSSILS) {
          const b = document.createElement('button');
          b.textContent = choice.name;
          b.onclick = () => identify(choice);
          choices.append(b);
        }
      }
    } else {
      progress.textContent = '';
      message.textContent = viewed ? viewed.fact : armed
        ? 'Your shovel is ready. Dig on open grass.'
        : nextFossil(game.journal)
          ? 'Dig on open grass to uncover a mystery fossil. Collect all three field-guide studies.'
          : 'All three fossils studied! Tap a specimen to see it again.';
      start.hidden = !nextFossil(game.journal);
      start.textContent = armed ? 'Back to digging' : 'Take my shovel';
    }
  }

  function brush(tile) {
    if (!tray || !tray.brush(tile)) return;
    game.sfx('dig', .32);
    const b = tiles.children[tile];
    b.classList.add('brushed');
    b.setAttribute('aria-label', 'Soil patch ' + (tile + 1) + ', clear');
    b.setAttribute('aria-disabled', 'true');
    b.tabIndex = -1;
    progress.textContent = tray.uncovered.size + ' of 9 patches cleared';
    if (tray.complete) {
      render();
      choices.firstElementChild.focus();
    } else if (document.activeElement === b) {
      [...tiles.children].find((_, i) => !tray.uncovered.has(i))?.focus();
    }
  }

  function identify(choice) {
    if (!tray?.complete) return;
    if (choice !== tray.specimen) {
      message.textContent = 'Look at the shape and try again. ' + tray.specimen.clue;
      return;
    }
    viewed = tray.specimen;
    tray = null;
    armed = false;
    if (!game.journal[viewed.key]) {
      // Use the existing discovery path for the two familiar shovel finds.
      if (viewed.find && !game.journal[viewed.find]) record(viewed.find);
      record(viewed.key);
      game.sfx('win');
    }
    refreshShelf();
    render();
    message.textContent = 'You found it! ' + viewed.fact;
    $('fossilClose').focus();
  }

  function show() {
    resetControls();
    refreshShelf();
    render();
    if (!dialog.open) dialog.showModal();
  }

  $('fossilKit').onclick = () => {
    $('treasures').close();
    show();
  };
  $('fossilClose').onclick = () => dialog.close();
  dialog.onkeydown = e => e.stopPropagation();
  dialog.addEventListener('close', () => { pointer = null; });
  cancel.onclick = () => { armed = false; render(); };
  start.onclick = () => {
    armed = true;
    viewed = null;
    dialog.close();
    equipShovel();
    game.toast('Fossil kit ready! Dig on open grass.');
  };

  function brushAt(e) {
    const tile = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-tile]');
    if (tile && tiles.contains(tile)) brush(Number(tile.dataset.tile));
  }
  tiles.addEventListener('pointerdown', e => {
    if (pointer !== null || !e.isPrimary || e.button !== 0) return;
    pointer = e.pointerId;
    tiles.setPointerCapture(pointer);
    brushAt(e);
  });
  tiles.addEventListener('pointermove', e => { if (pointer === e.pointerId) brushAt(e); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    tiles.addEventListener(type, e => { if (pointer === e.pointerId) pointer = null; });
  }

  // Only an explicitly armed kit opens during a completed outside shovel dig.
  game.openFossil = () => {
    if (!armed || tray || document.querySelector('dialog[open]') ||
        !$('mapPanel').hidden || !$('settings').hidden || !$('codePanel').hidden ||
        !$('packMenu').hidden) return false;
    const specimen = nextFossil(game.journal);
    if (!specimen) return false;
    armed = false;
    viewed = null;
    tray = excavation(specimen);
    show();
    return true;
  };
  refreshShelf();
}
