import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultUnits, setUnits, getUnits, howFar, howLong, howBig, scaleBar } from '../client/js/units.js';

test('players in the United States start with miles, everyone else with kilometres', () => {
  assert.equal(defaultUnits('en-US'), 'imperial');
  assert.equal(defaultUnits('es-us'), 'imperial');
  for (const lang of ['en-GB', 'en', 'he-IL', 'fr-FR', 'en-AU', 'us', '', undefined, null]) assert.equal(defaultUnits(lang), 'metric', String(lang));
});

test('the chosen system is used when none is given, and anything odd means metric', () => {
  assert.equal(setUnits('imperial'), 'imperial');
  assert.equal(howFar(1609), '1 mile');
  assert.equal(setUnits('metric'), 'metric');
  assert.equal(howFar(1609), '1.6 km');
  assert.equal(setUnits('furlongs'), 'metric');
  assert.equal(getUnits(), 'metric');
});

test('distances away in kilometres and metres', () => {
  const m = v => howFar(v, 'metric');
  assert.equal(m(0), '0 m');
  assert.equal(m(-4), '0 m');
  assert.equal(m(NaN), '0 m');
  assert.equal(m(5), '5 m');
  assert.equal(m(49.4), '49 m');
  assert.equal(m(123), '120 m');
  assert.equal(m(949), '950 m');
  assert.equal(m(950), '1 km');
  assert.equal(m(1609), '1.6 km');
  assert.equal(m(9949), '9.9 km');
  assert.equal(m(20000), '20 km');
});

test('distances away in miles and feet, with no "0.0 mi" or "1,234 ft"', () => {
  const i = v => howFar(v, 'imperial');
  assert.equal(i(0), '0 ft');
  assert.equal(i(5), '16 ft');
  assert.equal(i(40), '130 ft');
  assert.equal(i(122), '400 ft');
  assert.equal(i(296), '950 ft');
  assert.equal(i(300), '¼ mile');
  assert.equal(i(400), '¼ mile');
  assert.equal(i(950), '½ mile');
  assert.equal(i(1200), '¾ mile');
  assert.equal(i(1609), '1 mile');
  assert.equal(i(2500), '1½ miles');
  assert.equal(i(5000), '3 miles');
  assert.equal(i(20000), '12 miles');
  for (let v = 0; v < 30000; v += 7) assert.doesNotMatch(i(v), /0\.0|,|\d{4,}/, String(v));
  for (let v = 0; v < 30000; v += 7) assert.doesNotMatch(howFar(v, 'metric'), /0\.0|,|\d{4,}|\.0 /, String(v));
});

test('measured results read as whole words', () => {
  assert.equal(howLong(4.3, 'metric'), '4.3 metres');
  assert.equal(howLong(1, 'metric'), '1 metre');
  assert.equal(howLong(22, 'metric'), '22 metres');
  assert.equal(howLong(0, 'metric'), '0 metres');
  assert.equal(howLong(4.3, 'imperial'), '14 feet');
  assert.equal(howLong(.3, 'imperial'), '1 foot');
  assert.equal(howLong(22, 'imperial'), '72 feet');
});

test('small things in centimetres or inches', () => {
  assert.equal(howBig(.08, 'metric'), '8 cm');
  assert.equal(howBig(.47, 'metric'), '47 cm');
  assert.equal(howBig(.08, 'imperial'), '3 inches');
  assert.equal(howBig(.47, 'imperial'), '19 inches');
  assert.equal(howBig(0, 'imperial'), '1 inch');
});

test('the map scale bar is a round length in either system', () => {
  assert.deepEqual(scaleBar(true, 'metric'), { m: 50, label: '50 m' });
  assert.deepEqual(scaleBar(false, 'metric'), { m: 1000, label: '1 km' });
  assert.equal(scaleBar(true, 'imperial').label, '200 ft');
  assert.ok(Math.abs(scaleBar(true, 'imperial').m - 60.96) < .01);
  assert.equal(scaleBar(false, 'imperial').label, '½ mile');
  assert.ok(Math.abs(scaleBar(false, 'imperial').m - 804.67) < .01);
});
