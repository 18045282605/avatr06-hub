#!/usr/bin/env node
/* 灵感 P0 四条（1.2 / 6.1 / 8.2 / 10.1）：3 秒样片 + 前后对比帧（4032×284@60）。
 * 用法：node scripts/capture-ideas-p0.mjs --out deliverables/ideas-p0
 * 只驱动 render/surge-info.html 与 render/surge-film.html；不改冻结值 / 时间轴 / 事件包络。 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const SERVE = path.join(ROOT, 'render');
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : def; };
const OUT = path.resolve(ROOT, opt('out', 'deliverables/ideas-p0'));
const MODE = opt('mode', 'all');
const FPS = 60, DUR = 3, NFRAMES = FPS * DUR;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.png': 'image/png' };
const CJK_FONT = '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc';

/* 每条样片的关键静帧：帧号 → 文件名（视频渲染同帧保存，保证与成片逐像素一致） */
const CLIPS = {
  '1_2': {
    file: 'ideas-p0-1_2-afterbreeze-3s.mp4',
    stills: { 12: '1_2-t0_20-before.png', 26: '1_2-t0_43-step4.png', 43: '1_2-t0_72-step2.png', 52: '1_2-t0_87-step1.png', 58: '1_2-t0_97-fade-mid.png', 84: '1_2-t1_40-after.png' }
  },
  '6_1': {
    file: 'ideas-p0-6_1-weather-highlight-3s.mp4',
    stills: { 12: '6_1-t0_20-before.png', 33: '6_1-t0_55-outdoor-peak.png', 72: '6_1-t1_20-outdoor-hold.png', 104: '6_1-t1_73-weather-pulse.png', 132: '6_1-t2_20-weather-hold.png', 174: '6_1-t2_90-after.png' }
  },
  '8_2': {
    file: 'ideas-p0-8_2-l2-return-3s.mp4',
    stills: { 12: '8_2-t0_20-before.png', 36: '8_2-t0_60-enter-t3.png', 60: '8_2-t1_00-dimmed.png', 100: '8_2-t1_67-release-mid.png', 132: '8_2-t2_20-recovered.png' }
  }
};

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
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ideas-p0-'));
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
function savePng(dataUrl, file) {
  fs.writeFileSync(file, Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64'));
}
function run(cmd, a) { execFileSync(cmd, a, { stdio: ['ignore', 'ignore', 'pipe'] }); }
function cropCloseup(src, dst, w, h, x, y, scale = 2) {
  run('ffmpeg', ['-y', '-loglevel', 'error', '-i', src,
    '-vf', `crop=${w}:${h}:${x}:${y},scale=${w * scale}:${h * scale}:flags=neighbor`, dst]);
}
function encodeMp4(dir, mp4) {
  run('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, 'frame_%04d.png'),
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4]);
}

const SETUP_INFO = `(function(){
  const cv = document.getElementById('cv');
  const ctx = cv.getContext('2d');
  function clear(){ ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,4032,284); }
  function drawBackdrop(t){ INFO_PREVIEW.renderScene(t, { info:false, clockMs: t*1000 }); }
  function baseT0() { return INFO.signalFor('T0','default'); }
  function render(ops, t) {
    ops.gate = 1; ops.t = t; ops.now = t*1000; ops.clockMs = t*1000; ops.runtimeClockMs = t*1000;
    ops.reducedMotion = false;
    if (ops.microMode == null) ops.microMode = false;
    INFO.renderInfoFrame(ctx, ops);
  }
  window.__clip12Reset = function(){ INFO.runtime.reset(); };
  window.__clip12Frame = function(t){
    drawBackdrop(t);
    const s = baseT0();
    const trig = t >= 0.30;
    s.gear = 'P';
    s.door = { row1Left: trig };
    s.hvac = { acOn: !trig, fanLevel: 5 };
    s.cabin = { weather:'小雨', outdoorC:18, range:'今日 11°–24°', aqi:42, acTemp:22, fanLevel:5 };
    render({ form:'T0', signal:s }, t);
    return cv.toDataURL('image/png');
  };
  window.__clip61Reset = function(){ INFO.runtime.reset(); };
  window.__clip61Frame = function(t){
    drawBackdrop(t);
    const s = baseT0();
    s.cabin = {
      weather: t >= 1.65 ? '中雨' : '小雨',
      outdoorC: t >= 0.35 ? 19 : 18,
      range:'今日 11°–24°', aqi:42, acTemp:22, fanLevel:3
    };
    render({ form:'T0', signal:s }, t);
    return cv.toDataURL('image/png');
  };
  window.__clip82Reset = function(){ INFO.runtime.reset(); };
  window.__clip82Frame = function(t){
    drawBackdrop(t);
    const sigT2 = INFO.signalFor('T2','default');
    const sigT3 = INFO.signalFor('T3','default');
    let ops;
    if (t < 0.50) ops = { form:'T2', signal:sigT2 };
    else if (t < 0.78) ops = { form:'T3', signal:sigT3, srcSignal:sigT2, from:'T2', to:'T3', ms:(t - 0.50)*1000 };
    else if (t < 1.50) ops = { form:'T3', signal:sigT3 };
    else if (t < 1.86) ops = { form:'T2', signal:sigT2, srcSignal:sigT3, from:'T3', to:'T2', ms:(t - 1.50)*1000 };
    else ops = { form:'T2', signal:sigT2 };
    ops.microMode = true;
    render(ops, t);
    return cv.toDataURL('image/png');
  };
  /* 10.1 L2 电平/风量循环冻结对比帧（T2 有封面半档以显电平柱） */
  window.__barsFrame = function(t, level, returnData){
    INFO.runtime.reset();
    if (level >= 1) { let tm = 0; for (let i=0;i<3;i++){ tm += 16.67; INFO.runtime.recordFrame({ tMs:tm, applyToDrawMs:8, dropped:true, sceneT:0.5 }); } }
    if (level >= 2) { let tm = 100; for (let i=0;i<3;i++){ tm += 16.67; INFO.runtime.recordFrame({ tMs:tm, applyToDrawMs:8, dropped:true, sceneT:0.8 }); } }
    drawBackdrop(t);
    const s = INFO.signalFor('T2','default');
    s.music = Object.assign({}, s.music, { coverMode:'abstract' });
    render({ form:'T2', signal:s, microMode:true }, t);
    return returnData ? cv.toDataURL('image/png') : 'OK';
  };
})()`;

