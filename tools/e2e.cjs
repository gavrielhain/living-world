// Fast test of the page at the phone's size, with a stand-in for the Android shell. Usage: node tools/e2e.cjs <workDir> [port] [play|shell] (without a part: both, one after the other)
// The real APK is tested on a virtual phone by tools/apk-test.mjs. Put an older build in <workDir>/A to test updating from it.
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), http = require('http'), path = require('path');
const work = path.resolve(process.argv[2]), port = Number(process.argv[3] || 4180), part = process.argv[4] || 'all';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let live = 'A', broken = '';
const server = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]).replace(/^\/living-world\//, '/');
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(work, live, p);
  if (!f.startsWith(work) || !fs.existsSync(f) || (broken && p.includes(broken))) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(f).pipe(r);
});
let bad = 0;
const ok = (c, what) => { console.log((c ? 'PASS ' : 'FAIL ') + what); if (!c) bad++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  for (const v of ['A', 'B']) if (!fs.existsSync(path.join(work, v))) execSync(`npx vite build --outDir ${path.join(work, v)} --emptyOutDir --logLevel error`, { env: { ...process.env, LW_BUILD: 'e2e-' + v, LW_SEQ: v === 'A' ? '1' : '2' }, stdio: 'inherit' });
  await new Promise((r) => server.listen(port, r));
  const url = `http://localhost:${port}/living-world/`;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const c = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: part === 'shell' ? 1 : 2.625, hasTouch: true, isMobile: true, acceptDownloads: true });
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
  // this part is about files and messages: without a graphics chip every picture takes a fifth of a second, so they are left out
  if (part === 'shell') await c.addInitScript(() => setInterval(() => { if (window.lw?.view && window.__booted) lw.view.draw = lw.planet.draw = () => {}; }, 40));
  // a card that closes also counts as a navigation, so a real reload is known by the page having forgotten the mark
  const reloaded = async (act) => { await p.evaluate(() => { window.__old = true; }); await act(); await p.waitForFunction(() => !window.__old, null, { timeout: 60000 }); };
  p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && process.env.LOG) console.log('LOG', m.text()); });
  const open = () => p.waitForFunction(() => window.lw?.life && lw.meta && window.__booted && !document.querySelector('.veil'), null, { timeout: 60000 });
  /** An open world, and we stand in its valley. */
  const ready = async () => { await open(); await p.evaluate(() => { if (!lw.at) lw.land('hell'); }); };
  const look = () => p.evaluate(() => ({ name: lw.meta.name, time: lw.life.s.time, deeds: lw.life.s.counts, who: lw.life.s.beasts.map((b) => b.name).join() }));
  const press = (name) => p.locator(`button[aria-label="${name}"]:visible`).last().click();
  const hasText = (t) => p.evaluate((t) => [...document.querySelectorAll('#ui [role=text]')].some((e) => e.getAttribute('aria-label').includes(t)), t);
  const same = (a, z, what) => ok(a.name === z.name && z.time >= a.time - 0.5 && z.time < a.time + 120 && a.deeds <= z.deeds && a.who === z.who, `${what} (time ${a.time.toFixed(1)} -> ${z.time.toFixed(1)})`);
  const settings = async () => { await p.evaluate(() => document.querySelector('.sheet button[aria-label="סגור"]')?.click()); await sleep(250); await press('הגדרות'); await press('בדוק עדכונים'); };
  const items = async () => { await press('הגדרות'); await press('העולמות שלי'); await p.locator('.item').first().waitFor(); return p.locator('.item').count(); };
  const touchAt = async (js) => { const q = await p.evaluate(`(() => { const v = lw.view, u = v.scale / devicePixelRatio, [x, y] = ${js}; return [x * u, y * u]; })()`); await p.touchscreen.tap(q[0], q[1]); };
  try {
    const t0 = Date.now();
    await p.goto(url); await open();
    console.log('the Earth is ready in', Date.now() - t0, 'ms');
    const soon = async (f) => { for (let i = 0; i < 80 && !(await f()); i++) await sleep(150); return !!(await f()); };
    ok(await soon(() => shell.said.includes('hello') && shell.said.includes('started')), 'the page and the shell have met');
    let was;
    if (part !== 'shell') {
    // the Earth: a journey in time, what is under the finger, a place that is followed, and down through the clouds
    ok(await p.evaluate(() => lw.at === '') && await hasText('לפני 67 מיליון שנה'), 'a new world opens above the Earth');
    const earth = () => p.evaluate(() => { const g = lw.planet.globe; return { ma: g.ma, lon: g.lon, lat: g.lat, R: g.R }; }), e0 = await earth(); await p.mouse.move(150, 380); await p.mouse.down(); await p.mouse.move(300, 380, { steps: 8 }); await p.mouse.up(); ok(Math.abs((await earth()).lon - e0.lon) > 10, 'a finger turns it');
    const r = await p.locator('.ruler').boundingBox(); await p.mouse.click(r.x + r.width * 0.5, r.y + r.height / 2); ok((await earth()).ma > 150 && (await earth()).ma < 330, 'the ruler travels in time: ' + Math.round((await earth()).ma)); await press('לרגע הקודם'); await sleep(400); ok(await hasText('פנגיאה') || await hasText('מיליון שנה'), 'the next great moment opens');
    await p.evaluate(() => { document.querySelector('.sheet button[aria-label="סגור"]').click(); lw.planet.go(0, 'ישראל'); }); await p.waitForFunction(() => lw.planet.globe.ma === 0, null, { timeout: 30000 }); await sleep(900); await p.evaluate(() => { const [x, y] = lw.planet.globe.maps.place(0, 0); lw.planet.hereSheet(x, y); }); ok(await hasText('ישראל'), 'the spot under the finger has a name of today'); await p.screenshot({ path: path.join(work, 'earth.png') });
    await p.evaluate(() => { document.querySelector('.sheet button[aria-label="סגור"]').click(); lw.planet.go(67, 'מונטנה, ארצות הברית'); }); await p.waitForFunction(() => lw.planet.globe.ma === 67, null, { timeout: 30000 }); await p.locator('button[aria-label="העמק"]').dispatchEvent('click'); await press('לרדת לשם'); await p.waitForFunction(() => lw.at === 'hell', null, { timeout: 40000 }); ok(true, 'down through the clouds into the valley');
    } else await ready();
    ok(await soon(async () => (await look()).time > 0.3), 'time passes');
    if (part !== 'shell') {
    ok(await soon(() => hasText('מכאן מתחיל הסיפור')), 'the hero of the story is introduced');
    await press('לעצור'); was = await look(); await sleep(700);
    ok((await look()).time === was.time, 'pause stops the valley'); await press('להמשיך');

    // a card, its reason, its story
    await p.evaluate(() => { const b = lw.life.get(1); lw.play.go(1); lw.view.camX = b.x; lw.view.camZ = b.z; }); await sleep(900);
    await touchAt(`(() => { const s = v.seen.find((q) => q.b.id === 1); return [s.x - s.c[4] + s.c[2] * 0.5, s.y - s.c[5] + s.c[3] * 0.5]; })()`); await sleep(700);
    ok(await p.locator('.needs').count() === 1, 'touching an animal opens its card');
    await press('סיפור'); ok(await p.evaluate(() => document.querySelectorAll('.sheet [role=text]').length > 5 && !/[{}<>|%]|undefined/.test([...document.querySelectorAll('.sheet [role=text]')].map((e) => e.getAttribute('aria-label')).join())), 'its story opens, without holes in the text');
    await p.screenshot({ path: path.join(work, 'story.png') });
    await p.evaluate(() => shellSays('back')); await sleep(250); ok(!(await p.locator('.sheet').count()), 'back closes the card');

    // led by hand
    await p.evaluate(() => lw.play.take(1)); await sleep(200); const from = await p.evaluate(() => lw.life.get(1).x), box = await p.locator('.pad').boundingBox();
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await p.mouse.down(); await p.mouse.move(box.x + box.width * (from > 120 ? 0.05 : 0.95), box.y + box.height / 2); await sleep(5000); await p.screenshot({ path: path.join(work, 'lead.png') }); await p.mouse.up();
    ok(Math.abs(await p.evaluate(() => lw.life.get(1).x) - from) > 1, 'the joystick moves it'); await p.evaluate(() => shellSays('back')); await sleep(200); ok(await p.evaluate(() => !lw.life.lead), 'back lets it go');

    // powers, each taken back
    const power = async (name, aim) => { await press('כוחות'); await press(name); await sleep(150); if (aim) await touchAt(aim); await sleep(250); };
    const onHim = `(() => { const s = v.seen.find((q) => q.b.id === 1) ; return [s.x - s.c[4] + s.c[2] * 0.5, s.y - s.c[5] + s.c[3] * 0.5]; })()`;
    await p.evaluate(() => { lw.play.go(1); lw.play.pace(0); lw.life.get(1).hp = 0.4; }); await sleep(1500);
    await power('לרפא', onHim); ok(await p.evaluate(() => lw.life.get(1).hp > 0.9), 'heal');
    await power('להקפיא', onHim); ok(await p.evaluate(() => lw.life.get(1).frozen > lw.life.s.time), 'freeze');
    await power('להמית', onHim); ok(await p.locator('.sheet').count() === 1 && await p.evaluate(() => !lw.life.get(1).dead), 'killing asks first'); await press('כן'); await sleep(200); ok(await p.evaluate(() => !!lw.life.get(1).dead), 'kill');
    await press('חזור אחורה'); await sleep(200); ok(await p.evaluate(() => !lw.life.get(1).dead), 'and it can be undone');
    await press('כוחות'); await press('ליצור'); await press('אנקילוזאורוס'); const many = await p.evaluate(() => lw.life.s.beasts.length); await touchAt('[v.W * 0.5, v.foot - 14 * v.K]'); await sleep(200); ok(await p.evaluate(() => lw.life.s.beasts.length) === many + 1, 'create');
    await power('גשם'); ok(await p.evaluate(() => lw.life.s.rain > 0), 'rain'); await power('ברק', '[v.W * 0.9, v.foot - 27 * v.K]'); await sleep(200); if (await p.locator('.sheet').count()) await press('כן, להכות'); ok(await p.evaluate(() => lw.life.s.bolt !== undefined), 'lightning');
    await p.evaluate(() => lw.play.pace(1));

    // the evening ends, months go by
    await p.evaluate(() => { lw.life.s.dusk = 599.5; }); await p.waitForFunction(() => document.querySelector('.dark.on'), null, { timeout: 30000 }); await sleep(900); await p.screenshot({ path: path.join(work, 'night.png') }); ok(await hasText('עברו'), 'months pass between evenings'); await p.locator('.dark').click(); await p.waitForFunction(() => lw.life.s.evening === 2 && !document.querySelector('.dark.on')); await sleep(1500);

    was = await look(); await p.evaluate(() => lw.saveNow()); await p.reload(); await ready(); same(was, await look(), 'reload keeps the valley');
    await p.setViewportSize({ width: 915, height: 412 }); await sleep(1500); ok(await p.evaluate(() => lw.view.W > lw.view.H && document.getElementById('ui').classList.contains('wide')), 'the phone can be turned'); await p.screenshot({ path: path.join(work, 'wide.png') }); await p.setViewportSize({ width: 412, height: 915 }); await sleep(1500); same(was, await look(), 'and turned back');
    }
    if (part !== 'play') {
    await p.evaluate(() => shellSays('back')); ok(await soon(() => p.evaluate(() => lw.at === '')) && !shell.said.includes('leave'), 'back from the valley goes up to the Earth'); await p.evaluate(() => { lw.planet.globe.R = lw.planet.far; lw.planet.fly = undefined; shellSays('back'); }); ok(await soon(() => shell.said.includes('leave')), 'and back again leaves the app'); await ready();
    await p.evaluate(() => shellSays('pause')); ok(await soon(() => shell.said.includes('saved')), 'leaving saves the world first');

    // a second world, a file of it, an old world
    const first = (await look()).name; await items(); await p.locator('input.field').fill('עולם הבדיקה'); await press('צור עולם'); await p.waitForFunction(() => lw.meta.name === 'עולם הבדיקה'); await ready(); ok(true, 'second world created'); await sleep(400);
    await items(); await p.locator('button[aria-label="ייצוא לקובץ"]').first().click(); for (let i = 0; i < 50 && !shell.saved; i++) await sleep(100);
    const file = path.join(work, 'x.world'); fs.writeFileSync(file, shell.saved); ok(fs.statSync(file).size > 2000, 'export file ' + fs.statSync(file).size);
    await p.locator('input[type=file]').setInputFiles(file); await p.waitForFunction(() => [...document.querySelectorAll('.toast [role=text]')].some((e) => e.getAttribute('aria-label').includes('חזר הביתה')), null, { timeout: 20000 });
    ok((await items()) === 3, 'import adds a third world');
    await p.locator('input[type=file]').setInputFiles('tests/saves/format-3.world'); await p.waitForFunction(() => [...document.querySelectorAll('.toast [role=text]')].some((e) => e.getAttribute('aria-label').includes('ארכיון')), null, { timeout: 20000 }); ok((await items()) === 3 && await hasText('עולם אחד מהגרסאות הקודמות'), 'an old world goes to the archive');
    await press('לארכיון'); shell.saved = null; await p.locator('button[aria-label="ייצוא לקובץ"]').first().click(); for (let i = 0; i < 50 && !shell.saved; i++) await sleep(100); ok(shell.saved?.length > 50000, 'and can be written to a file ' + shell.saved?.length); await press('סגור');
    await items(); await press('פתח'); await sleep(1200); await ready(); ok(!!(await look()).name, 'opened ' + (await look()).name + ' (first was ' + first + ')');

    // an update that breaks half way
    was = await look(); shell.offline = true; await settings(); ok(await soon(() => hasText('אין אינטרנט')), 'a loud check says it is offline'); await press('סגור');
    shell.offline = false; shell.offer = true; shell.damaged = true; await settings(); await p.locator('button[aria-label="עדכן עכשיו"]').waitFor({ timeout: 10000 }); await p.screenshot({ path: path.join(work, 'update.png') });
    await press('עדכן עכשיו'); ok(await soon(() => hasText('העדכון לא הושלם')), 'a damaged download is refused and the app keeps running');
    shell.damaged = false; broken = fs.readdirSync(path.join(work, 'B/assets')).find((n) => /^index.*js$/.test(n)); await settings(); await reloaded(() => press('עדכן עכשיו')); await ready(); ok(live === 'A', 'a version that does not start is taken back');
    ok(await soon(() => hasText('חזרנו לקודמת')), 'and the player is told'); same(was, await look(), 'after the broken update the world is intact'); await sleep(3500); // the quiet check, a few seconds after the start, opens the offer by itself
    broken = ''; shell.offer = true; await settings(); await p.locator('button[aria-label="עדכן עכשיו"]').waitFor({ timeout: 10000 }); was = await look(); await reloaded(() => press('עדכן עכשיו')); await ready(); same(was, await look(), 'second version installed from inside');
    ok(await p.evaluate(() => localStorage.getItem('lw.version')) === 'e2e-B' && !shell.trial, 'running the new build, and it is confirmed'); ok((await items()) === 3, 'all worlds survived'); await press('סגור');
    was = await look(); await press('הגדרות'); await press('תיקון'); await reloaded(() => press('לתקן עכשיו')); await ready(); same(was, await look(), 'repair keeps the world');
    }
  } catch (e) { ok(false, 'stopped: ' + e.message.split('\n')[0]); await p.screenshot({ path: path.join(work, 'fail.png') }); }
  ok(errors.length === 0, 'no page errors ' + errors.join(' | '));
  await b.close(); server.close();
  process.exit(bad ? 1 : 0);
})();
