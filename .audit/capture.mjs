#!/usr/bin/env node
/* 审计抽帧：本地静态服务 + Chrome headless + CDP。
 * 与 render/capture-film.mjs 同一口径（deviceScaleFactor=1、canvas.toDataURL('image/png')、renderFrame(t) 是 t 的纯函数），
 * 只补两处：本机 Chrome 路径（CHROME_PATH）与 --no-sandbox（容器内必需）。
 * 用法：
 *   node .audit/capture.mjs --probe
 *   node .audit/capture.mjs --frames 96,780,1334 --out out/audit-after
 *   node .audit/capture.mjs --range 1230:1440:2 --out out/audit-after
 *   node .audit/capture.mjs --root /tmp/base --page surge-film.html --fn __frame --out out/audit-before
 * 帧号口径：t = f / 60（60fps，SURGE 2052 帧 / NOCTURNE 840 帧）。 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const FPS = 60;
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : def; };
const flag = name => args.includes('--' + name);
const SERVE = path.resolve(opt('root', path.join(ROOT, 'render')));
const PAGE = opt('page', 'surge-film.html');
const FN = opt('fn', '__frame');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.png': 'image/png' };

function chromePath() {
  const cands = [process.env.CHROME_PATH, '/opt/google/chrome/chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  for (const c of cands) if (c && fs.existsSync(c)) return c;
  throw new Error('找不到 Chrome/Chromium，可用 CHROME_PATH 指定');
}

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
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'audit-chrome-'));
  const proc = spawn(chromePath(), [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars',
    '--force-device-scale-factor=1', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--window-size=4032,400', 'about:blank'
  ], { stdio: 'ignore' });
  const portFile = path.join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 200 && !fs.existsSync(portFile); i++) await new Promise(r => setTimeout(r, 100));
  if (!fs.existsSync(portFile)) { proc.kill(); throw new Error('Chrome 未启动：缺少 DevToolsActivePort'); }
  await new Promise(r => setTimeout(r, 300));
  return { proc, profile, port: parseInt(fs.readFileSync(portFile, 'utf8').split('\n')[0], 10) };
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

function jobList() {
  if (opt('frames')) return opt('frames').split(',').map(Number).map(f => ({ f, t: f / FPS }));
  if (opt('times')) return opt('times').split(',').map(Number).map(t => ({ f: Math.round(t * FPS), t }));
  if (opt('range')) {
    const [a, b, s] = opt('range').split(':').map(Number);
    const out = [];
    for (let f = a; f <= b; f += s || 1) out.push({ f, t: f / FPS });
    return out;
  }
  return [];
}

async function main() {
  const { srv, port: httpPort } = await serve(SERVE);
  const chrome = await launch();
  let cdp = null;
  try {
    cdp = await connect(chrome.port);
    await cdp.send('Page.enable');
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${httpPort}/${PAGE}${opt('query', '')}` });
    for (let i = 0; i < 300; i++) {
      if (await evalJs(cdp, 'typeof window.__init === "function"')) break;
      await new Promise(r => setTimeout(r, 100));
    }
    const info = await evalJs(cdp, 'window.__init()', true);
    console.log('INIT ' + JSON.stringify(info));
    if (flag('probe')) return;
    const jobs = jobList();
    if (!jobs.length) throw new Error('没有取帧任务：--frames / --times / --range');
    const out = path.resolve(opt('out', path.join(ROOT, 'out/audit-frames')));
    fs.mkdirSync(out, { recursive: true });
    const t0 = Date.now();
    let n = 0;
    for (const job of jobs) {
      const data = await evalJs(cdp, `window.${FN}(${job.t})`);
      fs.writeFileSync(path.join(out, `frame_${String(job.f).padStart(5, '0')}.png`), Buffer.from(data.slice(data.indexOf(',') + 1), 'base64'));
      n++;
      if (n % 40 === 0 || n === jobs.length) {
        const el = (Date.now() - t0) / 1000;
        console.log(`FRAME ${n}/${jobs.length}  ${el.toFixed(1)}s  ${(el / n).toFixed(3)}s/frame`);
      }
    }
    fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify({ root: SERVE, page: PAGE, fn: FN, query: opt('query', ''), fps: FPS, frames: jobs.map(j => j.f), init: info }, null, 2));
    console.log('OUT ' + out);
  } finally {
    try { cdp?.close(); } catch {}
    chrome.proc.kill();
    srv.close();
    await new Promise(r => setTimeout(r, 400));
    try { fs.rmSync(chrome.profile, { recursive: true, force: true }); } catch {}
  }
}

main().catch(err => { console.error('FAILED ' + err.message); process.exit(1); });
