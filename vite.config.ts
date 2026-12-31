import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { RELEASES, VERSION } from './src/changelog.ts';

/** Fingerprint of everything that ends up in the app, so a change to notes or tests never looks like an update. */
const print = ((): string => {
  const h = createHash('sha1');
  const walk = (p: string): void => {
    if (statSync(p).isDirectory()) for (const f of readdirSync(p).sort()) walk(`${p}/${f}`);
    else if (!p.endsWith('/lab.ts')) h.update(p).update(readFileSync(p));
  };
  for (const p of ['index.html', 'package-lock.json', 'public', 'src', 'tools/sw-template.js', 'vite.config.ts']) walk(p);
  return h.digest('hex').slice(0, 8);
})();
const build = process.env.LW_BUILD ?? `${VERSION}-${print}`;

/** Writes version.json and a service worker that lists every file of this exact build. */
const publish = (): Plugin => ({
  name: 'publish',
  apply: 'build',
  writeBundle(options, bundle) {
    const dir = options.dir ?? 'dist';
    const extra = ['manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-mask-512.png'];
    const files = ['./index.html', ...Object.keys(bundle).filter((f) => f !== 'index.html' && !f.endsWith('.map')).map((f) => './' + f), ...extra.map((f) => './' + f)];
    writeFileSync(`${dir}/version.json`, JSON.stringify({ version: VERSION, build, releases: RELEASES }));
    writeFileSync(`${dir}/sw.js`, readFileSync('tools/sw-template.js', 'utf8').replace('__BUILD__', build).replace('__FILES__', JSON.stringify([...new Set(files)])));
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
