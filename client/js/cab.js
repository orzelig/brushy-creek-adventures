// The screen inside the self-driving Cybercab: pick a place, play a mini game, music and lights.
// Parents: to add a mini game, write a function like stars() below and add it to GAMES.
import { howFar } from './units.js';
import { G, cabGo, cabStop, cabInfo, cabThing, cabLeave, cabRide, cabTeleport, TELEPORT_MIN } from './game.js';

const TUNES = [['do', 'mi', 'sol', 'mi', 'do', 'mi', 'sol', 'la'], ['sol', 'sol', 'la', 'sol', 'mi', 'do', 're', 'mi'], ['la', 'sol', 'mi', 're', 'do', 're', 'mi', 'sol']];
const GLOW = [0x7fd8ff, 0xff7ab8, 0x8aff8a, 0xffd23f, 0xb79bff, 0xffffff];
export function initCab({ W, places, getPin }) {
  const el = document.getElementById('cab'), joy = document.getElementById('joy'); let timers = [], view = 'home', tune = 0, glow = 0, tick = 0, hopT = [], arrived = '';
  const hop = document.getElementById('hop'), hopCv = hop.querySelector('canvas'), hopTx = hop.querySelector('p'), endHop = () => { hopT.forEach(clearTimeout); hopT = []; cancelAnimationFrame(hopRaf); hop.classList.remove('on'); };
  let hopRaf = 0;
  const later = (f, ms) => { const t = setTimeout(f, ms); timers.push(t); return t; }, clear = () => { timers.forEach(clearTimeout); timers = []; };
  const mk = (tag, cls, text, on) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; if (on) e.onclick = on; return e; };
  const frame = (title, back) => { clear(); el.textContent = ''; const box = mk('div', 'vw'); el.append(box); box.append(mk('h2', '', title)); const st = mk('div', 'st'); box.append(st); const body = mk('div'); box.append(body); if (back) box.append(mk('button', 'back', '‹ Back', () => show('home'))); return { st, body }; };
  const dests = () => { const list = [['🌊 The lake', W.spawn.x, W.spawn.z, 'the lake']]; const pin = getPin(); if (pin) list.unshift(['📍 My map pin', pin.x, pin.z, 'your pin']);
    for (const n of places) { const l = W.labels.find(v => v.n === n); if (!l) continue; const d = W.doors.get(n); list.push([n, d ? d[0] : l.x, d ? d[1] : l.z, n]); } return list; };
  const go = d => { arrived = ''; const { st, body } = frame('Cybercab'); st.textContent = `Finding the way to ${d[3]}…`; body.append(mk('div', 'bar spin')); G.sfx('blip');
    later(() => { if (cabGo(d[1], d[2], d[3])) { ['do', 'mi', 'sol'].forEach((n, i) => later(() => G.sfx(n), i * 140)); G.toast(`Buckle up! Driving to ${d[3]}.`); } show('home'); }, 350); };
  const status = (st, bar) => { const a = cabInfo(); st.textContent = a ? `Driving to ${a.name} · ${howFar(a.left)} to go` : arrived ? `You have arrived at ${arrived}.` : 'No steering wheel. Just tell me where to go!'; if (bar) { bar.hidden = !a; if (a) bar.firstChild.style.width = Math.round((1 - a.left / a.L) * 100) + '%'; } return !!a; };

  const VIEWS = {
    home() { if (cabRide()) return show('rider'); const { st, body } = frame('Cybercab'); const bar = mk('div', 'bar'); bar.append(mk('i')); body.append(bar); const g = mk('div', 'g'); body.append(g); let was = status(st, bar);
      g.append(mk('button', 'go', '🗺 Take me to…', () => show('places')), mk('button', '', '🎮 Mini games', () => show('games')),
        mk('button', '', '🎵 Music', () => { const t = TUNES[tune++ % TUNES.length]; t.forEach((n, i) => later(() => G.sfx(n), i * 230)); cabThing(4); }),
        mk('button', '', '🌈 Lights', () => { const m = G.me.vehModel && G.me.vehModel.userData.glow; if (m) m.material.color.setHex(GLOW[++glow % GLOW.length]); G.sfx('pop'); cabThing(5); }));
      const far = () => { const a = cabInfo(); return !!a && !a.wait && !a.hop && a.left >= TELEPORT_MIN; };
      const tp = mk('button', 'wide', '✨ Teleport there', () => { if (cabTeleport()) { G.sfx('pop'); tp.hidden = true; } }); tp.hidden = !far(); g.append(tp);      // only if the rider asks: otherwise the cab drives the whole way
      const stop = mk('button', 'wide', '⏹ Stop here', () => { cabStop(); endHop(); G.toast('The cab pulls over.'); show('home'); }); stop.hidden = !was; g.append(stop);
      const out = mk('button', 'wide go', '🚪 Get out here', () => { arrived = ''; cabLeave(); }); out.hidden = was || !arrived; g.append(out);
      tick = setInterval(() => { const on = status(st, bar); tp.hidden = !far(); if (on !== was) { was = on; stop.hidden = !on; out.hidden = on || !arrived; } }, 250); },
    rider() { const { st, body } = frame('Cybercab'), g = mk('div', 'g'); body.append(g);      // a friend got in first, so they choose where it goes
      const say = () => { const r = cabRide(); if (r) st.textContent = r.dest ? `Riding with ${r.name} to ${r.dest}.` : `Riding with ${r.name}. They pick where the cab goes.`; }; say(); tick = setInterval(say, 500);
      g.append(mk('button', '', '🎮 Mini games', () => show('games')), mk('button', '', '🎵 Music', () => { const t = TUNES[tune++ % TUNES.length]; t.forEach((n, i) => later(() => G.sfx(n), i * 230)); cabThing(4); }), mk('button', 'wide go', '🚪 Get out here', () => cabLeave())); },
    places() { const { body } = frame('Take me to…', true); const l = mk('div', 'rows'); body.append(l); const all = dests();
      l.append(mk('button', 'go', '🎲 Surprise me', () => go(all[1 + Math.floor(Math.random() * (all.length - 1))]))); for (const d of all) l.append(mk('button', '', d[0], () => go(d))); },
    games() { const { st, body } = frame('Mini games', true); st.textContent = 'Something to play on the way.'; const l = mk('div', 'rows'); body.append(l);
      l.append(mk('button', '', '⭐ Pop the Stars', () => show('stars')), mk('button', '', '🃏 Memory Match', () => show('match')), mk('button', '', '🎹 Copy the Tune', () => show('simon'))); },
    // tap the star before it moves – 10 in 20 seconds wins
    stars() { const { st, body } = frame('Pop the Stars', true); const g = mk('div', 'g g3'); body.append(g); let score = 0, at = -1, left = 20, over = false; const cells = [];
      const move = () => { if (over) return; if (at >= 0) cells[at].textContent = ''; let n; do n = Math.floor(Math.random() * 9); while (n === at); at = n; cells[at].textContent = '⭐'; later(move, 950); };
      for (let i = 0; i < 9; i++) { const b = mk('button', 'cell', '', () => { if (over || i !== at) return; score++; G.sfx('pop'); b.textContent = ''; at = -1; st.textContent = `${score} stars · ${left} s`; }); cells.push(b); g.append(b); }
      const sec = () => { left--; st.textContent = `${score} stars · ${left} s`; if (left > 0) return later(sec, 1000); over = true; if (at >= 0) cells[at].textContent = ''; st.textContent = score >= 10 ? `You popped ${score} stars. You win!` : `You popped ${score} stars. Pop 10 to win.`; if (score >= 10) { G.sfx('win'); cabThing(1); } body.append(mk('button', 'go wide', 'Play again', () => show('stars'))); };
      st.textContent = 'Tap the star! Pop 10 to win.'; later(move, 500); later(sec, 1000); },
    // find the six pairs
    match() { const { st, body } = frame('Memory Match', true); const g = mk('div', 'g g4'); body.append(g); const pics = ['🐢', '🦆', '🚲', '🛶', '🌳', '⭐'], deck = [...pics, ...pics]; for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
      let open = [], found = 0, moves = 0, lock = false; st.textContent = 'Find the six pairs.';
      deck.forEach(pic => { const b = mk('button', 'cell', '❔', () => { if (lock || b.dataset.up) return; b.dataset.up = 1; b.textContent = pic; open.push(b); G.sfx('blip'); if (open.length < 2) return; moves++; const [a, c] = open; open = [];
        if (a.textContent === c.textContent) { found++; a.classList.add('lit'); c.classList.add('lit'); st.textContent = `${found} of 6 pairs`; if (found === 6) { st.textContent = `All six pairs in ${moves} turns!`; G.sfx('win'); cabThing(2); body.append(mk('button', 'go wide', 'Play again', () => show('match'))); } }
        else { lock = true; later(() => { for (const x of [a, c]) { x.textContent = '❔'; delete x.dataset.up; } lock = false; }, 800); } }); g.append(b); }); },
    // watch the pads light up, then tap them in the same order – five rounds wins
    simon() { const { st, body } = frame('Copy the Tune', true); const g = mk('div', 'g'); body.append(g); const notes = ['do', 'mi', 'sol', 'la'], cols = ['#e2392f', '#3f8fe0', '#4fb043', '#ffc93c'], seq = [], pads = []; let pos = 0, mine = false;
      const flash = i => { pads[i].classList.add('lit'); G.sfx(notes[i]); later(() => pads[i].classList.remove('lit'), 300); };
      const round = () => { mine = false; pos = 0; seq.push(Math.floor(Math.random() * 4)); st.textContent = `Round ${seq.length - 1} of 5: watch…`; seq.forEach((n, i) => later(() => flash(n), 600 + i * 520)); later(() => { mine = true; st.textContent = `Round ${seq.length - 1} of 5: your turn!`; }, 600 + seq.length * 520); };
      for (let i = 0; i < 4; i++) { const b = mk('button', 'cell pad', '', () => { if (!mine) return; flash(i); if (seq[pos] !== i) { mine = false; st.textContent = 'Oops! That was a different note.'; body.append(mk('button', 'go wide', 'Try again', () => show('simon'))); return; }
        if (++pos < seq.length) return; if (seq.length >= 6) { mine = false; st.textContent = 'Perfect! You copied the whole tune.'; G.sfx('win'); cabThing(3); body.append(mk('button', 'go wide', 'Play again', () => show('simon'))); } else later(round, 700); }); b.style.background = cols[i]; pads.push(b); g.append(b); }
      seq.push(Math.floor(Math.random() * 4)); round(); },
  };
  function show(v) { clearInterval(tick); view = v; VIEWS[v](); }
  G.onCab = inside => { clear(); clearInterval(tick); endHop(); arrived = ''; el.hidden = !inside; joy.style.visibility = inside ? 'hidden' : ''; if (inside) { show('home'); ['mi', 'sol'].forEach((n, i) => setTimeout(() => G.sfx(n), 120 + i * 130)); } };
  G.onArrive = name => { arrived = name; ['sol', 'mi', 'do', 'sol'].forEach((n, i) => setTimeout(() => G.sfx(n), 250 + i * 150)); if (view === 'home' || view === 'places' || view === 'games') show('home'); };
  // Teleport: the screen fades to a little map with the cab moving along its route, and fades back near the end.
  G.onHop = (a, jump, done) => {
    endHop(); hopTx.textContent = `Teleporting to ${a.name}…`; hop.classList.add('on');
    const mm = W.minimap, p = a.p; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
    const cw = hopCv.width, ch = hopCv.height, pad = 160, sc = Math.min(cw / (x1 - x0 + pad * 2), ch / (z1 - z0 + pad * 2)), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, X = x => (x - mx) * sc + cw / 2, Z = z => (z - mz) * sc + ch / 2, c = hopCv.getContext('2d');
    const from = a.d / a.L, to = a.hop ? a.hop[1] / a.L : (a.L - 320) / a.L, t0 = performance.now(), T = 3200;
    const at = f => { const d = f * a.L, acc = a.acc; let i = 0; while (i < acc.length - 2 && acc[i + 1] < d) i++; const t = (d - acc[i]) / (acc[i + 1] - acc[i] || 1); return [p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * t, p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * t]; };
    const draw = () => { const f = Math.min(1, (performance.now() - t0) / T), e = f * f * (3 - 2 * f), w = cw / sc / 1, h = ch / sc;
      c.fillStyle = '#a5dc74'; c.fillRect(0, 0, cw, ch); c.drawImage(mm.canvas, mm.X(mx - w / 2), mm.Z(mz - h / 2), w * mm.MS, h * mm.MS, 0, 0, cw, ch);
      c.lineCap = c.lineJoin = 'round'; c.strokeStyle = '#ffffff'; c.lineWidth = 9; c.beginPath(); for (let i = 0; i < p.length; i += 2) i ? c.lineTo(X(p[i]), Z(p[i + 1])) : c.moveTo(X(p[i]), Z(p[i + 1])); c.stroke(); c.strokeStyle = '#2f6fe0'; c.lineWidth = 5; c.stroke();
      const [ex, ez] = at(1); c.fillStyle = '#e2392f'; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(X(ex), Z(ez), 9, 0, 6.3); c.fill(); c.stroke();
      const [qx, qz] = at(from + (to - from) * e); c.fillStyle = '#e9c46a'; c.strokeStyle = '#14181d'; c.lineWidth = 4; c.beginPath(); c.arc(X(qx), Z(qz), 12, 0, 6.3); c.fill(); c.stroke(); c.font = '18px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('🚕', X(qx), Z(qz) + 1);
      if (f < 1) hopRaf = requestAnimationFrame(draw); };
    draw(); hopT.push(setTimeout(jump, 700), setTimeout(() => { hop.classList.remove('on'); done(); }, T + 500));
  };
}
