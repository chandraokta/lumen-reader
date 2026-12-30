// Rebuild the web app, sync it into the Capacitor Android project, build a signed release
// APK with Gradle, and copy the result to the workspace root.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rootDir = path.resolve(appDir, '..');
const isWin = process.platform === 'win32';
const version = JSON.parse(fs.readFileSync(path.join(appDir, 'package.json'), 'utf8')).version;

function run(command, args, options = {}) {
  console.log(`\n$ ${command} ${args.join(' ')}`);
  const spawnOptions = { stdio: 'inherit', cwd: appDir, ...options };
  // Node 26 on Windows cannot spawn .cmd/.bat directly without a shell. Run Gradle through
  // cmd.exe explicitly so the build works from PowerShell, cmd and CI alike.
  const result = isWin && command.toLowerCase().endsWith('.bat')
    ? spawnSync('cmd.exe', ['/d', '/s', '/c', `${command} ${args.join(' ')}`], spawnOptions)
    : spawnSync(command, args, spawnOptions);
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

const npmCli = path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js');
if (isWin && fs.existsSync(npmCli)) run(process.execPath, [npmCli, 'run', 'build']);
else run(isWin ? 'npm.cmd' : 'npm', ['run', 'build']);
run(process.execPath, [path.join(appDir, 'node_modules', '@capacitor', 'cli', 'bin', 'capacitor'), 'sync', 'android']);

const env = { ...process.env };
if (isWin) {
  const preferredJdk = 'C:\\Program Files\\Eclipse Adoptium\\jdk-21.0.13.10002-hotspot';
  if (fs.existsSync(preferredJdk)) env.JAVA_HOME = preferredJdk;
  if (!env.ANDROID_HOME && fs.existsSync('C:\\Android\\Sdk')) env.ANDROID_HOME = 'C:\\Android\\Sdk';
  if (!env.ANDROID_SDK_ROOT && env.ANDROID_HOME) env.ANDROID_SDK_ROOT = env.ANDROID_HOME;
  if (!env.ANDROID_HOME) throw new Error('ANDROID_HOME belum diatur dan C:\\Android\\Sdk tidak ditemukan.');
}
run(isWin ? 'gradlew.bat' : './gradlew', ['assembleRelease', '--no-daemon'], { cwd: path.join(appDir, 'android'), env });
const built = path.join(appDir, 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
const target = path.join(rootDir, `Lumen-Reader-v${version}.apk`);
fs.copyFileSync(built, target);
console.log(`\nAPK siap: ${target} (${fs.statSync(target).size.toLocaleString('id-ID')} byte)`);
