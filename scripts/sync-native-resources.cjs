/* Copy Astawash's original reminder sound and launcher artwork into Android resources. */
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const source = path.join(root, 'assets', 'astawash_reminder.wav');
const soundName = 'astawash_reminder.wav';
const androidRoot = path.join(root, 'android');

if (!fs.existsSync(androidRoot)) {
  console.log('Android project not generated yet; native resources will be copied after cap add android.');
  process.exit(0);
}
if (!fs.existsSync(source)) throw new Error(`Missing Android notification sound: ${source}`);

const raw = path.join(androidRoot, 'app', 'src', 'main', 'res', 'raw');
const resourceSource = path.join(root, 'native', 'android-res');
const resourceTarget = path.join(androidRoot, 'app', 'src', 'main', 'res');
if (!fs.existsSync(resourceSource)) throw new Error(`Missing Android resource folder: ${resourceSource}`);
fs.mkdirSync(raw, { recursive: true });
fs.copyFileSync(source, path.join(raw, soundName));
fs.cpSync(resourceSource, resourceTarget, { recursive: true, force: true });
console.log('Astawash Android notification sound and launcher resources synced.');
