import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';

const ROOT = process.env.ROOT || '/workspace/avatr06-hub-jqc01xiq';
const OUT = process.env.OUT || '/tmp/qa_final';
const SKINS = ['night', 'day'];
const TIMES = [12.0, 13.0, 17.0];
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
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-film-'));
const proc = spawn('/opt/google/chrome/chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--force-device-scale-factor=1', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--window-size=4032,500', 'about:blank'], { stdio: 'ignore' });
const pf = path.join(profile, 'DevToolsActivePort');
for (let i = 0; i < 200 && !fs.existsSync(pf); i++) await new Promise(r => setTimeout(r, 100));
if (!fs.existsSync(pf)) throw new Error('Chrome 未启动');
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
async function openPage(url) {
  await send('Page.enable'); await send('Page.navigate', { url });
  for (let i = 0; i < 400; i++) { const ok = await evalJs('typeof window.__init === "function" && typeof window.__frame === "function" && typeof window.__frameField === "function" && !!window.INFO').catch(() => false); if (ok) break; await sleep(100); }
  const info = await evalJs('window.__init()', true);
  if (!info || !info.info) throw new Error('__init 失败：' + JSON.stringify(info));
  return info;
}
const save = (data, file) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.from(data.split(',')[1], 'base64')); };
const manifest = { source: 'render/surge-film.html', frames: {} };
for (const skin of SKINS) {
  await openPage(`http://127.0.0.1:${port}/render/surge-film.html?skin=${skin}`);
  for (const t of TIMES) {
    const meta = await evalJs(`(function(){
      const S = surgeState(${t});
      const st = filmInfoState(${t}, S);
      return { targetForm: st.targetForm, microMode: st.microMode, pos: st.pos,
        alpha: st.A ? ['modeTag','ring','navCard','map','lane','lyrics'].reduce((o,k)=>{o[k]=st.A(k);return o;},{}) : null,
        mode: st.frame && st.frame.data ? st.frame.data.mode : null,
        nav: st.frame && st.frame.data ? st.frame.data.nav : null,
        light: st.frame && st.frame.data ? st.frame.data.light : null,
        stTimes: { musicIn: ST.musicIn, navIn: ST.navIn, navOut: ST.navOut, lightIn: ST.lightIn } };
    })()`);
    const withData = await evalJs(`window.__frame(${t})`);
    save(withData, path.join(OUT, 'raw', 'film', `${skin}_t${t.toFixed(1)}.png`));
    const txData = await evalJs(`tx.toDataURL('image/png')`);
    save(txData, path.join(OUT, 'raw', 'film', `${skin}_t${t.toFixed(1)}-tx.png`));
    const fieldData = await evalJs(`window.__frameField(${t})`);
    save(fieldData, path.join(OUT, 'raw', 'film', `${skin}_t${t.toFixed(1)}-field.png`));
    manifest.frames[`${skin}_t${t.toFixed(1)}`] = { t, skin, ...meta };
    console.log('film', skin, t, meta.targetForm, 'micro', meta.microMode, 'pos', JSON.stringify(meta.pos));
  }
}
ws.close(); proc.kill(); srv.close(); await sleep(200); fs.rmSync(profile, { recursive: true, force: true });
fs.writeFileSync(path.join(OUT, 'raw', 'film-manifest.json'), JSON.stringify(manifest, null, 1));
console.log('DONE');
