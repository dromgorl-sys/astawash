/* Build the existing static PWA into Capacitor's www/ folder and bundle the native bridge. */
const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');

const root = path.join(__dirname, '..');
const out = path.join(root, 'www');
const files = [
  'index.html', 'app.js', 'styles.css', 'manifest.webmanifest', 'sw.js'
];

function copyFile(relativePath) {
  const source = path.join(root, relativePath);
  const target = path.join(out, relativePath);
  if (!fs.existsSync(source)) throw new Error(`Required mobile web asset is missing: ${relativePath}`);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(source, target);
}

async function main() {
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  for (const file of files) copyFile(file);
  fs.cpSync(path.join(root, 'icons'), path.join(out, 'icons'), { recursive: true });
  fs.mkdirSync(path.join(out, 'assets'), { recursive: true });
  fs.copyFileSync(path.join(root, 'assets/astawash_reminder.wav'), path.join(out, 'assets/astawash_reminder.wav'));
  await esbuild.build({
    entryPoints: [path.join(root, 'native/native-notifications-entry.mjs')],
    outfile: path.join(out, 'native-notifications.js'),
    bundle: true,
    platform: 'browser',
    format: 'iife',
    target: ['es2020'],
    sourcemap: false,
    legalComments: 'none'
  });
  console.log('Mobile web assets built in www/. The Capacitor bridge is bundled for Android.');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
