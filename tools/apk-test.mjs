// Tests the real APK on a running virtual phone. Usage: node tools/apk-test.mjs <folder>
// <folder> holds: test.apk (debug build), next.apk (same, higher version), LivingWorld.apk (the one people get),
// and B/ C/ (folders with world.json + package; C is broken on purpose). Screenshots go to <folder>/shots.
import { execFileSync, spawnSync } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import process from 'node:process';

const dir = path.resolve(process.argv[2]), shots = path.join(dir, 'shots'), APP = 'app.livingworld';
mkdirSync(shots, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1e8 }).trim();
const sh = (c) => { const r = spawnSync('adb', ['shell', c], { encoding: 'utf8' }); return (r.stdout + r.stderr).trim(); };
const shot = (n) => writeFileSync(path.join(shots, n + '.png'), execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1e8 }));
let bad = 0;
/** how heavy the virtual phone is, kept for the case that it dies */
const weight = [], qemu = () => readdirSync('/proc').find((p) => { try { return /^\d+$/.test(p) && readFileSync(`/proc/${p}/comm`, 'utf8').startsWith('qemu'); } catch { return false; } });
setInterval(() => { try { weight.push(Math.round(Number(/VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${qemu()}/status`, 'utf8'))[1]) / 1024)); } catch { weight.push('-'); } }, 3000).unref();
const ok = (c, what) => { console.log((c ? 'PASS ' : 'FAIL ') + what); if (!c) bad++; };

// ---- the pretend release page
let serving = '', offerApp = false;
const shellPrint = 'another-shell';
const server = http.createServer((q, r) => {
  const name = q.url.split('?')[0].slice(1);
  const send = (o) => r.end(JSON.stringify(o));
  if (!serving) { r.writeHead(503); return r.end(); }
  if (name === 'app.json') { const f = path.join(dir, 'next.apk'); return send({ versionCode: offerApp ? 900000 : 1, versionName: '9.9.9', shell: shellPrint, file: 'next.apk', size: statSync(f).size, sha256: readFileSync(path.join(dir, 'next.sha'), 'utf8').trim() }); }
  if (name === 'world.json' && serving === 'damaged') { const w = JSON.parse(readFileSync(path.join(dir, 'B/world.json'), 'utf8')); return send({ ...w, sha256: '0'.repeat(64) }); }
  const f = name === 'next.apk' ? path.join(dir, name) : path.join(dir, serving === 'damaged' ? 'B' : serving, name);
  if (!existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-length': statSync(f).size });
  createReadStream(f).pipe(r);
});

// ---- looking inside the page through the debugging port
let ids = 0;
async function js(code, wait = 30000) {
  const end = Date.now() + wait;
  let last;
  while (Date.now() < end) {
    try {
      const pid = sh(`pidof ${APP}`);
      if (!pid) throw new Error('not running');
      adb('forward', 'tcp:9222', `localabstract:webview_devtools_remote_${pid}`);
      const pages = await (await fetch('http://127.0.0.1:9222/json')).json();
      const page = pages.find((p) => p.type === 'page' && p.url.startsWith('https://appassets'));
      if (!page) throw new Error('no page yet');
      const ws = new WebSocket(page.webSocketDebuggerUrl);
      await new Promise((y, n) => { ws.onopen = y; ws.onerror = () => n(new Error('socket')); });
      const id = ++ids;
      const answer = new Promise((y, n) => { ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id === id) m.result?.exceptionDetails ? n(new Error(m.result.exceptionDetails.exception?.description ?? 'page error')) : y(m.result?.result?.value); }; ws.onclose = () => n(new Error('closed')); setTimeout(() => n(new Error('slow')), 20000); });
      ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression: `(async () => { ${code} })()`, awaitPromise: true, returnByValue: true } }));
      const v = await answer.finally(() => ws.close());
      return v;
    } catch (e) { last = e; await sleep(700); }
  }
  throw last;
}
async function until(code, what, wait = 120000) {
  const end = Date.now() + wait;
  while (Date.now() < end) { if (await js(`return !!(${code})`, 15000).catch(() => false)) return; await sleep(600); }
  shot('stuck'); throw new Error('waited too long for: ' + what);
}
const open = () => until(`window.lw?.life && lw.meta && window.__booted && !document.querySelector('.veil')`, 'an open world');
const ready = async () => { await open(); await js(`if (!lw.at) lw.land('hell')`); };
const look = () => js('return { name: lw.meta.name, time: lw.life.s.time, evening: lw.life.s.evening, near: lw.view.zoom === 26, build: localStorage.getItem("lw.version") }');
/** The world as it is, then saved: whatever opens later must be at least here. Looking after the save would measure a moment that was never stored. */
const stored = async () => { const a = await look(); await js('await lw.saveNow()'); return a; };
const press = (n) => js(`const b = [...document.querySelectorAll('button')].filter((e) => e.offsetParent && e.getAttribute('aria-label') === ${JSON.stringify(n)}).pop(); if (!b) throw new Error('no button ' + ${JSON.stringify(n)}); b.click();`, 8000);
const says = (t) => js(`return [...document.querySelectorAll('#ui [role=text]')].some((e) => e.getAttribute('aria-label').includes(${JSON.stringify(t)}))`);
/** Waits for something that must come true on a slow machine, and tells whether it did. */
const comes = async (code, wait = 30000) => { const end = Date.now() + wait; for (;;) { if (await js(`return !!(${code})`, 8000).catch(() => false)) return true; if (Date.now() > end) return false; await sleep(400); } };
const saying = (t) => `[...document.querySelectorAll('#ui [role=text]')].some((e) => e.getAttribute('aria-label').includes(${JSON.stringify(t)}))`;
/** What was really drawn: not black, not smeared into stripes (a good picture has up to a tenth of equal rows, a smeared one more than half), and the animals are in it. Drawn twice, with them and without them. */
async function picture(what) {
  const p = await js(`const v = lw.view, c = v.gl.g.canvas, W = 180, H = Math.round(180 * c.height / c.width), t = document.createElement('canvas'); t.width = W; t.height = H; const x = t.getContext('2d', { willReadFrequently: true }); x.imageSmoothingEnabled = false;
    const take = () => { v.draw(); x.drawImage(c, 0, 0, W, H); return x.getImageData(0, 0, W, H).data; }, all = lw.life.s.beasts, a = take(), seen = v.seen.length; let b; try { lw.life.s.beasts = []; b = take(); } finally { lw.life.s.beasts = all; v.draw(); }
    let dark = 0, twin = 0, beasts = 0; for (let y = 0; y < H; y++) { let same = 0; for (let i = 0; i < W; i++) { const k = (y * W + i) * 4; if (a[k] + a[k + 1] + a[k + 2] < 24) dark++; if (y && a[k] === a[k - W * 4] && a[k + 1] === a[k - W * 4 + 1] && a[k + 2] === a[k - W * 4 + 2]) same++; if (Math.abs(a[k] - b[k]) + Math.abs(a[k + 1] - b[k + 1]) + Math.abs(a[k + 2] - b[k + 2]) > 24) beasts++; } if (same > W * 0.9) twin++; }
    return { dark: dark / W / H, twin: twin / H, beasts, seen, error: v.gl.g.getError() };`);
  console.log('picture', JSON.stringify(p));
  ok(p.dark < 0.1 && p.twin < 0.3 && !p.error, `${what}: the valley is really drawn`); ok(p.seen > 0 && p.beasts > 60, `${what}: and the animals in it`);
}
const same = (a, b, what, most = 400) => ok(a.name === b.name && b.time >= a.time - 1 && b.time < a.time + most, `${what} (second ${Math.floor(a.time)} -> ${Math.floor(b.time)})`);
const hung = [], stuckLines = () => adb('logcat', '-d', '-b', 'all').split('\n').filter((l) => l.includes(`ANR in ${APP}`));
const start = () => adb('shell', 'am', 'start', '-W', '-n', `${APP}/.MainActivity`);
const front = () => sh('dumpsys activity activities | grep -m3 -E "topResumedActivity|ResumedActivity"');
const settings = async () => { await js(`document.querySelector('.sheet button[aria-label="סגור"]')?.click()`); await sleep(300); await press('הגדרות'); };
const worlds = async () => { await settings(); await press('העולמות שלי'); await until(`document.querySelector('.sheet input[type=file]')`, 'the list of worlds', 20000); };
async function offered() { await settings(); await press('בדוק עדכונים'); await until(`[...document.querySelectorAll('.sheet button')].some((e) => e.getAttribute('aria-label') === 'עדכן עכשיו')`, 'an offer', 20000); }

try {
  await new Promise((r) => server.listen(8099, '0.0.0.0', r));
  // the A35's width and density; Android's one-time "viewing full screen" card would swallow the first back press
  console.log(sh('wm density 450; settings put secure immersive_mode_confirmations confirmed; wm size; wm density; settings get secure immersive_mode_confirmations').replace(/\n/g, ' · '));
  sh('settings put system screen_off_timeout 1800000; settings put global window_animation_scale 1; settings put global hide_error_dialogs 1');
  console.log('android', sh('getprop ro.build.version.release'), '·', sh('dumpsys webviewupdate | grep -m1 "Current WebView package"'));
  adb('install', '-r', path.join(dir, 'test.apk'));
  sh(`run-as ${APP} mkdir -p files`); sh(`run-as ${APP} sh -c 'echo http://10.0.2.2:8099/ > files/updates-from.txt'`);
  const t0 = Date.now();
  sh(`am start -n ${APP}/.MainActivity`);
  for (let i = 0; i < 4; i++) shot('splash-' + i);
  await open();
  console.log('first world after', Date.now() - t0, 'ms');
  ok(true, 'the APK installs, opens, and creates a world');
  // the Earth from above: really drawn, and not one flat colour
  const earth = await js(`const P = lw.planet, c = document.getElementById('view'), t = document.createElement('canvas'); t.width = 90; t.height = Math.round(90 * c.height / c.width); const x = t.getContext('2d', { willReadFrequently: true }); x.imageSmoothingEnabled = false; const [cx, cy] = P.globe.mid, k = 90 / P.globe.W, t0 = performance.now(); P.draw(true); x.drawImage(c, 0, 0, t.width, t.height); const d = x.getImageData(0, 0, t.width, t.height).data, ms = performance.now() - t0; let sea = 0, land = 0, ice = 0, all = 0;
    for (let j = 0; j < t.height; j++) for (let i = 0; i < 90; i++) { if (Math.hypot(i + .5 - cx * k, j + .5 - cy * k) > P.globe.R * k * .9) continue; const o = (j * 90 + i) * 4, r = d[o], g = d[o + 1], b = d[o + 2]; all++; if (b > r + 20 && b > g) sea++; else if (r > 150 && g > 150 && b > 150) ice++; else if (g > b + 10) land++; } return { sea: sea / all, land: land / all, clouds: ice / all, ms: Math.round(ms), error: P.globe.gl.g.getError() };`);
  console.log('earth', JSON.stringify(earth)); shot('0-earth'); ok(earth.sea > 0.2 && earth.land > 0.12 && !earth.error, 'the Earth is really drawn: sea, land and clouds');
  await js(`lw.planet.enter({ ...lw.place('hell') })`); await until(`lw.at === 'hell'`, 'the way down', 90000); ok(true, 'down through the clouds into the valley'); await ready();
  await sleep(2500); shot('1-valley'); await picture('on the first evening');
  console.log('screen', JSON.stringify(await js('return { w: innerWidth, h: innerHeight, dpr: devicePixelRatio, ua: navigator.userAgent, top: document.getElementById("ui").style.getPropertyValue("--inT") }')));

  // kept after closing, in every way a phone closes an app
  await js('lw.play.beastSheet(lw.life.alive.find((b) => b.kind === "rex").id)'); await sleep(4000); shot('2-card');
  await js('lw.play.take(lw.life.alive.find((b) => b.kind === "rex").id)'); await sleep(2500); shot('2-lead'); await js('lw.play.release(); if (lw.view.zoom === 13) lw.play.zoom()');
  await js('const r = lw.gaps.reduce((a, b) => a + b, 0) / lw.gaps.length; return Math.round(r)').then((n) => console.log('a picture every', n, 'ms, without a graphics chip'));
  const first = await look();
  const left = await js(`window.__gone = []; for (const k of ['blur', 'pagehide']) addEventListener(k, () => window.__gone.push([k, Date.now()])); document.addEventListener('visibilitychange', () => window.__gone.push(['visibility ' + document.visibilityState, Date.now()])); return Date.now();`);
  sh('input keyevent KEYCODE_HOME'); await sleep(4000);
  let was = await look().catch(() => first);
  // how long after the home button the page heard of it, and when the worlds were last saved
  console.log('after the home button:', JSON.stringify(await js(`const d = await new Promise((y, n) => { const r = indexedDB.open('living-world-2'); r.onsuccess = () => y(r.result); r.onerror = () => n(r.error); }); const w = await new Promise((y) => { const r = d.transaction('worlds').objectStore('worlds').get(lw.meta.id); r.onsuccess = () => y(r.result); }); d.close(); return { heard: window.__gone.map(([k, t]) => k + ' ' + (t - ${left}) + ' ms'), saved: w.played - ${left} + ' ms', near: lw.view.zoom === 26 };`, 6000).catch((e) => String(e))));
  // Android ignores this command until the app has fully gone to the background, which can take a while on a slow machine
  const asked = Date.now();
  do { sh(`am kill ${APP}`); await sleep(1500); } while (sh(`pidof ${APP}`) && Date.now() - asked < 30000);
  console.log('closed after', Date.now() - asked, 'ms');
  ok(!sh(`pidof ${APP}`), 'the phone closed the app in the background');
  start(); await ready();
  let now = await look(); same(was, now, 'the world is kept after closing'); ok(now.near, 'at the same place');
  was = await stored();
  sh(`am force-stop ${APP}`); start(); await ready();
  same(was, await look(), 'and after a forced stop');
  // and with no warning at all: nothing tells the page that it is about to end
  await js('lw.play.zoom()'); await sleep(5000); was = await look(); sh(`am force-stop ${APP}`); start(); await ready(); now = await look();
  same(was, now, 'and when it is cut off without a word'); ok(now.near === was.near, 'with the distance that was just chosen'); await js('if (lw.view.zoom === 13) lw.play.zoom()');

  // back: closes a card, then leaves the app
  await js('lw.settingsSheet()'); await sleep(1500); shot('2-back'); console.log('in front:', sh('dumpsys window | grep -m1 mCurrentFocus')); sh('input keyevent KEYCODE_BACK');
  ok(await comes(`!document.querySelector('.sheet')`, 15000) && front().includes(APP), 'the back button closes the card');
  sh('input keyevent KEYCODE_BACK'); ok(await comes(`lw.at === ''`, 15000) && front().includes(APP), 'from the valley it goes up to the Earth'); await js('lw.planet.globe.R = lw.planet.far; lw.planet.fly = undefined'); await sleep(1500); shot('2-up');
  sh('input keyevent KEYCODE_BACK'); for (let i = 0; i < 15 && front().includes(APP); i++) await sleep(1000);
  ok(!front().includes(APP), 'and then leaves the app'); ok(!!sh(`pidof ${APP}`), 'without killing it');
  start(); await ready();

  // old saves, through the same code the file picker uses
  for (const f of readdirSync('tests/saves')) {
    const data = readFileSync(path.join('tests/saves', f)).toString('base64');
    await worlds();
        await js(`const b = Uint8Array.from(atob(${JSON.stringify(data)}), (c) => c.charCodeAt(0)); const d = new DataTransfer(); d.items.add(new File([b], 'x.world')); const i = document.querySelector('input[type=file]'); i.files = d.files; i.dispatchEvent(new Event('change'));`);
    await sleep(1000);
    await until(`!document.querySelector('.sheet') && [...document.querySelectorAll('#ui [role=text]')].some((e) => e.getAttribute('aria-label').includes('חזר הביתה'))`, 'the old save ' + f, 60000);
    ok(true, `an old file is taken in by the APK: ${f}`);
  }
  ok(await js(`const d = await new Promise((y, n) => { const r = indexedDB.open('living-world'); r.onsuccess = () => y(r.result); r.onerror = () => n(r.error); }); const c = await new Promise((y) => { const r = d.transaction('worlds').objectStore('worlds').count(); r.onsuccess = () => y(r.result); }); d.close(); return c === 3 && d.version === 1;`), 'the three worlds of the old app are in the archive, in the database that the old version opens');
  await js('await lw.saveNow()');

  // export through Android's own file picker
  await worlds(); await press('ייצוא לקובץ'); await sleep(5000); shot('3-export');
  const tree = () => { sh('uiautomator dump /sdcard/ui.xml'); return sh('cat /sdcard/ui.xml'); };
  let spot; for (let i = 0; i < 8 && !spot; i++) { const t = tree(); spot = t.match(/text="(?:SAVE|Save)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/); if (!spot) { if (i === 7) { shot('3-nosave'); console.log('no save button in:', (t.match(/text="[^"]+"/g) ?? [t.slice(0, 300)]).slice(0, 20).join(' ')); } await sleep(2000); } }
  if (spot) { sh(`input tap ${(+spot[1] + +spot[3]) / 2} ${(+spot[2] + +spot[4]) / 2}`); await sleep(3500); }
  const files = sh('ls -l /sdcard/Download/ /sdcard/Documents/ | grep world');
  ok(/\.world/.test(files), 'a backup was saved with the file picker: ' + files.split('\n')[0]);
  if (!front().includes(APP)) start();
  await ready(); await js(`document.querySelector('.sheet button[aria-label="סגור"]')?.click()`);
  await js(`document.querySelector('.sheet button[aria-label="סגור"]')?.click()`);

  // updates from inside: damaged, broken, good
  was = await look();
  serving = 'damaged'; await offered(); await press('עדכן עכשיו');
  ok(await comes(saying('העדכון לא הושלם'), 60000), 'a damaged package is refused');
  const old = (await look()).build;
  serving = 'C'; await offered(); await sleep(400); shot('4-update'); await press('עדכן עכשיו'); await sleep(4000);
  await ready(); await until(`[...document.querySelectorAll('#ui [role=text]')].some((e) => e.getAttribute('aria-label').includes('חזרנו לקודמת'))`, 'the notice', 90000); shot('5-returned');
  now = await look(); ok(now.build === old, 'a version that does not start goes back by itself'); same(was, now, 'with the world intact');
  await settings(); await press('בדוק עדכונים');
  ok(await comes(saying('לא עלתה בטלפון הזה')), 'and it is not offered again');
  await js(`document.querySelector('.sheet button[aria-label="סגור"]')?.click()`);
  serving = 'B'; await offered(); was = await stored(); await press('עדכן עכשיו'); await sleep(4000); await ready();
  now = await look(); ok(now.build === 'apk-B', `a second version arrived inside the app, with no new APK (${old} -> ${now.build})`); same(was, now, 'and nothing was lost');
  sh(`am force-stop ${APP}`); start(); await ready(); ok((await look()).build === 'apk-B', 'the new version stays after a restart');
  await sleep(1000); shot('6-updated');

  // no internet at all
  serving = ''; sh('svc wifi disable; svc data disable'); await sleep(2000);
  was = await stored();
  sh(`am force-stop ${APP}`); start(); await ready(); await sleep(4000); same(was, await look(), 'works with no internet');
  ok(!(await says('לא הצלחתי')), 'and stays silent about it');
  sh('svc wifi enable; svc data enable'); await sleep(9000);

  // the rare kind: a new APK, downloaded inside, handed to Android's installer
  serving = 'B'; offerApp = true;
  await offered(); ok(await says('יש עדכון לאפליקציה'), 'an app update is offered');
  await press('עדכן עכשיו'); await until(`document.querySelector('button[aria-label="לפתוח את ההגדרה"]')`, 'the permission card', 60000); await sleep(800); shot('7-allow'); ok(true, 'it asks for the one permission first');
  await js(`document.querySelector('.sheet button[aria-label="סגור"]')?.click()`);
  sh(`appops set ${APP} REQUEST_INSTALL_PACKAGES allow`);
  await offered(); await press('עדכן עכשיו'); await sleep(12000); shot('8-installer');
  ok(/packageinstaller/i.test(front()), "Android's installer opened: " + front().split('\n')[0].trim());
  sh('input keyevent KEYCODE_BACK'); await sleep(1500); start(); await ready(); was = await stored();
  adb('install', '-r', path.join(dir, 'next.apk')); start(); await ready();
  same(was, await look(), 'the world is kept over a new APK');
  ok((await look()).build !== 'apk-B', 'and the newer files inside it are used'); await picture('after everything');

  // the exact APK people download
  adb('install', '-r', '-d', path.join(dir, 'LivingWorld.apk')); hung.push(...stuckLines()); adb('logcat', '-c'); start(); await sleep(15000); shot('9-release');
  const log = adb('logcat', '-d', '-s', 'LivingWorld:*', 'AndroidRuntime:E', 'chromium:E');
  ok(!!sh(`pidof ${APP}`) && !/FATAL|LivingWorld: (page:|missing|new version)/.test(log), 'the release APK runs cleanly');
  hung.push(...stuckLines()); ok(!hung.length, 'the app itself never stopped answering'); if (hung.length) console.log(hung.slice(0, 3).join('\n'));
  if (log) console.log(log.split('\n').slice(0, 12).join('\n'));
} catch (e) {
  // the emulator itself sometimes dies. That says nothing about the app, so it is told apart from a real failure and tried again on a fresh one
  const alive = spawnSync('adb', ['get-state'], { encoding: 'utf8' }).stdout.trim() === 'device';
  if (!alive) { console.log('THE EMULATOR DIED: ' + e.message); writeFileSync(path.join(dir, 'lost'), e.message);
    console.log((spawnSync('sudo', ['-n', 'dmesg'], { encoding: 'utf8' }).stdout ?? '').split('\n').filter((l) => /qemu|oom|segfault|killed/i.test(l)).slice(-8).join('\n') || 'the system log says nothing about it'); console.log('its memory, MB, every 3 seconds: ' + weight.slice(-40).join(' ') + '\n' + spawnSync('sh', ['-c', 'free -m; df -h /; ls -laR /tmp/android-*/*crash* 2>/dev/null | tail -20; for f in $(find /tmp/android-* -name "*.dmp" 2>/dev/null); do cp $f ' + dir + '/shots/; done'], { encoding: 'utf8' }).stdout); spawnSync('pkill', ['-9', '-f', 'qemu-system']); server.close(); process.exit(3); }
  ok(false, 'stopped: ' + e.message); try { shot('fail'); } catch { /* no screen */ }
  console.log(spawnSync('adb', ['logcat', '-d', '-t', '150', '-s', 'LivingWorld:*', 'AndroidRuntime:E', 'chromium:E'], { encoding: 'utf8' }).stdout);
}
server.close();
console.log(bad ? `${bad} FAILED` : 'ALL PASSED');
process.exit(bad ? 1 : 0);
