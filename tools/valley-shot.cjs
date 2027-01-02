// node tools/valley-shot.cjs outDir "name:seconds:zoom:tall|wide:who:seed@realm:js" ...   Pictures of the valley at the phone's size. js runs before the picture, with V.
const { chromium } = require('playwright');
(async () => {
  const [out, ...jobs] = process.argv.slice(2), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  await Promise.all(jobs.map(async (j) => {
    const [name, sec, zoom, o, who, seed, ...js] = j.split(':'), wide = o === 'wide', c = await b.newContext({ viewport: wide ? { width: 801, height: 361 } : { width: 361, height: 801 }, deviceScaleFactor: 1 }), p = await c.newPage();
    p.on('pageerror', (e) => console.log('PAGEERR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('LOG', m.text().slice(0, 600)));
    await p.goto(`http://localhost:5173/valley.html?test&seed=${(seed || '7').split('@')[0]}&realm=${(seed || '').split('@')[1] || 'hell'}&who=${who || 1}`); await p.waitForFunction(() => /ready|error/.test(document.title), null, { timeout: 40000 });
    await p.evaluate(([sec, zoom, js]) => { const V = window.valley; V.view.zoom = zoom; for (let i = 0; i < sec * 30; i++) V.step(1 / 30); if (js) new Function('V', js)(V); V.draw(); }, [Number(sec), Number(zoom), js.join(':')]);
    await p.screenshot({ path: `${out}/${name}.png` }); await c.close();
  }));
  await b.close();
})();
