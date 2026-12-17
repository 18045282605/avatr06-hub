#!/usr/bin/env node
/* 车道箭头 v27：32×44 追光流光箭头（A 单道追光 / B 双向流光），合成真实 T1-cruise 实帧 + 选定版 3 秒样片。
 * 用法：
 *   node scripts/capture-lane-v3.mjs --mode glyphs --out deliverables/lane-arrow-v3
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
const OUT = path.resolve(ROOT, opt('out', 'deliverables/lane-arrow-v3'));
const MODE = opt('mode', 'both');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.png': 'image/png' };
const CJK_FONT = '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc';

const LANES5 = [{ dir: 'left' }, { dir: 'straight' }, { dir: 'straight', recommended: true }, { dir: 'straight' }, { dir: 'right' }];
const PERSIST_AFTER = [{ dir: 'straight' }, { dir: 'left', recommended: true }, { dir: 'right' }];
const SWITCH_AT = 1.4, SIGNAL_ON = 0.55, SIGNAL_OFF = 1.20;
const STILL_TIMES = [0.10, 0.40, 0.95, 1.30, 1.60, 2.70];
const GLYPHS = [
  { key: 'A', file: 'chase-single', name: 'A 单道追光（一颗光头 tail→head）', t: 0.40, spec: '32×44 箭头形 · 头宽32 / 杆宽16（2:1）· 头高26 / 杆高18 · 底内凹4 · 基线y=172', extra: '1px 负形缝沿中轴自底穿到头（y10，两端0.5px收口）· 追光 6px亮头+18px渐隐尾·周期1000ms·循环无缝·基础α0.76/峰值≤0.92·未亮起整枚0.40不跑光·无发光/外扩/阴影' },
  { key: 'B', file: 'chase-bi', name: 'B 双向流光（尾进头出→头再进尾）', t: 0.90, spec: '32×44 箭头形 · 头宽32 / 杆宽16（2:1）· 头高26 / 杆高18 · 底内凹4 · 基线y=172', extra: '1px 负形缝沿中轴自底穿到头（y10，两端0.5px收口）· 双向追光 6px亮头+18px渐隐尾·整周期1200ms（单程600ms）·基础α0.76/峰值≤0.92·未亮起整枚0.40不跑光·无发光/外扩/阴影' }
];
const SELECTED = 'A';
function findChrome() {
  const cands = [process.env.CHROME_PATH, '/opt/google/chrome/chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].filter(Boolean);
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
  if (!fs.existsSync(portFile)) { proc.kill(); throw new Error('Chrome 未启动'); }
  await new Promise(r => setTimeout(r, 300));
  return { proc, profile, port: parseInt(fs.readFileSync(portFile, 'utf8').split('\n')[0], 10) };
}
async function connect(port) {
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = list.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0; const pending = new Map();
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

function frameExpr(sample, t, glyph, returnData = true) {
  const before = JSON.stringify(LANES5), after = JSON.stringify(PERSIST_AFTER);
  const stateCode = sample === 'persist' ? `
    const lk = INFO_PREVIEW.laneSwap;
    lk.key = null; lk.cur = null; lk.prev = null; lk.pending = null; lk.active = false; lk.mix = 1; lk.progress = 1; lk.t0 = 0;
    const N = Math.max(1, Math.ceil(t * 60));
    let sw = null;
    for (let i = 0; i <= N; i++) {
      const tt = Math.min(t, i / 60);
      const cur = tt >= ${SWITCH_AT} ? ${after} : ${before};
      sw = INFO_PREVIEW.resolveLanes(cur, tt * 1000);
    }
    const ts = (t >= ${SIGNAL_ON} && t < ${SIGNAL_OFF}) ? { left: true, right: false } : { left: false, right: false };
  ` : `
    const sw = { lanes: ${before}, lanesPrev: null, mix: 1, progress: 1 };
    const ts = { left: false, right: false };
  `;
  return `(function(){
    const cv = document.getElementById('cv');
    const ctx = cv.getContext('2d');
    if (typeof INFO === 'undefined' || !INFO.renderInfoFrame) return 'ERR';
    const t = ${t};
    INFO.CFG.LANE_FLOW.glyph = ${JSON.stringify(glyph)};
    ${stateCode}
    INFO_PREVIEW.renderScene(t, { info: false, clockMs: t * 1000 });
    const sig = INFO.signalFor('T1-cruise', 'default');
    sig.lanes = sw.lanes;
    sig.turnSignal = ts;
    const pos = INFO.layoutFor(null, 0, 'T1-cruise');
    INFO.renderInfoFrame(ctx, { form: 'T1-cruise', signal: sig, gate: 1, t, now: t * 1000, clockMs: t * 1000, laneState: sw, microMode: false, reducedMotion: false, pos });
    return ${returnData ? 'cv.toDataURL("image/png")' : '"OK"'};
  })()`;
}

function savePng(dataUrl, file) {
  fs.writeFileSync(file, Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64'));
}
function run(cmd, a) { execFileSync(cmd, a, { stdio: ['ignore', 'ignore', 'pipe'] }); }

function cropCloseup(src, dst) {
  run('ffmpeg', ['-y', '-loglevel', 'error', '-i', src,
    '-vf', 'crop=444:136:1230:80,scale=1332:408:flags=neighbor', dst]);
}

function cropAnnotated2(src, dst, o) {
  const esc = s => s.replace(/\\/g, '\\\\').replace(/:/g, '\\:').replace(/'/g, "\\'").replace(/,/g, '\\,');
  const sw = o.cw * o.scale, sh = o.ch * o.scale, th = sh + o.bar;
  const vf = [
    `crop=${o.cw}:${o.ch}:${o.cx}:${o.cy}`,
    `scale=${sw}:${sh}:flags=neighbor`,
    `pad=${sw}:${th}:0:${o.bar}:color=0x07090f`,
    `drawtext=fontfile=${CJK_FONT}:text='${esc(o.title)}':x=16:y=${o.y1 != null ? o.y1 : 10}:fontsize=${o.fs1 || 21}:fontcolor=0xf4f7ff`,
    `drawtext=fontfile=${CJK_FONT}:text='${esc(o.line2)}':x=16:y=${o.y2 != null ? o.y2 : 38}:fontsize=${o.fs2 || 15}:fontcolor=0xaab6c8`
  ].join(',');
  run('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-vf', vf, dst]);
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

    if (MODE === 'glyphs' || MODE === 'both') {
      for (const g of GLYPHS) {
        const data = await cdp.evalJs(frameExpr('glyph', g.t || 0.25, g.key));
        if (data === 'ERR') throw new Error('页面未就绪');
        const full = path.join(OUT, `${g.file}-t1cruise-full.png`);
        savePng(data, full);
        const tmp = path.join(os.tmpdir(), `glyph-${g.key}-full.png`);
        savePng(data, tmp);
        cropAnnotated2(tmp, path.join(OUT, `${g.file}-lane-3x.png`), {
          cw: 444, ch: 136, cx: 1230, cy: 80, scale: 3, bar: 66, fs1: 21, fs2: 15,
          title: `${g.name} ｜ ${g.spec} ｜ 真实 T1-cruise 帧 · 3× 车道局部`,
          line2: `${g.extra} · 常驻/亮起才动`
        });
        cropAnnotated2(tmp, path.join(OUT, `${g.file}-leftcluster-3x.png`), {
          cw: 1300, ch: 196, cx: 400, cy: 40, scale: 3, bar: 96, fs1: 30, fs2: 19, y1: 12, y2: 52,
          title: `${g.name} ｜ ${g.spec} ｜ 真实 T1-cruise 实帧（模式标 + 文字 + 发丝线）3×`,
          line2: `${g.extra}`
        });
        fs.rmSync(tmp, { force: true });
      }
      console.log('GLYPHS ' + GLYPHS.map(g => g.file).join(', ') + ' -> ' + OUT);
    }

    if (MODE === 'stills' || MODE === 'both') {
      for (const t of STILL_TIMES) {
        /* 先按 60fps 预卷 0.30s，保证亮起过渡（180ms）在静帧中处于正确相位 */
        const start = Math.max(0, t - 0.30);
        const preN = Math.ceil((t - start) * FPS);
        for (let i = 0; i < preN; i++) {
          const tt = Math.min(t, start + i / FPS);
          const pre = await cdp.evalJs(frameExpr('persist', tt, SELECTED, false));
          if (pre === 'ERR') throw new Error('页面未就绪');
        }
        const data = await cdp.evalJs(frameExpr('persist', t, SELECTED));
        if (data === 'ERR') throw new Error('页面未就绪');
        const selMeta = GLYPHS.find(g => g.key === SELECTED) || GLYPHS[0];
        const name = `still-${selMeta.file}-t${t.toFixed(2).replace('.', '_')}.png`;
        const p = path.join(OUT, name);
        savePng(data, p);
        cropCloseup(p, p.replace(/\.png$/, '-closeup3x.png'));
      }
      console.log('STILLS ' + STILL_TIMES.length + ' frames + closeups -> ' + OUT);
    }

    if (MODE === 'video' || MODE === 'both') {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lane-A-persist-'));
      const t0 = Date.now();
      for (let i = 0; i < NFRAMES; i++) {
        const t = i / FPS;
        const data = await cdp.evalJs(frameExpr('persist', t, SELECTED));
        if (data === 'ERR') throw new Error('页面未就绪');
        savePng(data, path.join(dir, `frame_${String(i).padStart(4, '0')}.png`));
        if ((i + 1) % 60 === 0) console.log(`persist ${i + 1}/${NFRAMES} ${((Date.now() - t0) / 1000).toFixed(1)}s`);
      }
      const selMeta = GLYPHS.find(g => g.key === SELECTED) || GLYPHS[0];
      const mp4 = path.join(OUT, `lane-${selMeta.file}-3s.mp4`);
      run('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, 'frame_%04d.png'),
        '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4]);
      fs.rmSync(dir, { recursive: true, force: true });
      console.log('VIDEO ' + mp4);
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
