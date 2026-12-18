import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listFiles, stampOffline } from '../tools/offline-files.js';

const CLIENT = fileURLToPath(new URL('../client', import.meta.url));
const read = rel => fs.readFileSync(path.join(CLIENT, rel), 'utf8');
// Written by the Pages workflow when the game is published, and always asked of the internet (js/update.js).
const PUBLISHED = new Set(['version.json']);

// Walks the game the way a browser does: the page, its styles and scripts, what they import and fetch.
function filesTheGameLoads() {
  const page = read('index.html');
  const bare = JSON.parse(page.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports;
  const seen = new Set(['index.html']), outside = [];
  const visit = (address, from) => {
    if (/^[a-z]+:|^\/\//i.test(address)) return outside.push(address);
    const prefix = Object.keys(bare).find(key => address === key || (key.endsWith('/') && address.startsWith(key)));
    const rel = prefix ? path.posix.normalize(bare[prefix] + address.slice(prefix.length))
      : path.posix.join(path.posix.dirname(from), address.split(/[?#]/)[0]);
    if (seen.has(rel) || PUBLISHED.has(rel)) return;
    seen.add(rel);
    assert.ok(fs.existsSync(path.join(CLIENT, rel)), `${from} asks for ${rel}, which is not in client/`);
    const text = /\.(js|css|webmanifest)$/.test(rel) ? read(rel) : '';
    if (rel.endsWith('.js')) {
      for (const m of text.matchAll(/^\s*(?:import|export)\b[^'"]*?\bfrom\s*['"]([^'"]+)['"]/gm)) visit(m[1], rel);
      for (const m of text.matchAll(/^\s*import\s*['"]([^'"]+)['"]/gm)) visit(m[1], rel);
      // fetch() and register() addresses are read from the page's folder, not the script's
      for (const m of text.matchAll(/\b(?:fetch|register)\(\s*['"]([^'"]+)['"]/g)) visit(m[1], 'index.html');
    }
    if (rel.endsWith('.css')) for (const m of text.matchAll(/url\(\s*['"]?([^'")#][^'")]*)/g)) visit(m[1], rel);
    if (rel.endsWith('.webmanifest')) for (const icon of JSON.parse(text).icons) visit(icon.src, rel);
  };
  for (const m of page.matchAll(/<(?:link|script)\b[^>]*?\b(?:href|src)="([^"]+)"/g)) visit(m[1], 'index.html');
  return { seen, outside };
}

test('every file the game loads is kept for playing offline', () => {
  const kept = listFiles(CLIENT), { seen, outside } = filesTheGameLoads();
  assert.ok(seen.size > 50 && seen.has('data/map.json') && seen.has('vendor/three/build/three.module.js') && seen.has('icons/icon-192.png'));
  assert.deepEqual(outside, [], 'the game should load nothing from other websites');
  for (const rel of seen) if (rel !== 'sw.js') assert.ok(kept[rel], `${rel} is missing from the offline list`);
  assert.equal(kept['sw.js'], undefined);
});

test('publishing writes the build name and the file list into sw.js', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bca-offline-'));
  try {
    fs.mkdirSync(path.join(dir, 'js'));
    fs.copyFileSync(path.join(CLIENT, 'sw.js'), path.join(dir, 'sw.js'));
    fs.writeFileSync(path.join(dir, 'index.html'), 'hello');
    fs.writeFileSync(path.join(dir, 'js/main.js'), '1');
    fs.writeFileSync(path.join(dir, '.hidden'), 'x');
    fs.writeFileSync(path.join(dir, 'version.json'), '{}');
    const files = stampOffline(dir, '1a2b3c4d');
    assert.deepEqual(Object.keys(files), ['index.html', 'js/main.js']);
    assert.equal(files['index.html'], '2cf24dba5fb0a30e');        // the start of SHA-256("hello")
    const stamped = fs.readFileSync(path.join(dir, 'sw.js'), 'utf8');
    assert.ok(stamped.includes(`const BUILD = '1a2b3c4d', FILES = ${JSON.stringify(files)};`));
    assert.throws(() => stampOffline(dir, '1a2b3c4d'), /no "const BUILD/);    // a second run must not pass silently
    assert.throws(() => stampOffline(dir, "x';"), /short name/);
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test('the app manifest uses addresses that work under any folder', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.start_url, '.');
  assert.equal(manifest.scope, '.');
  for (const icon of manifest.icons) assert.ok(!icon.src.startsWith('/'));
  assert.ok(manifest.icons.some(icon => icon.purpose === 'maskable'));
});
