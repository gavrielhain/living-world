// Temporary: serves dist/ and receives the picture the page really drew on the virtual phone (?v=name switches parts).
const http = require('http'), fs = require('fs'), path = require('path');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
const patch = `<script>(() => { const v = new URLSearchParams(location.search).get('v') || '', P = WebGL2RenderingContext.prototype, SS = P.shaderSource;
P.shaderSource = function (q, t) { if (v === 'size') t = t.replace('return texelFetch(t,q,0);', 'return texelFetch(t,clamp(q,ivec2(0),textureSize(t,0)-1),0);'); SS.call(this, q, t); };
const say = (t) => fetch('/say?' + encodeURIComponent(t)).catch(() => {}); addEventListener('error', (e) => say('error ' + e.message)); let n = 0;
setInterval(() => { const w = window.lw; if (!window.__booted || !w?.view) return; n++; const g = w.view.gl.g, c = g.canvas; w.view.draw(); const u = c.toDataURL('image/png'); fetch('/pic?n=' + n + '&v=' + v, { method: 'POST', body: u }); say('alive ' + n + ' seen ' + w.view.seen.length + ' glerror ' + g.getError() + ' time ' + w.life.s.time.toFixed(2)); }, 7000); })();</script>`;
fs.mkdirSync('shots', { recursive: true });
http.createServer((q, r) => { const u = new URL(q.url, 'http://x'); if (u.pathname === '/say') { console.log('PAGE', new Date().toISOString().slice(14, 23), decodeURIComponent(u.search.slice(1))); r.end(); return; }
  if (u.pathname === '/pic') { let b = ''; q.on('data', (d) => b += d); q.on('end', () => { fs.writeFileSync('shots/' + u.searchParams.get('v') + '-canvas-' + u.searchParams.get('n') % 6 + '.png', Buffer.from(b.split(',')[1], 'base64')); r.end(); }); return; }
  const f = path.join('dist', u.pathname === '/' ? 'index.html' : u.pathname); if (!fs.existsSync(f)) { r.statusCode = 404; r.end(); return; } r.setHeader('content-type', types[path.extname(f)] || 'application/octet-stream'); if (f.endsWith('index.html')) r.end(fs.readFileSync(f, 'utf8').replace('<head>', '<head>' + patch)); else fs.createReadStream(f).pipe(r); }).listen(8000);
