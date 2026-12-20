// One shared world: who is in it, what they hold, and what they may send. No networking here.
// The online server (server/server.js) runs one for everyone online, and in the app the iPhone or iPad that
// starts "Play with a friend nearby" runs one for the devices next to it (nearby.js).
// A connection is any object with send(text) and close(); the room keeps its own notes on it.
import { nameOk, randomName } from './names.js';
import { destinationName } from './destinations.js';
import { typedName, cleanLook, num, entityId, validState } from './checks.js';

const GRACE = 20000;                                         // a dropped player keeps their place this long
const keyOk = k => typeof k === 'string' && /^[0-9a-f]{32}$/.test(k);
// Two players may not have the same name at the same time (ignoring capitals and extra spaces).
const nameKey = n => n.toLowerCase().replace(/\s+/g, ' ').trim();

export function createRoom({ code = 'WORLD', max = 40, newKey, full = 'The online world is full right now. Try again in a little while, or play alone.', taken = 'online' } = {}) {
  const players = new Map(), ents = Object.create(null), seat = new Map();   // seat: connection → { pid }
  let nextId = 1, emptySince = 0;
  const say = (conn, m) => { try { conn.send(JSON.stringify(m)); } catch {} };
  const cast = (m, except) => { const s = JSON.stringify(m); for (const p of players.values()) if (p.conn && p.conn !== except) try { p.conn.send(s); } catch {} };

  function freeName(base) {                                 // "Maya" → "Maya 2", kept within 12 characters
    const used = new Set([...players.values()].map(p => nameKey(p.name)));
    if (!used.has(nameKey(base))) return base;
    for (let i = 2; i < 1000; i++) { const tail = ' ' + i, n = base.slice(0, 12 - tail.length).trim() + tail; if (!used.has(nameKey(n))) return n; }
    return base;
  }
  function gone(pid) {
    players.delete(pid);
    for (const [id, e] of Object.entries(ents)) if (e.holder === pid) { e.holder = 0; cast({ t: 'ent', id, holder: 0, x: e.x, z: e.z, h: e.h }); }
    cast({ t: 'out', id: pid });
    if (!players.size) emptySince = Date.now();
  }
  function enter(conn, msg) {
    const typed = typedName(msg.name);
    let name = typed && nameOk(typed) ? typed : randomName();
    // Someone who reloaded the page comes back without their key: the place their old connection kept is let go.
    for (const p of [...players.values()]) if (!p.conn && nameKey(p.name) === nameKey(name)) { clearTimeout(p.gone); gone(p.id); }
    if (freeName(name) !== name) {
      // A name the player really typed is theirs to change. One we picked for them, or a reconnect, just gets a number.
      if (name === typed && !msg.re) return say(conn, { t: 'err', m: `Someone ${taken} is already called ${name}. Please pick a different name.` });
      name = freeName(name);
    }
    const id = nextId++, key = newKey();
    const me = { id, conn, name, key, look: cleanLook(msg.look), s: null };
    const others = [...players.values()].map(p => ({ id: p.id, name: p.name, look: p.look, s: p.s }));
    players.set(id, me); emptySince = 0; seat.set(conn, id);
    say(conn, { t: 'joined', code, id, name: me.name, key, players: others, ents });
    cast({ t: 'in', id, name: me.name, look: me.look }, conn);
  }
  // A player whose connection dropped for a moment comes back with the secret key they were given when they joined.
  // They keep their number, name and anything they hold, and nobody sees them leave and come back.
  function resume(conn, key) {
    for (const p of players.values()) if (p.key === key) {
      const old = p.conn; if (old) { seat.delete(old); try { old.close(); } catch {} }
      clearTimeout(p.gone); p.gone = 0; p.conn = conn; seat.set(conn, p.id); emptySince = 0;
      const others = [...players.values()].filter(q => q !== p).map(q => ({ id: q.id, name: q.name, look: q.look, s: q.s }));
      say(conn, { t: 'joined', code, id: p.id, name: p.name, key, players: others, ents });
      return true;
    }
    return false;
  }
  return {
    get size() { return players.size; },
    get emptySince() { return emptySince; },
    // Everything a connection sends comes through here, already parsed from JSON.
    handle(conn, msg) {
      if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return;
      const pid = seat.get(conn);
      if (pid === undefined) {
        if (msg.t !== 'join' && msg.t !== 'create') return;   // everyone shares the one world
        if (keyOk(msg.key) && resume(conn, msg.key)) return;
        if (players.size >= max) return say(conn, { t: 'err', m: full });
        return enter(conn, msg);
      }
      const me = players.get(pid); if (!me) return;
      switch (msg.t) {
        case 's':
          if (validState(msg.s)) {
            // Slot 9 holds a passenger's seat number or a driver's preset destination.
            if (typeof msg.s[9] === 'string' && !destinationName(msg.s[9])) msg.s[9] = 0;
            me.s = msg.s;
          }
          break;
        case 'e': if (num(msg.k)) cast({ t: 'e', id: me.id, k: msg.k | 0 }, conn); break;
        case 'fx': if (num(msg.k) && num(msg.d)) cast({ t: 'fx', id: me.id, k: msg.k | 0, d: msg.d | 0 }, conn); break;
        case 'take': {
          if (!entityId(msg.id)) return;
          const id = msg.id, e = ents[id];
          if (e && e.holder && players.has(e.holder) && e.holder !== me.id) return say(conn, { t: 'deny', id });
          ents[id] = { ...(e || {}), holder: me.id }; cast({ t: 'ent', id, holder: me.id }, conn); break;
        }
        case 'drop': {
          if (!entityId(msg.id)) return;
          const id = msg.id, e = ents[id];
          if (!e || e.holder !== me.id || !num(msg.x) || !num(msg.z) || !num(msg.h)) return;
          ents[id] = { x: msg.x, z: msg.z, h: msg.h, holder: 0 }; cast({ t: 'ent', id, ...ents[id] }, conn); break;
        }
        case 'ball': {
          if (!entityId(msg.id)) return;
          const id = msg.id;
          if (![msg.x, msg.z, msg.vx, msg.vz].every(num)) return;
          ents[id] = { x: msg.x, z: msg.z, vx: msg.vx, vz: msg.vz, holder: 0 }; cast({ t: 'ball', id, x: msg.x, z: msg.z, vx: msg.vx, vz: msg.vz }, conn); break;
        }
      }
    },
    // A closed connection keeps its place for a few seconds in case it comes straight back; then the player has really left.
    leave(conn) {
      const pid = seat.get(conn); if (pid === undefined) return; seat.delete(conn);
      const p = players.get(pid); if (!p || p.conn !== conn) return;
      p.conn = null; p.gone = setTimeout(() => { if (players.get(p.id) === p && !p.conn) gone(p.id); }, GRACE);
    },
    // Ten times a second: everyone's position to everyone (nothing to send with fewer than two players).
    tick() {
      if (players.size < 2) return;
      const p = {}; for (const pl of players.values()) if (pl.s) p[pl.id] = pl.s;
      cast({ t: 'u', p });
    },
  };
}
