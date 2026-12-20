// Brushy Creek Adventures – game server.
// Serves the web client and relays multiplayer state between everyone in the one shared online world.
// No accounts, no free-text chat: players only exchange positions, preset emotes and object states.
// Nothing is written to disk and players' IP addresses are never read, stored or logged here.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import os from 'node:os';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { nameOk, randomName } from '../client/js/names.js';
import { destinationName } from '../client/js/destinations.js';
import { requestPath, typedName, cleanLook, num, entityId, validState } from './inputs.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLIENT = path.join(ROOT, 'client');
const VENDOR = { '/vendor/three/': path.join(ROOT, 'node_modules', 'three') + path.sep };
const PORT = Number(process.env.PORT) || 8080;
const MAX_PLAYERS = Number(process.env.MAX_PLAYERS) || 40, WORLD = 'WORLD', EMPTY_ROOM_TTL = 30 * 60 * 1000;
// Where the game page lives. On Render the page itself is published by GitHub Pages, so this server only
// runs online play there and sends anyone who opens its address to the up-to-date game. GAME_URL overrides it.
export const GAME_URL = (process.env.GAME_URL ?? (process.env.RENDER ? 'https://orzelig.github.io/brushy-creek-adventures/' : '')).trim();
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon' };

// ---------- static files ----------
const cache = new Map();
function serve(req, res) {
  let url = requestPath(req.url);
  if (url === null) { res.writeHead(400); return res.end('Bad request'); }
  if (url === '/healthz') { res.writeHead(200, { 'content-type': 'text/plain' }); return res.end('ok'); }
  if (GAME_URL) { res.writeHead(302, { location: new URL('.' + url, GAME_URL).href, 'cache-control': 'no-cache' }); return res.end(); }
  if (url === '/') url = '/index.html';
  let file = null;
  for (const [prefix, dir] of Object.entries(VENDOR)) if (url.startsWith(prefix)) { file = path.join(dir, url.slice(prefix.length)); if (!file.startsWith(dir)) file = null; }
  if (!file && !url.startsWith('/vendor/')) { file = path.join(CLIENT, url); if (!file.startsWith(CLIENT + path.sep)) file = null; }
  if (!file) { res.writeHead(404); return res.end('Not found'); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end('Not found'); }
    const type = MIME[path.extname(file)] || 'application/octet-stream';
    const gz = /javascript|json|html|css|svg/.test(type) && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    const key = file + (gz ? ':gz' : ''), hit = cache.get(key);
    const send = buf => { res.writeHead(200, { 'content-type': type, 'content-length': buf.length, 'cache-control': 'no-cache', ...(gz ? { 'content-encoding': 'gzip' } : {}) }); res.end(buf); };
    if (hit && hit.mtime === st.mtimeMs) return send(hit.buf);
    fs.readFile(file, (e, data) => {
      if (e) { res.writeHead(500); return res.end('Error'); }
      const buf = gz ? zlib.gzipSync(data) : data; cache.set(key, { mtime: st.mtimeMs, buf }); send(buf);
    });
  });
}
const server = http.createServer(serve);

