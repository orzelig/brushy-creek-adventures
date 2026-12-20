// The scrapbook: its own little book with four tabs, opened from the backpack.
//   Ideas  – three things to try next, and the things you have done
//   Finds  – what you caught, spotted, dug up or tasted, sorted by kind
//   Places – the places you have been, sorted into parks, schools and the rest
//   Stamps – treasure hunt prizes and the play boards you found
// Only one gentle number (how many things you have done). No "× 5", no "of 105".

// Journal keys that belong to other pages (places, things done, hunts, boards, the bird book).
const OTHER_PAGE = /^(📍|✅|🧭|💎 |🪧 |📖 )/u;
const SCHOOL = /school|elementary|academy|montessori|kids|children|learning|preschool|daycare/i;

export const TABS = [['ideas', '💡 Ideas'], ['finds', '🔎 Finds'], ['places', '📍 Places'], ['stamps', '🏅 Stamps']];

// Finds sorted into the groups the game knows, in that order; anything else goes under More fun.
export function findGroups(journal, groups) {
  const have = Object.keys(journal).filter(k => !OTHER_PAGE.test(k) && journal[k] > 0);
  const used = new Set(), out = [];
  for (const [icon, title, names] of groups) {
    const items = names.filter(n => have.includes(n));
    items.forEach(n => used.add(n));
    if (items.length) out.push({ icon, title, items });
  }
  const more = have.filter(n => !used.has(n));
  if (more.length) out.push({ icon: '🎈', title: 'More fun', items: more });
  return out;
}

// Places you have been: parks first, then schools, then everything else.
export function placeGroups(journal, parkNames) {
  const been = Object.keys(journal).filter(k => k.startsWith('📍')).map(k => k.replace(/^📍\s*/u, ''));
  const parks = been.filter(n => parkNames.has(n)), schools = been.filter(n => !parkNames.has(n) && SCHOOL.test(n));
  const rest = been.filter(n => !parks.includes(n) && !schools.includes(n));
  return [['🌳', 'Parks', parks], ['🏫', 'Schools', schools], ['🏪', 'Shops and more', rest]]
    .filter(([, , items]) => items.length).map(([icon, title, items]) => ({ icon, title, items }));
}

// Things done, by their button label.
export const thingsDoneList = journal => Object.keys(journal).filter(k => k.startsWith('✅ ') && journal[k] > 0).map(k => k.slice(2));

// Up to three ideas, each from a different kind of place.
export function ideas(journal, hints, random = Math.random) {
  const left = hints.filter(([label]) => !journal['✅ ' + label]);
  const offset = Math.floor(random() * left.length), where = new Set(), out = [];
  for (let j = 0; j < left.length && out.length < 3; j++) {
    const [label, at] = left[(offset + j) % left.length];
    if (where.has(at)) continue;
    where.add(at);
    out.push(`${label} (${at})`);
  }
  return out;
}

export function initScrapbook({ game, groups, hints, parkNames, thingsDone, hunts, boards, openBoard, resetControls, realHere }) {
  let parks;
  const $ = id => document.getElementById(id), book = $('scrapBook'), page = $('scrapPage'), bar = $('scrapTabs');
  let tab = 'ideas';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const section = (icon, title, items) => {
    const box = el('section', 'scrapGroup');
    box.append(el('h3', '', `${icon} ${title}`));
    const chips = el('div', 'scrapChips');
    for (const t of items) chips.append(el('span', '', t));
    box.append(chips);
    return box;
  };
  const empty = text => el('p', 'scrapEmpty', text);

  const pages = {
    ideas() {
      const out = [], n = thingsDone();
      out.push(el('p', 'scrapLead', n ? `You have done ${n} things. Here are some ideas for what to try next:` : 'Here are some ideas to try:'));
      const list = el('div', 'scrapIdeas');
      for (const t of ideas(game.journal, hints)) list.append(el('p', '', t));
      out.push(list);
      const done = thingsDoneList(game.journal);
      if (done.length) out.push(section('✅', 'Things you did', done));
      return out;
    },
    finds() {
      const g = findGroups(game.journal, groups);
      return g.length ? g.map(x => section(x.icon, x.title, x.items))
        : [empty('Go fishing, dig, catch bugs or look for birds with your binoculars. What you find goes here.')];
    },
    places() {
      const out = [], here = realHere?.();
      // The park you are standing in: real things volunteers mapped there, with a tick for each one you spotted.
      if (here) {
        const box = el('section', 'scrapGroup scrapHere');
        box.append(el('h3', '', `🔎 Real things in ${here.park}`), el('p', 'scrapLead', 'People really mapped these here. Can you spot them? A sparkle floats over each one.'));
        const chips = el('div', 'scrapChips');
        for (const t of here.things) chips.append(el('span', t.got ? 'got' : '', `${t.icon} ${t.text}${t.got ? ' ✔' : ''}`));
        box.append(chips);
        out.push(box);
      }
      const g = placeGroups(game.journal, parks ??= parkNames());
      if (g.length) out.push(...g.map(x => section(x.icon, x.title, x.items)));
      else out.push(empty('Walk or ride somewhere new. Every place you visit goes here.'));
      return out;
    },
    stamps() {
      const out = [], h = hunts();
      if (h.treasures.length) out.push(section('💎', 'Treasure hunt prizes', h.treasures));
      if (h.going.length) out.push(section('🧭', 'Hunts you started', h.going));
      const found = boards().filter(b => b.found);
      if (found.length) {
        const box = el('section', 'scrapGroup');
        box.append(el('h3', '', '🪧 Play boards'));
        const grid = el('div', 'scrapBoards');
        for (const b of found) {
          const card = el('button', 'scrapBoard');
          card.dataset.color = b.color;
          card.append(el('span', 'scrapBoardIcon', b.icon), el('strong', '', b.title), el('span', '', b.stamped ? '✓ Stamp!' : 'Games to try'));
          card.setAttribute('aria-label', `${b.title}, ${b.stamped ? 'stamp earned' : 'games to try'}`);
          card.onclick = () => openBoard(b.id);
          grid.append(card);
        }
        box.append(grid);
        out.push(box);
      }
      if (h.found < h.total || !found.length) out.push(empty('Look for treasure chests and play boards out in the world. Walk up to one to start!'));
      return out;
    },
  };

  const buttons = TABS.map(([id, label]) => {
    const b = el('button', '', label);
    b.setAttribute('role', 'tab');
    b.dataset.tab = id;
    b.onclick = () => show(id);
    bar.append(b);
    return b;
  });

  function show(id) {
    tab = id;
    for (const b of buttons) { const on = b.dataset.tab === id; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; }
    page.replaceChildren(...pages[id]());
    page.scrollTop = 0;
  }

  $('scrapClose').onclick = () => book.close();
  book.onkeydown = e => e.stopPropagation();
  $('scrapBtn').onclick = () => { resetControls(); show(tab); book.showModal(); };
  // Keep the open page up to date when something new is found.
  const onDiscovery = game.onDiscovery;
  game.onDiscovery = () => { onDiscovery?.(); if (book.open) show(tab); };
  return { open: id => { show(id || tab); if (!book.open) book.showModal(); } };
}