const SETUP_FILM = `(function(){
  const cv = document.getElementById('cv');
  window.__clip10Reset = function(){ INFO.runtime.reset(); };
  window.__clip10Frame = function(s, returnData){
    const filmT = 11.5 + s;
    const tm = Math.round(s * 1000);
    const drop = (s >= 1.0 && s < 1.0 + 3/60) || (s >= 1.8 && s < 1.8 + 3/60);
    INFO.runtime.recordFrame({ tMs:tm, applyToDrawMs:8, dropped:drop, sceneT:filmT });
    window.__frame(filmT);
    return returnData !== false ? cv.toDataURL('image/png') : 'OK';
  };
  window.__filmStateFrame = function(t, mode){
    INFO.runtime.reset();
    if (mode === 'L1' || mode === 'L2') {
      let tm = 0;
      for (let i=0;i<3;i++){ tm += 16.67; INFO.runtime.recordFrame({ tMs:tm, applyToDrawMs:8, dropped:true, sceneT:12.0 }); }
    }
    if (mode === 'L2') {
      let tm = 100;
      for (let i=0;i<3;i++){ tm += 16.67; INFO.runtime.recordFrame({ tMs:tm, applyToDrawMs:8, dropped:true, sceneT:12.0 }); }
    }
    window.__frame(t);
    return cv.toDataURL('image/png');
  };
  window.__perfState = function(){ return INFO.runtime.getPerfState(); };
})()`;

async function waitReady(cdp, url, cond, timeoutMs = 30000) {
  await cdp.send('Page.navigate', { url });
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (await cdp.evalJs(cond)) return;
    await new Promise(r => setTimeout(r, 100));
  }
  throw new Error('页面未就绪：' + url);
}

