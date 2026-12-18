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
//   ask   answer `q` from `choices` (answer is the index) while standing at (x, z). With no
//         place it is a memory question: answer it anywhere.
//   do    do something the game already has: any scrapbook key in `keys` going up, or a real
//         game in `did` (goal, hit, catch, hopscotch: see G.did in sports.js). Works indoors too.
//   tune  listen to `notes` sounds at (x, z) and play them back.
// Every clue has a riddle (`clue`), gentler `hints` for a wrong guess or a tap on
// "Give me a hint", and `win`, said when it is solved. Nothing here can be failed.
// mark: 'flag' (default), 'raft', 'chest' or 'none' is what stands at the place;
// see: how close you must be before it shows; peek: { x, z, r } the only spot it can be seen from.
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
  { id: 'sports', name: 'Sports day hunt', x: -748, z: 228,
    story: 'A coach left a note in the chest: “Can you play like a champ? Count, kick, hit and catch. Then find my gold chest!”',
    treasure: { name: 'Sports day medal', icon: '🏅', story: 'A shiny medal with a ball on it. You kicked, hit and caught your way to the end!' },
    steps: [
      { kind: 'ask', x: -870, z: 255, r: 80, mark: 'none',
        clue: 'Walk along the soccer fields and count every goal you see.',
        q: 'How many soccer goals are there?', choices: ['4', '5', '6', '8'], answer: 2,
        hints: ['Walk from one end of the fields to the other.', 'There are three fields. Each one has a goal at each end.'],
        win: 'Six goals! Now you know the fields.' },
      { kind: 'do', did: ['goal'],
        clue: 'Now score a goal! Kick a ball into any goal.',
        hints: ['Each field has a ball. Run into it to kick it.', 'Kick it from close to the goal.'],
        win: 'GOAL! The coach would cheer for that.' },
      { kind: 'go', x: -652, z: 288, r: 26,
        clue: 'Find a field that is dirt, not grass. Players run round the bases there.',
        hints: ['It is east of the soccer fields.', 'Look for the red flag on the dirt.'],
        win: 'You found the baseball field.' },
      { kind: 'do', did: ['hit'],
        clue: 'Grab a bat! Tap the big button for a pitch. Swing and hit the ball.',
        hints: ['Stand on the dirt field. The button says “Hit a home run”.', 'Tap “Swing!” just as the ball gets to you.'],
        win: 'Crack! What a hit.' },
      { kind: 'do', did: ['catch'],
        clue: 'Good players catch too. Catch a fly ball on the dirt field.',
        hints: ['Tap the big button until it says “Catch a fly ball”.', 'Run to the yellow ring before the ball comes down.'],
        win: 'Got it! Right in the glove.' },
      { kind: 'ask', mark: 'chest', see: 90, from: { x: -652, z: 288 }, x: -652, z: 222, r: 6,
        clue: 'From the middle of the dirt field, walk 66 steps north. The gold chest has a number lock.',
        q: 'Lock: the goals you counted, then the soccer fields.', choices: ['6 3', '3 6', '6 4', '4 3'], answer: 0,
        hints: ['The N on your little map shows north.', 'You counted the goals at the first clue.', 'There were three soccer fields.'],
        win: 'Click! The number lock opens.' },
    ] },
  { id: 'creek', name: 'Creek and woods hunt', x: 1296, z: -222,
    story: 'A note in the chest says: “South Brushy Creek runs through this park. Bring your bug net and your magnifier, and look closely!”',
    treasure: { name: 'Wooden owl', icon: '🦉', story: 'A little owl carved from wood. It watched you look, count and paddle.' },
    steps: [
      { kind: 'ask', x: 1305, z: -285, r: 75, mark: 'none',
        clue: 'Little play areas hide all over this park. Find them and count the slides.',
        q: 'How many slides are there?', choices: ['3', '4', '5', '6'], answer: 2,
        hints: ['Each play area has a swing, a slide and a spring horse.', 'Two play areas are very close together. Count both!', 'Walk north from this chest, then look west too.'],
        win: 'Five slides! You found every one.' },
      { kind: 'use', item: 6, x: 1335, z: -205, r: 14, label: 'Catch a bug',
        clue: 'Bugs like shade. Go into the trees by the creek and catch one with your bug net.',
        hints: ['The trees are south of the play areas, by the water.', 'Take out your bug net. Tap the big button by the red flag.'],
        win: 'A shiny beetle! You let it go again.' },
      { kind: 'go', by: 'water', mark: 'raft', see: 200, x: 1268, z: -151, r: 8,
        clue: 'Find a kayak by the creek. Paddle west on the creek to the raft with a red flag.',
        hints: ['A kayak waits on the bank near the trees.', 'West is left when N is at the top of your little map.'],
        win: 'There is a note on the raft!' },
      { kind: 'use', item: 11, x: 1289, z: -134, r: 8, label: 'Look closely',
        clue: 'The note says: “Get out on the south bank, by the red flag. Look at the ground with your magnifier.”',
        hints: ['Paddle to the shore, then hop off.', 'Take out the magnifier and tap the big button.'],
        win: 'You see a tiny snail. On its shell is an arrow that points to the gold chest!' },
      { kind: 'ask', mark: 'chest', see: 60, x: 1212, z: -131, r: 5,
        clue: 'A path crosses the creek to the west. The gold chest waits just past it. Its lock asks what you saw.',
        q: 'Which one did you NOT see on this hunt?', choices: ['A slide', 'A bug', 'A raft', 'A fire truck'], answer: 3,
        hints: ['Think about each clue, one at a time.'],
        win: 'Right! No fire trucks in the woods today.' },
    ] },
  { id: 'school', name: 'School day hunt', x: 3197, z: 1296,
    story: 'A note in the chest says: “School is fun! Read, add, hop and remember. Do it all and my gold chest is yours.”',
    treasure: { name: 'Golden apple', icon: '🍎', story: 'A golden apple for the best student in Brushy Creek. You read, added, hopped and remembered!' },
    steps: [
      { kind: 'go', x: 3238, z: 1265, r: 4,
        clue: 'I am a tiny house on a post. I am full of books, and you may borrow one. Find me by the school.',
        hints: ['Look near the front door of Great Oaks Elementary.', 'It is the little library, near the flagpole.'],
        win: 'The little library!' },
      { kind: 'do', keys: ['✅ Borrow a book', '✅ Leave a book for a friend'],
        clue: 'Borrow a book from the little library.',
        hints: ['Stand by the little library and tap the big button.', 'Empty your hands first: tap Backpack, then Hands.'],
        win: 'A good book. Next, some math!' },
      { kind: 'do', keys: ['✅ Solve a sum'],
        clue: 'Go into the school. Find the whiteboard and solve a sum.',
        hints: ['Walk to the front door and tap “Go inside”.', 'Tap the big button at the whiteboard until it says “Solve a sum”.'],
        win: 'You brought the ducklings together!' },
      { kind: 'ask', x: 3196, z: 1413, r: 6, mark: 'none',
        clue: 'Go out to the blacktop behind the school. Find the hopscotch.',
        q: 'How many rows are wide enough for two feet?', choices: ['1', '2', '3', '4'], answer: 1,
        hints: ['Most rows are one box for one foot.', 'Look for rows with two boxes side by side.'],
        win: 'Two! There you land with both feet.' },
      { kind: 'do', did: ['hopscotch'],
        clue: 'Now play hopscotch all the way up and back again.',
        hints: ['Stand on the hopscotch and tap “Play hopscotch”.', 'Tap “Hop!” each time you land.'],
        win: 'There and back again. Well hopped!' },
      { kind: 'ask', mark: 'chest', see: 60, x: 3228, z: 1418, r: 5,
        clue: 'The gold chest is by the swings under a blue shade. Its lock asks about your school day.',
        q: 'What did you do first, then next, then last?', choices: ['Book, sum, hop', 'Hop, book, sum', 'Sum, hop, book', 'Book, hop, sum'], answer: 0,
        hints: ['First you went to the little library.', 'Then you went inside to the whiteboard.'],
        win: 'Right! What a great school day.' },
    ] },
  { id: 'fire', name: 'Fire station hunt', x: 3722, z: -1052,
    story: 'A note in the chest says: “Firefighters help us every day. Come and help the crew at the station!”',
    treasure: { name: 'Toy fire truck', icon: '🚒', story: 'A little red fire truck with a ladder that goes up. Thank you for helping the crew!' },
    steps: [
      { kind: 'go', x: 3692, z: -1080, r: 6,
        clue: 'I am big and red. I carry a long ladder and a hose. Find me at the station.',
        hints: ['It is a truck, parked by the station door.'],
        win: 'The fire truck!' },
      { kind: 'do', keys: ['✅ Try on a helmet', '✅ Spray the hose', '✅ Climb the ladder'],
        clue: 'Help the crew. Try on a helmet, spray the hose or climb the ladder.',
        hints: ['Hop in the fire truck. Tap the small button that says Helmet.', 'Tap it again to spray the hose and climb the ladder.'],
        win: 'You look ready to help!' },
      { kind: 'do', keys: ['✅ Slide down the fire pole'],
        clue: 'Go inside the station. The crew goes down fast, with no stairs. How? Try it!',
        hints: ['Tap “Go inside” at the station door.', 'Look for the shiny pole and slide down it.'],
        win: 'Whoosh! Down in two seconds.' },
      { kind: 'ask',
        clue: 'Inside the station there is a rack of gear. Count the red helmets on top. Then come out and tap the clue at the top.',
        q: 'How many helmets are on the gear rack?', choices: ['2', '3', '4', '6'], answer: 2,
        hints: ['The rack has a sign that says Gear.', 'Each coat has one helmet above it.'],
        win: 'Four helmets, ready for the crew.' },
      { kind: 'do', keys: ['✅ Salute the flag', '✅ Say the pledge'],
        clue: 'Go back outside. Find the flag that flies high by the door and salute it.',
        hints: ['The flagpole is right next to the fire truck.', 'Empty your hands first: tap Backpack, then Hands.'],
        win: 'The flag waves back at you.' },
      { kind: 'ask', mark: 'chest', see: 60, x: 3722, z: -1082, r: 5,
        clue: 'Walk around to the back of the station, away from the road. A gold chest sits on the grass. Its lock asks an important number.',
        q: 'If there is a fire, what number do you call?', choices: ['411', '911', '119', '711'], answer: 1,
        hints: ['It is nine, one, one.'],
        win: 'Yes! Call 911 for help. Get out and stay out.' },
    ] },
  { id: 'pool', name: 'Splash and play hunt', x: 3918, z: 322,
    story: 'A note in the chest says: “Cat Hollow Park has a pool, courts and swings. Splash, count and look closely!”',
    treasure: { name: 'Rainbow shell', icon: '🐚', story: 'A shell that shines like a rainbow. You splashed, counted and spotted it all!' },
    steps: [
      { kind: 'go', x: 3836, z: 362, r: 12,
        clue: 'I am full of water, but I am not a lake or a creek. You can swim in me, but no fish live here.',
        hints: ['Look in Cat Hollow Park, by the playground.', 'It is the swimming pool!'],
        win: 'The pool!' },
      { kind: 'do', keys: ['✅ Cannonball!', '✅ Play Marco Polo', '✅ Dive for rings', '✅ Float on a noodle'],
        clue: 'Jump in and play! Make a big cannonball splash.',
        hints: ['Walk into the pool. Tap the big button.', 'Empty your hands first: tap Backpack, then Hands.'],
        win: 'Biggest splash of the summer!' },
      { kind: 'ask', x: 3872, z: 281, r: 30, mark: 'none',
        clue: 'Dry off and find the three courts. Count the hoops and the nets.',
        q: 'How many hoops and nets are there in all?', choices: ['2', '3', '4', '6'], answer: 2,
        hints: ['One court has a low net, one has two hoops, one has a high net.', 'Hoops: 2. Nets: 2. Add them up!'],
        win: 'Four! Two hoops and two nets.' },
      { kind: 'do', keys: ['Slide Ride'],
        clue: 'Go to the playground and take a ride down the slide.',
        hints: ['The playground is next to the pool.', 'Walk up to the slide and tap “Slide!”'],
        win: 'Wheee!' },
      { kind: 'go', from: { x: 3884, z: 352 }, x: 3962, z: 355, r: 5,
        clue: 'From the bottom of the slide, walk 80 steps east. Look for a picnic table.',
        hints: ['The number at the top counts your steps from the slide.', 'East is right when N is at the top of your little map.'],
        win: 'The picnic table! A clue is under it.' },
      { kind: 'ask', mark: 'chest', see: 70, peek: { x: 3887, z: 358, r: 3 }, x: 3935, z: 392, r: 5,
        clue: 'The note says: “Sit on a swing. Only from there can you see the gold chest.” Its lock is a pattern.',
        q: 'Splash, splash, hop. Splash, splash, hop. Splash, splash, … what is next?', choices: ['Splash', 'Hop', 'Swim', 'Slide'], answer: 1,
        hints: ['The swings are at the playground by the slide.', 'Say the pattern out loud. What comes after two splashes?'],
        win: 'Hop! The pattern lock opens.' },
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
  const tally = step => (step.keys || []).reduce((n, k) => n + (journal[k] || 0), 0);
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
    // Can the clue be answered here? A memory question can be answered anywhere.
    here(me) { const s = steps[index]; return active && !!s && (placed(s) ? q.near(me) && q.ready(me) : true); },
    // Call often while walking: arriving somewhere, or doing the thing a clue asked for.
    walk(me) {
      const s = steps[index];
      if (!active || !s) return;
      if (s.kind === 'go' && q.near(me) && q.ready(me)) return solve();
      if (s.kind === 'do' && tally(s) > base) return solve();
    },
    did(name) {
      const s = steps[index];
      if (active && s?.kind === 'do' && s.did?.includes(name)) return solve();
    },
    use(me) {
      const s = steps[index];
      if (active && s?.kind === 'use' && me.item === s.item && q.near(me) && q.ready(me)) return solve();
    },
    answer(i, me) {
      const s = steps[index];
      if (!active || s?.kind !== 'ask' || me && !q.here(me)) return;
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
