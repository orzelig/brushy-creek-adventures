// Writes the list of game files into sw.js, so the whole game can be kept for playing offline.
// Nobody keeps this list by hand: it is every file in the folder, each with a fingerprint of what is in it.
// The Pages workflow runs it after stamping the file addresses:
//   node tools/offline-files.js client 1a2b3c4d
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

// sw.js updates itself, and version.json is how a running game asks whether a newer version is out,
// so both must always come from the internet.
const SKIP = new Set(['sw.js', 'version.json']);
const SLOT = /^const BUILD = 'dev', FILES = null;$/m;

// { 'index.html': '<fingerprint>', 'js/main.js': … } for everything in dir except SKIP and hidden files.
export function listFiles(dir) {
  const files = {};
  const walk = folder => {
    for (const entry of fs.readdirSync(path.join(dir, folder), { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)) {
      const rel = path.posix.join(folder, entry.name);
      if (entry.name.startsWith('.') || SKIP.has(rel)) continue;
      if (entry.isDirectory()) walk(rel);
      else files[rel] = crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, rel))).digest('hex').slice(0, 16);
    }
  };
  walk('');
  return files;
}

export function stampOffline(dir, build) {
  if (!/^[\w.-]+$/.test(build || '')) throw new Error('Give the build a short name, like the first 8 characters of the commit.');
  const file = path.join(dir, 'sw.js'), source = fs.readFileSync(file, 'utf8');
  if (!SLOT.test(source)) throw new Error('sw.js has no "const BUILD = \'dev\', FILES = null;" line to fill in.');
  const files = listFiles(dir);
  fs.writeFileSync(file, source.replace(SLOT, () => `const BUILD = '${build}', FILES = ${JSON.stringify(files)};`));
  return files;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = stampOffline(process.argv[2], process.argv[3]);
  console.log(`${Object.keys(files).length} files listed for build ${process.argv[3]}`);
}
