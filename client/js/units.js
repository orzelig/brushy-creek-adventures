// Miles or kilometres: every distance the player reads goes through here.
// The world is measured in metres; these helpers turn metres into short, friendly words.
// Parents: to show a new distance, call howFar(), howLong() or howBig() instead of writing "m" yourself.

const FT = 3.28084, MILE = 1609.344;
let system = 'metric';

// Imperial for players whose browser says they are in the United States, metric for everyone else.
export function defaultUnits(lang) { return /-us$/i.test(String(lang || '')) ? 'imperial' : 'metric'; }
export function setUnits(s) { system = s === 'imperial' ? 'imperial' : 'metric'; return system; }
export function getUnits() { return system; }

const near = (v, step) => Math.max(0, Math.round(v / step) * step);
const FRACTION = ['', '¼', '½', '¾'];
function miles(m) {
  const mi = m / MILE, q = mi < 2 ? near(mi, .25) : mi < 10 ? near(mi, .5) : near(mi, 1);
  const whole = Math.floor(q), part = FRACTION[Math.round((q - whole) * 4)];
  return (whole || !part ? whole : '') + part + (q <= 1 ? ' mile' : ' miles');
}

// How far away something is: "40 m", "1.2 km", "about 400 ft" style, "½ mile", "3 miles".
export function howFar(m, s = system) {
  m = Math.max(0, +m || 0);
  if (s === 'imperial') {
    const ft = m * FT;
    if (ft < 975) return (ft < 50 ? Math.round(ft) : ft < 300 ? near(ft, 10) : near(ft, 50)) + ' ft';
    return miles(m);
  }
  if (m < 950) return (m < 50 ? Math.round(m) : near(m, 10)) + ' m';
  const km = m < 9950 ? Math.round(m / 100) / 10 : Math.round(m / 1000);
  return km + ' km';
}

// A measured result, like a jump or a throw: "4.3 metres", "72 metres", "14 feet".
export function howLong(m, s = system) {
  m = Math.max(0, +m || 0);
  if (s === 'imperial') { const ft = Math.round(m * FT); return ft + (ft === 1 ? ' foot' : ' feet'); }
  const v = m < 10 ? Math.round(m * 10) / 10 : Math.round(m);
  return v + (v === 1 ? ' metre' : ' metres');
}

// Something small, like a fish: "23 cm", "9 inches".
export function howBig(m, s = system) {
  m = Math.max(0, +m || 0);
  if (s === 'imperial') { const inch = Math.max(1, Math.round(m * FT * 12)); return inch + (inch === 1 ? ' inch' : ' inches'); }
  return Math.max(1, Math.round(m * 100)) + ' cm';
}

// The map's scale bar: a round length in the chosen system, in metres, with its label.
export function scaleBar(close, s = system) {
  if (s === 'imperial') return close ? { m: 200 / FT, label: '200 ft' } : { m: MILE / 2, label: '½ mile' };
  return close ? { m: 50, label: '50 m' } : { m: 1000, label: '1 km' };
}
