// node tools/planet/shot.cjs out.png "ma,lon,lat,R[,clouds]" ...   The Earth at these moments, side by side (needs `npx vite --port 5173`).
const { chromium } = require('playwright'), { execFileSync } = require('child_process');
(async () => {
  const [out, ...jobs] = process.argv.slice(2), S = Number(process.env.SIZE ?? 361), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await (await b.newContext({ viewport: { width: S, height: S } })).newPage(); p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 700))); p.on('pageerror', (e) => console.log(e.message));
  await p.goto(`http://localhost:5173/planet.html?w=${S}&h=${S}`); await p.waitForFunction(() => /ready|error/.test(document.title), null, { timeout: 40000 }); const files = [];
  for (const [i, j] of jobs.entries()) { const [ma, lon, lat, R, clouds = 1] = j.split(',').map(Number); await p.evaluate((o) => window.planet.show(o), { ma, lon, lat, R, clouds, time: 40, up: -Math.round(S * 0.07) }); const f = `${out}.${i}.png`; await p.screenshot({ path: f }); files.push(f); }
  await b.close(); execFileSync('python3', ['-c', `import sys\nfrom PIL import Image\nf=sys.argv[3:];n=int(sys.argv[2]);a=[Image.open(x) for x in f];w,h=a[0].size;o=Image.new('RGB',(w*n,h*((len(a)+n-1)//n)))\n[o.paste(x,(i%n*w,i//n*h)) for i,x in enumerate(a)]\no.save(sys.argv[1])`, out, String(Math.min(4, files.length)), ...files]); for (const f of files) require('fs').unlinkSync(f);
})();
