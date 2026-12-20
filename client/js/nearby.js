// Play with a friend nearby (iPhone and iPad app only). One iPhone or iPad starts a game and keeps the shared world for everyone
// (the same rules the online server uses, room.js); up to three more close by join it, iPhones and iPads alike. They talk
// directly over Bluetooth and Wi-Fi through the app's native part (NearbyPlugin.swift): no internet,
// no server, and nobody outside the room. NearbyNet works like Net (net.js), so the game can't tell the difference.
import { createRoom } from './room.js';

const cap = () => window.Capacitor;
/** True in the iPhone and iPad app, where the native part is there. */
export const nearbyAvailable = () => !!(window.BCA_APP && cap()?.isPluginAvailable?.('Nearby'));
const call = (method, options = {}) => cap().nativePromise('Nearby', method, options);
const on = (event, fn) => cap().addListener('Nearby', event, fn);
const newKey = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');

export const FULL = 'This game is full. Four players can play together.';

export class NearbyNet {
  constructor(onMsg) { this.on = onMsg; this.open = false; this.subs = []; this.timer = 0; this.host = null; this.room = null; }

  listen(event, fn) { this.subs.push(on(event, fn)); }
  async quiet() { clearInterval(this.timer); this.timer = 0; for (const s of this.subs.splice(0)) try { (await s)?.remove?.(); } catch {} }

  /** Start a game on this iPad. Resolves with the 'joined' message, like Net.connect. */
  async startGame(first) {
    await this.quiet();
    const room = this.room = createRoom({ code: 'NEARBY', max: 4, newKey, full: FULL, taken: 'nearby' });
    const peers = new Map();                                 // iPad id → its connection in the room
    const peer = id => peers.get(id) || peers.set(id, { send: s => call('send', { to: id, data: s }), close: () => call('drop', { id }) }).get(id);
    this.listen('message', ({ from, data }) => { let m; try { m = JSON.parse(data); } catch { return; } room.handle(peer(from), m); });
    this.listen('peer', ({ id, state }) => { if (state === 'gone' && peers.has(id)) { room.leave(peers.get(id)); peers.delete(id); } });
    await call('host', { name: first.name });
    this.timer = setInterval(() => room.tick(), 100);
    // This iPad is a player in its own room too; its messages arrive a moment later, like a network's would.
    let answer;
    const joined = new Promise(r => { answer = r; });
    this.self = { send: s => setTimeout(() => { const m = JSON.parse(s); if (m.t === 'joined' || m.t === 'err') answer(m); if (m.t !== 'err') this.on(m); }), close() {} };
    this.open = true;
    room.handle(this.self, first);
    return joined;
  }

  /** Look for games nearby. found(list) is called with [{id, name}] whenever the list changes. */
  async look(name, found) {
    await this.quiet();
    const games = new Map();
    const tell = () => found([...games.entries()].map(([id, n]) => ({ id, name: n })));
    this.listen('found', ({ id, name: n }) => { games.set(id, n); tell(); });
    this.listen('lost', ({ id }) => { games.delete(id); tell(); });
    await call('browse', { name });
    tell();
  }

  /** Join a game that look() found. Resolves with 'joined' or an 'err' (m: 'offline' if the iPad could not be reached). */
  join(id, first) {
    return new Promise(resolve => {
      let done = false; const finish = m => { if (!done) { done = true; clearTimeout(wait); resolve(m); } };
      const wait = setTimeout(() => finish({ t: 'err', m: 'offline' }), 25000);
      this.host = id;
      this.listen('peer', ({ id: who, state }) => {
        if (who !== this.host) return;                         // other guests in the game don't matter here
        if (state === 'connected' && !this.open) { this.open = true; call('send', { to: id, data: JSON.stringify(first) }); }
        if (state === 'gone') { const was = this.open; this.open = false; finish({ t: 'err', m: 'offline' }); if (was) this.on({ t: 'gone', m: 'The game you joined has ended. You can keep exploring on your own.' }); }
      });
      this.listen('message', ({ from, data }) => {
        if (from !== this.host) return;
        let m; try { m = JSON.parse(data); } catch { return; }
        if (m.t === 'joined' || m.t === 'err') finish(m);
        if (m.t !== 'err') this.on(m);
      });
      call('join', { id }).catch(() => finish({ t: 'err', m: 'offline' }));
    });
  }

  send(o) {
    if (!this.open) return;
    if (this.room) this.room.handle(this.self, o);
    else call('send', { to: this.host, data: JSON.stringify(o) });
  }

  async close() { this.open = false; this.room = null; this.host = null; await this.quiet(); try { await call('stop'); } catch {} }
}
