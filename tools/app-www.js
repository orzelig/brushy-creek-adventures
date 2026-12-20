// Copies the game into app/www for the iPhone and iPad app (Capacitor), with the whole map inside so it plays with no internet.
// Run: npm run app   (then open app/ios/App/App.xcodeproj in Xcode, or see docs/APP.md)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FROM = path.join(ROOT, 'client'), TO = path.join(ROOT, 'app', 'www');
fs.rmSync(TO, { recursive: true, force: true });
fs.cpSync(FROM, TO, { recursive: true });
// The app plays online with everyone through the same server as the website (the address in client/config.js),
// and adds playing with an iPad nearby.
const server = fs.readFileSync(path.join(FROM, 'config.js'), 'utf8').match(/https:\/\/[^'"\s]+/)?.[0];
if (!server) throw new Error('No online server address found in client/config.js');
fs.writeFileSync(path.join(TO, 'config.js'), `// Written by tools/app-www.js for the iPhone and iPad app.\nwindow.BCA_SERVER = '${server}';\nwindow.BCA_APP = true;\n`);
console.log('Game copied to app/www');
