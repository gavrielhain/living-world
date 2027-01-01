// node tools/valley-shot.cjs outDir "name:seconds:zoom:orientation:camX" ...   Pictures of the valley at the phone's size.
const { chromium } = require('playwright');
(async () => {
  const [out, ...jobs] = process.argv.slice(2), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  await Promise.all(jobs.map(async (j) => {
    const [name, sec, zoom, o, cam] = j.split(':'), v = { width: 412, height: 915 }, wide = o === 'wide';
    const c = await b.newContext({ viewport: wide ? { width: v.height, height: v.width } : v, deviceScaleFactor: 2.625 }), p = await c.newPage();
    p.on('pageerror', (e) => console.log('PAGEERR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('LOG', m.text().slice(0, 600)));
    await p.goto('http://localhost:5173/valley.html?test'); await p.waitForFunction(() => /ready|error/.test(document.title), null, { timeout: 40000 });
    await p.evaluate(([sec, zoom, cam]) => { const V = window.valley; V.view.zoom = zoom; if (cam) { V.follow(false); V.view.camX = cam; } for (let i = 0; i < sec * 30; i++) V.step(1 / 30); V.draw(); }, [Number(sec), Number(zoom), Number(cam || 0)]);
    await p.screenshot({ path: `${out}/${name}.png` }); await c.close();
  }));
  await b.close();
})();
