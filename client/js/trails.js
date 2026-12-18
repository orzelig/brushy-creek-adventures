// Treasure hunts a child finds out in the world. Each hunt is plain data: where its
// chest stands, the clues in order and the treasure at the end. Add a hunt by adding
// an entry to TRAILS. Everything here runs without a browser, so the tests can play it.
// Distances are game metres (x east, z south). One "step" in a clue is one metre.
export const distance = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);
export const bearing = (a, b) => Math.atan2(b.x - a.x, a.z - b.z);

// Kinds of clue:
//   go    walk to (x, z). by: 'water' means paddle or swim there.
//   use   stand at (x, z) holding backpack item `item` and tap the button. hidden: no flag,
//         and the button only changes once the right tool is out. from: count steps from here.
//   ask   answer `q` from `choices` (answer is the index) while standing at (x, z).
//   do    do something the game already has: any scrapbook key in `keys` going up.
//   tune  listen to `notes` sounds at (x, z) and play them back.
// Every clue has a riddle (`clue`), gentler `hints` for a wrong guess or a tap on
// "Give me a hint", and `win`, said when it is solved. Nothing here can be failed.
// mark: 'flag' (default), 'raft', 'chest' or 'none' is what stands at the place;
// see: how close you must be before it shows.
export const TRAILS = [
  { id: 'lake', name: 'Lake treasure hunt', x: -87, z: 96,
    story: 'A note in the chest says: “I hid my best treasure near this lake. Follow my eight clues. Look, count and think!”',
    treasure: { name: 'Lake lantern', icon: '🏮', story: 'A little lantern that glows like the sun on the water. You solved all eight clues!' },
    steps: [
      { kind: 'go', x: -92.3, z: 116, r: 4.5,
        clue: 'I am a road made of wood. I go out over the water, but I never get wet. Walk to my far end.',
        hints: ['Look for the fishing dock on the lake.'],
        win: 'Yes! The dock is a road made of wood.' },
      { kind: 'use', item: 7, x: -92.3, z: 116, r: 5.5, mark: 'none', label: 'Look at the lake',
        clue: 'Something small floats far out on the lake. Stay at the end of the dock and look with your binoculars.',
        hints: ['Tap Backpack, then Binoculars. Then tap the big round button.'],
        win: 'You see a little raft with a red flag!' },
      { kind: 'go', by: 'water', mark: 'raft', see: 400, x: -104, z: 174, r: 7,
        clue: 'A bottle sits on the raft with the red flag. You can not walk there. What floats and has a paddle?',
        hints: ['Hop in a kayak by the dock.', 'Paddle out to the red flag.'],
        win: 'There is a note in the bottle!' },
      { kind: 'ask', x: -71.2, z: 82.4, r: 10, mark: 'none',
        clue: 'The note says: “Find the yellow sun on the ground, where water jumps up. Count the jets in the ring around the sun.”',
        q: 'How many jets are in the ring?', choices: ['6', '7', '8', '9'], answer: 2,
        hints: ['The yellow sun is the middle of the splash pad, close to the dock.', 'Do not count the jet in the middle. Walk all the way around the ring.', 'Some jets are hiding low. Wait for them to jump up.'],
        win: 'Eight jets! You count well.' },
      { kind: 'use', item: 3, hidden: true, mark: 'none', from: { x: -71.2, z: 82.4 }, x: -71.2, z: 52.4, r: 4.5, label: 'Dig here',
        clue: 'Stand on the yellow sun. Walk 30 steps north. Then dig with your shovel. The N on your little map shows north.',
        hints: ['The number at the top counts your steps from the sun.', 'Walk so the red arrow on your little map points up at the N.', 'Take out your shovel. The big button says “Dig here” at the right spot.'],
        win: 'Clunk! You dug up a tin box with a clue inside.' },
      { kind: 'go', x: -111.4, z: 36.3, r: 4.5,
        clue: 'From the spot where you dug, walk west. Find the picnic table that has a bench for a friend.',
        hints: ['West is to the left when N is at the top of your little map.', 'Look near the path, not far from where you dug.'],
        win: 'A clue is stuck under the table!' },
      { kind: 'do', keys: ['Slide Ride'], x: 73.4, z: -126, r: 5,
        clue: 'I have steps, but I am not a house. You go up me slowly and come down fast. Find me and take a ride!',
        hints: ['It is a slide. Look for the playground at the north end of the park.', 'Walk up to the slide and tap “Slide!”'],
        win: 'Wheee! From the top you saw something gold by the swings.' },
      { kind: 'tune', notes: 4, mark: 'chest', see: 80, x: 70.5, z: -119, r: 4,
        clue: 'The gold chest by the swings has a music lock. Listen to its tune, then play it back.',
        hints: ['Watch which shapes light up. Say them out loud as they play.'],
        win: 'Click! The music lock opens.' },
    ] },
];

