#!/usr/bin/env node
/* 灵感 P0 四条门禁（1.2 余风散场 / 6.1 变化格提亮 / 8.2 L2 回神 / 10.1 降级阶梯）
 * 用法：node scripts/check-ideas-p0.mjs [--json out.json]
 * 每条含 A 级硬判据（失败非零退出）+ B 级实测报告（只报不拦）。 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SERVE = path.join(ROOT, 'render');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.png': 'image/png' };
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : def; };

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
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ideas-gate-'));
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
async function waitReady(cdp, url, cond, timeoutMs = 30000) {
  await cdp.send('Page.navigate', { url });
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (await cdp.evalJs(cond)) return;
    await new Promise(r => setTimeout(r, 100));
  }
  throw new Error('页面未就绪：' + url);
}

const PAGE_TESTS = `(function(){
  const cv = document.createElement('canvas'); cv.width = 4032; cv.height = 284;
  const ctx = cv.getContext('2d');
  function clear(){ ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,4032,284); }
  function regionMaxA(x0,y0,x1,y1){
    const d = ctx.getImageData(x0,y0,x1-x0,y1-y0).data;
    let max=0, n=0, sum=0;
    for (let i=3;i<d.length;i+=4){ if(d[i]>max) max=d[i]; if(d[i]>3) n++; sum+=d[i]; }
    return { max, ink:n, mean:+(sum/(d.length/4)).toFixed(2) };
  }
  function regionData(x0,y0,x1,y1){ return Array.from(ctx.getImageData(x0,y0,x1-x0,y1-y0).data); }
  function diffBytes(a,b){ let n=0; for(let i=0;i<a.length;i+=4) if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]||a[i+3]!==b[i+3]) n++; return n; }
  function diffPixelsFull(A,B,x0,y0,x1,y1){
    let n=0; for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++){ const i=(y*4032+x)*4; if(A[i]!==B[i]||A[i+1]!==B[i+1]||A[i+2]!==B[i+2]||A[i+3]!==B[i+3]) n++; } return n;
  }
  function renderT0(t, cabin, extra){
    clear();
    const s = INFO.signalFor('T0','default');
    if (cabin) s.cabin = cabin;
    if (extra) Object.assign(s, extra);
    INFO.renderInfoFrame(ctx, { form:'T0', signal:s, gate:1, t, now:t*1000, clockMs:t*1000, runtimeClockMs:t*1000, microMode:false, reducedMotion:false, pos: INFO.layoutFor(null,0,'T0') });
  }
  function renderWithSignal(form, s, t, opsExtra){
    clear();
    const ops = Object.assign({ form, signal:s, gate:1, t, now:t*1000, clockMs:t*1000, runtimeClockMs:t*1000, microMode: (form==='T2'||form==='T3'||form==='R'||form==='IMM'), reducedMotion:false }, opsExtra||{});
    INFO.renderInfoFrame(ctx, ops);
  }

  /* ================= 1.2 余风散场 ================= */
  function test12(){
    const out = {};
    const cabin5 = { weather:'小雨', outdoorC:18, range:'今日 11°–24°', aqi:42, acTemp:22, fanLevel:5 };
    function sigFrame(t, triggerAt){
      const trig = triggerAt != null && t >= triggerAt;
      return { gear:'P', door:{ row1Left: trig }, hvac:{ acOn: !trig, fanLevel:5 }, cabin: cabin5 };
    }
    function barMax(i){
      const x0 = 3720 + i*32, x1 = x0 + 20;
      const d = ctx.getImageData(x0, 160, 20, 60).data;
      let max = 0; for (let j=3;j<d.length;j+=4) if (d[j]>max) max=d[j];
      return max;
    }
    // 主时间线：0.30 触发
    INFO.runtime.reset();
    const times = [0.20, 0.30, 0.44, 0.58, 0.72, 0.86, 0.90, 0.98, 1.10, 1.50];
    out.timeline = [];
    for (const t of times) {
      const sf = sigFrame(t, 0.30);
      renderT0(t, sf.cabin, { gear:sf.gear, door:sf.door, hvac:sf.hvac });
      const bars = [0,1,2,3,4].map(barMax);
      const st = INFO.runtime.getState().vehicle;
      const wing = INFO.runtime.cabinWing(INFO.signal.normalize(Object.assign(INFO.signalFor('T0','default'), sf), t*1000), t*1000);
      const lit = bars.filter(v => v > 120).length;
      out.timeline.push({ t, lit, barMax:bars, cluster:+wing.clusterAlpha.toFixed(4), active:wing.active, startLevel:wing.startLevel, elapsedMs: wing.elapsedMs });
    }
    // 逐帧过渡：bar4（顶格柱）0.30→0.44 线性降到未点亮；单帧 Δα
    INFO.runtime.reset();
    let prev = null, maxStep = 0, startAlpha = null, endAlpha = null;
    for (let f=0; f<=12; f++) {
      const t = 0.30 + f/60; // 0.30..0.50
      const sf = sigFrame(t, 0.30);
      renderT0(t, sf.cabin, { gear:sf.gear, door:sf.door, hvac:sf.hvac });
      const v = barMax(4);
      if (f===0) startAlpha = v;
      if (f===8) endAlpha = v;
      if (prev != null && f<=9) maxStep = Math.max(maxStep, Math.abs(v - prev));
      prev = v;
    }
    out.bar4Step = { startAlpha, endAlpha, maxStep, maxDeltaAlpha:+(maxStep/255).toFixed(4) };
    // 同 t=0.60：无触发 vs 触发，舱翼区外像素必须 Δ0
    INFO.runtime.reset();
    let sf = sigFrame(0.20, null);
    renderT0(0.20, sf.cabin, { gear:sf.gear, door:sf.door, hvac:sf.hvac });
    sf = sigFrame(0.60, null);
    renderT0(0.60, sf.cabin, { gear:sf.gear, door:sf.door, hvac:sf.hvac });
    const ctrl = ctx.getImageData(0,0,4032,284).data;
    INFO.runtime.reset();
    for (const t of [0.20, 0.30, 0.60]) {
      sf = sigFrame(t, 0.30);
      renderT0(t, sf.cabin, { gear:sf.gear, door:sf.door, hvac:sf.hvac });
    }
    const trigData = ctx.getImageData(0,0,4032,284).data;
    out.otherLayers = {
      outsideCabinDiff: diffPixelsFull(ctrl, trigData, 0,0,4032,284) - diffPixelsFull(ctrl, trigData, 3080,40,3920,244),
      insideCabinDiff: diffPixelsFull(ctrl, trigData, 3080,40,3920,244)
    };
    // 降级用例
    const mk = (extra) => {
      const s = INFO.signalFor('T0','default');
      Object.assign(s, extra);
      return INFO.signal.normalize(s, 1000);
    };
    INFO.runtime.reset();
    let f = mk({ gear:'P', hvac:{ acOn:false, fanLevel:4 }, cabin: Object.assign({}, cabin5, { fanLevel:4 }) }); // 无门信号
    INFO.runtime.observe(f, 1000);
    out.noDoor = { active: INFO.runtime.getState().vehicle.active, startLevel: INFO.runtime.cabinWing(f, 1000).startLevel };

    INFO.runtime.reset();
    f = mk({ gear:'P', door:{ row1Left:true }, hvac:{ acOn:false, fanKeyFresh:false }, cabin:{ weather:'小雨', outdoorC:18, range:'今日 11°–24°', aqi:42, acTemp:22 } });
    INFO.runtime.observe(f, 1000);
    const wingFade0 = INFO.runtime.cabinWing(f, 1000);
    const wingFadeHalf = INFO.runtime.cabinWing(f, 1120);
    const wingFadeEnd = INFO.runtime.cabinWing(f, 1240);
    out.fanMissing = { active: wingFade0.active, barMix: wingFade0.barMix, cluster0:+wingFade0.clusterAlpha.toFixed(3), clusterHalf:+wingFadeHalf.clusterAlpha.toFixed(3), clusterEnd:+wingFadeEnd.clusterAlpha.toFixed(3) };

    INFO.runtime.reset();
    f = mk({ gear:'P', door:{ row1Left:false }, hvac:{ acOn:false, fanLevel:5 }, cabin:cabin5 });
    INFO.runtime.observe(f, 1000);
    out.doorClosed = { active: INFO.runtime.getState().vehicle.active };

    INFO.runtime.reset();
    f = mk({ gear:'D', door:{ row1Left:true }, hvac:{ acOn:true, fanLevel:5 }, cabin:cabin5 });
    INFO.runtime.observe(f, 1000); // 记录 lastFanLevel=5
    f = mk({ gear:'P', door:{ row1Left:true }, hvac:{ acOn:true, fanLevel:0 }, cabin:Object.assign({}, cabin5, { fanLevel:0 }) });
    INFO.runtime.observe(f, 1100);
    out.fanZeroAfter5 = { active: INFO.runtime.getState().vehicle.active, startLevel: INFO.runtime.cabinWing(f, 1100).startLevel };

    INFO.runtime.reset();
    f = mk({ gear:'D', door:{ row1Left:true }, hvac:{ acOn:false, fanLevel:5 }, cabin:cabin5 });
    INFO.runtime.observe(f, 1000);
    out.notP = { active: INFO.runtime.getState().vehicle.active };
    return out;
  }

  /* ================= 6.1 变化格提亮 ================= */
  function test61(){
    const out = {};
    const cabinAt = t => ({
      weather: t >= 1.9 ? '中雨' : '小雨',
      outdoorC: t >= 0.5 ? 19 : 18,
      range:'今日 11°–24°', aqi:42, acTemp:22, fanLevel:3
    });
    INFO.runtime.reset();
    const times = [0.2, 0.35, 0.5, 0.6, 0.7, 1.49, 1.6, 1.7, 1.8, 1.9, 1.99, 2.1, 2.28, 2.6];
    const timeline = [];
    let weatherBaseData = null, weatherPeakData = null, acTempBaseData = null, acTempPeakData = null;
    let iconBase = null, iconPeak = null;
    let outdoorAt180 = null, outdoorAt210 = null;
    for (const t of times) {
      renderT0(t, cabinAt(t));
      const row = {
        t,
        envOutdoor: +INFO.runtime.cellHighlight('outdoor', t*1000).toFixed(4),
        envWeather: +INFO.runtime.cellHighlight('weather', t*1000).toFixed(4),
        icon: +INFO.runtime.iconHighlight(t*1000).toFixed(4),
        outdoor: regionMaxA(3540,95,3690,125),
        weather: regionMaxA(3150,85,3300,125),
        acTemp: regionMaxA(3710,85,3875,125),
        range: regionMaxA(3120,130,3600,165),
        iconReg: regionMaxA(3115,80,3165,130)
      };
      timeline.push(row);
      if (t === 0.2) { weatherBaseData = regionData(3150,85,3470,125); acTempBaseData = regionData(3710,85,3890,125); iconBase = regionMaxA(3115,80,3165,130); }
      if (t === 0.7) { weatherPeakData = regionData(3150,85,3470,125); acTempPeakData = regionData(3710,85,3890,125); }
      if (t === 1.8) { outdoorAt180 = regionData(3540,95,3690,125); }
      if (t === 1.99) { iconPeak = regionMaxA(3115,80,3165,130); }
      if (t === 2.1) { outdoorAt210 = regionData(3540,95,3690,125); }
    }
    out.timeline = timeline;
    out.sameRowAtOutdoorPeak = {
      weatherDiffPx: diffBytes(weatherBaseData, weatherPeakData),
      acTempDiffPx: diffBytes(acTempBaseData, acTempPeakData)
    };
    out.iconPeak = { base: iconBase, peak: iconPeak };
    out.weatherPulsePeak = {
      outdoorDiffAtWeatherChange: diffBytes(outdoorAt180, outdoorAt210)
    };
    return out;
  }

  /* ================= 8.2 L2 回神 ================= */
  function test82(){
    const out = {};
    const sigT2 = INFO.signalFor('T2','default');
    const sigT3 = INFO.signalFor('T3','default');
    const keys = ['lane','navCard','ring','modeTag','musicWing','lyrics','nextLyric','max'];
    const samples = [];
    for (let ms=0; ms<=360; ms+=5) {
      const st = INFO.evalInfoFrame({ form:'T2', signal:sigT2, srcSignal:sigT3, from:'T3', to:'T2', ms, now:5000, t:2.0, clockMs:2000, runtimeClockMs:2000 });
      const row = { ms, pos: st.pos };
      for (const k of keys) row[k] = +st.A(k).toFixed(6);
      samples.push(row);
    }
    out.samples = samples;
    // 线性度 & 起止
    const sub = keys.filter(k => k !== 'max');
    let maxDev = 0, startMs = null, endMs = null;
    for (const row of samples) {
      if (startMs == null && row.lane > 0.28 + 1e-4) startMs = row.ms;
      if (row.lane < 1 - 1e-4) endMs = row.ms;
      if (row.ms >= 80 && row.ms <= 360) {
        const expect = 0.28 + 0.72 * (row.ms - 80) / 280;
        for (const k of sub) maxDev = Math.max(maxDev, Math.abs(row[k] - expect));
      }
      for (const k of sub) {
        if (Math.abs(row[k] - row.lane) > 1e-4 && k !== 'nextLyric') { /* nextLyric base in T2 = 1.0 same as others */ }
      }
    }
    out.riseStartMs = startMs; out.riseEndMs = (samples.find(r => r.lane > 0.9999) || {}).ms || null;
    out.lastBelow1Ms = endMs; out.maxDeviationFromLinear = +maxDev.toFixed(6);
    // nextLyric 在 T3 源态 0.28? 检查起点
    out.startAlphas = samples[0];
    out.midAlphas = samples.find(r => r.ms === 220);
    out.endAlphas = samples.find(r => r.ms === 360);
    // 单帧 Δα（60fps 步进 16.667ms 线性插值）
    out.peakDeltaPerFrame = +(0.72 / (280 / (1000/60))).toFixed(4);
    // MAX 160ms 淡出
    const maxAt160 = samples.find(r => r.ms === 160).max;
    out.maxFade = { at0: samples[0].max, at160: maxAt160, at200: samples.find(r => r.ms === 200).max };
    // 位移：所有 pos 键全程恒定
    const p0 = samples[0].pos;
    let posChanged = 0;
    for (const row of samples) for (const k of Object.keys(p0)) if (Math.abs((row.pos[k]||0) - (p0[k]||0)) > 1e-9) posChanged++;
    out.positionChanges = posChanged;
    // 目标倍率叠加开关（music-wing off）
    const sigT2off = INFO.signalFor('T2','default'); sigT2off.switches['music-wing'] = false;
    const stOff = INFO.evalInfoFrame({ form:'T2', signal:sigT2off, srcSignal:sigT3, from:'T3', to:'T2', ms:360, now:5000 });
    const stOffMid = INFO.evalInfoFrame({ form:'T2', signal:sigT2off, srcSignal:sigT3, from:'T3', to:'T2', ms:220, now:5000 });
    out.switchOff = {
      atEnd: { musicWing:+stOff.A('musicWing').toFixed(4), lane:+stOff.A('lane').toFixed(4), ring:+stOff.A('ring').toFixed(4), lyrics:+stOff.A('lyrics').toFixed(4) },
      atMid: +stOffMid.A('musicWing').toFixed(4)
    };
    // 像素：释放后歌词/副体原位不变，只有透明度变化（阈值 α>20 的墨框）
    function renderRelease(ms, withOff){
      clear();
      const s = withOff ? sigT2off : sigT2;
      const ops = { form:'T2', signal:s, srcSignal:sigT3, from:'T3', to:'T2', ms, now:5000, gate:1, t:2.0, clockMs:2000, runtimeClockMs:2000, microMode:true, reducedMotion:false };
      INFO.renderInfoFrame(ctx, ops);
      return ctx.getImageData(0,0,4032,284).data;
    }
    function bboxAlpha(data, x0,y0,x1,y1){
      let maxA = 0;
      for (let y=y0;y<y1;y++) for (let x=x0;x<x1;x++){ const a=data[(y*4032+x)*4+3]; if(a>maxA) maxA=a; }
      const th = Math.max(1, maxA * 0.5);
      let minX=1e9,minY=1e9,maxX=-1,maxY=-1,n=0;
      for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++){ const a=data[(y*4032+x)*4+3]; if(a>=th){ n++; if(x<minX)minX=x; if(x>maxX)maxX=x; if(y<minY)minY=y; if(y>maxY)maxY=y; } }
      return n?{bbox:[minX,minY,maxX,maxY],n,maxA}:{bbox:null,n:0,maxA};
    }
    const d0 = renderRelease(0,false), d200 = renderRelease(200,false), d360 = renderRelease(360,false);
    out.lyricBBox = { t0: bboxAlpha(d0, 1600,60,2440,175), t200: bboxAlpha(d200,1600,60,2440,175), t360: bboxAlpha(d360,1600,60,2440,175) };
    return out;
  }

  /* ================= 10.1 降级阶梯（状态机 + 循环冻结帧） ================= */
  function test101(){
    const out = {};
    const perf = INFO.runtime;
    // 1) 持续 p95>14ms 2s → L1 → 再 2s → L2
    perf.reset();
    let tMs = 0;
    for (let i=0;i<60;i++){ tMs += 1000/60; perf.recordFrame({ tMs, applyToDrawMs:10, sceneT:tMs/1000 }); }
    const initial = perf.getPerfState().level;
    const trans = [];
    let prevLevel = initial;
    for (let i=0;i<420;i++) {
      tMs += 1000/60;
      const st = perf.recordFrame({ tMs, applyToDrawMs:16, sceneT:tMs/1000 });
      if (st.level !== prevLevel) { trans.push({ t:+tMs.toFixed(1), from:prevLevel, to:st.level, reason:st.reason, bgT:st.bgFreezeT, loopT:st.loopFreezeT }); prevLevel = st.level; }
    }
    out.p95Path = { initial, trans, final: perf.getPerfState(), bgTimeAt: perf.backgroundTime(99), loopTimeAt: perf.loopTime(99) };

    // 2) 连续掉帧≥3：2 帧不触发，3 帧触发 L1；再来 3 帧触发 L2
    perf.reset();
    let tm = 0;
    for (let i=0;i<2;i++){ tm+=16.67; perf.recordFrame({ tMs:tm, applyToDrawMs:8, dropped:true, sceneT:2.0 }); }
    const after2 = perf.getPerfState().level;
    tm+=16.67; perf.recordFrame({ tMs:tm, applyToDrawMs:8, dropped:true, sceneT:2.0 });
    const after3 = perf.getPerfState();
    let bgAt = perf.backgroundTime(2.5), loopAt = perf.loopTime(2.5);
    for (let i=0;i<3;i++){ tm+=16.67; perf.recordFrame({ tMs:tm, applyToDrawMs:8, dropped:true, sceneT:2.2 }); }
    const after6 = perf.getPerfState();
    out.dropsPath = { after2, after3: { level:after3.level, bgFrozen:after3.bgFrozen, loopsFrozen:after3.loopsFrozen, bgT:after3.bgFreezeT }, bgAt, loopAt, after6: { level:after6.level, bgT:after6.bgFreezeT, loopT:after6.loopFreezeT } };

    // 3) 恢复滞回：从 L2 回 L1 再回 L0（每级需 p95≤12 持续 3s）
    perf.reset();
    tm = 0;
    for (let i=0;i<6;i++){ tm+=16.67; perf.recordFrame({ tMs:tm, applyToDrawMs:8, dropped:true, sceneT:3.0 }); }
    const recStart = perf.getPerfState().level;
    const rec = [];
    for (let i=0;i<420;i++) {
      tm += 1000/60;
      const st = perf.recordFrame({ tMs:tm, applyToDrawMs:6, sceneT:tm/1000 });
      if (i===170) rec.push({ at:'2.8s', level:st.level });
      if (st.level === 1 && !rec.some(x=>x.at==='L1')) rec.push({ at:'L1', t:+tm.toFixed(0) });
      if (st.level === 0 && !rec.some(x=>x.at==='L0')) rec.push({ at:'L0', t:+tm.toFixed(0) });
    }
    out.recovery = { start: recStart, events: rec, final: perf.getPerfState().level };

    // 4) L2 冻结电平循环：T2 半档封面（显电平柱）normal 2.0/2.3 有变化；L2 冻结后 0；同 t 冻结前后文字区 Δ0
    function frameBars(t, level){
      perf.reset();
      if (level>=1){ let x=0; for(let i=0;i<3;i++){ x+=16.67; perf.recordFrame({ tMs:x, applyToDrawMs:8, dropped:true, sceneT:0.5 }); } }
      if (level>=2){ let x=100; for(let i=0;i<3;i++){ x+=16.67; perf.recordFrame({ tMs:x, applyToDrawMs:8, dropped:true, sceneT:0.8 }); } }
      clear();
      const s = INFO.signalFor('T2','default');
      s.music = Object.assign({}, s.music, { coverMode:'abstract' });
      INFO.renderInfoFrame(ctx, { form:'T2', signal:s, gate:1, t, now:t*1000, clockMs:t*1000, runtimeClockMs:t*1000, microMode:true, reducedMotion:false });
      return ctx.getImageData(0,0,4032,284).data;
    }
    const n0 = frameBars(2.0, 0), n1 = frameBars(2.3, 0);
    const l0 = frameBars(2.0, 2), l1 = frameBars(2.3, 2);
    const sameNorm = frameBars(2.0, 0);
    const barRegionSameT = diffPixelsFull(l0, sameNorm, 3480,170,3700,233);
    const totalSameT = diffPixelsFull(l0, sameNorm, 0,0,4032,284);
    out.bars = {
      normalBarsDiff: diffPixelsFull(n0, n1, 3480,170,3700,233),
      frozenBarsDiff: diffPixelsFull(l0, l1, 3480,170,3700,233),
      barsRegionSameTDiff: barRegionSameT,
      lyricRegionSameTDiff: diffPixelsFull(l0, sameNorm, 1600,60,2440,175),
      outsideBarsSameTDiff: totalSameT - barRegionSameT,
      totalSameTNormalVsFrozen: totalSameT
    };
    // 文字不冻结（L2 下 T0 时间呼吸仍随 t 推进）
    function frameT0L2(t, level){
      perf.reset();
      if (level>=2){ let x=0; for(let i=0;i<3;i++){ x+=16.67; perf.recordFrame({ tMs:x, applyToDrawMs:8, dropped:true, sceneT:0.5 }); } let y=100; for(let i=0;i<3;i++){ y+=16.67; perf.recordFrame({ tMs:y, applyToDrawMs:8, dropped:true, sceneT:0.8 }); } }
      renderT0(t, { weather:'小雨', outdoorC:18, range:'今日 11°–24°', aqi:42, acTemp:22, fanLevel:3 });
      return ctx.getImageData(0,0,4032,284).data;
    }
    const t0a = frameT0L2(2.0, 2), t0b = frameT0L2(4.0, 2);
    out.textAdvanceUnderL2 = diffPixelsFull(t0a, t0b, 1850,70,2190,165);
    out.frozenVals = { W: INFO.CFG.W, H: INFO.CFG.H, FPS: INFO.CFG.FPS, LINE: INFO.CFG.LINE, HERO: INFO.CFG.HERO };
    return out;
  }

  return { t12: test12(), t61: test61(), t82: test82(), t101: test101() };
})()`;

const FILM_TESTS = `(function(){
  const cv = document.getElementById('cv');
  const ctx = cv.getContext('2d');
  const out = {};
  out.frozen = { SDUR: (typeof SDUR !== 'undefined' ? SDUR : null), W: (typeof W !== 'undefined' ? W : null), H: (typeof H !== 'undefined' ? H : null), FPS: (typeof FPS !== 'undefined' ? FPS : null), frames: (typeof SDUR !== 'undefined' ? Math.round(SDUR * (typeof FPS !== 'undefined' ? FPS : 60)) : null) };
  function grab(kind, t, mode){
    INFO.runtime.reset();
    if (mode === 'L1' || mode === 'L2') { let tm=0; for(let i=0;i<3;i++){ tm+=16.67; INFO.runtime.recordFrame({ tMs:tm, applyToDrawMs:8, dropped:true, sceneT:12.0 }); } }
    if (mode === 'L2') { let tm=100; for(let i=0;i<3;i++){ tm+=16.67; INFO.runtime.recordFrame({ tMs:tm, applyToDrawMs:8, dropped:true, sceneT:12.0 }); } }
    if (kind === 'field') window.__frameField(t); else window.__frame(t);
    return ctx.getImageData(0,0,4032,284).data;
  }
  function diff(A,B,x0,y0,x1,y1){
    let n=0; for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++){ const i=(y*4032+x)*4; if(A[i]!==B[i]||A[i+1]!==B[i+1]||A[i+2]!==B[i+2]||A[i+3]!==B[i+3]) n++; } return n;
  }
  const fn0 = grab('field', 12.3, 'normal'), fn1 = grab('field', 12.8, 'normal');
  const fl0 = grab('field', 12.3, 'L1'), fl1 = grab('field', 12.8, 'L1');
  out.l1Field = { normalDiff: diff(fn0,fn1,0,0,4032,284), frozenDiff: diff(fl0,fl1,0,0,4032,284) };
  const in0 = grab('info', 12.3, 'L1'), in1 = grab('info', 12.8, 'L1');
  out.l1InfoAdvances = { fullDiff: diff(in0,in1,0,0,4032,284), lyricDiff: diff(in0,in1,1600,60,2440,175) };
  // 同 t 下 L2 vs normal 仅循环冻结区域可以不同（影片此处无电平柱，全帧应一致）
  const n12 = grab('field', 12.3, 'normal'), l12 = grab('field', 12.3, 'L2');
  out.l2SameT = { fieldDiffSameT: diff(n12,l12,0,0,4032,284) };
  return out;
})()`;

function record(name, ok, actual, expected) { return { name, ok: !!ok, actual, expected }; }

(async () => {
  const { srv, port: httpPort } = await serve(SERVE);
  const chrome = await launchChrome();
  let cdp = null;
  try {
    cdp = await connect(chrome.port);
    await cdp.send('Page.enable');
    await waitReady(cdp, `http://127.0.0.1:${httpPort}/surge-info.html`,
      'typeof window.__init === "function" && typeof INFO !== "undefined" && !!INFO.runtime');
    await cdp.evalJs('window.__init()', true);
    const R = await cdp.evalJs(PAGE_TESTS);

    await waitReady(cdp, `http://127.0.0.1:${httpPort}/surge-film.html`,
      'typeof window.__init === "function" && typeof INFO !== "undefined" && !!INFO.runtime', 60000);
    await cdp.evalJs('window.__init()', true);
    const F = await cdp.evalJs(FILM_TESTS);

    const A = [];
    const B = [];

    /* ---------- 1.2 余风散场 ---------- */
    const t12 = R.t12;
    const tl = t12.timeline;
    const byT = t => tl.find(x => Math.abs(x.t - t) < 1e-6);
    const seq = [0.20, 0.44, 0.58, 0.72, 0.86].map(t => byT(t).lit);
    const seqOk = seq.join(',') === '5,4,3,2,1';
    A.push(record('1.2-A1 触发后 5 根风量柱 5→4→3→2→1 逐档回落（每档 140ms）',
      seqOk && byT(0.30).active && byT(0.30).startLevel === 5,
      `lit序列(0.20/0.44/0.58/0.72/0.86)=${seq.join('/')}, 触发时刻0.30 active=${byT(0.30).active} startLevel=${byT(0.30).startLevel}`,
      '5→4→3→2→1；0.30s（P+门开+AC关）触发 startLevel=5'));
    const fadeEnd = byT(1.10).cluster, fadeMid = byT(0.98).cluster;
    A.push(record('1.2-A2 随后整簇 240ms 线性淡出至 0（0.86→1.10）',
      Math.abs(byT(0.86).cluster - 1) < 1e-4 && fadeMid > 0 && fadeMid < 1 && fadeEnd === 0 && byT(1.50).cluster === 0,
      `cluster(0.86)=${byT(0.86).cluster}, (0.98)=${fadeMid}, (1.10)=${fadeEnd}, (1.50)=${byT(1.50).cluster}`,
      '0.86=1 → 0.98 中间值 → 1.10=0 → 1.50=0'));
    A.push(record('1.2-A3 逐档单帧 Δα≤0.12（顶格柱 1.0→0.18 用 140ms 线性）',
      t12.bar4Step.startAlpha > 200 && t12.bar4Step.endAlpha > 30 && t12.bar4Step.endAlpha < 80 && t12.bar4Step.maxDeltaAlpha <= 0.12,
      `bar4 αmax ${t12.bar4Step.startAlpha}→${t12.bar4Step.endAlpha}，maxStep=${t12.bar4Step.maxStep}/255=${t12.bar4Step.maxDeltaAlpha}，理论 ${(0.82/(140/(1000/60))).toFixed(4)}`,
      '≤0.12/帧；140ms 线性'));
    A.push(record('1.2-A4 其他层不动：同 t=0.60 触发/未触发，舱翼区外像素 Δ0',
      t12.otherLayers.outsideCabinDiff === 0 && t12.otherLayers.insideCabinDiff > 0,
      `outsideCabinDiff=${t12.otherLayers.outsideCabinDiff}, insideCabinDiff=${t12.otherLayers.insideCabinDiff}`,
      '舱翼区外 0 px；舱翼区内 >0'));
    A.push(record('1.2-A5 降级：无门信号只用挂 P；门信号已知关闭不触发；非 P 不触发；风量档缺失只 240ms 整簇淡出；风量 0 用上次档位',
      t12.noDoor.active && t12.noDoor.startLevel === 4 &&
      !t12.doorClosed.active && !t12.notP.active &&
      t12.fanMissing.active && t12.fanMissing.barMix === null && Math.abs(t12.fanMissing.clusterHalf - 0.5) < 1e-6 && t12.fanMissing.clusterEnd === 0 &&
      t12.fanZeroAfter5.active && t12.fanZeroAfter5.startLevel === 5,
      JSON.stringify({ noDoor: t12.noDoor, doorClosed: t12.doorClosed, notP: t12.notP, fanMissing: t12.fanMissing, fanZeroAfter5: t12.fanZeroAfter5 }),
      '无门→P 触发；门关/非 P→不触发；缺风量档→barMix=null, 120ms=0.5, 240ms=0；风量0→沿用上次 5'));
    B.push({ name: '1.2-B 时间线实测', value: tl });

    /* ---------- 6.1 变化格提亮 ---------- */
    const t61 = R.t61;
    const t61By = t => t61.timeline.find(x => Math.abs(x.t - t) < 1e-6);
    const envOk = Math.abs(t61By(0.5).envOutdoor) < 1e-6 && Math.abs(t61By(0.6).envOutdoor - 0.5) < 1e-6 &&
      Math.abs(t61By(0.7).envOutdoor - 1) < 1e-6 && Math.abs(t61By(1.49).envOutdoor - 1) < 1e-6 &&
      Math.abs(t61By(1.6).envOutdoor - 0.5) < 1e-6 && Math.abs(t61By(1.7).envOutdoor) < 1e-6;
    A.push(record('6.1-A1 变化格 200ms 升到 100 档 → 保持 800ms → 200ms 线性落回 76 档',
      envOk,
      `env outdoor @0.50/0.60/0.70/1.49/1.60/1.70 = ${[0.5,0.6,0.7,1.49,1.6,1.7].map(t=>t61By(t).envOutdoor).join('/')}`,
      '0 / 0.5 / 1 / 1 / 0.5 / 0（升 200 / 持 800 / 落 200ms）'));
    const baseA = t61By(0.35).outdoor.max, peakA = t61By(0.7).outdoor.max, afterA = t61By(1.8).outdoor.max;
    A.push(record('6.1-A2 峰值实测提亮（76→100 档）：变化格像素 α 抬升、回落复原',
      peakA > baseA + 20 && Math.abs(afterA - baseA) <= 8,
      `outdoor 像素 max α：基值 ${baseA} → 峰值 ${peakA}（+${peakA-baseA}）→ 回落 ${afterA}；配置层 ${(0.82).toFixed(2)}→1.00`,
      '峰值明显高于基值，回落至基值 ±8'));
    A.push(record('6.1-A3 同排其他字不动：室外温度提亮期间 weather / acTemp 像素 Δ0',
      t61.sameRowAtOutdoorPeak.weatherDiffPx === 0 && t61.sameRowAtOutdoorPeak.acTempDiffPx === 0,
      `weatherDiffPx=${t61.sameRowAtOutdoorPeak.weatherDiffPx}, acTempDiffPx=${t61.sameRowAtOutdoorPeak.acTempDiffPx}`,
      '均为 0 像素'));
    const wEnv = t61By(2.1).envWeather;
    A.push(record('6.1-A4 weather 变化：天气格同步提亮 + 天况图标 180ms 描边重绘（峰值在 90ms），其余格不动',
      Math.abs(wEnv - 1) < 1e-6 && t61By(1.99).icon > 0.9 && t61By(1.8).icon === 0 && t61By(2.28).icon === 0 &&
      t61.weatherPulsePeak.outdoorDiffAtWeatherChange === 0 && t61.iconPeak.peak.max > t61.iconPeak.base.max,
      JSON.stringify({ envWeather210: wEnv, icon199: t61By(1.99).icon, icon228: t61By(2.28).icon, iconBase: t61.iconPeak.base.max, iconPeak: t61.iconPeak.peak.max, outdoorDiff: t61.weatherPulsePeak.outdoorDiffAtWeatherChange }),
      'weather env=1；icon 0→>0.9(90ms)→0(180ms) 且峰值墨提亮；outdoor 像素 Δ0'));
    B.push({ name: '6.1-B 时间线实测', value: t61.timeline });

    /* ---------- 8.2 L2 回神 ---------- */
    const t82 = R.t82;
    A.push(record('8.2-A1 解除后副体从 0.28 平滑回升到各自应有倍率：280ms 线性、起 80ms、判据偏差 ≤1e-3',
      t82.riseStartMs === 85 && Math.abs(t82.startAlphas.lane - 0.28) < 1e-9 && Math.abs(t82.endAlphas.lane - 1) < 1e-9 &&
      t82.maxDeviationFromLinear <= 1e-3 && t82.samples.filter(s => s.ms <= 80).every(s => Math.abs(s.lane - 0.28) < 1e-9),
      `起升首采样=${t82.riseStartMs}ms（80ms 内恒 0.28），满分=${t82.riseEndMs ?? 360}ms，线性最大偏差=${t82.maxDeviationFromLinear}，peakΔα/帧=${t82.peakDeltaPerFrame}`,
      '0–80ms 恒 0.28；80–360ms 线性 0.28→1.0；偏差 ≤1e-3；Δα≤0.12'));
    A.push(record('8.2-A2 不位移：释放全程 pos 全部字段恒定（Δ0）',
      t82.positionChanges === 0,
      `positionChanges=${t82.positionChanges}，pos=${JSON.stringify(t82.startAlphas.pos)}`,
      '0 个位置字段变化'));
    A.push(record('8.2-A3 不重播入场：从 0.28 起升（无 0 谷），歌词/副体墨框原位不变',
      Math.abs(t82.startAlphas.lyrics - 0.28) < 1e-9 && t82.samples.every(s => s.lyrics >= 0.28 - 1e-9) &&
      JSON.stringify(t82.lyricBBox.t0.bbox) === JSON.stringify(t82.lyricBBox.t360.bbox) && t82.lyricBBox.t0.bbox != null,
      `alpha 起点 lane/lyrics=${t82.startAlphas.lane}/${t82.startAlphas.lyrics}；歌词墨框 t0=${JSON.stringify(t82.lyricBBox.t0.bbox)} t360=${JSON.stringify(t82.lyricBBox.t360.bbox)}`,
      '起点 0.28；无 <0.28；墨框前后同一坐标'));
    A.push(record('8.2-A4 目标为"该态应有倍率"并叠加开关：music-wing=off 时右翼回 0、其余回 1.0；MAX 160ms 淡出',
      Math.abs(t82.switchOff.atEnd.musicWing - 0) < 1e-6 && Math.abs(t82.switchOff.atEnd.lane - 1) < 1e-6 &&
      Math.abs(t82.switchOff.atMid - 0.14) < 2e-3 &&
      Math.abs(t82.maxFade.at160) < 1e-6 && t82.maxFade.at0 === 1,
      JSON.stringify({ switchOffEnd: t82.switchOff.atEnd, musicMid220: t82.switchOff.atMid, maxFade: t82.maxFade }),
      'musicWing off→0（中点 0.14）；lane/ring/lyrics→1；MAX 1→0@160ms'));
    B.push({ name: '8.2-B 释放轨迹采样', value: { start: t82.startAlphas, mid220: t82.midAlphas, end: t82.endAlphas } });

    /* ---------- 10.1 降级阶梯 ---------- */
    const t101 = R.t101;
    const p95 = t101.p95Path;
    const l1 = p95.trans.find(x => x.to === 1), l2 = p95.trans.find(x => x.to === 2);
    A.push(record('10.1-A1 p95>14ms 持续 2s → 先 L1 冻背景，再持续 2s → L2 冻循环（逐级）',
      p95.initial === 0 && p95.trans.length === 2 && l1 && l2 && l1.reason === 'p95' && l2.reason === 'p95' &&
      l2.t - l1.t >= 1900 && p95.final.level === 2 && p95.final.bgFrozen && p95.final.loopsFrozen &&
      p95.bgTimeAt === p95.final.bgFreezeT && p95.loopTimeAt === p95.final.loopFreezeT,
      JSON.stringify({ transitions: p95.trans, final: { level: p95.final.level, bgT: p95.final.bgFreezeT, loopT: p95.final.loopFreezeT } }),
      'L1 与 L2 各由 p95 触发，间隔 ≥1900ms；L1 只冻 bg、L2 再冻 loops'));
    const drops = t101.dropsPath;
    A.push(record('10.1-A2 连续掉帧≥3 立即降级（2 帧不触发，3 帧→L1，再 3 帧→L2）',
      drops.after2 === 0 && drops.after3.level === 1 && drops.after3.bgFrozen && !drops.after3.loopsFrozen &&
      drops.bgAt === 2.0 && drops.loopAt === 2.5 && drops.after6.level === 2 && drops.after6.loopT === 2.2,
      JSON.stringify(drops),
      '2帧=0；3帧=L1(bgFreezeT=2.0，loopTime 仍实时 2.5)；再3帧=L2(loopFreezeT=2.2)'));
    A.push(record('10.1-A3 恢复带滞回：p95≤12ms 持续 3s 逐级回退（不回弹抖动）',
      t101.recovery.start === 2 && t101.recovery.final === 0 &&
      t101.recovery.events.some(e => e.at === 'L1') && t101.recovery.events.some(e => e.at === 'L0') &&
      (t101.recovery.events.find(e => e.at === '2.8s') || {}).level === 2,
      JSON.stringify(t101.recovery),
      '3s 内保持 L2；之后 L2→L1→L0'));
    A.push(record('10.1-A4 L1 冻背景光场/粒子漂移：正常两时刻背景有差异，L1 后逐像素一致',
      F.l1Field.normalDiff > 1000 && F.l1Field.frozenDiff === 0,
      `film field 12.3 vs 12.8：normalDiff=${F.l1Field.normalDiff}px，L1 frozenDiff=${F.l1Field.frozenDiff}px`,
      'normal >1000px；L1 = 0px'));
    A.push(record('10.1-A5 文字不冻结、不慢半拍：L1 下歌词/信息层仍随真实时间推进',
      F.l1InfoAdvances.lyricDiff > 0 && F.l1InfoAdvances.fullDiff > 0,
      `L1 下 film 12.3 vs 12.8：lyricDiff=${F.l1InfoAdvances.lyricDiff}px, fullDiff=${F.l1InfoAdvances.fullDiff}px`,
      '歌词区 >0 px（背景冻结但文字保持实时）'));
    const bars = t101.bars;
    A.push(record('10.1-A6 L2 冻风量/电平循环：电平柱正常两时刻有变化、L2 后为 0；同 t 文字像素与正常态 Δ0',
      bars.normalBarsDiff > 100 && bars.frozenBarsDiff === 0 && bars.lyricRegionSameTDiff === 0 &&
      bars.outsideBarsSameTDiff === 0 && bars.totalSameTNormalVsFrozen > 0 && t101.textAdvanceUnderL2 > 0,
      JSON.stringify({ bars, textAdvanceUnderL2: t101.textAdvanceUnderL2 }),
      'normal 电平区 >100px；L2 frozen=0；同 t 除电平区外 Δ0（文字区 Δ0）；L2 下文字仍随 t 推进（>0px）'));
    A.push(record('10.1-A7 冻结值未动：4032×284 / 60fps / 34.20s·2052 帧',
      t101.frozenVals.W === 4032 && t101.frozenVals.H === 284 && t101.frozenVals.FPS === 60 &&
      F.frozen.SDUR === 34.2 && F.frozen.frames === 2052 && F.frozen.W === 4032 && F.frozen.H === 284,
      JSON.stringify({ info: t101.frozenVals, film: F.frozen }),
      '4032×284 / 60fps / SDUR 34.2 / 2052 帧'));
    B.push({ name: '10.1-B 降级状态机实测', value: { p95Path: p95, dropsPath: drops, recovery: t101.recovery, bars, l1Field: F.l1Field, l1InfoAdvances: F.l1InfoAdvances, l2SameT: F.l2SameT } });

    const pass = A.filter(x => x.ok).length, fail = A.length - pass;
    const lines = [];
    lines.push('灵感 P0 四条门禁（1.2 / 6.1 / 8.2 / 10.1）  A 级硬门禁 / B 级只报不拦');
    lines.push('='.repeat(72));
    lines.push('A 级（拦截项）');
    for (const r of A) {
      lines.push(`[${r.ok ? 'PASS' : 'FAIL'}] ${r.name}`);
      lines.push(`   实际: ${r.actual}`);
      lines.push(`   期望: ${r.expected}`);
    }
    lines.push('-'.repeat(72));
    lines.push('B 级（只报不拦）');
    for (const b of B) lines.push(`· ${b.name}: ${JSON.stringify(b.value)}`);
    lines.push('='.repeat(72));
    lines.push(`结果: A 级 ${pass}/${A.length} PASS, ${fail} FAIL；B 级 ${B.length} 项已报告`);
    const report = lines.join('\n');
    console.log(report);
    const jsonPath = opt('json', null);
    if (jsonPath) fs.writeFileSync(path.resolve(ROOT, jsonPath), JSON.stringify({ A, B, summary: { pass, total: A.length, fail } }, null, 2));
    process.exitCode = fail ? 1 : 0;
  } finally {
    try { cdp?.close(); } catch {}
    try { chrome?.proc?.kill(); } catch {}
    try { srv?.close(); } catch {}
    await new Promise(r => setTimeout(r, 200));
    try { fs.rmSync(chrome.profile, { recursive: true, force: true }); } catch {}
  }
})().catch(err => { console.error(err); process.exit(1); });
