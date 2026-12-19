import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';

const ROOT = '/workspace/avatr06-hub-jqc01xiq';
const OUT = '/tmp/qa_final/raw';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.json': 'application/json', '.css': 'text/css' };
const srv = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('nf'); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(f).pipe(res);
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const port = srv.address().port;
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-film-x-'));
const proc = spawn('/opt/google/chrome/chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--force-device-scale-factor=1', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--window-size=4032,500', 'about:blank'], { stdio: 'ignore' });
const pf = path.join(profile, 'DevToolsActivePort');
for (let i = 0; i < 200 && !fs.existsSync(pf); i++) await new Promise(r => setTimeout(r, 100));
await new Promise(r => setTimeout(r, 300));
const dport = parseInt(fs.readFileSync(pf, 'utf8').split('\n')[0], 10);
const list = await (await fetch(`http://127.0.0.1:${dport}/json/list`)).json();
const page = list.find(t => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0; const pend = new Map();
ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); } };
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
const evalJs = async (expr, aw = false) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: aw, returnByValue: true }); if (r.exceptionDetails) throw new Error('页面异常：' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text)); return r.result.value; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
await send('Page.enable');
await send('Page.navigate', { url: `http://127.0.0.1:${port}/render/surge-film.html?skin=night` });
for (let i = 0; i < 400; i++) { const ok = await evalJs('typeof window.__init === "function" && typeof window.__frame === "function" && !!window.INFO').catch(() => false); if (ok) break; await sleep(100); }
await evalJs('window.__init()', true);

const all = {};
for (const [t, remain] of [[13.0, 6], [17.0, 9]]) {
  const expr = `(function(){
    const W=4032,H=284;
    const t=${t};
    window.__frame(t);
    const tc = tx.getContext('2d');
    const normal = tc.getImageData(0,0,W,H).data;
    const orig = INFO.sprites.draw;
    INFO.sprites.draw = function(ctx, key){ if (key === 'navLabel') return; return orig.apply(this, arguments); };
    let skip;
    try { window.__frame(t); skip = tc.getImageData(0,0,W,H).data; } finally { INFO.sprites.draw = orig; }
    const skipPng = tx.toDataURL('image/png');
    const rc = document.createElement('canvas'); rc.width=W; rc.height=H;
    const rctx = rc.getContext('2d');
    INFO.ring.draw(rctx, { cx: 781, cy: 72, r: 20, profile: 'd32', remainSec: ${remain}, totalSec: 9, colorCss: 'rgb(96,226,190)', colorKey: 'green', showNumber: true, glowMul: 1 }, 1);
    const rd = rctx.getImageData(0,0,W,H).data;
    const label = { x0:1e9,y0:1e9,x1:-1,y1:-1,n:0 };
    const ring = { x0:1e9,y0:1e9,x1:-1,y1:-1,n:0 };
    const ov = { x0:1e9,y0:1e9,x1:-1,y1:-1,n:0 };
    for (let y=0;y<H;y++) for (let x=0;x<W;x++) {
      const i=(y*W+x)*4;
      const la = normal[i+3] - skip[i+3];
      const ra = rd[i+3];
      if (la > 4) { label.n++; if(x<label.x0)label.x0=x; if(x>label.x1)label.x1=x; if(y<label.y0)label.y0=y; if(y>label.y1)label.y1=y; }
      if (ra > 4) { ring.n++; if(x<ring.x0)ring.x0=x; if(x>ring.x1)ring.x1=x; if(y<ring.y0)ring.y0=y; if(y>ring.y1)ring.y1=y; }
      if (la > 4 && ra > 4) { ov.n++; if(x<ov.x0)ov.x0=x; if(x>ov.x1)ov.x1=x; if(y<ov.y0)ov.y0=y; if(y>ov.y1)ov.y1=y; }
    }
    const fix = o => o.n ? {bbox:[o.x0,o.y0,o.x1,o.y1], n:o.n} : null;
    return { t, label: fix(label), ring: fix(ring), overlap: fix(ov), skipPng };
  })()`;
  const result = await evalJs(expr, false);
  fs.mkdirSync(path.join(OUT, 'film'), { recursive: true });
  fs.writeFileSync(path.join(OUT, 'film', `night_t${t.toFixed(1)}-tx-nolabel.png`), Buffer.from(result.skipPng.split(',')[1], 'base64'));
  delete result.skipPng;
  all[`t${t.toFixed(1)}`] = result;
}
console.log(JSON.stringify(all, null, 1));
fs.writeFileSync(path.join(OUT, 'film', 'overlap.json'), JSON.stringify(all, null, 1));
ws.close(); proc.kill(); srv.close(); await sleep(200); fs.rmSync(profile, { recursive: true, force: true });
