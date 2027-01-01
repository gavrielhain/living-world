// Fast test of the page at the phone's size, with a stand-in for the Android shell. Usage: node tools/e2e.cjs <workDir> [port]
// The real APK is tested on a virtual phone by tools/apk-test.mjs. Put an older build in <workDir>/A to test updating from it.
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), http = require('http'), path = require('path');
const work = path.resolve(process.argv[2]), port = Number(process.argv[3] || 4180);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let live = 'A', broken = '', slow = 0; // slow: a weak phone, every worker arrives this many ms late
const server = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]).replace(/^\/living-world\//, '/');
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(work, live, p);
  if (!f.startsWith(work) || !fs.existsSync(f) || (broken && p.includes(broken))) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
  setTimeout(() => fs.createReadStream(f).pipe(r), p.includes('worker') ? slow : 0);
});
let bad = 0;
const ok = (c, what) => { console.log((c ? 'PASS ' : 'FAIL ') + what); if (!c) bad++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  for (const v of ['A', 'B']) if (!fs.existsSync(path.join(work, v))) execSync(`npx vite build --outDir ${path.join(work, v)} --emptyOutDir --logLevel error`, { env: { ...process.env, LW_BUILD: 'e2e-' + v, LW_SEQ: v === 'A' ? '1' : '2' }, stdio: 'inherit' });
  await new Promise((r) => server.listen(port, r));
  const url = `http://localhost:${port}/living-world/`;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const c = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, hasTouch: true, isMobile: true, acceptDownloads: true });
  const p = await c.newPage();
  const errors = [];
  // the stand-in shell: same messages as MainActivity.kt, files are switched on the server
  const shell = { trial: false, reverted: null, said: [], offline: false, saved: null };
  const info = (v) => JSON.parse(fs.readFileSync(path.join(work, v, 'pack.json'), 'utf8'));
  await c.exposeFunction('lwShell', async (text) => {
    const m = JSON.parse(text); shell.said.push(m.cmd);
    const back = async (why) => { if (!shell.trial) return; shell.trial = false; live = 'A'; shell.offer = false; shell.reverted = why; setTimeout(() => p.reload().catch(() => {}), 50); };
    if (m.cmd === 'hello') return { api: 1, app: '0.0.test', insets: { top: 30, bottom: 10, keys: 0 }, trial: shell.trial, reverted: shell.reverted };
    if (m.cmd === 'check') { if (shell.offline) return { error: 'offline' }; const n = info('B'); return live === 'A' && shell.offer ? { world: { ...n, size: 1e6, bad: false } } : {}; }
    if (m.cmd === 'updateWorld') { if (shell.damaged) return { error: 'the file is damaged' }; live = 'B'; shell.trial = true; setTimeout(() => p.reload().catch(() => {}), 50); return {}; }
    if (m.cmd === 'started') { shell.trial = false; shell.reverted = null; }
    if (m.cmd === 'failed') await back(m.why);
    if (m.cmd === 'export') { shell.saved = Buffer.from(m.data, 'base64'); return { saved: true, cancelled: false }; }
    if (m.cmd === 'repair') { setTimeout(() => p.reload().catch(() => {}), 50); return { fresh: false }; }
    return {};
  });
  await c.addInitScript(() => {
    const l = { onmessage: null, postMessage: (t) => { const m = JSON.parse(t); void window.lwShell(t).then((r) => { if (m.id !== undefined) l.onmessage?.({ data: JSON.stringify({ ...r, id: m.id }) }); }); } };
    window.lwNative = l;
    window.shellSays = (event) => l.onmessage({ data: JSON.stringify({ event }) });
  });
  // a card that closes also counts as a navigation, so a real reload is known by the page having forgotten the mark
  const reloaded = async (act) => { await p.evaluate(() => { window.__old = true; }); await act(); await p.waitForFunction(() => !window.__old, null, { timeout: 60000 }); };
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
    ok(shell.said.includes('hello') && shell.said.includes('started'), 'the page and the shell have met');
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

    // the back button: zooms out step by step, closes a card first, and leaves only from space
    await press('הגדרות'); await p.evaluate(() => shellSays('back')); await sleep(200);
    ok(!(await p.locator('.sheet').count()) && (await look()).goal === 4, 'back closes the card');
    await p.evaluate(() => shellSays('back'));
    ok((await look()).goal === 3, 'back zooms out one level');
    await p.evaluate(() => lw.director.zoomTo(0)); await p.waitForFunction(() => lw.director.view.z < 0.01, null, { timeout: 30000 });
    await p.evaluate(() => shellSays('back')); await sleep(700);
    ok(shell.said.includes('leave'), 'back from space leaves the app');
    await p.evaluate(() => shellSays('pause')); await sleep(700);
    ok(shell.said.includes('saved'), 'leaving saves the world first');

    // a second world, then back
    const first = (await look()).seed;
    await press('העולמות שלי');
    await p.locator('input.field').fill('עולם הבדיקה');
    await press('צור עולם');
    await p.waitForFunction(() => lw.state.seed === 'עולם הבדיקה' && !document.querySelector('.veil'), null, { timeout: 60000 });
    ok(true, 'second world created');
    await press('העולמות שלי');
    await p.locator('button[aria-label="ייצוא לקובץ"]').first().click();
    for (let i = 0; i < 50 && !shell.saved; i++) await sleep(100);
    const file = path.join(work, 'x.world');
    fs.writeFileSync(file, shell.saved);
    ok(fs.statSync(file).size > 1e5, 'export file ' + fs.statSync(file).size);
    await p.locator('input[type=file]').setInputFiles(file);
    await sleep(2500);
    await press('העולמות שלי'); await sleep(400);
    ok((await p.locator('.item').count()) === 3, 'import adds a third world');
    await press('פתח'); await sleep(2500);
    ok(true, 'opened ' + (await look()).seed + ' (first was ' + first + ')');

    // an update that breaks half way
    was = await look();
    shell.offline = true;
    await press('הגדרות'); await press('בדוק עדכונים'); await sleep(300);
    ok(await hasText('אין אינטרנט'), 'a loud check says it is offline'); await press('סגור');
    shell.offline = false; shell.offer = true; shell.damaged = true;
    await press('הגדרות'); await press('בדוק עדכונים');
    await p.locator('button[aria-label="עדכן עכשיו"]').waitFor({ timeout: 10000 });
    await p.screenshot({ path: path.join(work, 'update.png') });
    await press('עדכן עכשיו'); await sleep(1500);
    ok(await hasText('העדכון לא הושלם'), 'a damaged download is refused and the app keeps running');
    shell.damaged = false;     slow = 13000;
    const main = fs.readdirSync(path.join(work, 'B/assets')).find((n) => /^index.*js$/.test(n)); broken = main;
    await press('הגדרות'); await press('בדוק עדכונים');
    await reloaded(() => press('עדכן עכשיו'));
    await p.waitForFunction(() => window.lw?.state && window.__booted && !document.querySelector('.veil'), null, { timeout: 60000 });
    ok(live === 'A', 'a version that does not start is taken back');
    await sleep(2200);
    ok(await hasText('חזרנו לקודמת'), 'and the player is told, also on a slow phone');
    same(was, await look(), 'after the broken update the world is intact');
    await sleep(1500); // let the quiet check pass, so that it does not open its card under our finger
    broken = ''; slow = 0; shell.offer = true;
    await press('הגדרות'); await press('בדוק עדכונים');
    await p.locator('button[aria-label="עדכן עכשיו"]').waitFor({ timeout: 10000 });
    was = await look();
    await reloaded(() => press('עדכן עכשיו')); await ready();
    same(was, await look(), 'second version installed from inside');
    ok(await p.evaluate(() => localStorage.getItem('lw.version')) === 'e2e-B' && !shell.trial, 'running the new build, and it is confirmed');
    await press('העולמות שלי'); await sleep(400);
    ok((await p.locator('.item').count()) === 3, 'all three worlds survived');
    await press('סגור');

    // life: see it, follow one, skip ahead, and find it all again after a reload
    const life = () => p.evaluate(() => lw.life());
    await p.evaluate(async () => { const c = await lw.home(); lw.director.flyTo(c.lat, c.lon, 4); });
    await p.waitForFunction(() => lw.director.goal === 4 && Math.abs(lw.director.view.z - 4) < 0.01 && lw.director.stages.reduce((n, s) => n + s.agents.length, 0) > 0, null, { timeout: 60000 });
    // sent to an exact place beside a chimney: land there, and stay there when going closer
    const beside = await p.evaluate(() => {
      const c = lw.cells, d = lw.director, sea = [...c.lat.keys()].filter((i) => c.elev[i] < 0), vents = sea.filter((i) => d.ventAt(i) >= 0);
      const near = (i) => Math.max(...vents.map((j) => Math.sin(c.lat[i]) * Math.sin(c.lat[j]) + Math.cos(c.lat[i]) * Math.cos(c.lat[j]) * Math.cos(c.lon[i] - c.lon[j])));
      return sea.filter((i) => d.ventAt(i) < 0).map((i) => [near(i), i]).sort((a, b) => b[0] - a[0])[0][1];
    });
    for (const z of [3, 4]) {
      await p.evaluate(([i, z]) => lw.director.flyTo(lw.cells.lat[i], lw.cells.lon[i], z), [beside, z]);
      await p.waitForFunction((z) => lw.director.goal === z && Math.abs(lw.director.view.z - z) < 0.01, z, { timeout: 45000 });
      const at = await p.evaluate(() => lw.director.view.spot);
      ok(at === beside, `flying to an exact place beside a chimney lands there (level ${z}: ${at}, asked ${beside})`);
    }
    await p.evaluate(async () => { const c = await lw.home(); lw.director.flyTo(c.lat, c.lon, 4); });
    await p.waitForFunction(() => lw.director.goal === 4 && Math.abs(lw.director.view.z - 4) < 0.01 && lw.director.stages.reduce((n, s) => n + s.agents.length, 0) > 0, null, { timeout: 60000 });
    ok(true, `living things on stage: ${await p.evaluate(() => lw.director.stages.reduce((n, s) => n + s.agents.length, 0))}`);
    await p.evaluate(() => lw.agentSheet(lw.director.stages.flatMap((s) => s.agents).find((a) => !a.dead && !a.gone)));
    await press('ללוות'); await sleep(600);
    await p.evaluate(() => lw.saveNow());
    const followed = (await life()).kept;
    await p.reload(); await ready(); await sleep(1500);
    ok(followed.length === 1 && (await life()).kept.join() === followed.join(), `the followed cell is still followed (${followed})`);
    await p.evaluate(() => lw.skip(2e6));
    await p.waitForFunction(() => !document.querySelector('.veil') && document.querySelector('.sheet'), null, { timeout: 60000 });
    ok(await hasText('מה קרה בינתיים') && await p.evaluate(() => document.querySelectorAll('.sheet [role=text]').length > 3 && !/[{}]|undefined/.test([...document.querySelectorAll('.sheet [role=text]')].map((e) => e.getAttribute('aria-label')).join(' '))), 'a skip ends with its story');
    await p.screenshot({ path: path.join(work, 'era.png') });
    await press('סגור'); await p.evaluate(() => lw.saveNow());
    const told = (await life()).chronicle;
    await p.reload(); await ready();
    ok(told > 0 && (await life()).chronicle === told, `the chronicle is kept (${told})`);

    was = await look();
    await press('הגדרות'); await press('תיקון');
    await reloaded(() => press('לתקן עכשיו')); await ready();
    same(was, await look(), 'repair keeps the world');
    await press('העולמות שלי'); await sleep(400);
    ok((await p.locator('.item').count()) === 3, 'all worlds there after repair');

    // the world that comes ready: opens as one more world, on its village, with a paper to read
    await press('לפתוח את הכפר');
    await p.waitForFunction(() => !document.querySelector('.veil') && lw.state.folk?.list.some((q) => q.gone < 0) && lw.director.view.z > 2.9, null, { timeout: 60000 });
    ok(await p.evaluate(() => new Set(lw.state.folk.list.flatMap((q) => q.villages.map((v) => v.cell))).has(lw.director.spot?.cell)), 'the ready world opens on its village');
    await p.evaluate(() => { const q = lw.state.folk.list.find((x) => x.gone < 0 && x.villages.some((v) => v.cell === lw.director.spot.cell)); return __folk.press(q.species); });
    await p.waitForFunction(() => document.querySelectorAll('.print').length > 1, null, { timeout: 20000 });
    ok(!(await p.evaluate(() => /[{}]|undefined/.test([...document.querySelectorAll('.sheet [role=text]')].map((e) => e.getAttribute('aria-label')).join()))), 'its paper opens, without holes in the text');
    await press('סגור'); await press('העולמות שלי'); await sleep(500);
    ok((await p.locator('.item').count()) === 4, 'and the other worlds are untouched');
  } catch (e) { ok(false, 'stopped: ' + e.message.split('\n')[0]); await p.screenshot({ path: path.join(work, 'fail.png') }); }
  ok(errors.length === 0, 'no page errors ' + errors.join(' | '));
  await b.close(); server.close();
  process.exit(bad ? 1 : 0);
})();
