// Original cut-paper artwork. A tile has a 96 × 60 diamond top. Its left
// and right faces use different shades so a stack is legible without shadows.
const colors = {
  w: ['#ffcc75', '#dc8743', '#a3562d', '#995322'],
  s: ['#dde7ee', '#8ca5b6', '#617991', '#4b6378'],
  g: ['#a6db54', '#76b745', '#45893a', '#518739'],
  f: ['#7cce57', '#55a542', '#2d7f44', '#43823c'],
  water: ['#4ccbef', '#1baad8', '#118bbf', '#178fc0']
};
const top = 'M0-30 48 0 0 30-48 0Z';
const tree = (x, y, s) => `<use href="#creekPine" transform="translate(${x} ${y}) scale(${s})"/>`;
const accents = {
  w: '<path d="M-32 10 16-20M-16 20 32-10M-28-10-19-4M3 6l8 5M-10-16l6 4" fill="none" stroke="#c37c36" stroke-width="2"/><path d="M-19 13 22-13" stroke="#ffe6a1" stroke-width="3"/>',
  s: '<path d="M-25-6-5-18 1-14-19-2ZM8-4l9-6 6 4-9 6ZM-9 9l13-8 9 5-13 8Z" fill="#b3c4d0"/><path d="M6 17 25 5" stroke="#fff" stroke-width="3"/>',
  g: '<path d="M-22 1l-4-7 7 5 3-9 1 11M11 9l-3-5 7 4 3-6 1 7" fill="#68a638"/><path d="M7-10l7-4 6 4-7 4Z" fill="#d8f46b"/>',
  f: '<path d="M-1 8Q-16 9-20-2Q-6-3-1 8M0 8Q8-5 20-6Q18 7 0 8" fill="#247c4d"/>',
  water: '<path stroke="#d3faff" stroke-width="3" stroke-linecap="round" d="M-25-1l10-6m5-3 3-2M1 12l16-10"/><path d="M-4-2l6-4 7 4-6 4Z" fill="#95f2ff"/>'
};

const flower = `<path d="M0 7V-11" stroke="#286f39" stroke-width="5"/>
  <g fill="#ff6892" stroke="#ba395e" stroke-width="1.5">
    <circle cy="-23" r="8"/><circle cx="-10" cy="-15" r="8"/><circle cx="10" cy="-15" r="8"/>
    <circle cx="-6" cy="-4" r="8"/><circle cx="6" cy="-4" r="8"/>
  </g><circle cy="-13" r="8" fill="#ffdd54" stroke="#fa9b21" stroke-width="2"/><circle cx="-2" cy="-15" r="3" fill="#fff5c2"/>`;
const flag = `<ellipse rx="21" ry="8" fill="#446f2e" opacity=".35"/>
  <path d="M0 2v-45" stroke="#663c2d" stroke-linecap="round" stroke-width="5"/>
  <path d="M2-42Q15-48 32-37L23-30 31-20Q13-30 2-23Z" fill="#f65044" stroke="#a33030" stroke-width="2"/>
  <path d="M5-38q7-2 16 1" stroke="#ff9985" fill="none" stroke-width="3"/>
  <circle cy="-45" r="4.5" fill="#ffdb40" stroke="#955229" stroke-width="2"/>`;

export const turtle = `<g transform="translate(-3 0)" stroke-linejoin="round">
  <ellipse rx="30" ry="10" fill="#185243" opacity=".3"/>
  <path fill="#6bba4d" stroke="#14523f" stroke-width="2.3" d="M-19-14l-13-3 11 11m5 0q-10 9-1 11t11-9M3-3Q-3 9 8 9T15-4"/>
  <path d="M-23-6Q-21-32-3-32T18-8Q-2 6-23-6" fill="#218a61" stroke="#164d3d" stroke-width="3"/>
  <path d="M-11-27-1-30 6-22 1-14-11-15-15-21ZM-20-12l6-7 2 6-2 5ZM4-13l5-8 5 10-10 4Z" fill="#9adc55"/>
  <path d="M-24-7Q-7 3 16-6" fill="none" stroke="#ffe184" stroke-width="4"/>
  <ellipse cx="20" cy="-9" rx="14" ry="12" fill="#b0e85f" stroke="#165438" stroke-width="2.6"/>
  <circle cx="19" cy="-12" r="4.2" fill="#14363c"/><circle cx="20" cy="-13" r="1.6" fill="white"/>
  <path d="M24-6Q28-2 32-6" fill="none" stroke="#175342" stroke-width="2"/>
</g>`;

