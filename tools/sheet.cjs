// Usage: node tools/sheet.cjs out.png scale "s=cellanims&r=15"
const { chromium } = require('playwright');
(async () => {
  const [out, scale, query] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  p.on('pageerror', (e) => console.log('ERR', e.message));
  p.on('console', (m) => m.type() === 'error' && console.log('LOG', m.text()));
  await p.goto('http://localhost:5173/lab.html?' + query);
  await p.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 });
  const url = await p.evaluate((k) => {
    const c = document.querySelector('canvas');
    const t = document.createElement('canvas');
    t.width = c.width * k; t.height = c.height * k;
    const g = t.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, t.width, t.height);
    return t.toDataURL('image/png');
  }, Number(scale));
  require('fs').writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
  await b.close();
})();
