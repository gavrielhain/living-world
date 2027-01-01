import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { NEEDS, RELEASES, VERSION } from './src/changelog.ts';

/** Fingerprint of everything that ends up in the app, so a change to notes or tests never looks like an update. */
const print = ((): string => {
  const h = createHash('sha1');
  const walk = (p: string): void => {
    if (statSync(p).isDirectory()) for (const f of readdirSync(p).sort()) walk(`${p}/${f}`);
    else if (!p.endsWith('/lab.ts')) h.update(p).update(readFileSync(p));
  };
  for (const p of ['index.html', 'package-lock.json', 'public', 'src', 'vite.config.ts']) walk(p);
  return h.digest('hex').slice(0, 8);
})();
const build = process.env.LW_BUILD ?? `${VERSION}-${print}`;

/** What the Android shell reads about this exact build. seq is the run number of the workflow, so newer is always bigger. */
const publish = (): Plugin => ({
  name: 'publish',
  apply: 'build',
  writeBundle(options) {
    writeFileSync(`${options.dir ?? 'dist'}/pack.json`, JSON.stringify({ version: VERSION, build, seq: Number(process.env.LW_SEQ ?? 1), needs: NEEDS, releases: RELEASES.slice(0, 12) }));
  },
});

export default defineConfig({
  base: './',
  server: { port: 5173, strictPort: true },
  define: { __BUILD__: JSON.stringify(build) },
  worker: { format: 'es' },
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
  plugins: [publish()],
});
