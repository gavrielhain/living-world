// Temporary: serves dist/ with some drawing commands switched off (?v=name), to find out which one brings down the virtual phone on GitHub.
const http = require('http'), fs = require('fs'), path = require('path');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
const patch = `<script>(() => { const v = new URLSearchParams(location.search).get('v') || '', P = WebGL2RenderingContext.prototype, no = (...n) => n.forEach((k) => { P[k] = () => {}; });
if (v === 'nobody') no('drawElements'); if (v === 'noinst') no('drawArraysInstanced'); if (v === 'noblit') no('blitFramebuffer'); if (v === 'noquad') no('drawArrays'); if (v === 'nodraw') no('drawArrays', 'drawElements', 'drawArraysInstanced', 'blitFramebuffer');
const DE = P.drawElements, BD = P.bufferData, VP = P.vertexAttribPointer, SS = P.shaderSource, DB = P.drawBuffers, EN = P.enable;
P.shaderSource = function (q, t) { const settle = t.includes('uniform int uSS;'), skin = t.includes('uniform vec4 uB[');
  if (settle && v === 'plain') t = t.slice(0, t.indexOf('void main(){')) + 'void main(){ ivec2 p=ivec2(gl_FragCoord.xy)-ivec2(uAt.xy); p.y=int(uAt.w)-1-p.y; if(at(p*uSS).b==0u) discard; o=vec4(.5,.5,.25,.5); }';
  if (settle && v === 'blank') t = t.slice(0, t.indexOf('void main(){')) + 'void main(){ if(at(ivec2(0)).b<99999u) discard; o=vec4(1); }';
  if (settle && v === 'nohid') t = t.replace('i<8;i++){ float an', 'i<0;i++){ float an');
  if (settle && v === 'noread') t = t.slice(0, t.indexOf('void main(){')) + 'void main(){ o=vec4(.5,.5,.25,.5); }';
  SS.call(this, q, t); };
const say = (t) => fetch('/say?' + encodeURIComponent(t)).catch(() => {}); addEventListener('error', (e) => say('error ' + e.message)); let n = 0; setInterval(() => { const g = window.lw?.gaps; say('alive ' + n++ + ' ' + document.title + ' booted ' + !!window.__booted + ' time ' + (window.lw?.life?.s.time ?? '-') + ' gap ' + (g?.length ? Math.round(g.reduce((a, b) => a + b, 0) / g.length) : '-')); }, 2000);
let first = {}; for (const k of ['drawElements', 'drawArrays', 'drawArraysInstanced', 'blitFramebuffer', 'readPixels', 'texImage2D']) { const f = P[k]; P[k] = function (...a) { if (!first[k]) { first[k] = 1; const x = new XMLHttpRequest(); x.open('GET', '/say?first%20' + k, false); x.send(); } return f.apply(this, a); }; } })();</script>`;
http.createServer((q, r) => { const u = new URL(q.url, 'http://x'); if (u.pathname === '/say') { console.log('PAGE', new Date().toISOString().slice(14, 23), decodeURIComponent(u.search.slice(1))); r.end(); return; }
  const f = path.join('dist', u.pathname === '/' ? 'index.html' : u.pathname); if (!fs.existsSync(f)) { r.statusCode = 404; r.end(); return; } r.setHeader('content-type', types[path.extname(f)] || 'application/octet-stream'); if (f.endsWith('index.html')) r.end(fs.readFileSync(f, 'utf8').replace('<head>', '<head>' + patch)); else fs.createReadStream(f).pipe(r); }).listen(8000);