const onFoot = me => !me.veh && !me.ride && !me.dive;
const afloat = me => me.veh?.type === 'kayak' || !!me.wasSwim;

// One child's way through one hunt. Progress lives in the scrapbook: '🧭 id' counts the
// clues solved and '💎 id' is the treasure. A replay never erases or doubles either.
export function quest(trail, journal, note, random = Math.random) {
  const steps = trail.steps, key = '🧭 ' + trail.id, prize = '💎 ' + trail.id;
  let index = journal[prize] ? steps.length : Math.min(journal[key] || 0, steps.length);
  let active = false, hints = 0, base = 0, tune = null, misses = 0;
  const tally = step => step.keys.reduce((n, k) => n + (journal[k] || 0), 0);
  function enter() {
    const step = steps[index];
    hints = misses = 0;
    base = step?.kind === 'do' ? tally(step) : 0;
    tune = step?.kind === 'tune' ? Array.from({ length: step.notes }, () => Math.floor(random() * 4)) : null;
  }
  function solve() {
    const step = steps[index++];
    if ((journal[key] || 0) < index) note(key);
    const won = index === steps.length;
    if (won) { active = false; if (!journal[prize]) note(prize); }
    enter();
    return { step, won };
  }
  const placed = step => step.x !== undefined;
  const q = {
    trail,
    get active() { return active; },
    get count() { return index; },
    get saved() { return journal[prize] ? steps.length : Math.min(journal[key] || 0, steps.length); },
    get done() { return !!journal[prize]; },
    get step() { return steps[index]; },
    get tune() { return tune; },
    get hints() { return steps[index] ? steps[index].hints.slice(0, hints) : []; },
    // After the last written hint, the arrow at the top simply points the way.
    get needle() { const s = steps[index]; return !!s && placed(s) && hints > s.hints.length; },
    get moreHints() { const s = steps[index]; return !!s && hints < s.hints.length + (placed(s) ? 1 : 0); },
    start() { if (index === steps.length) index = 0; active = true; enter(); },
    pause() { active = false; },
    hint() { if (q.moreHints) hints++; },
    ready(me) { const s = steps[index]; return !!s && (s.by === 'water' ? afloat(me) : onFoot(me)); },
    near(me) { const s = steps[index]; return active && !!s && placed(s) && distance(me, s) <= s.r; },
    // Call often while walking: arriving somewhere, or doing the thing a clue asked for.
    walk(me) {
      const s = steps[index];
      if (!active || !s) return;
      if (s.kind === 'go' && q.near(me) && q.ready(me)) return solve();
      if (s.kind === 'do' && tally(s) > base) return solve();
    },
    use(me) {
      const s = steps[index];
      if (active && s?.kind === 'use' && me.item === s.item && q.near(me) && q.ready(me)) return solve();
    },
    answer(i) {
      const s = steps[index];
      if (!active || s?.kind !== 'ask') return;
      if (i === s.answer) return solve();
      q.hint();
    },
    // Two misses make the tune one note shorter, down to three.
    play(notes) {
      if (!active || !tune) return;
      if (notes.length === tune.length && notes.every((n, i) => n === tune[i])) return solve();
      if (++misses % 2 === 0 && tune.length > 3) tune.pop();
    },
  };
  return q;
}

// What the scrapbook shows: how many hunts are finished, never where the others are.
export function trailBook(journal, trails = TRAILS) {
  const won = trails.filter(t => journal['💎 ' + t.id]);
  return {
    found: won.length, total: trails.length,
    treasures: won.map(t => t.treasure.icon + ' ' + t.treasure.name),
    going: trails.filter(t => journal['🧭 ' + t.id] && !journal['💎 ' + t.id])
      .map(t => `${t.name}: clue ${Math.min(journal['🧭 ' + t.id], t.steps.length - 1) + 1} of ${t.steps.length}`),
  };
}
