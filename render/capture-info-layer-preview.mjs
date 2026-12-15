#!/usr/bin/env node
/* 信息层 v6 设计稿预览出图：本地静态服务 + 无头 Chrome + CDP。
 * 用法：
 *   node render/capture-info-layer-preview.mjs --probe
 *   node render/capture-info-layer-preview.mjs --out docs/qa/assets/20261215
 *   node render/capture-info-layer-preview.mjs --forms r,t2 --out out/pv
 * 依赖：Node ≥ 22（内置 fetch / WebSocket）、本机 Chrome/Chromium（CHROME_PATH 可覆盖）、
 *       scripts/verify/shot-audit.mjs 的 decodePng（只读 import，用于对落盘 PNG 做像素审计）。
 * 边界：只读复用 render/surge 与 render/assets/fonts；不调用 main.js、不改成片逻辑；
 *       不碰 content/ data/ llms.txt，不跑 build。 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { decodePng } from '../scripts/verify/shot-audit.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const PAGE = 'render/preview-info-layer.html';
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : def; };
const flag = name => args.includes('--' + name);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.png': 'image/png' };

const FILES = {
  base: 'p3-v6-preview-base-plate-4032x284.png',
  r: 'p3-v6-preview-r-gear-4032x284.png',
  'island-collapsed': 'p3-v6-preview-island-collapsed-4032x284.png',
  'island-expanded': 'p3-v6-preview-island-expanded-4032x284.png',
  t2: 'p3-v6-preview-t2-cruise-4032x284.png',
  'v6-pill': 'p3-v6-spec-pill-collapsed-4032x284.png',
  'v6-pill-open': 'p3-v6-spec-pill-open-4032x284.png',
  't2-v61': 'p3-v6-1-preview-t2-cruise-4032x284.png',
  't1-v61': 'p3-v6-1-preview-t1-nav-4032x284.png',
  't2-v62': 'p3-v6-2-preview-t2-cruise-4032x284.png',
  't2-v63': 'p3-v6-3-preview-t2-cruise-4032x284.png',
  't2-v64': 'p3-v6-4-preview-t2-cruise-4032x284.png',
  't2-v67': 'p3-v6-7-preview-t2-cruise-4032x284.png',
  't2-v68': 'p3-v6-8-preview-t2-cruise-4032x284.png',
  'v7-lyric': 'p3-v7-preview-immersive-lyric-4032x284.png',
  'v7-2-lyric': 'p3-v7-2-preview-immersive-lyric-4032x284.png',
  compare: 'p3-v6-preview-r-lyric-overlap-compare.png',
  annotate: 'p3-v6-1-t2-cruise-wing-annotated.png'
};
const DEFAULT_FORMS = ['r', 'island-collapsed', 'island-expanded', 't2'];
/* 审计阈值（建议值，非仓库冻结标准）：与底板逐像素 ΔRGB > 4 记为「信息层落墨」 */
const DELTA_THR = 4, BAND = [48, 236], END = 88, BAY = { x: 300, y0: 60, y1: 200 }, BAR = { x0: 40, x1: 404, y0: 218 };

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
  const candidates = [process.env.CHROME_PATH, '/opt/google/chrome/chrome', 'google-chrome', 'chromium', 'chromium-browser'].filter(Boolean);
  for (const bin of candidates) {
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'pv-info-chrome-'));
    const proc = spawn(bin, [
      '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars',
      '--force-device-scale-factor=1', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
      '--window-size=4032,400', 'about:blank'
    ], { stdio: ['ignore', 'ignore', 'ignore'] });
    const portFile = path.join(profile, 'DevToolsActivePort');
    let ok = false;
    for (let i = 0; i < 200 && !ok; i++) { ok = fs.existsSync(portFile); if (!ok) await new Promise(r => setTimeout(r, 100)); }
    if (ok) {
      await new Promise(r => setTimeout(r, 300));
      const port = parseInt(fs.readFileSync(portFile, 'utf8').split('\n')[0], 10);
      return { proc, profile, port, bin };
    }
    try { proc.kill(); } catch {}
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
  }
  throw new Error('未找到可用的 Chrome/Chromium（可用 CHROME_PATH 指定）');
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

const evalJs = async (cdp, expression, awaitPromise = true) => {
  const r = await cdp.send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true });
  if (r.exceptionDetails) throw new Error('页面异常：' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
  return r.result.value;
};

const pngOf = dataUrl => Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');