async function renderInfoClip(cdp, kind, setupExpr) {
  const meta = CLIPS[kind];
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `ideas-${kind}-`));
  const t0 = Date.now();
  await cdp.evalJs(`${setupExpr}`);
  await cdp.evalJs(`window.__clip${kind.replace('_', '')}Reset()`);
  const stillFrames = meta.stills || {};
  const savedStills = [];
  for (let i = 0; i < NFRAMES; i++) {
    const t = i / FPS;
    const data = await cdp.evalJs(`window.__clip${kind.replace('_', '')}Frame(${t})`);
    if (!data || !data.startsWith('data:image')) throw new Error(`${kind} frame ${i} 无图`);
    fs.writeFileSync(path.join(dir, `frame_${String(i).padStart(4, '0')}.png`), Buffer.from(data.slice(data.indexOf(',') + 1), 'base64'));
    if (stillFrames[i]) {
      const p = path.join(OUT, stillFrames[i]);
      savePng(data, p);
      savedStills.push(stillFrames[i]);
      if (kind === '1_2' || kind === '6_1') {
        const close = stillFrames[i].replace(/\.png$/, '-closeup2x.png');
        cropCloseup(p, path.join(OUT, close), 830, 200, 3080, 40, 2);
      }
    }
    if ((i + 1) % 60 === 0) console.log(`${kind} ${i + 1}/${NFRAMES} ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }
  const mp4 = path.join(OUT, meta.file);
  encodeMp4(dir, mp4);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`VIDEO ${meta.file} (${savedStills.length} stills)`);
}

async function renderClip10(cdp) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ideas-10_1-'));
  const t0 = Date.now();
  await cdp.evalJs(`${SETUP_FILM}`);
  await cdp.evalJs('window.__clip10Reset()');
  const stills = {
    48: '10_1-l1-normal-t12_3.png',
    90: '10_1-l1-frozen-bg-t13_0.png',
    150: '10_1-l2-frozen-loops-t14_0.png'
  };
  for (let i = 0; i < NFRAMES; i++) {
    const s = i / FPS;
    const data = await cdp.evalJs(`window.__clip10Frame(${s})`);
    if (!data || !data.startsWith('data:image')) throw new Error(`10_1 frame ${i} 无图`);
    fs.writeFileSync(path.join(dir, `frame_${String(i).padStart(4, '0')}.png`), Buffer.from(data.slice(data.indexOf(',') + 1), 'base64'));
    if (stills[i]) savePng(data, path.join(OUT, stills[i]));
    if ((i + 1) % 30 === 0) console.log(`10_1 ${i + 1}/${NFRAMES} ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }
  const mp4 = path.join(OUT, 'ideas-p0-10_1-degrade-ladder-3s.mp4');
  encodeMp4(dir, mp4);
  fs.rmSync(dir, { recursive: true, force: true });
  const endState = await cdp.evalJs('window.__perfState()');
  console.log('VIDEO ideas-p0-10_1-degrade-ladder-3s.mp4; endState=' + JSON.stringify(endState));
  /* L1 前后对比：同一 film 时间 12.3 / 12.8，正常态有变化，L1 冻结后背景逐像素一致 */
  for (const [name, t, mode] of [
    ['10_1-l1-compare-normal-t12_3.png', 12.3, 'normal'],
    ['10_1-l1-compare-normal-t12_8.png', 12.8, 'normal'],
    ['10_1-l1-compare-frozen-t12_3.png', 12.3, 'L1'],
    ['10_1-l1-compare-frozen-t12_8.png', 12.8, 'L1']
  ]) {
    const data = await cdp.evalJs(`window.__filmStateFrame(${t}, ${JSON.stringify(mode)})`);
    savePng(data, path.join(OUT, name));
  }
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const { srv, port: httpPort } = await serve(SERVE);
  const chrome = await launchChrome();
  let cdp = null;
  try {
    cdp = await connect(chrome.port);
    await cdp.send('Page.enable');

    /* 信息层预览页：1.2 / 6.1 / 8.2 */
    await waitReady(cdp, `http://127.0.0.1:${httpPort}/surge-info.html`,
      'typeof window.__init === "function" && typeof INFO !== "undefined" && !!INFO.runtime');
    const init = await cdp.evalJs('window.__init()', true);
    console.log('INFO INIT ' + JSON.stringify({ ok: init && init.ok }));
    await cdp.evalJs(SETUP_INFO);
    for (const kind of ['1_2', '6_1', '8_2']) {
      if (MODE === 'all' || MODE === kind) await renderInfoClip(cdp, kind, 'void 0');
    }
    /* 10.1 L2 电平循环前后对比帧 */
    const barStills = [
      ['10_1-l2-bars-normal-t2_0.png', 2.0, 0],
      ['10_1-l2-bars-normal-t2_3.png', 2.3, 0],
      ['10_1-l2-bars-frozen-t2_0.png', 2.0, 2],
      ['10_1-l2-bars-frozen-t2_3.png', 2.3, 2]
    ];
    for (const [name, t, level] of barStills) {
      const data = await cdp.evalJs(`window.__barsFrame(${t}, ${level}, true)`);
      savePng(data, path.join(OUT, name));
    }
    for (const name of ['10_1-l2-bars-normal-t2_0.png', '10_1-l2-bars-frozen-t2_0.png']) {
      cropCloseup(path.join(OUT, name), path.join(OUT, name.replace(/\.png$/, '-closeup2x.png')), 830, 200, 3080, 40, 2);
    }

    /* 影片页：10.1 降级阶梯 */
    if (MODE === 'all' || MODE === '10_1') {
      await waitReady(cdp, `http://127.0.0.1:${httpPort}/surge-film.html`,
        'typeof window.__init === "function" && typeof INFO !== "undefined" && !!INFO.runtime', 60000);
      const finit = await cdp.evalJs('window.__init()', true);
      console.log('FILM INIT ' + JSON.stringify({ ok: !!finit }));
      await renderClip10(cdp);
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