export const landscape = `<defs>
  <linearGradient id="creekSky" x2="0" y2="1"><stop stop-color="#81def4"/><stop offset=".42" stop-color="#e3f9ec"/><stop offset="1" stop-color="#a6dfb3"/></linearGradient>
  <g id="creekPine">
    <path d="M-3 0v-23h6V0Z" fill="#866c43"/>
    <path d="M0-57-19-12Q0-5 19-12Z" fill="#398b68"/>
    <path d="M0-65-15-27Q0-19 16-27Z" fill="#5db77d"/>
    <path d="M0-63 0-26 15-27Z" fill="#4da574"/>
  </g>
  <g id="creekCloud" fill="#fff">
    <rect x="-37" y="-5" rx="9" width="79" height="17"/><circle cx="-18" cy="-2" r="12"/><circle cx="4" cy="-7" r="18"/><circle cx="24" cy="1" r="10"/>
  </g>
</defs>
<rect width="520" height="422" fill="url(#creekSky)"/>
<circle cx="455" cy="53" r="33" fill="#ffec9c"/><circle cx="455" cy="53" r="25" fill="#ffda61"/>
<use href="#creekCloud" x="80" y="42"/><use href="#creekCloud" transform="translate(396 66) scale(.68)"/>
<use href="#creekCloud" transform="translate(169 87) scale(.53)"/>
<path d="M0 130Q64 52 182 145Q365 58 520 110V235H0" fill="#91d6af"/>
<path d="M0 135Q95 105 186 163Q410 146 520 109V400H0" fill="#79c99a"/>
${tree(18, 159, 1.2)}${tree(54, 158, .84)}${tree(94, 160, .48)}
${tree(431, 151, .65)}${tree(462, 151, 1.1)}${tree(495, 152, .84)}
<path d="M0 157Q320 132 520 153V422H0Z" fill="#c2efc5"/>
<ellipse cx="261" cy="316" rx="203" ry="53" fill="#9cd6a8"/>
<path d="M12 240 260 88 508 240 260 406Z" fill="#86c696"/>`;

function sides(code, offset) {
  const [, light, dark] = colors[code];
  return `<g transform="translate(0 ${offset})">
    <path fill="${light}" d="M-48 0 0 30V53L-48 23Z"/>
    <path fill="${dark}" d="M0 30 48 0V23L0 53Z"/>
    <path d="M-48 0V23L0 53L48 23V0" fill="none" stroke="#183e38" stroke-opacity=".32" stroke-width="1.5"/>
    <path d="M-33 17l10 6m8 10 5 3M12 34l12-7" stroke="#fff" opacity=".24" stroke-width="3"/>
  </g>`;
}

function face(code) {
  return `<path class="buildFace" d="${top}" fill="${colors[code][0]}" stroke="${colors[code][3]}" stroke-width="1.8" stroke-linejoin="round"/>
    <g pointer-events="none"><path d="M-43 0 0-27 43 0" fill="none" stroke="#fff" opacity=".55" stroke-width="3"/>${accents[code]}</g>`;
}

const flatFace = code => `<g transform="matrix(.8125 -.8125 1.3 1.3 0 0)">${face(code)}</g>`;

export function mirrorTile(code) {
  return `<svg aria-hidden="true" viewBox="-39 -39 78 78">
    ${flatFace(code === '.' ? 'water' : code)}
    ${code === 'f' ? '<g transform="translate(0 10) scale(1.3)">' + flower + '</g>' : ''}
  </svg>`;
}

export function tileArt(i, stack, water, flat, animate) {
  const topCode = stack.at(-1) || (water ? 'water' : 'g');
  let base = '', detail = '';
  if (!flat) {
    // The shared soil layer is one step below the waterline.
    base = [...('s' + (water ? '' : 'g') + stack)].reverse().map((c, j) => sides(c, 23 * j)).join('');
  }
  if (i === 14) detail = flag;
  else if (topCode === 'f') detail = flower;
  else if (topCode === 'water' && (i === 1 || i === 23)) detail = '<ellipse cx="9" cy="-5" rx="15" ry="8" fill="#42ab70"/><ellipse cx="7" cy="-7" rx="13" ry="6" fill="#a2de59"/>';
  if (flat && stack) detail += `<circle cx="22" cy="22" r="13" fill="#103e43"/><text x="22" y="28" text-anchor="middle" fill="white" font-size="18" font-weight="800">${stack.length}</text>`;
  const surface = flat ? flatFace(topCode) : face(topCode);
  return base + `<g class="${animate ? 'buildPop' : ''}">${surface}<g pointer-events="none">${detail}</g></g>`;
}

export function toolArt(code) {
  const icon = code === '-' ?
    '<path fill="#df5d43" stroke="#92311f" stroke-width="3" d="M-37 5 1-32 37 4 6 35H-8Z"/><path fill="#fff2cb" stroke="#92311f" stroke-width="3" d="M-37 5-20-12 16 24 6 35H-8Z"/>' :
    sides(code, 0) + face(code) + (code === 'f' ? flower : '');
  return `<svg viewBox="-54 -37 108 94" aria-hidden="true">${icon}</svg>`;
}

export function stars(earned) {
  return [1, 2, 4].map(bit => `<svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 1 15 8 23 9 17 15 19 23 12 19 5 23 7 15 1 9 9 8Z" stroke-linejoin="round"
          fill="${earned & bit ? '#ffd03d' : '#f0eddd'}" stroke="${earned & bit ? '#ac5a12' : '#978d69'}"/>
  </svg>`).join('');
}
