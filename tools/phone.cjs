// Usage: node tools/phone.cjs outDir script.cjs   (script: async (page, shot, sleep) => {})
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const [out, script] = process.argv.slice(2);
  const url = process.env.URL || 'http://localhost:5173/?test';
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const c = await b.newContext({ viewport: { width: 412, height: Number(process.env.H || 915) }, deviceScaleFactor: 2.625, hasTouch: true, isMobile: true, locale: 'he-IL', acceptDownloads: true });
  const p = await c.newPage();
  p.on('pageerror', (e) => console.log('PAGEERR', e.message));
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GL Driver/.test(m.text()) && console.log('LOG', m.text().slice(0, 400)));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const shot = (n) => p.screenshot({ path: path.join(out, n + '.png') });
  await p.goto(url);
  try { await require(path.resolve(script))(p, shot, sleep, c); } catch (e) { console.log('SCRIPT', e.message); await shot('fail'); }
  await b.close();
})();
