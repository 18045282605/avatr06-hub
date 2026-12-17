#!/usr/bin/env node
/* 车道箭头 v20 样片/静帧截取：4032×284 @60fps，直行 / 左转（原地 loading）/ 转向灯联动（开与关）三态。
 * 用法：
 *   node scripts/capture-lane-v3.mjs --mode stills --out deliverables/lane-arrow-v3
 *   node scripts/capture-lane-v3.mjs --mode video  --out deliverables/lane-arrow-v3
 *   node scripts/capture-lane-v3.mjs --mode both   --out deliverables/lane-arrow-v3
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const SERVE = path.join(ROOT, 'render');
const FPS = 60, DUR = 3, NFRAMES = Math.round(FPS * DUR);
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : def; };
const flag = name => args.includes('--' + name);
const OUT = path.resolve(ROOT, opt('out', 'deliverables/lane-arrow-v3'));
const MODE = opt('mode', 'both');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.png': 'image/png' };

const LANES = {
  straight: [{ dir: 'left' }, { dir: 'straight' }, { dir: 'straight', recommended: true }, { dir: 'straight' }, { dir: 'right' }],
  left: [{ dir: 'straight' }, { dir: 'straight' }, { dir: 'left', recommended: true }, { dir: 'straight' }, { dir: 'right' }],
  signal: [{ dir: 'left' }, { dir: 'straight' }, { dir: 'straight', recommended: true }, { dir: 'straight' }, { dir: 'right' }]
};
/* 转向灯时间线（App 实际转向灯口径 {left,right}）：
 * 直行/左转样片固定信号；signal 样片：0–0.75 关 → 0.75–1.90 左灯开 → 1.90–3.0 右灯开（左灯关）。 */
function turnSignalAt(key, t) {
  if (key === 'left') return { left: true, right: false };
  if (key === 'straight') return { left: false, right: false };
  if (t >= 1.9) return { left: false, right: true };
  if (t >= 0.75) return { left: true, right: false };
  return { left: false, right: false };
}
const STILL_TIMES = { straight: [0.05, 0.15, 0.26], left: [0.20, 0.60, 1.00], signal: [0.35, 1.25, 2.45] };

function findChrome() {
  const cands = [
    process.env.CHROME_PATH,
    '/opt/google/chrome/chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/local/bin/google-chrome',
    '/usr/local/bin/chromium'
  ].filter(Boolean);
  for (const c of cands) if (fs.existsSync(c)) return c;
  throw new Error('找不到 Chrome/Chromium（可用 CHROME_PATH 指定）');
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

async function launchChrome() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'lane-v3-'));
  const proc = spawn(findChrome(), [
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
    const p = pending.get(msg.id); pending.delete(msg.id);
    if (msg.error) p.rej(new Error(msg.error.message)); else p.res(msg.result);
  };
  const send = (method, params = {}) => new Promise((res, rej) => {
    const i = ++id; pending.set(i, { res, rej });
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  const evalJs = async (expression, awaitPromise = false) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true });
    if (r.exceptionDetails) throw new Error('页面异常：' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    return r.result.value;
  };
  return { send, evalJs, close: () => ws.close() };
}

function frameExpr(key, t) {
  const lanes = JSON.stringify(LANES[key]);
  const ts = JSON.stringify(turnSignalAt(key, t));
  return `(function(){
    const cv = document.getElementById('cv');
    const ctx = cv.getContext('2d');
    if (typeof INFO === 'undefined' || !INFO.renderInfoFrame) return 'ERR';
    const t = ${t};
    INFO_PREVIEW.renderScene(t, { info: false, clockMs: t * 1000 });
    const sig = INFO.signalFor('T1-cruise', 'default');
    sig.lanes = ${lanes};
    sig.turnSignal = ${ts};
    const sw = { lanes: sig.lanes, lanesPrev: null, mix: 1, progress: 1 };
    const pos = INFO.layoutFor(null, 0, 'T1-cruise');
    INFO.renderInfoFrame(ctx, { form: 'T1-cruise', signal: sig, gate: 1, t, now: t * 1000, clockMs: t * 1000, laneState: sw, microMode: false, reducedMotion: false, pos });
    return cv.toDataURL('image/png');
  })()`;
}

function savePng(dataUrl, file) {
  fs.writeFileSync(file, Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64'));
}

function run(cmd, a) {
  execFileSync(cmd, a, { stdio: ['ignore', 'ignore', 'pipe'] });
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const { srv, port: httpPort } = await serve(SERVE);
  const chrome = await launchChrome();
  let cdp = null;
  try {
    cdp = await connect(chrome.port);
    await cdp.send('Page.enable');
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${httpPort}/surge-info.html` });
    for (let i = 0; i < 200; i++) {
      if (await cdp.evalJs('typeof window.__init === "function" && typeof INFO !== "undefined"')) break;
      await new Promise(r => setTimeout(r, 100));
    }
    const init = await cdp.evalJs('window.__init()', true);
    console.log('INIT ' + JSON.stringify({ ok: init && init.ok, size: init && init.size, checks: init && init.checks ? Object.keys(init.checks).length : 0 }));

    const keys = ['straight', 'left', 'signal'];
    if (MODE === 'stills' || MODE === 'both') {
      for (const key of keys) {
        const times = STILL_TIMES[key];
        for (const t of times) {
          const data = await cdp.evalJs(frameExpr(key, t));
          if (data === 'ERR') throw new Error('页面未就绪');
          const name = `still-${key}-t${t.toFixed(2).replace('.', '_')}.png`;
          savePng(data, path.join(OUT, name));
          /* 车道局部放大 3×（x 1230..1674 / y 80..216），便于看三角/拖尾/路径 */
          run('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(OUT, name),
            '-vf', 'crop=444:136:1230:80,scale=1332:408:flags=neighbor',
            path.join(OUT, name.replace(/\.png$/, '-closeup3x.png'))]);
        }
      }
      console.log('STILLS ' + keys.reduce((n, k) => n + STILL_TIMES[k].length, 0) + ' frames + closeups -> ' + OUT);
    }
    if (MODE === 'video' || MODE === 'both') {
      for (const key of keys) {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), `lane-v3-${key}-`));
        const t0 = Date.now();
        for (let i = 0; i < NFRAMES; i++) {
          const t = i / FPS;
          const data = await cdp.evalJs(frameExpr(key, t));
          if (data === 'ERR') throw new Error('页面未就绪');
          savePng(data, path.join(dir, `frame_${String(i).padStart(4, '0')}.png`));
          if ((i + 1) % 60 === 0) console.log(`${key} ${i + 1}/${NFRAMES} ${((Date.now() - t0) / 1000).toFixed(1)}s`);
        }
        const mp4 = path.join(OUT, `lane-${key}-3s.mp4`);
        run('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, 'frame_%04d.png'),
          '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4]);
        fs.rmSync(dir, { recursive: true, force: true });
        console.log('VIDEO ' + mp4);
      }
    }
  } finally {
    try { cdp?.close(); } catch {}
    try { chrome?.proc?.kill(); } catch {}
    try { srv?.close(); } catch {}
    await new Promise(r => setTimeout(r, 200));
    try { fs.rmSync(chrome.profile, { recursive: true, force: true }); } catch {}
  }
}

main().catch(err => { console.error(err); process.exit(1); });
