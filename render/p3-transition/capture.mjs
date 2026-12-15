#!/usr/bin/env node
/* P3 信息层 v10.2 迁移逐帧取帧（复用 render/capture-film.mjs 的 CDP 取帧链路）
 * 用法：
 *   node render/p3-transition/capture.mjs --still T0_T1:0.4,1.0 --out /tmp/p3-test
 *   node render/p3-transition/capture.mjs --transitions T0_T1,T1_T0 --out /tmp/p3-frames --metrics /tmp/p3-metrics
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RENDER = path.resolve(HERE, '..');
const CHROME = process.env.EDGE_PATH || '/opt/google/chrome/chrome';
const FPS = 60;
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const flag = n => args.includes('--' + n);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.png': 'image/png' };

function serve(dir) {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const file = path.join(dir, p);
      if (!file.startsWith(dir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('nf'); return; }
      res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
      fs.createReadStream(file).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, port: srv.address().port }));
  });
}

async function launch() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'p3-chrome-'));
  const proc = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check',
    '--hide-scrollbars', '--force-device-scale-factor=1', '--remote-debugging-port=0',
    `--user-data-dir=${profile}`, '--window-size=4032,400', 'about:blank'
  ], { stdio: 'ignore' });
  const portFile = path.join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 200 && !fs.existsSync(portFile); i++) await new Promise(r => setTimeout(r, 100));
  if (!fs.existsSync(portFile)) throw new Error('Chrome 未启动：缺少 DevToolsActivePort');
  await new Promise(r => setTimeout(r, 300));
  const port = parseInt(fs.readFileSync(portFile, 'utf8').split('\n')[0], 10);
  return { proc, profile, port };
}

async function connect(port) {
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = list.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0;
  const pending = new Map();
  ws.onmessage = ev => {
    const msg = JSON.parse(ev.data);
    if (!msg.id || !pending.has(msg.id)) return;
    const p = pending.get(msg.id); pending.delete(msg.id);
    if (msg.error) p.rej(new Error(msg.error.message)); else p.res(msg.result);
  };
  const send = (method, params = {}) => new Promise((res, rej) => {
    const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params }));
  });
  return { send, close: () => ws.close() };
}

const evalJs = async (cdp, expression, awaitPromise = false) => {
  const r = await cdp.send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true });
  if (r.exceptionDetails) throw new Error('页面异常：' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
  return r.result.value;
};

function schedule(durMs) {
  const times = [];
  const n = Math.floor(durMs * FPS / 1000 + 1e-9);
  for (let k = 0; k <= n; k++) times.push({ tMs: +(k * 1000 / FPS).toFixed(4) });
  const last = times[times.length - 1].tMs;
  if (durMs - last > 0.5) times.push({ tMs: durMs, terminal: true });
  return times;
}

async function main() {
  const { srv, port: httpPort } = await serve(RENDER);
  const chrome = await launch();
  let cdp = null;
  try {
    cdp = await connect(chrome.port);
    await cdp.send('Page.enable');
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${httpPort}/p3-transition/info-layer.html` });
    for (let i = 0; i < 200; i++) {
      if (await evalJs(cdp, 'typeof window.__init === "function"')) break;
      await new Promise(r => setTimeout(r, 100));
    }
    const info = await evalJs(cdp, 'window.__init()', true);
    console.log('INIT ' + JSON.stringify(info));
    const trMeta = await evalJs(cdp, 'window.__transitions()');

    const outRoot = path.resolve(opt('out', '/tmp/p3-frames'));
    const mRoot = path.resolve(opt('metrics', '/tmp/p3-metrics'));

    if (opt('still', null)) {
      for (const part of opt('still').split(';')) {
        const [id, ts] = part.split(':');
        await evalJs(cdp, `window.__setTransition(${JSON.stringify(id)})`);
        for (const t of ts.split(',').map(Number)) {
          const raw = JSON.parse(await evalJs(cdp, `window.__capture(${t})`));
          const dir = path.join(outRoot, id); fs.mkdirSync(dir, { recursive: true });
          const name = `still_${t.toFixed(3).replace('.', '_')}.png`;
          fs.writeFileSync(path.join(dir, name), Buffer.from(raw.png.slice(raw.png.indexOf(',') + 1), 'base64'));
          const la = Object.fromEntries(Object.entries(raw.layers).map(([k, v]) => [k, +v.alpha.toFixed(3)]));
          console.log(id, t, 'anchors.time=', raw.anchors.time, 'alphas=', JSON.stringify(la), 'diff=', JSON.stringify(raw.diff));
        }
      }
      return;
    }

    const list = opt('transitions', 'all') === 'all' ? Object.keys(trMeta) : opt('transitions').split(',');
    for (const id of list) {
      if (!trMeta[id]) throw new Error('unknown transition ' + id);
      const dur = trMeta[id].dur;
      const times = schedule(dur);
      const dir = path.join(outRoot, id); fs.mkdirSync(dir, { recursive: true });
      fs.mkdirSync(mRoot, { recursive: true });
      const rows = [];
      const t0 = Date.now();
      let k = 0;
      await evalJs(cdp, `window.__setTransition(${JSON.stringify(id)})`);
      for (const tm of times) {
        const raw = JSON.parse(await evalJs(cdp, `window.__capture(${tm.tMs / 1000})`));
        const fn = `frame_${String(k).padStart(5, '0')}.png`;
        fs.writeFileSync(path.join(dir, fn), Buffer.from(raw.png.slice(raw.png.indexOf(',') + 1), 'base64'));
        rows.push({ k, tMs: tm.tMs, terminal: !!tm.terminal, layers: raw.layers, anchors: raw.anchors, diff: raw.diff, file: fn });
        k++;
        if (k % 30 === 0 || k === times.length) {
          const el = (Date.now() - t0) / 1000;
          console.log(`${id} ${k}/${times.length} ${el.toFixed(1)}s ${(el / k).toFixed(3)}s/frame`);
        }
      }
      fs.writeFileSync(path.join(mRoot, `${id}.json`), JSON.stringify({ id, dur, label: trMeta[id].label, from: trMeta[id].from, to: trMeta[id].to, rows }));
    }
  } finally {
    try { cdp?.close(); } catch {}
    chrome.proc.kill();
    srv.close();
    await new Promise(r => setTimeout(r, 300));
    try { fs.rmSync(chrome.profile, { recursive: true, force: true }); } catch {}
  }
}
main().catch(e => { console.error('FAILED ' + e.stack); process.exit(1); });
