import test from 'node:test';
import assert from 'node:assert/strict';
import { findGroups, placeGroups, thingsDoneList, ideas, TABS } from '../client/js/scrapbook.js';

const groups = [['🎣', 'Fish', ['Bluegill', 'Sunfish']], ['🐞', 'Bugs', ['Ladybug']]];
const journal = { Bluegill: 2, Ladybug: 1, 'Slide Ride': 3, '📍 Champion Park': 1, '📍 Great Oaks Elementary School': 1, '📍 H-E-B': 1,
  '✅ Fly a kite': 1, '🧭 lake': 2, '💎 lake': 1, '🪧 ranger': 1, '📖 Bird book': 1 };

test('the scrapbook has four tabs', () => assert.deepEqual(TABS.map(t => t[0]), ['ideas', 'finds', 'places', 'stamps']));

test('finds are sorted by kind, with no counts and nothing from other pages', () => {
  assert.deepEqual(findGroups(journal, groups), [
    { icon: '🎣', title: 'Fish', items: ['Bluegill'] },
    { icon: '🐞', title: 'Bugs', items: ['Ladybug'] },
    { icon: '🎈', title: 'More fun', items: ['Slide Ride'] },
  ]);
  assert.deepEqual(findGroups({}, groups), []);
});

test('places are sorted into parks, schools and the rest', () => {
  assert.deepEqual(placeGroups(journal, new Set(['Champion Park'])).map(g => [g.title, g.items]),
    [['Parks', ['Champion Park']], ['Schools', ['Great Oaks Elementary School']], ['Shops and more', ['H-E-B']]]);
});

test('ideas skip what is done and come from different places', () => {
  const hints = [['Fly a kite', 'in a park'], ['Swing', 'in a playground'], ['Slide', 'in a playground'], ['Fish', 'at the lake']];
  assert.deepEqual(thingsDoneList(journal), ['Fly a kite']);
  const got = ideas(journal, hints, () => 0);
  assert.equal(got.length, 2);
  assert.ok(!got.some(t => t.startsWith('Fly a kite')));
});
