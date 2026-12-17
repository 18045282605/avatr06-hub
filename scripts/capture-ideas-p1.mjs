#!/usr/bin/env node
/* 灵感 P1 五条（3.1 / 3.2 / 4.1 / 8.1 / 10.2）：3 秒样片 + 对比静帧（4032×284@60）。
 * 用法：node scripts/capture-ideas-p1.mjs --out deliverables/ideas-p1 [--only 3_1]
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
const OUT = path.resolve(ROOT, opt('out', 'deliverables/ideas-p1'));
const ONLY = opt('only', 'all');
const FPS = 60, DUR = 3, NFRAMES = FPS * DUR;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.png': 'image/png' };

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
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ideas-p1-cap-'));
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
async function waitReady(cdp, url, cond, timeoutMs = 60000) {
  await cdp.send('Page.navigate', { url });
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (await cdp.evalJs(cond)) return;
    await new Promise(r => setTimeout(r, 100));
  }
  throw new Error('页面未就绪：' + url);
}

const SETUP_PREVIEW = `(function(){
  const cv=document.getElementById('cv'), ctx=cv.getContext('2d');
  function drawBackdrop(t){ INFO_PREVIEW.renderScene(t, { info:false, clockMs: t*1000 }); }
  function render(ops, t){
    ops.gate=1; ops.t=t; ops.now=t*1000; ops.clockMs=t*1000; ops.runtimeClockMs=t*1000; ops.reducedMotion=false;
    if(ops.microMode==null) ops.microMode=false;
    INFO.renderInfoFrame(ctx, ops);
  }
  const W=4032,H=284;
  window.__clip31Reset=function(){ INFO.runtime.reset(); };
  window.__clip31Frame=function(s){
    drawBackdrop(s);
    const OLD=[{dir:'left',recommended:false},{dir:'straight',recommended:false},{dir:'straight',recommended:true},{dir:'straight',recommended:false},{dir:'right',recommended:false}];
    const NEW=[{dir:'left',recommended:false},{dir:'straight',recommended:false},{dir:'straight',recommended:false},{dir:'straight',recommended:true},{dir:'right',recommended:false}];
    const sig=INFO.signalFor('T1-cruise','default');
    sig.lanes = s>=0.80 ? NEW : OLD;
    render({form:'T1-cruise', signal:sig}, s);
    return cv.toDataURL('image/png');
  };
  window.__clip32Reset=function(){ INFO.runtime.reset(); };
  window.__clip32Frame=function(s){
    drawBackdrop(s);
    const sig=INFO.signalFor('T1-nav','default');
    sig.nav=Object.assign({}, sig.nav, {turn: s>=0.90 ? 'left' : 'right', distanceM:266});
    render({form:'T1-nav', signal:sig}, s);
    return cv.toDataURL('image/png');
  };
  window.__clip81Reset=function(){ INFO.runtime.reset(); };
  window.__clip81Frame=function(s){
    drawBackdrop(s);
    const sig=INFO.signalFor('T1-cruise','default');
    if(s>=0.60) sig.tires={fl:{kpa:220},fr:{kpa:230},rl:{kpa:190},rr:{kpa:225}};
    render({form:'T1-cruise', signal:sig}, s);
    return cv.toDataURL('image/png');
  };
  window.__clip102Reset=function(){ INFO.runtime.reset(); };
  window.__activateSlow=function(){
    for(let i=0;i<3;i++) INFO.runtime.recordFrame({tMs:(i+1)*16.67, applyToDrawMs:35, frameMs:40});
  };
  window.__clip102Frame=function(s){
    drawBackdrop(s);
    const sigT0=INFO.signalFor('T0','default');
    const sigT1=INFO.signalFor('T1-nav','default');
    let ops;
    if(s<0.20) ops={form:'T0', signal:sigT0};
    else ops={form:'T1-nav', signal:sigT1, srcSignal:sigT0, from:'T0', to:'T1', ms:(s-0.20)*1000};
    render(ops, s);
    return cv.toDataURL('image/png');
  };
})()`;

const SETUP_FILM = `(function(){
  const cv=document.getElementById('cv');
  window.__film41Reset=function(){ INFO.runtime.reset(); };
  window.__film41Lamp=function(on){
    if(!window.__origSF01) window.__origSF01=INFO.signalFor;
    if(!window.__lamp41){
      window.__lamp41 = function(form,c){ const s=window.__origSF01(form,c); if(window.__lamp41On) s.atmosphereLampColor='#7a4dff'; return s; };
      INFO.signalFor = window.__lamp41;
    }
    window.__lamp41On = !!on;
  };
  window.__film41Frame=function(s){
    const filmT = 11.5 + s;
    window.__lamp41On = filmT >= 12.0;
    window.__frame(filmT);
    return cv.toDataURL('image/png');
  };
})()`;

async function renderPreviewClip(cdp, key, meta) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `ideas-p1-${key}-`));
  const t0 = Date.now();
  await cdp.evalJs(`window.__clip${key.replace('_', '')}Reset()`);
  const saved = [];
  for (let i = 0; i < NFRAMES; i++) {
    const s = i / FPS;
    const data = await cdp.evalJs(`window.__clip${key.replace('_', '')}Frame(${s})`);
    if (!data || !data.startsWith('data:image')) throw new Error(`${key} frame ${i} 无图`);
    fs.writeFileSync(path.join(dir, `frame_${String(i).padStart(4, '0')}.png`), Buffer.from(data.slice(data.indexOf(',') + 1), 'base64'));
    if (meta.stills && meta.stills[i]) {
      const p = path.join(OUT, meta.stills[i]);
      savePng(data, p); saved.push(meta.stills[i]);
      if (meta.closeup) {
        const c = meta.closeup;
        cropCloseup(p, path.join(OUT, meta.stills[i].replace(/\.png$/, '-closeup.png')), c.w, c.h, c.x, c.y, c.scale || 2);
      }
    }
    if ((i + 1) % 60 === 0) console.log(`${key} ${i + 1}/${NFRAMES} ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }
  const mp4 = path.join(OUT, meta.file);
  encodeMp4(dir, mp4);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`VIDEO ${meta.file} (${saved.length} stills)`);
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const { srv, port: httpPort } = await serve(SERVE);
  const chrome = await launchChrome();
  let cdp = null;
  try {
    cdp = await connect(chrome.port);
    await cdp.send('Page.enable');

    /* ---------- 预览页：3.1 / 3.2 / 8.1 / 10.2 ---------- */
    await waitReady(cdp, `http://127.0.0.1:${httpPort}/surge-info.html`,
      'typeof window.__init === "function" && typeof INFO !== "undefined" && !!INFO.runtime && !!INFO_PREVIEW');
    await cdp.evalJs('window.__init()', true);
    await cdp.evalJs(SETUP_PREVIEW);

    if (ONLY === 'all' || ONLY === '3_1') {
      await renderPreviewClip(cdp, '3_1', {
        file: 'ideas-p1-3_1-lane-raise-3s.mp4',
        stills: { 24: '3_1-lane-before-t0_40.png', 59: '3_1-lane-peak-t0_98.png', 84: '3_1-lane-after-t1_40.png' },
        closeup: { x: 1230, y: 80, w: 444, h: 140, scale: 2 }
      });
    }
    if (ONLY === 'all' || ONLY === '3_2') {
      await renderPreviewClip(cdp, '3_2', {
        file: 'ideas-p1-3_2-turn-arrow-3s.mp4',
        stills: { 30: '3_2-turn-before-right-t0_50.png', 59: '3_2-turn-mid-t0_98.png', 84: '3_2-turn-after-left-t1_40.png' },
        closeup: { x: 1690, y: 60, w: 160, h: 130, scale: 4 }
      });
    }
    if (ONLY === 'all' || ONLY === '8_1') {
      await renderPreviewClip(cdp, '8_1', {
        file: 'ideas-p1-8_1-alert-sign-3s.mp4',
        stills: { 12: '8_1-alert-before-t0_20.png', 39: '8_1-alert-fade-t0_65.png', 96: '8_1-alert-hold-t1_60.png' },
        closeup: { x: 1600, y: 48, w: 832, h: 188, scale: 1 }
      });
      /* 4s 自动回原态静帧（单独推进同一时间线到 4.8s） */
      const ret = await cdp.evalJs('window.__clip81Frame(4.8)');
      savePng(ret, path.join(OUT, '8_1-alert-return-t4_80.png'));
      console.log('STILL 8_1-alert-return-t4_80.png');
    }
    if (ONLY === 'all' || ONLY === '10_2') {
      /* 正常态对比静帧：t=0.30 / 0.66 */
      await cdp.evalJs('window.__clip102Reset()');
      for (const [name, s] of [['10_2-normal-t0_30.png', 0.30], ['10_2-normal-t0_66.png', 0.66]]) {
        const d = await cdp.evalJs(`window.__clip102Frame(${s})`);
        savePng(d, path.join(OUT, name));
      }
      /* 慢镜头样片 + 静帧：先激活 slowmo，再跑 3s 时间线 */
      await cdp.evalJs('window.__clip102Reset()');
      await cdp.evalJs('window.__activateSlow()');
      const meta102 = { file: 'ideas-p1-10_2-slowmo-3s.mp4', stills: { 18: '10_2-slow-t0_30.png', 40: '10_2-slow-t0_66.png', 78: '10_2-slow-t1_30.png' } };
      const dir102 = fs.mkdtempSync(path.join(os.tmpdir(), 'ideas-p1-10_2-'));
      const t0 = Date.now();
      for (let i = 0; i < NFRAMES; i++) {
        const s = i / FPS;
        const data = await cdp.evalJs(`window.__clip102Frame(${s})`);
        if (!data || !data.startsWith('data:image')) throw new Error(`10_2 frame ${i} 无图`);
        fs.writeFileSync(path.join(dir102, `frame_${String(i).padStart(4, '0')}.png`), Buffer.from(data.slice(data.indexOf(',') + 1), 'base64'));
        if (meta102.stills[i]) savePng(data, path.join(OUT, meta102.stills[i]));
        if ((i + 1) % 60 === 0) console.log(`10_2 ${i + 1}/${NFRAMES} ${((Date.now() - t0) / 1000).toFixed(1)}s`);
      }
      encodeMp4(dir102, path.join(OUT, meta102.file));
      fs.rmSync(dir102, { recursive: true, force: true });
      console.log(`VIDEO ${meta102.file} (3 stills)`);
    }

    /* ---------- 影片页：4.1 氛围灯（真实光场） ---------- */
    if (ONLY === 'all' || ONLY === '4_1') {
      await waitReady(cdp, `http://127.0.0.1:${httpPort}/surge-film.html`,
        'typeof window.__init === "function" && typeof INFO !== "undefined" && !!INFO.runtime', 60000);
      await cdp.evalJs('window.__init()', true);
      await cdp.evalJs(SETUP_FILM);
      await cdp.evalJs('window.__film41Reset()');
      await cdp.evalJs('window.__film41Lamp(true)');
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ideas-p1-4_1-'));
      const t0 = Date.now();
      const stills = { 18: '4_1-lamp-before-t11_80.png', 48: '4_1-lamp-fade-t12_30.png', 120: '4_1-lamp-after-t13_50.png' };
      for (let i = 0; i < NFRAMES; i++) {
        const s = i / FPS;
        const data = await cdp.evalJs(`window.__film41Frame(${s})`);
        if (!data || !data.startsWith('data:image')) throw new Error(`4_1 frame ${i} 无图`);
        fs.writeFileSync(path.join(dir, `frame_${String(i).padStart(4, '0')}.png`), Buffer.from(data.slice(data.indexOf(',') + 1), 'base64'));
        if (stills[i]) {
          const p = path.join(OUT, stills[i]);
          savePng(data, p);
          cropCloseup(p, path.join(OUT, stills[i].replace(/\.png$/, '-closeup.png')), 600, 140, 700, 60, 2);
        }
        if ((i + 1) % 60 === 0) console.log(`4_1 ${i + 1}/${NFRAMES} ${((Date.now() - t0) / 1000).toFixed(1)}s`);
      }
      encodeMp4(dir, path.join(OUT, 'ideas-p1-4_1-ambient-lamp-3s.mp4'));
      fs.rmSync(dir, { recursive: true, force: true });
      console.log('VIDEO ideas-p1-4_1-ambient-lamp-3s.mp4 (3 stills)');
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
