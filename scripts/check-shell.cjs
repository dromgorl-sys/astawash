/* Sanity check for the offline app shell. Run with: npm run check
   Fails if a file listed in sw.js, manifest.webmanifest or index.html does not exist. */
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const problems = [];
const exists = (rel, from) => fs.existsSync(path.join(root, rel.replace(/^\.\//, '')));

const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const shell = (sw.match(/APP_SHELL\s*=\s*\[([\s\S]*?)\]/) || [])[1];
if (!shell) problems.push('sw.js: APP_SHELL list not found');
else for (const m of shell.matchAll(/'([^']+)'/g)) {
  if (m[1] !== './' && !exists(m[1])) problems.push(`sw.js: missing file ${m[1]}`);
}
if (!/CACHE_NAME\s*=\s*'[^']+'/.test(sw)) problems.push('sw.js: CACHE_NAME not found');

const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
for (const icon of manifest.icons || []) if (!exists(icon.src)) problems.push(`manifest: missing icon ${icon.src}`);

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
for (const m of html.matchAll(/(?:href|src)="([^"#]+)"/g)) {
  if (/^(https?:|data:|mailto:)/.test(m[1])) problems.push(`index.html: external resource ${m[1]} (the app must stay offline-first)`);
  else if (!exists(m[1])) problems.push(`index.html: missing file ${m[1]}`);
}

if (problems.length) { console.error('App shell check failed:\n- ' + problems.join('\n- ')); process.exit(1); }
console.log('App shell check passed.');
