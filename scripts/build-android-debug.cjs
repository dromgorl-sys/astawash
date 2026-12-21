/* Prepare the Android project and build a locally installable debug APK. */
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.join(__dirname, '..');
const androidDir = path.join(root, 'android');
const isWindows = process.platform === 'win32';

function run(command, args, cwd, label) {
  console.log(`\n> ${label}`);
  const result = spawnSync(command, args, { cwd, stdio: 'inherit', shell: isWindows, env: process.env });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${label} failed with exit code ${result.status}`);
}

try {
  run(process.execPath, [path.join(root, 'scripts', 'prepare-android.cjs')], root, 'Prepare Android project');
  const gradle = isWindows ? 'gradlew.bat' : './gradlew';
  run(gradle, ['--no-daemon', 'assembleDebug'], androidDir, 'Build debug APK');
  console.log(`\nAPK: ${path.join(androidDir, 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk')}`);
} catch (error) {
  console.error(error.message || error);
  process.exitCode = 1;
}
