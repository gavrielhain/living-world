// Whole-app test at the phone's size, on real builds. Usage: node tools/e2e.cjs <workDir>
// Put an older build in <workDir>/A to test updating from it. Optional second argument: the port.
// Builds two versions, installs the first, plays, reloads, goes offline, updates, breaks an update on purpose, repairs.
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), http = require('http'), path = require('path');
const work = path.resolve(process.argv[2]), port = Number(process.argv[3] || 4180);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let live = 'A', broken = '';
const server = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]).replace(/^\/living-world\//, '/');
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(work, live, p);
  if (!f.startsWith(work) || !fs.existsSync(f) || (broken && p.includes(broken))) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'cache-control': 'max-age=600' });
  fs.createReadStream(f).pipe(r);
});
let bad = 0;
const ok = (c, what) => { console.log((c ? 'PASS ' : 'FAIL ') + what); if (!c) bad++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  for (const v of ['A', 'B']) if (!fs.existsSync(path.join(work, v))) execSync(`npx vite build --outDir ${path.join(work, v)} --emptyOutDir --logLevel error`, { env: { ...process.env, LW_BUILD: 'e2e-' + v }, stdio: 'inherit' });
  await new Promise((r) => server.listen(port, r));
  const url = `http://localhost:${port}/living-world/`;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const c = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, hasTouch: true, isMobile: true, acceptDownloads: true });
  const p = await c.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  const ready = () => p.waitForFunction(() => window.lw?.state && window.__booted && !document.querySelector('.veil'), null, { timeout: 60000 });
  const look = () => p.evaluate(() => ({ seed: lw.state.seed, tick: lw.tick, view: { ...lw.director.view }, goal: lw.director.goal }));
  const press = (name) => p.locator(`button[aria-label="${name}"]`).last().click();
  const hasText = (t) => p.evaluate((t) => [...document.querySelectorAll('#ui [role=text]')].some((e) => e.getAttribute('aria-label').includes(t)), t);
  const same = (a, z, what) => ok(a.seed === z.seed && z.tick >= a.tick - 1 && z.tick < a.tick + 400 && Math.abs(a.view.lat - z.view.lat) < 0.05 && z.view.vent === a.view.vent && Math.round(z.view.z) === Math.round(a.goal), `${what} (tick ${Math.floor(a.tick)} -> ${Math.floor(z.tick)}, z ${a.goal} -> ${z.view.z.toFixed(2)})`);
  try {
    const t0 = Date.now();
    await p.goto(url);
    await ready();
    console.log('first world ready in', Date.now() - t0, 'ms');
    await p.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.active && navigator.serviceWorker.controller, null, { timeout: 20000 });
    ok(true, 'offline copy installed');
    await p.evaluate(() => { const n = lw.director.nearestVent(); lw.director.flyTo(n.lat, n.lon, 4); });
    await p.waitForFunction(() => lw.director.goal === 4 && Math.abs(lw.director.view.z - 4) < 0.01, null, { timeout: 45000 });
    ok(true, 'flew from space to inside the rock');
    await press('עצור');
    let was = await look();
    await p.evaluate(() => lw.saveNow());
    await p.reload(); await ready();
    same(was, await look(), 'reload keeps the exact place');
    ok(await p.locator('button[aria-label="המשך"]').count() === 1, 'pause is remembered');
    await press('המשך');

    await c.setOffline(true);
    was = await look(); await p.evaluate(() => lw.saveNow());
    await p.reload(); await ready();
    same(was, await look(), 'works with no internet');
    await c.setOffline(false);

    // a second world, then back
    const first = (await look()).seed;
    await press('העולמות שלי');
    await p.locator('input.field').fill('עולם הבדיקה');
    await press('צור עולם');
    await p.waitForFunction(() => lw.state.seed === 'עולם הבדיקה' && !document.querySelector('.veil'), null, { timeout: 60000 });
    ok(true, 'second world created');
    const pend = p.waitForEvent('download');
    await press('העולמות שלי');
    await p.locator('button[aria-label="ייצוא לקובץ"]').first().click();
    const file = path.join(work, 'x.world');
    await (await pend).saveAs(file);
    ok(fs.statSync(file).size > 1e5, 'export file ' + fs.statSync(file).size);
    await p.locator('input[type=file]').setInputFiles(file);
    await sleep(2500);
    await press('העולמות שלי'); await sleep(400);
    ok((await p.locator('.item').count()) === 3, 'import adds a third world');
    await press('פתח'); await sleep(2500);
    ok(true, 'opened ' + (await look()).seed + ' (first was ' + first + ')');

    // an update that breaks half way
    was = await look();
    live = 'B'; broken = 'paint.worker';
    await press('הגדרות'); await press('בדוק עדכונים');
    await p.waitForFunction(() => [...document.querySelectorAll('.sheet button')].some((e) => e.getAttribute('aria-label') === 'עדכן עכשיו'), null, { timeout: 10000 });
    ok(await hasText('יש עדכון'), 'update is offered');
    await p.screenshot({ path: path.join(work, 'update.png') });
    await press('עדכן עכשיו');
    await p.waitForFunction(() => [...document.querySelectorAll('#ui [role=text]')].some((e) => e.getAttribute('aria-label').includes('העדכון לא הושלם')), null, { timeout: 60000 });
    ok(true, 'a broken update is refused and the app keeps running');
    await p.reload(); await ready();
    same(was, await look(), 'after the broken update the world is intact');
    broken = '';
    await sleep(800);
    if (!(await hasText('יש עדכון'))) { await press('הגדרות'); await press('בדוק עדכונים'); }
    await p.locator('button[aria-label="עדכן עכשיו"]').waitFor({ timeout: 10000 });
    was = await look();
    const nav = p.waitForEvent('framenavigated', { timeout: 60000 });
    await press('עדכן עכשיו');
    await nav; await ready();
    same(was, await look(), 'second version installed from inside');
    ok(await p.evaluate(() => localStorage.getItem('lw.version')) === 'e2e-B', 'running the new build');
    ok((await p.evaluate(() => caches.keys())).join() === 'lw-e2e-B', 'old files are gone');
    await press('העולמות שלי'); await sleep(400);
    ok((await p.locator('.item').count()) === 3, 'all three worlds survived');
    await press('סגור');

    // life: see it, follow one, skip ahead, and find it all again after a reload
    const life = () => p.evaluate(() => lw.life());
    await p.evaluate(async () => { const c = await lw.home(); lw.director.flyTo(c.lat, c.lon, 4); });
    await p.waitForFunction(() => lw.director.goal === 4 && Math.abs(lw.director.view.z - 4) < 0.01 && lw.director.cast.length > 0, null, { timeout: 60000 });
    ok(true, `cells on stage: ${await p.evaluate(() => lw.director.cast.length)}`);
    await p.evaluate(() => lw.cellSheet(lw.director.cast.find((a) => a.anim !== 'die')));
    await press('ללוות אותו'); await sleep(600);
    await p.evaluate(() => lw.saveNow());
    const followed = (await life()).kept;
    await p.reload(); await ready(); await sleep(1500);
    ok(followed.length === 1 && (await life()).kept.join() === followed.join(), `the followed cell is still followed (${followed})`);
    await p.evaluate(() => lw.skip(2e6));
    await p.waitForFunction(() => !document.querySelector('.veil') && document.querySelector('.sheet'), null, { timeout: 60000 });
    ok(await hasText('מה קרה בינתיים'), 'a skip ends with its story');
    await press('סגור'); await p.evaluate(() => lw.saveNow());
    const told = (await life()).chronicle;
    await p.reload(); await ready();
    ok(told > 0 && (await life()).chronicle === told, `the chronicle is kept (${told})`);

    was = await look();
    await press('הגדרות'); await press('תיקון');
    const nav2 = p.waitForEvent('framenavigated', { timeout: 30000 });
    await press('לתקן עכשיו');
    await nav2; await ready();
    same(was, await look(), 'repair keeps the world');
    await press('העולמות שלי'); await sleep(400);
    ok((await p.locator('.item').count()) === 3, 'all worlds there after repair');
  } catch (e) { ok(false, 'stopped: ' + e.message.split('\n')[0]); await p.screenshot({ path: path.join(work, 'fail.png') }); }
  ok(errors.length === 0, 'no page errors ' + errors.join(' | '));
  await b.close(); server.close();
  process.exit(bad ? 1 : 0);
})();
