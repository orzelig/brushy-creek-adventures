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
import { createRoom } from '../client/js/room.js';
import { requestPath } from './inputs.js';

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

// ---------- the online world ----------
// Who is in it and what they may send lives in client/js/room.js, shared with the iPad app's nearby games.
// The world is made when the first player arrives and forgotten after it has been empty for a while.
let world = null;
const theWorld = () => world ??= createRoom({ code: WORLD, max: MAX_PLAYERS, newKey: () => randomBytes(16).toString('hex') });
// What the room sees of a WebSocket: send only while it is open; close drops it at once.
const conn = ws => ws.conn ??= { send: s => { if (ws.readyState === 1) ws.send(s); }, close: () => ws.terminate() };

// When the page is hosted elsewhere (GitHub Pages), set ALLOWED_ORIGINS to its address, e.g. https://you.github.io
const ORIGINS = (process.env.ALLOWED_ORIGINS || '').split(',').map(o => o.trim().replace(/\/+$/, '')).filter(Boolean);
// The iPad app (docs/IPAD-APP.md) always connects from this address. No website can use it.
const APP_ORIGIN = 'capacitor://localhost';
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 2048, verifyClient: ({ origin }) => { const o = String(origin || '').replace(/\/+$/, ''); return !ORIGINS.length || o === APP_ORIGIN || ORIGINS.includes(o); } });
wss.on('connection', ws => {
  ws.alive = true; ws.count = 0;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('message', data => {
    if (++ws.count > 80) return;                       // per-second flood guard (reset below)
    let msg; try { msg = JSON.parse(data); } catch { return; }
    theWorld().handle(conn(ws), msg);
  });
  ws.on('close', () => world?.leave(conn(ws)));
  ws.on('error', () => {});
});
setInterval(() => world?.tick(), 100);                 // 10 Hz world updates
setInterval(() => { for (const ws of wss.clients) ws.count = 0; }, 1000);
setInterval(() => {
  for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); }
  if (world && !world.size && world.emptySince && Date.now() - world.emptySince > EMPTY_ROOM_TTL) world = null;
}, 30000);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Brushy Creek Adventures running:\n  This computer:  http://localhost:${PORT}`);
  for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) if (a.family === 'IPv4' && !a.internal) console.log(`  iPads on Wi-Fi: http://${a.address}:${PORT}`);
});
