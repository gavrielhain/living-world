// Usage: npm run build, then:
//   node tools/pack.mjs shell             prints the fingerprint of the native part
//   node tools/pack.mjs world [outDir]    out/assets/www for the APK, and the versioned package with world.json
//   node tools/pack.mjs app <apk> [outDir]  app.json next to LivingWorld.apk
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const [what, ...args] = process.argv.slice(2);
const sha = (f) => createHash('sha256').update(readFileSync(f)).digest('hex');

/** Changes only when something the phone must install changes: code, resources, libraries. Not tests, not the world. */
export function shell() {
  const h = createHash('sha1');
  const walk = (p) => { if (statSync(p).isDirectory()) for (const f of readdirSync(p).sort()) walk(`${p}/${f}`); else h.update(p).update(readFileSync(p)); };
  for (const p of ['android/app/build.gradle.kts', 'android/app/src/main', 'android/build.gradle.kts']) walk(p);
  return h.digest('hex').slice(0, 10);
}
if (what === 'shell') process.stdout.write(shell());
else if (what === 'world') {
  const out = path.resolve(args[0] ?? 'out/release');
  const info = JSON.parse(readFileSync('dist/pack.json', 'utf8'));
  rmSync('out/assets', { recursive: true, force: true });
  cpSync('dist', 'out/assets/www', { recursive: true });
  mkdirSync(out, { recursive: true });
  const file = `world-${info.build}-${info.seq}.zip`;
  rmSync(path.join(out, file), { force: true });
  execFileSync('zip', ['-q', '-X', '-r', '-9', path.join(out, file), '.'], { cwd: 'dist' });
  const size = statSync(path.join(out, file)).size;
  writeFileSync(path.join(out, 'world.json'), JSON.stringify({ ...info, file, size, sha256: sha(path.join(out, file)) }));
  console.log(file, size);
} else if (what === 'app') {
  const out = path.resolve(args[1] ?? 'out/release'), to = path.join(out, 'LivingWorld.apk'), seq = Number(process.env.LW_SEQ ?? 1);
  mkdirSync(out, { recursive: true });
  copyFileSync(args[0], to);
  const version = JSON.parse(readFileSync('package.json', 'utf8')).version;
  writeFileSync(path.join(out, 'app.json'), JSON.stringify({ versionCode: seq, versionName: `${version}.${seq}`, shell: shell(), file: 'LivingWorld.apk', size: statSync(to).size, sha256: sha(to) }));
  console.log('LivingWorld.apk', statSync(to).size);
} else throw new Error('shell, world or app?');