// ---------- rooms ----------
const rooms = new Map();
// Letters, digits and spaces only, 12 at most. A rude name is swapped for a friendly ready-made one.
const send = (ws, m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
const cast = (room, m, except) => { const s = JSON.stringify(m); for (const p of room.players.values()) if (p.ws && p.ws !== except && p.ws.readyState === 1) p.ws.send(s); };

// Two players may not have the same name at the same time (ignoring capitals and extra spaces).
const nameKey = n => n.toLowerCase().replace(/\s+/g, ' ').trim();
function freeName(room, base) {                              // "Maya" → "Maya 2", kept within 12 characters
  const taken = new Set([...room.players.values()].map(p => nameKey(p.name)));
  if (!taken.has(nameKey(base))) return base;
  for (let i = 2; i < 1000; i++) { const tail = ' ' + i, n = base.slice(0, 12 - tail.length).trim() + tail; if (!taken.has(nameKey(n))) return n; }
  return base;
}
function enter(ws, room, msg) {
  const typed = typedName(msg.name);
  let name = typed && nameOk(typed) ? typed : randomName();
  // Someone who reloaded the page comes back without their key: the place their old connection kept is let go.
  for (const p of [...room.players.values()]) if (!p.ws && nameKey(p.name) === nameKey(name)) { clearTimeout(p.gone); gone(room, p.id); }
  if (freeName(room, name) !== name) {
    // A name the player really typed is theirs to change. One we picked for them, or a reconnect, just gets a number.
    if (name === typed && !msg.re) return send(ws, { t: 'err', m: `Someone online is already called ${name}. Please pick a different name.` });
    name = freeName(room, name);
  }
  const id = room.nextId++, key = randomBytes(16).toString('hex');
  const me = { id, ws, name, key, look: cleanLook(msg.look), s: null };
  const others = [...room.players.values()].map(p => ({ id: p.id, name: p.name, look: p.look, s: p.s }));
  room.players.set(id, me); room.emptySince = 0; ws.room = room; ws.pid = id;
  send(ws, { t: 'joined', code: room.code, id, name: me.name, key, players: others, ents: room.ents });
  cast(room, { t: 'in', id, name: me.name, look: me.look }, ws);
}
// A player whose connection dropped for a moment comes back with the secret key they were given when they joined.
// They keep their number, name and anything they hold, and nobody sees them leave and come back.
const keyOk = k => typeof k === 'string' && /^[0-9a-f]{32}$/.test(k), GRACE = 20000;
function resume(ws, room, key) {
  for (const p of room.players.values()) if (p.key === key) {
    const old = p.ws; if (old) { old.room = null; try { old.terminate(); } catch {} }
    clearTimeout(p.gone); p.gone = 0; p.ws = ws; ws.room = room; ws.pid = p.id; room.emptySince = 0;
    const others = [...room.players.values()].filter(q => q !== p).map(q => ({ id: q.id, name: q.name, look: q.look, s: q.s }));
    send(ws, { t: 'joined', code: room.code, id: p.id, name: p.name, key, players: others, ents: room.ents });
    return true;
  }
  return false;
}
// A closed connection keeps its place for a few seconds in case it comes straight back; then the player has really left.
function leave(ws) {
  const room = ws.room; if (!room) return; ws.room = null;
  const p = room.players.get(ws.pid); if (!p || p.ws !== ws) return;
  p.ws = null; p.gone = setTimeout(() => { if (room.players.get(p.id) === p && !p.ws) gone(room, p.id); }, GRACE);
}
function gone(room, pid) {
  room.players.delete(pid);
  for (const [id, e] of Object.entries(room.ents)) if (e.holder === pid) { e.holder = 0; cast(room, { t: 'ent', id, holder: 0, x: e.x, z: e.z, h: e.h }); }
  cast(room, { t: 'out', id: pid });
  if (!room.players.size) room.emptySince = Date.now();
}
function handle(ws, msg) {
  const room = ws.room;
  if (!room) {
    if (msg.t === 'join' || msg.t === 'create') {            // everyone who plays online shares the one world
      let r = rooms.get(WORLD);
      if (!r) { r = { code: WORLD, players: new Map(), ents: Object.create(null), nextId: 1, emptySince: 0 }; rooms.set(WORLD, r); }
      if (keyOk(msg.key) && resume(ws, r, msg.key)) return;
      if (r.players.size >= MAX_PLAYERS) return send(ws, { t: 'err', m: 'The online world is full right now. Try again in a little while, or play alone.' });
      enter(ws, r, msg);
    }
    return;
  }
  const me = room.players.get(ws.pid); if (!me) return;
  switch (msg.t) {
    case 's':
      if (validState(msg.s)) {
        // Slot 9 holds a passenger's seat number or a driver's preset destination.
        if (typeof msg.s[9] === 'string' && !destinationName(msg.s[9])) msg.s[9] = 0;
        me.s = msg.s;
      }
      break;
    case 'e': if (num(msg.k)) cast(room, { t: 'e', id: me.id, k: msg.k | 0 }, ws); break;
    case 'fx': if (num(msg.k) && num(msg.d)) cast(room, { t: 'fx', id: me.id, k: msg.k | 0, d: msg.d | 0 }, ws); break;
    case 'take': {
      if (!entityId(msg.id)) return;
      const id = msg.id, e = room.ents[id];
      if (e && e.holder && room.players.has(e.holder) && e.holder !== me.id) return send(ws, { t: 'deny', id });
      room.ents[id] = { ...(e || {}), holder: me.id }; cast(room, { t: 'ent', id, holder: me.id }, ws); break;
    }
    case 'drop': {
      if (!entityId(msg.id)) return;
      const id = msg.id, e = room.ents[id];
      if (!e || e.holder !== me.id || !num(msg.x) || !num(msg.z) || !num(msg.h)) return;
      room.ents[id] = { x: msg.x, z: msg.z, h: msg.h, holder: 0 }; cast(room, { t: 'ent', id, ...room.ents[id] }, ws); break;
    }
    case 'ball': {
      if (!entityId(msg.id)) return;
      const id = msg.id;
      if (![msg.x, msg.z, msg.vx, msg.vz].every(num)) return;
      room.ents[id] = { x: msg.x, z: msg.z, vx: msg.vx, vz: msg.vz, holder: 0 }; cast(room, { t: 'ball', id, x: msg.x, z: msg.z, vx: msg.vx, vz: msg.vz }, ws); break;
    }
  }
}

// When the page is hosted elsewhere (GitHub Pages), set ALLOWED_ORIGINS to its address, e.g. https://you.github.io
const ORIGINS = (process.env.ALLOWED_ORIGINS || '').split(',').map(o => o.trim().replace(/\/+$/, '')).filter(Boolean);
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 2048, verifyClient: ({ origin }) => !ORIGINS.length || ORIGINS.includes(String(origin || '').replace(/\/+$/, '')) });
wss.on('connection', ws => {
  ws.alive = true; ws.count = 0;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('message', data => {
    if (++ws.count > 80) return;                       // per-second flood guard (reset below)
    let msg; try { msg = JSON.parse(data); } catch { return; }
    if (msg && typeof msg === 'object' && !Array.isArray(msg)) handle(ws, msg);
  });
  ws.on('close', () => leave(ws));
  ws.on('error', () => {});
});
setInterval(() => {                                    // 10 Hz world updates
  for (const room of rooms.values()) {
    if (room.players.size < 2) continue;
    const p = {}; for (const pl of room.players.values()) if (pl.s) p[pl.id] = pl.s;
    cast(room, { t: 'u', p });
  }
}, 100);
setInterval(() => { for (const ws of wss.clients) ws.count = 0; }, 1000);
setInterval(() => {
  for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); }
  const now = Date.now(); for (const [code, r] of rooms) if (!r.players.size && r.emptySince && now - r.emptySince > EMPTY_ROOM_TTL) rooms.delete(code);
}, 30000);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Brushy Creek Adventures running:\n  This computer:  http://localhost:${PORT}`);
  for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) if (a.family === 'IPv4' && !a.internal) console.log(`  iPads on Wi-Fi: http://${a.address}:${PORT}`);
});
