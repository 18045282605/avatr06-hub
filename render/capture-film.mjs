#!/usr/bin/env node
/* 夜曲 NOCTURNE 逐帧截取：本地静态服务 + Edge headless + CDP。
 * 用法：
 *   node render/capture-film.mjs --probe
 *   node render/capture-film.mjs --times 0.6,1.8,4.4 --out out/nocturne-stills
 *   node render/capture-film.mjs --all --out <dir> [--from 0 --to 14]
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const EDGE = process.env.EDGE_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const FPS = 60, DUR = 14;
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : def; };
const FN = opt('fn', '__frame');   // 页面上的取帧函数；合成预览用 __frameComp
const flag = name => args.includes('--' + name);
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

async function launchEdge() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'nocturne-edge-'));
  const proc = spawn(EDGE, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars',
    '--force-device-scale-factor=1', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--window-size=4032,400', 'about:blank'
  ], { stdio: 'ignore' });
  const portFile = path.join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 150 && !fs.existsSync(portFile); i++) await new Promise(r => setTimeout(r, 100));
  if (!fs.existsSync(portFile)) throw new Error('Edge 未启动：缺少 DevToolsActivePort');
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
    const p = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) p.rej(new Error(msg.error.message)); else p.res(msg.result);
  };
  const send = (method, params = {}) => new Promise((res, rej) => {
    const i = ++id;
    pending.set(i, { res, rej });
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  return { send, close: () => ws.close() };
}

const evalJs = async (cdp, expression, awaitPromise = false) => {
  const r = await cdp.send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true });
  if (r.exceptionDetails) throw new Error('页面异常：' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
  return r.result.value;
};

async function main() {
  const { srv, port: httpPort } = await serve(HERE);
  const edge = await launchEdge();
  let cdp = null;
  try {
    cdp = await connect(edge.port);
    await cdp.send('Page.enable');
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${httpPort}/${opt('page', 'nocturne-film.html')}${opt('query', '')}` });
    for (let i = 0; i < 200; i++) {
      if (await evalJs(cdp, 'typeof window.__init === "function"')) break;
      await new Promise(r => setTimeout(r, 100));
    }
    const info = await evalJs(cdp, 'window.__init()', true);
    console.log('INIT ' + JSON.stringify(info));
    if (flag('probe')) return;

    const out = path.resolve(ROOT, opt('out', 'out/nocturne-frames'));
    fs.mkdirSync(out, { recursive: true });
    let jobs = [];
    if (flag('all')) {
      const from = parseFloat(opt('from', '0')), to = parseFloat(opt('to', String(DUR)));
      for (let f = Math.round(from * FPS); f < Math.round(to * FPS); f++) jobs.push({ t: f / FPS, name: `frame_${String(f).padStart(5, '0')}.png` });
    } else {
      const times = opt('times', '0,1,2,3,4,5,6,7,8,9,10,11,12,13').split(',').map(Number);
      for (const t of times) jobs.push({ t, name: `still_${t.toFixed(2).replace('.', '_')}.png` });
    }
    const t0 = Date.now();
    let n = 0;
    for (const job of jobs) {
      const data = await evalJs(cdp, `window.${FN}(${job.t})`);
      fs.writeFileSync(path.join(out, job.name), Buffer.from(data.slice(data.indexOf(',') + 1), 'base64'));
      n++;
      if (n % 60 === 0 || n === jobs.length) {
        const el = (Date.now() - t0) / 1000;
        console.log(`FRAME ${n}/${jobs.length}  ${el.toFixed(1)}s  ${(el / n).toFixed(3)}s/frame`);
      }
    }
    console.log('OUT ' + out);
  } finally {
    try { cdp?.close(); } catch {}
    edge.proc.kill();
    srv.close();
    await new Promise(r => setTimeout(r, 400));
    try { fs.rmSync(edge.profile, { recursive: true, force: true }); } catch {}
  }
}

main().catch(err => { console.error('FAILED ' + err.message); process.exit(1); });