/* 与底板逐像素比：信息层落墨的包围盒 + 四条硬边界（内容带 / 端部 88 / BAY / BAR） */
function audit(finalBuf, baseBuf, label) {
  const a = decodePng(finalBuf, label), b = decodePng(baseBuf, '底板');
  const W = a.width, H = a.height;
  if (W !== 4032 || H !== 284 || b.width !== W || b.height !== H) throw new Error(`${label} 尺寸不是 4032×284`);
  let n = 0, x0 = W, y0 = H, x1 = -1, y1 = -1, maxD = 0;
  const out = { outOfBand: 0, leftOfEnd: 0, rightOfEnd: 0, inBay: 0, inBar: 0 };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 3;
      const d = Math.max(Math.abs(a.rgb[i] - b.rgb[i]), Math.abs(a.rgb[i + 1] - b.rgb[i + 1]), Math.abs(a.rgb[i + 2] - b.rgb[i + 2]));
      if (d <= DELTA_THR) continue;
      n++;
      if (d > maxD) maxD = d;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (y < BAND[0] || y >= BAND[1]) out.outOfBand++;
      if (x < END) out.leftOfEnd++;
      if (x > W - 1 - END) out.rightOfEnd++;
      if (x <= BAY.x && y >= BAY.y0 && y <= BAY.y1) out.inBay++;
      if (x >= BAR.x0 && x < BAR.x1 && y >= BAR.y0) out.inBar++;
    }
  }
  const pass = out.outOfBand === 0 && out.leftOfEnd === 0 && out.rightOfEnd === 0 && out.inBay === 0 && out.inBar === 0;
  return { size: `${W}x${H}`, deltaPixels: n, deltaRatio: +(n / (W * H)).toFixed(5), bbox: n ? [x0, y0, x1, y1] : null, maxDelta: maxD, ...out, pass };
}

async function main() {
  const forms = opt('forms', DEFAULT_FORMS.join(',')).split(',').map(s => s.trim()).filter(Boolean);
  for (const f of forms) if (!FILES[f]) throw new Error(`未知形态 ${f}（可选 ${Object.keys(FILES).join(' / ')}）`);
  const outDir = path.resolve(ROOT, opt('out', 'docs/qa/assets/20261215'));
  const { srv, port: httpPort } = await serve(ROOT);
  const chrome = await launchChrome();
  let cdp = null;
  try {
    cdp = await connect(chrome.port);
    await cdp.send('Page.enable');
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${httpPort}/${PAGE}` });
    for (let i = 0; i < 300; i++) {
      if (await evalJs(cdp, 'typeof window.__init === "function"')) break;
      await new Promise(r => setTimeout(r, 100));
    }
    const info = await evalJs(cdp, 'window.__init()');
    console.log('INIT ' + JSON.stringify(info));
    console.log('CHROME ' + chrome.bin);
    if (flag('probe')) {
      for (const f of ['base', ...forms]) console.log('PROBE ' + JSON.stringify(await evalJs(cdp, `window.__probe(${JSON.stringify(f)})`)));
      return;
    }
    fs.mkdirSync(outDir, { recursive: true });
    const baseBuf = pngOf(await evalJs(cdp, 'window.__shot("base")'));
    fs.writeFileSync(path.join(outDir, FILES.base), baseBuf);
    const report = { page: PAGE, chrome: chrome.bin, init: info, thresholds: { DELTA_THR, BAND, END, BAY, BAR }, base: { file: FILES.base, bytes: baseBuf.length, sha256: sha256(baseBuf) }, stills: [] };
    for (const f of forms) {
      const buf = pngOf(await evalJs(cdp, `window.__shot(${JSON.stringify(f)})`));
      fs.writeFileSync(path.join(outDir, FILES[f]), buf);
      const probe = await evalJs(cdp, `window.__probe(${JSON.stringify(f)})`);
      const a = audit(buf, baseBuf, FILES[f]);
      report.stills.push({ form: f, file: FILES[f], bytes: buf.length, sha256: sha256(buf), audit: a, probe });
      console.log(`SHOT ${FILES[f]}  ${buf.length} B  sha256 ${report.stills.at(-1).sha256}`);
      console.log(`     audit ${JSON.stringify(a)}`);
    }
    if (flag('compare')) {
      const buf = pngOf(await evalJs(cdp, 'window.__compareR()'));
      fs.writeFileSync(path.join(outDir, FILES.compare), buf);
      report.compare = { file: FILES.compare, bytes: buf.length, sha256: sha256(buf) };
      console.log(`SHOT ${FILES.compare}  ${buf.length} B  sha256 ${report.compare.sha256}`);
    }
    if (flag('annotate')) {
      const buf = pngOf(await evalJs(cdp, 'window.__annotateT2()'));
      fs.writeFileSync(path.join(outDir, FILES.annotate), buf);
      report.annotate = { file: FILES.annotate, bytes: buf.length, sha256: sha256(buf) };
      console.log(`SHOT ${FILES.annotate}  ${buf.length} B  sha256 ${report.annotate.sha256}`);
    }
    const jsonPath = path.join(outDir, 'p3-v6-preview-audit.json');
    fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2) + '\n');
    console.log('AUDIT ' + path.relative(ROOT, jsonPath));
  } finally {
    try { cdp?.close(); } catch {}
    chrome.proc.kill();
    srv.close();
    await new Promise(r => setTimeout(r, 400));
    try { fs.rmSync(chrome.profile, { recursive: true, force: true }); } catch {}
  }
}

main().catch(err => { console.error('FAILED ' + err.message); process.exit(1); });
