import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';

const PORT = 18000 + Math.floor(Math.random() * 1000);
const SERVER = fileURLToPath(new URL('../server/server.js', import.meta.url));

function open() {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://localhost:${PORT}/ws`), inbox = [], waiting = [];
    ws.on('message', d => { const m = JSON.parse(d); const i = waiting.findIndex(w => w.t === m.t); if (i >= 0) waiting.splice(i, 1)[0].done(m); else inbox.push(m); });
    ws.next = t => new Promise(done => { const i = inbox.findIndex(m => m.t === t); if (i >= 0) return done(inbox.splice(i, 1)[0]); waiting.push({ t, done }); });
    ws.got = t => inbox.some(m => m.t === t);
    ws.put = m => ws.send(JSON.stringify(m));
    ws.on('open', () => resolve(ws)); ws.on('error', reject);
  });
}
const pause = ms => new Promise(r => setTimeout(r, ms));

test('a player whose connection drops comes back with the same number, unseen by others', async t => {
  const srv = spawn(process.execPath, [SERVER], { env: { ...process.env, PORT: String(PORT) }, stdio: 'pipe' });
  t.after(() => srv.kill());
  await new Promise(r => srv.stdout.once('data', r));

  const a = await open(); a.put({ t: 'join', name: 'Maya' }); const ja = await a.next('joined');
  assert.match(ja.key, /^[0-9a-f]{32}$/);
  const b = await open(); b.put({ t: 'join', name: 'Leo' }); await b.next('joined'); await a.next('in');
  a.put({ t: 'take', id: 'cab1' }); await b.next('ent');

  a.terminate();                                     // the connection drops without a goodbye
  const a2 = await open(); a2.put({ t: 'join', name: 'Maya', re: 1, key: ja.key }); const j2 = await a2.next('joined');
  assert.equal(j2.id, ja.id); assert.equal(j2.name, 'Maya');
  assert.equal(j2.players.length, 1); assert.equal(j2.players[0].name, 'Leo');
  await pause(300);
  assert.ok(!b.got('out') && !b.got('in'), 'the friend sees no leave or join');
  assert.equal(j2.ents.cab1.holder, ja.id, 'the cab is still theirs');

  const c = await open(); c.put({ t: 'join', name: 'Maya', key: 'f'.repeat(32) }); const jc = await c.next('err');      // a wrong key is just a new player
  assert.match(jc.m, /already called Maya/);
  b.terminate(); await pause(200);
  const b2 = await open(); b2.put({ t: 'join', name: 'Leo' }); const jb = await b2.next('joined');      // reloaded the page: no key, same name
  assert.equal(jb.name, 'Leo'); assert.notEqual(jb.id, 2);
  for (const w of [a2, b2, c]) w.close();
});
