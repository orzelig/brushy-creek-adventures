import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';

const SERVER = fileURLToPath(new URL('../server/server.js', import.meta.url));
const GAME = 'https://example.github.io/brushy-creek-adventures/';

async function start(t, env) {
  const port = 19000 + Math.floor(Math.random() * 1000);
  const srv = spawn(process.execPath, [SERVER], { env: { ...process.env, RENDER: '', GAME_URL: '', ...env, PORT: String(port) }, stdio: 'pipe' });
  t.after(() => srv.kill());
  await new Promise(r => srv.stdout.once('data', r));
  return `http://localhost:${port}`;
}

test('with GAME_URL set, the page sends people to the game but online play still works', async t => {
  const base = await start(t, { GAME_URL: GAME });
  const home = await fetch(base + '/', { redirect: 'manual' });
  assert.equal(home.status, 302);
  assert.equal(home.headers.get('location'), GAME);
  const file = await fetch(base + '/js/main.js', { redirect: 'manual' });
  assert.equal(file.headers.get('location'), GAME + 'js/main.js');
  assert.equal(await (await fetch(base + '/healthz')).text(), 'ok');
  const ws = new WebSocket(base.replace('http', 'ws') + '/ws');
  await new Promise((ok, bad) => { ws.on('open', ok); ws.on('error', bad); });
  ws.close();
});

test('without GAME_URL (on your own computer) the server still serves the game page', async t => {
  const base = await start(t, {});
  const home = await fetch(base + '/', { redirect: 'manual' });
  assert.equal(home.status, 200);
  assert.match(await home.text(), /Brushy Creek Adventures/);
});

test('on Render the game address is used even if GAME_URL is not set', async t => {
  const base = await start(t, { RENDER: 'true', GAME_URL: undefined });
  const home = await fetch(base + '/', { redirect: 'manual' });
  assert.equal(home.headers.get('location'), 'https://orzelig.github.io/brushy-creek-adventures/');
});

test('with ALLOWED_ORIGINS set, the website and the iPad app can play online but other sites cannot', async t => {
  const base = await start(t, { ALLOWED_ORIGINS: 'https://example.github.io' });
  const tryOrigin = origin => new Promise(done => {
    const ws = new WebSocket(base.replace('http', 'ws') + '/ws', { origin });
    ws.on('open', () => { ws.close(); done(true); }); ws.on('error', () => done(false));
  });
  assert.equal(await tryOrigin('https://example.github.io'), true);
  assert.equal(await tryOrigin('capacitor://localhost'), true);
  assert.equal(await tryOrigin('https://somewhere-else.example'), false);
});
