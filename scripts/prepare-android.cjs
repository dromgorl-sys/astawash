/* Build web assets, create or sync the Capacitor Android project, and apply Astawash resources. */
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.join(__dirname, '..');
const androidDir = path.join(root, 'android');
const isWindows = process.platform === 'win32';

function run(command, args, label) {
  console.log(`\n> ${label}`);
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: 'inherit',
    shell: isWindows,
    env: process.env
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${label} failed with exit code ${result.status}`);
}

try {
  run(process.execPath, [path.join(root, 'scripts', 'build-mobile.cjs')], 'Build Capacitor web assets');
  if (fs.existsSync(androidDir)) {
    run('npx', ['cap', 'sync', 'android'], 'Sync Android platform');
  } else {
    run('npx', ['cap', 'add', 'android'], 'Create Android platform');
  }
  run(process.execPath, [path.join(root, 'scripts', 'sync-native-resources.cjs')], 'Sync app icon and notification sound');
  run(process.execPath, [path.join(root, 'scripts', 'configure-android-build.cjs')], 'Configure Android version and signing hooks');
  console.log('\nAstawash Android project is ready.');
} catch (error) {
  console.error(error.message || error);
  process.exitCode = 1;
}
