// node tools/valley-film.cjs outDir name startSec seconds fps zoom tall|wide [camX] [zoomAt:sec]   One picture per frame at one pixel per art pixel, and a log of what everyone does and why.
const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const [out, name, start, secs, fps, zoom, o, cam] = process.argv.slice(2), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const size = o === 'wide' ? { width: 801, height: 361 } : { width: 361, height: 801 }, p = await b.newPage({ viewport: size, deviceScaleFactor: 1 }), dir = `${out}/${name}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  p.on('pageerror', (e) => console.log('PAGEERR', e.message)); await p.goto('http://localhost:5173/valley.html?test'); await p.waitForFunction(() => /ready|error/.test(document.title), null, { timeout: 40000 });
  await p.evaluate(([s, z, c]) => { const V = window.valley; V.view.zoom = z; if (c) { V.follow(false); V.view.camX = c; } for (let i = 0; i < s * 30; i++) V.step(1 / 30); }, [+start, +zoom, +(cam || 0)]);
  const n = secs * fps, sub = Math.round(30 / fps); let lastLog = '';
  for (let i = 0; i < n; i++) {
    const [png, log] = await p.evaluate(([sub]) => { const V = window.valley; for (let k = 0; k < sub; k++) V.step(1 / 30); V.draw(); return [document.querySelector('canvas').toDataURL('image/png').slice(22), V.herd.all.map((a) => `#${a.id} ${a.act}${a.back ? '<' : ''}${a.waiting ? ' waits' : ''} ${a.goal ? a.goal.kind : '-'} yaw ${a.yaw}${a.flip ? ' L' : ' R'}`).join(' | ')]; }, [sub]);
    fs.writeFileSync(`${dir}/${String(i).padStart(4, '0')}.png`, Buffer.from(png, 'base64')); if (log !== lastLog) console.log((i / fps).toFixed(1) + 's', log); lastLog = log;
  }
  await b.close();
})();
