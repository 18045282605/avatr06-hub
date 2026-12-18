#!/usr/bin/env node
/* 双屏联动门禁（2026-12-18）：
 * 远端 7 条（1 余风实车 / 2 驻车静息 / 3 低速降噪 / 4 告示牌 VehState / 5 上电唤醒 / 6 车速光场 / 7 设置预演）
 * + 双屏同拍（VehState v2 时间戳 + 跨进程时钟对齐）。
 * 用法：node scripts/check-linkage.mjs [--json out.json] [--out deliverables/linkage]
 */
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
const OUT = opt('out', null);

function findChrome() {
  const cands = [process.env.CHROME_PATH, '/opt/google/chrome/chrome', '/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].filter(Boolean);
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
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'linkage-gate-'));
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
  const W=4032,H=284;
  const cv=document.createElement('canvas'); cv.width=W; cv.height=H;
  const ctx=cv.getContext('2d');
  const pageCv=document.getElementById('cv');
  const pctx=pageCv.getContext('2d');
  if (INFO_PREVIEW && INFO_PREVIEW.setCanvas) INFO_PREVIEW.setCanvas(pageCv);
  function clear(){ ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,W,H); }
  function dataOf(){ return ctx.getImageData(0,0,W,H).data; }
  function pageData(){ return pctx.getImageData(0,0,W,H).data; }
  function diffPixels(A,B,x0,y0,x1,y1){
    let n=0; for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++){ const i=(y*W+x)*4; if(A[i]!==B[i]||A[i+1]!==B[i+1]||A[i+2]!==B[i+2]||A[i+3]!==B[i+3]) n++; } return n;
  }
  function regionMaxA(x0,y0,x1,y1){
    const d=ctx.getImageData(x0,y0,x1-x0,y1-y0).data; let max=0,ink=0,sum=0;
    for(let i=3;i<d.length;i+=4){ if(d[i]>max)max=d[i]; if(d[i]>3)ink++; sum+=d[i]; }
    return {max,ink,mean:+(sum/(d.length/4)).toFixed(3)};
  }
  function meanAlpha(d,x0,y0,x1,y1){ let s=0,n=0; for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++){ s+=d[(y*W+x)*4+3]; n++; } return s/Math.max(1,n); }
  function meanLuma(d,x0,y0,x1,y1){ let s=0,n=0; for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++){ const i=(y*W+x)*4; s+=0.2126*d[i]+0.7152*d[i+1]+0.0722*d[i+2]; n++; } return s/Math.max(1,n); }
  function renderInfo(form, signal, t, clock, extra){
    clear();
    const ops=Object.assign({form, signal, gate:1, t, now:clock, clockMs:clock, runtimeClockMs:clock, microMode:false, reducedMotion:false, pos:INFO.layoutFor(null,0,form)}, extra||{});
    INFO.renderInfoFrame(ctx, ops);
    return dataOf();
  }
  function baseSig(form, extra){ const s=INFO.signalFor(form,'default'); if(extra) Object.assign(s, extra); return s; }

  /* VehState v2 快照构造 */
  function sc(v){ return {v:v, ts:1000, stale:false, ever:true}; }
  function snap(over){
    const base={
      v:2, seq:1, tsMs:1700000000000, monoMs:50000, clockDomain:'elapsedRealtime', link:'ok', reason:'', stage:'park',
      readyInd:sc(true), gear:sc('P'), speedKmh:sc(0), driveMode:sc(2), charging:sc(false),
      chargeVolt:sc(0), chargeCurr:sc(0), chargeLid:sc(0), soc:sc(60),
      rangeTotal:sc(380), rangeFuel:sc(220), rangeEv:sc(160), lock:sc('LOCKED'),
      light:{low:false,high:false,mode:3,ts:1000,stale:false,ever:true},
      doors:{fl:false,fr:false,bl:false,br:false,trunk:false,frunk:false,ts:1000,stale:false,ever:true},
      windows:{fl:0,fr:0,bl:0,br:0,ts:1000,stale:false,ever:true},
      tiresKPa:{fl:250,fr:250,rl:250,rr:250,ts:1000,stale:false,ever:true},
      hvac:{tempL:22,tempR:22,fan:3,auto:false,ac:false,ambient:18,ts:1000,stale:false,ever:true},
      turn:{left:null,right:null,hazard:null,ts:0,stale:true,ever:false},
      navStartMono:0, chargingChangedAt:0, wakeEpoch:0,
      switches:{nav:true,cruise:true,lyrics:true,immersive:false,'music-wing':true,voice:true,'mode-tag':true},
      switchesPreviewActive:false, switchesPreview:null
    };
    const out=Object.assign({}, base, over||{});
    if (over && over.doors) out.doors=Object.assign({}, base.doors, over.doors);
    if (over && over.tiresKPa) out.tiresKPa=Object.assign({}, base.tiresKPa, over.tiresKPa);
    if (over && over.hvac) out.hvac=Object.assign({}, base.hvac, over.hvac);
    if (over && over.light) out.light=Object.assign({}, base.light, over.light);
    if (over && over.switches) out.switches=Object.assign({}, base.switches, over.switches);
    return out;
  }

  const out={};

  /* ============ 1 余风散场（实车：P+主驾门开，无 HVAC 走 5→1→240ms 降级版） ============ */
  (function test1(){
    const o={};
    function sig(triggerAt){
      const s=baseSig('T0');
      delete s.hvac;
      s.cabin={weather:'小雨',acTemp:22,outdoorC:18}; // 无 fanLevel / 无 HVAC
      s.gear='P'; s.door={row1Left: triggerAt != null && (triggerAt === Infinity || 0) ? true : false};
      return s;
    }
    function sigAt(t, triggerAt){
      const s=baseSig('T0');
      delete s.hvac;
      s.cabin={weather:'小雨',acTemp:22,outdoorC:18};
      s.gear='P';
      s.door={row1Left: triggerAt != null && t >= triggerAt};
      return s;
    }
    function barMax(i){ const x0=3720+i*32; const d=ctx.getImageData(x0,160,20,60).data; let mx=0; for(let j=3;j<d.length;j+=4) if(d[j]>mx)mx=d[j]; return mx; }
    INFO.runtime.reset();
    const times=[0.20,0.30,0.37,0.44,0.58,0.72,0.86,1.00,1.10,1.24,1.30];
    o.timeline=[];
    for(const t of times){
      const sf=sigAt(t, 0.30);
      renderInfo('T0', sf, t, t*1000);
      const bars=[0,1,2,3,4].map(barMax);
      const w=INFO.runtime.cabinWing(INFO.signal.normalize(sf, t*1000), t*1000);
      o.timeline.push({t, lit:bars.filter(v=>v>120).length, cluster:+w.clusterAlpha.toFixed(4), startLevel:w.startLevel, active:w.active, barMix:!!w.barMix});
    }
    // 入触发 140ms 包络逐帧 Δα
    INFO.runtime.reset();
    const enterSamples=[];
    for(let f=0;f<=9;f++){
      const t=0.30+f/60;
      renderInfo('T0', sigAt(t,0.30), t, t*1000);
      enterSamples.push({t:+t.toFixed(3), b4:barMax(3), b5:barMax(4)});
    }
    let enterMax=0; for(let i=1;i<enterSamples.length;i++) enterMax=Math.max(enterMax,Math.abs(enterSamples[i].b4-enterSamples[i-1].b4)/255,Math.abs(enterSamples[i].b5-enterSamples[i-1].b5)/255);
    o.enterStep={samples:enterSamples,maxDeltaAlpha:+enterMax.toFixed(4)};
    // 复位交叉淡出：关门后保留快照，180ms 淡回 idle 档位
    INFO.runtime.reset();
    renderInfo('T0', sigAt(0.20,0.30), 0.20, 200);
    renderInfo('T0', sigAt(0.30,0.30), 0.30, 300);
    renderInfo('T0', sigAt(0.58,0.30), 0.58, 580);
    const resetSamples=[];
    for(let f=0;f<=14;f++){
      const t=0.65+f/60;
      renderInfo('T0', sigAt(t,null), t, t*1000);
      const w=INFO.runtime.cabinWing(INFO.signal.normalize(sigAt(t,null), t*1000), t*1000);
      resetSamples.push({t:+t.toFixed(3), b4:barMax(3), cluster:+w.clusterAlpha.toFixed(4), resetting:!!w.resetting});
    }
    let resetMax=0; for(let i=1;i<resetSamples.length;i++) resetMax=Math.max(resetMax,Math.abs(resetSamples[i].b4-resetSamples[i-1].b4)/255);
    o.resetStep={samples:resetSamples,maxDeltaAlpha:+resetMax.toFixed(4)};
    // 通过 VehState v2 适配（无 hvac）确认同一条实车链路
    const s=snap({gear:sc('P'), doors:{fl:true}, hvac:{ever:false,stale:true,tempL:null,tempR:null,fan:null,auto:null,ac:null,ambient:null}});
    const b=baseSig('T0'); b.cabin={weather:'小雨',acTemp:22,outdoorC:18}; delete b.hvac;
    const merged=INFO.VehState.toSignal(b, s, {sameClockDomain:true});
    const f=INFO.signal.normalize(merged, 300);
    INFO.runtime.reset();
    INFO.runtime.observe(f, 300);
    o.vehState={fanKnown:f.data.hvac.fanKnown, acOn:f.data.hvac.acOn, gear:f.data.gear, doorOpen:f.data.door.open, trigger:INFO.runtime.getState().vehicle.active, startLevel:INFO.runtime.getState().vehicle.startLevel};
    out.t1=o;
  })();

  /* ============ 2 驻车/等灯静息 ============ */
  (function test2(){
    const o={};
    const base=baseSig('T1-nav', {gear:'D', speedKmh:30, ready:true});
    INFO.runtime.reset();
    const dBase=renderInfo('T1-nav', base, 0.5, 1000);
    const laneBase=meanAlpha(dBase,1230,80,1654,236);
    const cardBase=meanAlpha(dBase,1696-320,72,1696+320,224);
    const inkBase=regionMaxA(1230,80,1654,236).ink;
    // P + speed 0
    INFO.runtime.reset();
    const p0=baseSig('T1-nav', {gear:'P', speedKmh:0, ready:true});
    renderInfo('T1-nav', p0, 0.5, 1000);
    const dRest=renderInfo('T1-nav', p0, 0.5, 1200);
    const laneRest=meanAlpha(dRest,1230,80,1654,236);
    const cardRest=meanAlpha(dRest,1696-320,72,1696+320,224);
    const inkRest=regionMaxA(1230,80,1654,236).ink;
    const st=INFO.runtime.restState(1200);
    o.parkZero={active:st.active, dimK:+st.dimK.toFixed(4), laneRatio:+(laneRest/laneBase).toFixed(3), cardRatio:+(cardRest/cardBase).toFixed(3), laneInkBefore:inkBase, laneInkRest:inkRest};
    // 主角时间不受静息影响（T0）
    const t0Base=baseSig('T0', {gear:'D', speedKmh:30, ready:true});
    INFO.runtime.reset(); const d0=renderInfo('T0', t0Base, 0.5, 1000);
    INFO.runtime.reset(); const t0Rest=baseSig('T0', {gear:'P', speedKmh:0, ready:true});
    renderInfo('T0', t0Rest, 0.5, 1000);
    const d0r=renderInfo('T0', t0Rest, 0.5, 1200);
    o.timeUnaffectedDiff=diffPixels(d0,d0r,1850,70,2190,165);
    // READY=false 也进静息
    INFO.runtime.reset();
    const nr=baseSig('T1-nav', {gear:'D', speedKmh:30, ready:false});
    renderInfo('T1-nav', nr, 0.5, 1000);
    const dNr=renderInfo('T1-nav', nr, 0.5, 1200);
    o.readyFalse={rest:INFO.runtime.restState(1200).active, laneRatio:+(meanAlpha(dNr,1230,80,1654,236)/laneBase).toFixed(3)};
    out.t2=o;
  })();

  /* ============ 3 低速动效降噪 ============ */
  (function test3(){
    const o={};
    const low=baseSig('T1-cruise', {speedKmh:2, gear:'D', ready:true});
    INFO.runtime.reset();
    renderInfo('T1-cruise', low, 0, 0);
    renderInfo('T1-cruise', low, 0.5, 500);
    renderInfo('T1-cruise', low, 1.0, 1000);
    const frozen=INFO.runtime.getState().linkage.lowSpeed.frozen;
    const d1=renderInfo('T1-cruise', low, 1.1, 1100);
    const d2=renderInfo('T1-cruise', low, 1.3, 1300);
    const frozenLaneDiff=diffPixels(d1,d2,1230,80,1654,236);
    const fast=baseSig('T1-cruise', {speedKmh:50, gear:'D', ready:true});
    INFO.runtime.reset();
    const before=renderInfo('T1-cruise', fast, 1.1, 1100);
    const f1=renderInfo('T1-cruise', fast, 1.3, 1300);
    const fastLaneDiff=diffPixels(before,f1,1230,80,1654,236);
    // 重新建立冻结 → 3–8 滞回保持 → >8 恢复
    INFO.runtime.reset();
    renderInfo('T1-cruise', low, 0, 0);
    renderInfo('T1-cruise', low, 0.5, 500);
    renderInfo('T1-cruise', low, 1.0, 1000);
    const mid=baseSig('T1-cruise', {speedKmh:5, gear:'D', ready:true});
    renderInfo('T1-cruise', mid, 1.1, 1100);
    const stillFrozen=INFO.runtime.getState().linkage.lowSpeed.frozen;
    const resume=baseSig('T1-cruise', {speedKmh:9, gear:'D', ready:true});
    renderInfo('T1-cruise', resume, 1.2, 1200);
    const resumed=INFO.runtime.getState().linkage.lowSpeed.frozen;
    o.lowSpeed={frozenAt1s:frozen, frozenLaneDiff, fastLaneDiff, stillFrozen, resumed, hysteresis:stillFrozen, laneTime:INFO.runtime.laneTime(5, 6000)};
    // 背景光场同样冻结
    INFO.runtime.reset();
    renderInfo('T1-cruise', low, 0, 0); renderInfo('T1-cruise', low, 0.5, 500); renderInfo('T1-cruise', low, 1.0, 1000);
    const b1=INFO.runtime.backgroundTime(1.2, 1200);
    const b2=INFO.runtime.backgroundTime(1.5, 1500);
    o.lowSpeed.fieldFrozen=(Math.abs(b1-b2)<1e-9);
    out.t3=o;
  })();

  /* ============ 4 告示牌接 VehState ============ */
  (function test4(){
    const o={};
    function alertOf(over, baseExtra){
      const base=baseSig('T1-cruise', baseExtra);
      const merged=INFO.VehState.toSignal(base, snap(over), {sameClockDomain:true});
      const f=INFO.signal.normalize(merged, 0);
      return f.data.alert;
    }
    const tire=alertOf({gear:sc('D'), tiresKPa:{rl:190, fl:240, fr:240, rr:240}, doors:{fl:true}, soc:sc(10)});
    const door=alertOf({gear:sc('D'), tiresKPa:{fl:250,fr:250,rl:250,rr:250}, doors:{fl:true}, soc:sc(10)});
    const trunk=alertOf({gear:sc('D'), tiresKPa:{fl:250,fr:250,rl:250,rr:250}, doors:{trunk:true}, soc:sc(10)});
    const soc=alertOf({gear:sc('D'), tiresKPa:{fl:250,fr:250,rl:250,rr:250}, doors:{fl:false}, soc:sc(15)});
    const none=alertOf({gear:sc('D'), tiresKPa:{fl:250,fr:250,rl:250,rr:250}, doors:{fl:false}, soc:sc(60)});
    const priority=alertOf({gear:sc('D'), tiresKPa:{rr:180}, doors:{fl:true}, soc:sc(9)});
    const staleTire=alertOf({gear:sc('D'), tiresKPa:{rl:190, fl:240, fr:240, rr:240, stale:true, ever:true}, doors:{fl:false}, soc:sc(60)});
    o.tire=tire; o.door=door; o.trunk=trunk; o.soc=soc; o.none=none; o.priority=priority; o.staleTire=staleTire;
    out.t4=o;
  })();

  /* ============ 5 上电唤醒（单屏版） ============ */
  (function test5(){
    const o={};
    function sig(ready, doorClosed){
      return baseSig('T0', {gear:'D', speedKmh:30, ready, door:{row1Left:!doorClosed}});
    }
    INFO.runtime.reset();
    const s=sig(true, true);
    renderInfo('T0', s, 0.5, 1000);
    const w0=INFO.runtime.wakeState(1000).alpha;
    const w80=INFO.runtime.wakeState(1080).alpha;
    const w160=INFO.runtime.wakeState(1160).alpha;
    const w440=INFO.runtime.wakeState(1440).alpha;
    const w940=INFO.runtime.wakeState(1940).alpha;
    const w1160=INFO.runtime.wakeState(2160).alpha;
    o.alpha={w0,w80,w160,w440,w940,w1160};
    // 像素：起始预淡 160ms 内时间仍可见；淡到 0 后时间墨 0；点亮完成后时间墨恢复
    INFO.runtime.reset();
    clear();
    INFO.renderInfoFrame(ctx, {form:'T0', signal:s, gate:1, t:0.5, now:1000, clockMs:1000, runtimeClockMs:1000, microMode:false, reducedMotion:false, pos:INFO.layoutFor(null,0,'T0')});
    const timeInk0=regionMaxA(1850,70,2190,165).ink;
    renderInfo('T0', s, 0.5, 1160);
    const timeInk160=regionMaxA(1850,70,2190,165).ink;
    renderInfo('T0', s, 0.5, 2160);
    const timeInk1160=regionMaxA(1850,70,2190,165).ink;
    o.pixels={timeInk0, timeInk160, timeInk1160};
    // 门开不触发
    INFO.runtime.reset();
    renderInfo('T0', sig(true, false), 0.5, 1000);
    o.doorOpenWake=!!INFO.runtime.wakeState(1500);
    out.t5=o;
  })();

  /* ============ 6 车速驱动光场强度 ============ */
  (function test6(){
    const o={};
    function scene(speed, t){
      const s=baseSig('T1-cruise', {speedKmh:speed, gear:'D', ready:true});
      INFO_PREVIEW.renderScene(t, {info:false, signal:s, runtimeClockMs:Math.round(t*1000)});
      return pageData();
    }
    const rows=[];
    for(const sp of [0,30,60,90,120]){
      const d=scene(sp,1.0);
      rows.push({speed:sp, luma:+meanLuma(d,600,60,1500,150).toFixed(3)});
    }
    const z1=scene(0,1.0), z2=scene(0,2.0);
    const m1=scene(60,1.0), m2=scene(60,2.0);
    const h1=scene(120,1.0), h2=scene(120,2.0);
    o.luma=rows;
    o.static0Diff=diffPixels(z1,z2,0,0,W,H);
    o.motion60Diff=diffPixels(m1,m2,0,0,W,H);
    o.motion120Diff=diffPixels(h1,h2,0,0,W,H);
    o.map={s0:INFO.runtime.speedField(0), s60:INFO.runtime.speedField(60), s120:INFO.runtime.speedField(120)};
    out.t6=o;
  })();

  /* ============ 7 设置即预演（7 开关，跨进程即时，不落盘，取消回退） ============ */
  (function test7(){
    const o={};
    const keys=['nav','cruise','lyrics','immersive','music-wing','voice','mode-tag'];
    const base=baseSig('T2');
    const prev=snap({switchesPreviewActive:true, switchesPreview:{nav:true,cruise:true,lyrics:true,immersive:true,'music-wing':false,voice:false,'mode-tag':false}});
    const on=INFO.VehState.toSignal(base, prev, {sameClockDomain:true});
    const fOn=INFO.signal.normalize(on, 0);
    const cancel=snap({switchesPreviewActive:false, switchesPreview:null});
    const off=INFO.VehState.toSignal(base, cancel, {sameClockDomain:true});
    const fOff=INFO.signal.normalize(off, 0);
    let lsWrites=0;
    const origSet=Storage.prototype.setItem;
    Storage.prototype.setItem=function(){ lsWrites++; return origSet.apply(this, arguments); };
    try {
      INFO.VehState.toSignal(base, prev, {sameClockDomain:true});
      INFO.VehState.toSignal(base, cancel, {sameClockDomain:true});
    } finally { Storage.prototype.setItem=origSet; }
    o.keys=keys;
    o.previewSwitches=on.switches;
    o.afterCancelSwitches=off.switches;
    o.previewVis={lyrics:fOn.visibility.lyrics, musicWing:fOn.visibility.musicWing, voice:fOn.visibility.voice, modeTag:fOn.visibility.modeTag, imm:fOn.immersive};
    o.cancelVis={lyrics:fOff.visibility.lyrics, musicWing:fOff.visibility.musicWing, voice:fOff.visibility.voice, modeTag:fOff.visibility.modeTag, imm:fOff.immersive};
    o.localStorageWrites=lsWrites;
    out.t7=o;
  })();

  /* ============ 8 双屏同拍（VehState v2 时间戳 + 跨进程时钟对齐） ============ */
  (function test8(){
    const o={};
    const s=snap({charging:sc(true), navStartMono:49900, chargingChangedAt:49850, wakeEpoch:49800, monoMs:50000});
    const base=baseSig('T1-nav');
    const same=INFO.VehState.toSignal(base, s, {sameClockDomain:true, nowMono:50000});
    const cal=INFO.VehState.toSignal(base, s, {rxLocalMs:1000});
    o.sameTs=same.timestamps;
    o.calTs=cal.timestamps;
    o.clockAlign={sameOffset:0, calOffset:cal.timestamps.offsetMs, calNav:cal.timestamps.navStartMono, calCharge:cal.timestamps.chargingChangedAt, calWake:cal.timestamps.wakeEpoch};
    // 远端 runtime 消费
    INFO.runtime.reset();
    const f=INFO.signal.normalize(same, 50000);
    INFO.runtime.observe(f, 50000);
    const st=INFO.runtime.syncState(50000);
    o.runtimeSync={navElapsed:st.navElapsed, chargingElapsed:st.chargingElapsed, wakeElapsed:st.wakeElapsed,
      navP100:INFO.runtime.syncProgress('nav',50000,660), navP760:INFO.runtime.syncProgress('nav',50760,660)};
    // 主屏（源域 elapsedRealtime）vs 远端（校准后本地域）逐帧对齐
    const navStartMain=49900;
    let maxDiff=0, mainStartFrame=-1, hubStartFrame=-1, mainEndFrame=-1, hubEndFrame=-1;
    // 远端在本地域 800 收到一帧（对应源 49800），先 observe 建立 syncInfo
    INFO.runtime.reset();
    const fCal=INFO.signal.normalize(cal, 800);
    INFO.runtime.observe(fCal, 800);
    for(let k=0;k<=80;k++){
      const mainClock=49800 + k*1000/60;
      const mainP=Math.max(0, Math.min(1,(mainClock-navStartMain)/660));
      const hubClock=mainClock + cal.timestamps.offsetMs; // 本地域 = 源域 + offset
      const hubP=INFO.runtime.syncProgress('nav', hubClock, 660);
      if(Math.abs(mainP-hubP)>maxDiff) maxDiff=Math.abs(mainP-hubP);
      if(mainStartFrame<0 && mainP>0) mainStartFrame=k;
      if(hubStartFrame<0 && hubP>0) hubStartFrame=k;
      if(mainEndFrame<0 && mainP>=1) mainEndFrame=k;
      if(hubEndFrame<0 && hubP>=1) hubEndFrame=k;
    }
    o.dualFrame={maxProgressDiff:maxDiff, mainStartFrame, hubStartFrame, mainEndFrame, hubEndFrame, frameDelta:(hubStartFrame-mainStartFrame)};
    // 唤醒也按共享 wakeEpoch 对齐：cal 本地 wakeEpoch=800，本地 clock 1000 → age=200 == 源 50000-49800
    INFO.runtime.reset();
    INFO.runtime.observe(fCal, 800);
    const w1=INFO.runtime.wakeState(800);
    const w2=INFO.runtime.wakeState(1000);
    o.wakeSync={at800:w1?w1.age:null, at1000:w2?w2.age:null, expectedAt1000:200};
    out.t8=o;
  })();

  /* ============ 9 快照有效性门闩：stale 清空 + T1→T0 迁移 + rest/lowSpeed/field 行为 ============ */
  (function test9(){
    const o={};
    const base=baseSig('T1-nav',{gear:'D',speedKmh:30,ready:true});
    const fresh=snap({gear:sc('P'),speedKmh:sc(0),readyInd:sc(true),doors:{fl:false},monoMs:50000,navStartMono:49900,chargingChangedAt:49850,wakeEpoch:49800});
    const fFresh=INFO.signal.normalize(INFO.VehState.toSignal(base,fresh,{sameClockDomain:true,nowMono:50000}),50000);
    INFO.runtime.reset();
    INFO.runtime.observe(fFresh,50000);
    const fFresh2=INFO.signal.normalize(INFO.VehState.toSignal(base,fresh,{sameClockDomain:true,nowMono:51000}),51000);
    INFO.runtime.observe(fFresh2,51000);
    const pre={rest:INFO.runtime.getState().linkage.rest.active,frozen:INFO.runtime.getState().linkage.lowSpeed.frozen,field:!!INFO.runtime.getFieldState(51000)};
    const stale=Object.assign({},fresh,{gear:sc('D'),speedKmh:sc(30),readyInd:sc(true)});
    const mStale=INFO.VehState.toSignal(base,stale,{sameClockDomain:true,nowMono:52000});
    const fStale=INFO.signal.normalize(mStale,52000);
    INFO.runtime.observe(fStale,52000);
    const restAtStart=INFO.runtime.restState(52000);
    const restAtEnd=INFO.runtime.restState(52200);
    const fldMid=INFO.runtime.getFieldState(52150);
    const fldEnd=INFO.runtime.getFieldState(52301);
    o.stale={
      ageMs:mStale.ageMs, timestamps:mStale.timestamps,
      cleared:{speed:mStale.speedKmh===undefined,ready:mStale.ready===undefined,doors:mStale.doors===undefined,tires:mStale.tires===undefined,hvac:mStale.hvac===undefined,vehicleLight:mStale.vehicleLight===undefined},
      frameSource:fStale.source, frameStale:fStale.stale, transition:fStale.transition,
      frameSpeed:fStale.data.speed, frameReady:fStale.data.ready, frameAlert:fStale.data.alert,
      pre, restAtStart:restAtStart?+restAtStart.dimK.toFixed(4):null, restAtEnd,
      frozenAfter:INFO.runtime.getState().linkage.lowSpeed.frozen,
      fieldMid:fldMid?{gain:+fldMid.gain.toFixed(4),fadingOut:fldMid.fadingOut}:null, fieldEnd:fldEnd
    };
    out.t9=o;
  })();

  /* ============ 10 未校准 / 未知域：时间戳全 null、ageMs 省略、本地唤醒边沿 ============ */
  (function test10(){
    const o={};
    const base=baseSig('T1-nav',{gear:'D',speedKmh:30,ready:true});
    const s=snap({navStartMono:49900,chargingChangedAt:49850,wakeEpoch:49800,monoMs:50000,gear:sc('D'),speedKmh:sc(30),readyInd:sc(true),doors:{fl:false}});
    const m0=INFO.VehState.toSignal(base,s,{});
    const mUnknown=INFO.VehState.toSignal(base,Object.assign({},s,{clockDomain:'uptime'}),{sameClockDomain:true});
    const f0=INFO.signal.normalize(m0,1000);
    INFO.runtime.reset();
    INFO.runtime.observe(f0,1000);
    const sync=INFO.runtime.syncState(1100);
    const w=INFO.runtime.wakeState(1100);
    o.unaligned={
      ts:m0.timestamps, ageKey:('ageMs' in m0), ageMs:m0.ageMs,
      unknownTs:mUnknown.timestamps,
      sync, syncP:INFO.runtime.syncProgress('nav',1100),
      wakeActive:!!w, wakeAge:w?w.age:null
    };
    out.t10=o;
  })();

  /* ============ 11 nav 退出 / charging 时间戳清 0 → elapsed null ============ */
  (function test11(){
    const o={};
    const base=baseSig('T1-nav',{gear:'D',speedKmh:30,ready:true});
    const s1=snap({navStartMono:49900,chargingChangedAt:49850,monoMs:50000});
    const m1=INFO.VehState.toSignal(base,s1,{sameClockDomain:true,nowMono:50000});
    INFO.runtime.reset();
    INFO.runtime.observe(INFO.signal.normalize(m1,50000),50000);
    const before=INFO.runtime.syncState(50000);
    const s2=snap({navStartMono:0,chargingChangedAt:0,monoMs:50100});
    const m2=INFO.VehState.toSignal(base,s2,{sameClockDomain:true,nowMono:50100});
    INFO.runtime.observe(INFO.signal.normalize(m2,50100),50100);
    const after=INFO.runtime.syncState(50100);
    o.navExit={before,after,ts:m2.timestamps,pNav:INFO.runtime.syncProgress('nav',50100),pChg:INFO.runtime.syncProgress('charging',50100)};
    out.t11=o;
  })();

  /* ============ 12 严格校验 + base 车况键清除 + 非法快照原样返回 + 错误帧无墨 ============ */
  (function test12(){
    const o={};
    const base=baseSig('T1-nav',{gear:'D',speedKmh:30,speed:30,ready:true,cabin:{weather:'小雨',range:'今日 11°–24°',aqi:42,outdoorC:18,acTemp:22,fanLevel:3,acOn:true}});
    const badSnap=snap({speedKmh:sc(-5),gear:sc('D'),driveMode:sc(1),hvac:{ever:false,stale:true,tempL:null,tempR:null,fan:null,auto:null,ac:null,ambient:null}});
    const mBad=INFO.VehState.toSignal(base,badSnap,{sameClockDomain:true});
    const fBad=INFO.signal.normalize(mBad,0);
    const over=INFO.VehState.toSignal(base,snap({speedKmh:sc(500)}),{sameClockDomain:true});
    const noDm=INFO.VehState.toSignal(base,snap({driveMode:{v:null,ts:0,stale:true,ever:false}}),{sameClockDomain:true});
    const badInputs=['not-json',{v:3},[],123,null];
    const sameRef=badInputs.map(x=>INFO.VehState.toSignal(base,x,{sameClockDomain:true})===base);
    const errFrame=INFO.signal.normalize({schema:'InfoSignalV1-bad',visible:true},0);
    o.sanitize={
      speedCleared:mBad.speedKmh===undefined, speedKeyCleared:mBad.speed===undefined, frameSpeed:fBad.data.speed,
      overSpeed:over.speedKmh===undefined,
      cabin:{weather:mBad.cabin&&mBad.cabin.weather,acTemp:mBad.cabin&&mBad.cabin.acTemp,fanLevel:mBad.cabin&&mBad.cabin.fanLevel,acOn:mBad.cabin&&mBad.cabin.acOn},
      hvac:mBad.hvac, mode:mBad.mode, modeNoDm:noDm.mode,
      invalidIdentity:sameRef,
      err:{valid:errFrame.valid,source:errFrame.source,vis:Object.keys(errFrame.visibility).filter(k=>errFrame.visibility[k]),alphaMax:Math.max(...Object.values(errFrame.alpha))}
    };
    out.t12=o;
  })();

  /* ============ 13 低速解冻相位连续 + 缺 speed 保持冻结 / pending 清除 ============ */
  (function test13(){
    const o={};
    const low=baseSig('T1-cruise',{speedKmh:2,gear:'D',ready:true});
    const noSpeed=baseSig('T1-cruise',{gear:'D',ready:true}); delete noSpeed.speedKmh;
    INFO.runtime.reset();
    renderInfo('T1-cruise',low,0,0); renderInfo('T1-cruise',low,0.5,500); renderInfo('T1-cruise',low,1.0,1000);
    const frozen1=INFO.runtime.getState().linkage.lowSpeed.frozen;
    renderInfo('T1-cruise',noSpeed,1.05,1050);
    const frozenMissing=INFO.runtime.getState().linkage.lowSpeed.frozen;
    INFO.runtime.reset();
    renderInfo('T1-cruise',low,0,0);
    renderInfo('T1-cruise',noSpeed,0.5,500);
    const pendingCleared=INFO.runtime.getState().linkage.lowSpeed.lowSince===null;
    renderInfo('T1-cruise',low,0.6,600);
    renderInfo('T1-cruise',low,1.0,1000);
    const notFrozenAt1s=!INFO.runtime.getState().linkage.lowSpeed.frozen;
    INFO.runtime.reset();
    renderInfo('T1-cruise',low,0,0); renderInfo('T1-cruise',low,0.5,500); renderInfo('T1-cruise',low,1.0,1000);
    const beforeLane=INFO.runtime.laneTime(1.2,1200);
    const beforeBg=INFO.runtime.backgroundTime(1.2,1200);
    const resume=baseSig('T1-cruise',{speedKmh:9,gear:'D',ready:true});
    renderInfo('T1-cruise',resume,1.2,1200);
    const afterLane=INFO.runtime.laneTime(1.2,1200);
    const afterBg=INFO.runtime.backgroundTime(1.2,1200);
    renderInfo('T1-cruise',resume,1.3,1300);
    const nextLane=INFO.runtime.laneTime(1.3,1300);
    o.lowSpeed={frozen1,frozenMissing,pendingCleared,notFrozenAt1s,beforeLane,afterLane,beforeBg,afterBg,nextLane,frozenAfter:INFO.runtime.getState().linkage.lowSpeed.frozen,accum:INFO.runtime.getState().linkage.lowSpeed.freezeAccumMs};
    out.t13=o;
  })();

  /* ============ 14 光场长时 0–120s 有界 + 300ms 增益包络 + 缺 speed 回落 ============ */
  (function test14(){
    const o={};
    const s60=baseSig('T1-cruise',{speedKmh:60,gear:'D',ready:true});
    const luma=[]; const ts=[0,20,40,60,80,100,120];
    for(const t of ts){
      INFO_PREVIEW.renderScene(t,{info:false,signal:s60,runtimeClockMs:Math.round(t*1000)});
      const d=pageData();
      luma.push({t,luma:+meanLuma(d,600,60,1500,150).toFixed(3)});
    }
    const ls=luma.map(x=>x.luma);
    const spread=Math.max(...ls)-Math.min(...ls);
    const obs=(sig,clock)=>{ const f=INFO.signal.normalize(sig,clock); INFO.runtime.observe(f,clock); return INFO.runtime.getFieldState(clock); };
    INFO.runtime.reset();
    const g0=obs(s60,0), g150=obs(s60,150), g300=obs(s60,300);
    const noSp=baseSig('T1-cruise',{gear:'D',ready:true}); delete noSp.speedKmh;
    obs(noSp,300);
    const fbMid=INFO.runtime.getFieldState(450);
    const fbNear=INFO.runtime.getFieldState(599);
    const fbEnd=INFO.runtime.getFieldState(601);
    o.field={
      luma, spread:+spread.toFixed(3),
      staticHalf:INFO.runtime.speedField(0.5), staticAbove:INFO.runtime.speedField(0.51),
      envelope:{g0:g0?+g0.gain.toFixed(4):null,g150:g150?+g150.gain.toFixed(4):null,g300:g300?+g300.gain.toFixed(4):null},
      fallback:{mid:fbMid?{gain:+fbMid.gain.toFixed(4),fadingOut:fbMid.fadingOut}:null,near:fbNear?+fbNear.gain.toFixed(4):null,end:fbEnd}
    };
    out.t14=o;
  })();

  /* ============ 15 开关预演淡变 140ms 逐帧 Δα（含取消回退 + 不变量） ============ */
  (function test15(){
    const o={};
    const base=baseSig('T2');
    const offSnap=snap({gear:sc('D'),speedKmh:sc(30),readyInd:sc(true),doors:{fl:false},switchesPreviewActive:false,switchesPreview:null});
    const onSnap=snap({gear:sc('D'),speedKmh:sc(30),readyInd:sc(true),doors:{fl:false},switchesPreviewActive:true,switchesPreview:{nav:true,cruise:true,lyrics:false,immersive:true,'music-wing':false,voice:false,'mode-tag':false}});
    const mOff=INFO.VehState.toSignal(base,offSnap,{sameClockDomain:true});
    const mOn=INFO.VehState.toSignal(base,onSnap,{sameClockDomain:true});
    const fOn=INFO.signal.normalize(mOn,0);
    INFO.runtime.reset();
    const d0=renderInfo('T2',mOff,0.5,1000);
    const aBase=meanAlpha(d0,1650,100,2400,200);
    const frames=[];
    for(let k=0;k<=10;k++){
      const clock=1000+k*1000/60;
      const d=renderInfo('T2',mOn,0.5,clock);
      const a=meanAlpha(d,1650,100,2400,200);
      const sf=INFO.runtime.switchFade('lyrics',clock);
      frames.push({k,ratio:+(a/Math.max(1e-6,aBase)).toFixed(4),sf:sf==null?null:+sf.toFixed(4)});
    }
    let maxDelta=0; for(let i=1;i<frames.length;i++) maxDelta=Math.max(maxDelta,Math.abs(frames[i].ratio-frames[i-1].ratio));
    INFO.runtime.reset();
    const don=renderInfo('T2',mOn,0.5,1000);
    const aOn=meanAlpha(don,1650,100,2400,200);
    const back=[];
    for(let k=0;k<=10;k++){
      const clock=1000+k*1000/60;
      const d=renderInfo('T2',mOff,0.5,clock);
      const a=meanAlpha(d,1650,100,2400,200);
      back.push(+(a/Math.max(1e-6,aBase)).toFixed(4));
    }
    let maxBackDelta=0; for(let i=1;i<back.length;i++) maxBackDelta=Math.max(maxBackDelta,Math.abs(back[i]-back[i-1]));
    o.switchFade={
      previewActive:fOn.data.switchesPreviewActive, lyricsFalseImm:INFO.signal.normalize(mOn,0).data.switches.immersive===false,
      frames, maxDelta:+maxDelta.toFixed(4), back, maxBackDelta:+maxBackDelta.toFixed(4)
    };
    out.t15=o;
  })();

  /* ============ 16 告示牌→静息不跳亮 + R+ready=false 不静息 + R/告示牌避让 ============ */
  (function test16(){
    const o={};
    const merged=(over,extra)=>INFO.VehState.toSignal(baseSig('T1-nav',Object.assign({gear:'D',speedKmh:30,ready:true},extra||{})),snap(over),{sameClockDomain:true});
    const alertOnly=merged({gear:sc('D'),speedKmh:sc(30),tiresKPa:{rl:190}});
    const restAlert=merged({gear:sc('P'),speedKmh:sc(0),tiresKPa:{rl:190}});
    const restOnly=merged({gear:sc('P'),speedKmh:sc(0)});
    const baseNo=merged({gear:sc('D'),speedKmh:sc(30)});
    INFO.runtime.reset();
    const dBase=renderInfo('T1-nav',baseNo,0.5,1000);
    const aBase=meanAlpha(dBase,1230,80,1654,236);
    INFO.runtime.reset();
    renderInfo('T1-nav',alertOnly,0.5,1000);
    renderInfo('T1-nav',alertOnly,0.5,1600);
    const dAlert=renderInfo('T1-nav',alertOnly,0.5,1600);
    const aAlert=meanAlpha(dAlert,1230,80,1654,236);
    renderInfo('T1-nav',restAlert,0.5,1700);
    const restEntry=INFO.runtime.restState(1700);
    const dRestAlert=renderInfo('T1-nav',restAlert,0.5,1700);
    const aRestAlert=meanAlpha(dRestAlert,1230,80,1654,236);
    renderInfo('T1-nav',restOnly,0.5,5200);
    const dRestOnly=renderInfo('T1-nav',restOnly,0.5,5200);
    const aRestOnly=meanAlpha(dRestOnly,1230,80,1654,236);
    // R + ready=false 不静息
    INFO.runtime.reset();
    const rFalse=baseSig('R',{gear:'R',speedKmh:0,ready:false});
    renderInfo('R',rFalse,0.5,1000); renderInfo('R',rFalse,0.5,1200);
    const restR=INFO.runtime.restState(1200);
    // R + 告示牌：R/hint 与告示牌 140ms 同步交叉淡变，不再硬置 0
    INFO.runtime.reset();
    const rAlert=merged({gear:sc('R'),speedKmh:sc(0),readyInd:sc(false),tiresKPa:{rl:190}});
    const rSeq=[];
    for(let k=0;k<=9;k++){
      const clock=1000+k*1000/60;
      renderInfo('R',rAlert,0.5,clock);
      const c=regionMaxA(1800,60,2232,170);
      const al=INFO.runtime.alertState(clock);
      rSeq.push({k,env:al?+al.env.toFixed(3):null,ink:c.ink,max:c.max});
    }
    let rMaxStep=0;
    for(let i=1;i<rSeq.length;i++) rMaxStep=Math.max(rMaxStep,Math.abs(rSeq[i].ink-rSeq[i-1].ink)/Math.max(1,rSeq[0].ink));
    o.alertRest={
      ratios:{alert:+(aAlert/aBase).toFixed(3),restAlert:+(aRestAlert/aBase).toFixed(3),restOnly:+(aRestOnly/aBase).toFixed(3)},
      restEntry:restEntry?+restEntry.dimK.toFixed(4):null,
      entryVsAlert:+(aRestAlert/Math.max(1e-6,aAlert)).toFixed(3),
      endVsEntry:+(aRestOnly/Math.max(1e-6,aRestAlert)).toFixed(3),
      rReadyFalseRest:restR, rReadyFalseActive:INFO.runtime.getState().linkage.rest.active,
      rAlertSeq:rSeq, rAlertMaxStep:+rMaxStep.toFixed(3)
    };
    out.t16=o;
  })();

  /* ============ 17 唤醒取消 200ms 线性回 1 不跳变 + 共享 epoch 首帧接续 ============ */
  (function test17(){
    const o={};
    INFO.runtime.reset();
    const s=baseSig('T0',{gear:'D',speedKmh:30,ready:true,door:{row1Left:false}});
    renderInfo('T0',s,0.5,1000);
    renderInfo('T0',s,0.5,1300);
    const before=INFO.runtime.wakeState(1300);
    const sCancel=baseSig('T0',{gear:'D',speedKmh:30,ready:false,door:{row1Left:false}});
    renderInfo('T0',sCancel,0.5,1300);
    const start=INFO.runtime.wakeState(1300);
    let prevA=start?start.alpha:null, maxDelta=0;
    for(let k=1;k<=13;k++){
      const clock=1300+k*1000/60;
      renderInfo('T0',sCancel,0.5,clock);
      const w=INFO.runtime.wakeState(clock);
      const a=w?w.alpha:{wing:1,mode:1,time:1};
      if(prevA){ for(const key of ['wing','mode','time']) maxDelta=Math.max(maxDelta,Math.abs(a[key]-prevA[key])); }
      prevA=a;
    }
    const afterCancel=INFO.runtime.wakeState(1300+201);
    // 共享 epoch 首帧即中段，不重播
    INFO.runtime.reset();
    const sSh=baseSig('T0',{gear:'D',speedKmh:30,ready:true,door:{row1Left:false}});
    const shSnap=snap({wakeEpoch:49500,monoMs:50000,gear:sc('D'),speedKmh:sc(30),readyInd:sc(true),doors:{fl:false}});
    const mSh=INFO.VehState.toSignal(sSh,shSnap,{sameClockDomain:true,nowMono:50000});
    INFO.runtime.observe(INFO.signal.normalize(mSh,50000),50000);
    const wSh=INFO.runtime.wakeState(50000);
    const epoch1=INFO.runtime.getState().linkage.wake.epoch;
    INFO.runtime.observe(INFO.signal.normalize(mSh,50016),50016);
    const epochSame=INFO.runtime.getState().linkage.wake.epoch;
    o.wake={
      before:before&&before.alpha,
      start:start&&{phase:start.phase,alpha:start.alpha},
      maxDelta:+maxDelta.toFixed(4),
      afterPhase:afterCancel?afterCancel.phase:null,
      shared:wSh?{phase:wSh.phase,age:wSh.age,alpha:{wing:+wSh.alpha.wing.toFixed(4),mode:+wSh.alpha.mode.toFixed(4),time:+wSh.alpha.time.toFixed(4)}}:null,
      epoch1,epochSame
    };
    out.t17=o;
  })();

  /* ============ 18 link!=ok switches 生效 / 缺 link / warn bool+对象 / 隐藏错误帧不推进 ============ */
  (function test18(){
    const o={};
    const base=baseSig('T1-nav',{gear:'D',speedKmh:30,ready:true});
    const deg=snap({link:'degraded',gear:sc('P'),speedKmh:sc(0),doors:{fl:true},tiresKPa:{rl:190},switchesPreviewActive:true,switchesPreview:{nav:true,cruise:true,lyrics:false,immersive:true,'music-wing':false,voice:true,'mode-tag':true}});
    const mDeg=INFO.VehState.toSignal(base,deg,{sameClockDomain:true});
    const fDeg=INFO.signal.normalize(mDeg,0);
    const noLink=Object.assign({},snap({gear:sc('P'),speedKmh:sc(0)})); delete noLink.link;
    const mNoLink=INFO.VehState.toSignal(base,noLink,{sameClockDomain:true});
    const warnBool=INFO.VehState.toSignal(base,snap({gear:sc('D'),tiresKPa:{warn:true}}),{sameClockDomain:true});
    const fWarnBool=INFO.signal.normalize(warnBool,0);
    const warnObj=INFO.VehState.toSignal(base,snap({gear:sc('D'),tiresKPa:{warn:{rr:true}}}),{sameClockDomain:true});
    const fWarnObj=INFO.signal.normalize(warnObj,0);
    // 隐藏/错误帧不推进联动
    INFO.runtime.reset();
    const s60=baseSig('T1-cruise',{speedKmh:60,gear:'D',ready:true});
    INFO.runtime.observe(INFO.signal.normalize(s60,1000),1000);
    const ft0=INFO.runtime.getState().linkage.field&&INFO.runtime.getState().linkage.field.fieldTime;
    const hidden=baseSig('T1-cruise',{speedKmh:60,gear:'D',ready:true,visible:false});
    INFO.runtime.observe(INFO.signal.normalize(hidden,2000),2000);
    const ftHidden=INFO.runtime.getState().linkage.field&&INFO.runtime.getState().linkage.field.fieldTime;
    INFO.runtime.observe(INFO.signal.normalize({schema:'bad'},3000),3000);
    const ftErr=INFO.runtime.getState().linkage.field&&INFO.runtime.getState().linkage.field.fieldTime;
    o.link={degCleared:{gear:mDeg.gear===undefined,speed:mDeg.speedKmh===undefined,doors:mDeg.doors===undefined,tires:mDeg.tires===undefined,hvac:mDeg.hvac===undefined,alert:fDeg.data.alert},
      switches:mDeg.switches,previewActive:mDeg.switchesPreviewActive,lyricsFalseImm:mDeg.switches.immersive===false,
      noLinkCleared:mNoLink.gear===undefined&&mNoLink.speedKmh===undefined,
      warnBool:fWarnBool.data.alert&&fWarnBool.data.alert.key, warnObj:fWarnObj.data.alert&&{key:fWarnObj.data.alert.key,sourceKey:fWarnObj.data.alert.sourceKey},
      hiddenNoAdvance:{ft0,ftHidden,ftErr,ok:ft0===ftHidden&&ftHidden===ftErr}};
    out.t18=o;
  })();

  /* ============ 19 B 级：日间皮 7 条 / L1·L2 叠加 / R+告示牌 / 性能叠加（只报不拦） ============ */
  (function test19(){
    const o={};
    const saved={form:INFO_PREVIEW.state.form,skin:INFO_PREVIEW.state.skin,transition:INFO_PREVIEW.state.transition};
    /* 日间皮 7 条：同一运行时态在 day 皮渲染（结果按 state 值记录） */
    INFO_PREVIEW.state.skin='day'; INFO_PREVIEW.state.form='T1-nav'; INFO_PREVIEW.state.transition=null;
    const day=[];
    const scenarios=[
      ['1 余风', baseSig('T0',{gear:'P',speedKmh:0,ready:true,door:{row1Left:true},hvac:{fanKnown:false,fanLevel:null,acOn:null},cabin:{weather:'小雨'}}), [580]],
      ['2 静息', baseSig('T1-nav',{gear:'P',speedKmh:0,ready:true}), [1300,1600]],
      ['3 低速', baseSig('T1-cruise',{gear:'D',speedKmh:2,ready:true}), [0,600,1100]],
      ['4 告示牌', (function(){const s=baseSig('T1-cruise',{gear:'D',speedKmh:30,ready:true});return INFO.VehState.toSignal(s,snap({gear:sc('D'),speedKmh:sc(30),tiresKPa:{rl:190}}),{sameClockDomain:true});})(), [1000,1600]],
      ['5 唤醒', baseSig('T0',{gear:'D',speedKmh:30,ready:true,door:{row1Left:false}}), [1000,1300]],
      ['6 光场', baseSig('T1-cruise',{gear:'D',speedKmh:60,ready:true}), [1000,1300]],
      ['7 预演', (function(){const s=baseSig('T2');return INFO.VehState.toSignal(s,snap({gear:sc('D'),speedKmh:sc(30),readyInd:sc(true),switchesPreviewActive:true,switchesPreview:{nav:true,cruise:true,lyrics:false,immersive:true,'music-wing':false,voice:true,'mode-tag':true}}),{sameClockDomain:true});})(), [1000,1160]]
    ];
    for(const [name,sig,clocks] of scenarios){
      INFO.runtime.reset();
      let f=null;
      for(const clock of clocks) f=INFO_PREVIEW.renderScene(clock/1000,{info:true,signal:sig,runtimeClockMs:clock});
      const st=INFO.runtime.getState().linkage;
      const last=clocks[clocks.length-1];
      day.push({name,valid:!!(f&&f.valid),form:f?f.form:null,rest:st.rest.active,lowFrozen:st.lowSpeed.frozen,wake:st.wake.phase,
        field:st.field?+st.field.gain.toFixed(3):null,alert:!!INFO.runtime.alertState(last),preview:!!(f&&f.data&&f.data.switchesPreviewActive)});
    }
    INFO_PREVIEW.state.skin=saved.skin;
    o.day={items:day};
    /* L1/L2 叠加：持续超预算 → L1 冻背景，继续 → L2 冻循环 */
    INFO.runtime.reset();
    let l1=false,l2=false;
    for(let t=0;t<=4600;t+=100){
      INFO.runtime.recordFrame({tMs:t,applyToDrawMs:22,sceneT:t/1000});
      const lv=INFO.runtime.getPerfState().level;
      if(lv>=1) l1=true; if(lv>=2) l2=true;
    }
    const ps=INFO.runtime.getPerfState();
    const bgT=INFO.runtime.backgroundTime(5,5000);
    const loopT=INFO.runtime.loopTime(5);
    o.overlay={l1,l2,level:ps.level,bgFrozen:INFO.runtime.frozenBackground(),loopsFrozen:INFO.runtime.frozenLoops(),bgT,loopT,bgFreezeT:ps.bgFreezeT,loopFreezeT:ps.loopFreezeT};
    INFO.runtime.reset();
    /* R + 告示牌（B 级样片口径） */
    const rAlert=INFO.VehState.toSignal(baseSig('R',{gear:'R',speedKmh:0,ready:false}),snap({gear:sc('R'),speedKmh:sc(0),readyInd:sc(false),tiresKPa:{rl:190}}),{sameClockDomain:true});
    INFO.runtime.reset();
    renderInfo('R',rAlert,0.5,1000);
    const alertAtStart=regionMaxA(1800,60,2232,170);
    renderInfo('R',rAlert,0.5,1100);
    const alertVisible=regionMaxA(1800,60,2232,170);
    o.rAlert={atStart:alertAtStart,visible:alertVisible};
    /* 性能叠加：20 帧全画布信息层+联动渲染耗时（信息性） */
    INFO.runtime.reset();
    const perfSig=baseSig('T1-cruise',{gear:'D',speedKmh:60,ready:true});
    const t0=performance.now();
    for(let k=0;k<20;k++) renderInfo('T1-cruise',perfSig,0.5+k*0.016,1000+k*1000/60);
    const avgMs=(performance.now()-t0)/20;
    o.perf={avgMs:+avgMs.toFixed(2),frames:20};
    INFO.runtime.reset();
    INFO_PREVIEW.state.form=saved.form; INFO_PREVIEW.state.skin=saved.skin; INFO_PREVIEW.state.transition=saved.transition;
    out.t19=o;
  })();

  /* ============ 20 形态切换本地迁移 / 告示牌 R 交叉淡变 / stale 不回闪 ============ */
  (function test20(){
    const o={};
    const state=INFO_PREVIEW.state;
    function clean(){
      INFO.runtime.reset();
      state.sigPrevForm=null; state.sigPrevFrame=null; state.sigPrevClock=null; state.pendingTr=null; state.lastTr=null;
      state.transition=null; state.autoTrKey=null; state.autoTrStart=null; state.autoTrSrc=null;
    }
    function run(sig,clock,t){ return INFO_PREVIEW.renderScene(t!=null?t:0.5,{info:true,signal:sig,runtimeClockMs:clock,clockMs:clock}); }
    // T2 开 immersive → IMM（本地 motion 迁移 + ambient 140ms 淡入）
    clean();
    const t2src=baseSig('T2');
    const t2imm=baseSig('T2'); t2imm.switches.immersive=true;
    run(t2src,1000); const d0=pageData();
    run(t2imm,1016.667); const d1=pageData();
    const immTr=state.lastTr;
    const amb0=INFO.runtime.switchFade('ambient',1016.667);
    const ambMid=INFO.runtime.switchFade('ambient',1086.667);
    const ambEnd=INFO.runtime.switchFade('ambient',1160);
    const immDiff=diffPixels(d0,d1,0,0,W,H);
    // T1-nav 关 nav → T0
    clean();
    const navSrc=baseSig('T1-nav');
    const navOff=baseSig('T1-nav'); navOff.switches.nav=false;
    run(navSrc,1000); const nd0=pageData();
    run(navOff,1016.667); const nd1=pageData();
    const navTr=state.lastTr;
    const navDiff=diffPixels(nd0,nd1,0,0,W,H);
    run(navOff,1700); const navTrDone=state.lastTr;
    // T1-cruise 关 cruise → T1-nav（既有 200ms pair）
    clean();
    const crSrc=baseSig('T1-cruise');
    const crOff=baseSig('T1-cruise'); crOff.switches.cruise=false;
    run(crSrc,1000);
    run(crOff,1016.667);
    const crTr=state.lastTr;
    run(crOff,1300); const crTrAfter=state.lastTr;
    // 未校准 T0 → T1-nav（本地 660ms）
    clean();
    run(baseSig('T0'),1000);
    run(baseSig('T1-nav'),1016.667);
    const uncTr=state.lastTr;
    run(baseSig('T1-nav'),1700); const uncTrDone=state.lastTr;
    // chargingChangedAt=0 时 T1-nav → CHG（本地 600ms）
    clean();
    const chgSrc=baseSig('T1-nav');
    const chgTgt=baseSig('T1-nav'); chgTgt.charging=true;
    run(chgSrc,1000); const cd0=pageData();
    run(chgTgt,1016.667); const cd1=pageData();
    const chgTr=state.lastTr;
    const chgDiff=diffPixels(cd0,cd1,0,0,W,H);
    run(chgTgt,1700); const chgTrDone=state.lastTr;
    // 稳定 T0 进 stale：跳过 T1→T0，不闪回 T1
    clean();
    run(baseSig('T0'),1000); const sd0=pageData();
    const staleSnap=snap({gear:sc('P'),speedKmh:sc(0),readyInd:sc(true),doors:{fl:true},monoMs:50000});
    const staleMerged=INFO.VehState.toSignal(baseSig('T0'),staleSnap,{sameClockDomain:true,nowMono:52000});
    run(staleMerged,52000); const sd1=pageData();
    const staleTr=state.lastTr;
    const staleDiff=diffPixels(sd0,sd1,0,0,W,H);
    const staleCabinDiff=diffPixels(sd0,sd1,3080,40,3920,244);
    const staleOutsideCabin=staleDiff-staleCabinDiff;
    // HUD PREVIEW 出现/移除
    clean();
    const prevSnap=window.__vehSamples.preview.snap;
    const persSnap=Object.assign({},prevSnap,{switchesPreviewActive:false,switchesPreview:null});
    window.__veh(prevSnap,{t:0.5,runtimeClockMs:1000});
    const hudPreview=document.getElementById('hud').textContent;
    window.__veh(persSnap,{t:0.5,runtimeClockMs:1000});
    const hudAfter=document.getElementById('hud').textContent;
    o.transitions={
      immTr,immDiff,amb:{amb0,ambMid,ambEnd},
      navTr,navDiff,navTrDone,
      crTr,crTrAfter,
      uncTr,uncTrDone,
      chgTr,chgDiff,chgTrDone,
      staleTr,staleDiff,staleCabinDiff,staleOutsideCabin,
      hudPreview,hudAfter
    };
    out.t20=o;
  })();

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
      'typeof window.__init === "function" && typeof INFO !== "undefined" && !!INFO.runtime && !!INFO.VehState');
    /* P0-1：不显式调 __init，验证页面自动初始化完成、画布有墨、HUD 已更新、样例按钮可用 */
    let autoInfo = null;
    for (let i = 0; i < 300; i++) {
      if (await cdp.evalJs('!!(window.INFO_PREVIEW && INFO_PREVIEW.state && INFO_PREVIEW.state.ready)')) break;
      await new Promise(r => setTimeout(r, 100));
    }
    autoInfo = await cdp.evalJs(`(function(){
      const cv=document.getElementById('cv'); const ctx=cv.getContext('2d');
      const d=ctx.getImageData(0,0,4032,284).data; let maxA=0, ink=0;
      for(let i=3;i<d.length;i+=4){ if(d[i]>maxA)maxA=d[i]; if(d[i]>3)ink++; }
      const hud=document.getElementById('hud').textContent;
      const btns=Array.from(document.querySelectorAll('#linkage-demo button'));
      return {ready:!!(window.INFO_PREVIEW && INFO_PREVIEW.state && INFO_PREVIEW.state.ready),maxA,ink,hud,btnCount:btns.length,disabled:btns.filter(b=>b.disabled).length};
    })()`);
    await cdp.evalJs('window.__init()', true);
    const R = await cdp.evalJs(PAGE_TESTS);

    const A = [], B = [];
    A.push(record('0-A1 页面自动初始化与样例按钮：直接打开即 ready、画布有墨、HUD 非初始化文案、8 按钮可用',
      autoInfo.ready === true && autoInfo.maxA > 0 && autoInfo.ink > 0 && autoInfo.hud.indexOf('初始化') < 0 &&
      autoInfo.btnCount === 8 && autoInfo.disabled === 0,
      JSON.stringify(autoInfo), 'ready=true；maxA/ink>0；HUD 已更新；8 按钮 disabled=0'));
    /* 1 */
    const t1 = R.t1, tl = t1.timeline;
    const byT = t => tl.find(x => Math.abs(x.t - t) < 1e-6);
    const seq = [0.44, 0.58, 0.72, 0.86, 1.00].map(t => byT(t).lit);
    A.push(record('1-A1 实车余风散场：入触发 140ms 从当前档位升到 5 档，随后 5→4→3→2→1 逐档回落',
      byT(0.30).lit === 3 && seq.join(',') === '5,4,3,2,1' && byT(0.30).active && byT(0.30).startLevel === 5 &&
      t1.enterStep.maxDeltaAlpha <= 0.12,
      `lit序列(0.30触发帧=${byT(0.30).lit}, 0.44/0.58/0.72/0.86/1.00)=${seq.join('/')}, enterMaxΔα=${t1.enterStep.maxDeltaAlpha}`,
      '触发帧保持当前 3 档（Δα≤0.12）→ 140ms 升到 5 档 → 5→4→3→2→1'));
    A.push(record('1-A2 随后整簇 240ms 线性淡出至 0（1.00→1.24）',
      Math.abs(byT(1.00).cluster - 1) < 1e-4 && byT(1.10).cluster > 0 && byT(1.10).cluster < 1 && byT(1.24).cluster === 0 && byT(1.30).cluster === 0,
      `cluster(1.00)=${byT(1.00).cluster}, (1.10)=${byT(1.10).cluster}, (1.24)=${byT(1.24).cluster}, (1.30)=${byT(1.30).cluster}`,
      '1.00=1 → 1.10 中间值 → 1.24=0 → 1.30=0'));
    A.push(record('1-A3 VehState v2 适配实车字段：gear=P / doors.fl=true / hvac 缺失 → 触发',
      t1.vehState.gear === 'P' && t1.vehState.doorOpen === true && t1.vehState.fanKnown === false && t1.vehState.acOn === null && t1.vehState.trigger,
      JSON.stringify(t1.vehState), 'gear=P doorOpen=true fanKnown=false acOn=null active=true'));
    A.push(record('1-A4 复位交叉淡出：关门后保留 barMix/cluster 快照，180ms 淡回 idle 档位（逐帧 Δα≤0.12）',
      t1.resetStep.maxDeltaAlpha <= 0.12 && t1.resetStep.samples.some(x => x.resetting) && t1.resetStep.samples[0].b4 > t1.resetStep.samples[14].b4,
      JSON.stringify({ maxDeltaAlpha: t1.resetStep.maxDeltaAlpha, first: t1.resetStep.samples[0], mid: t1.resetStep.samples[6], last: t1.resetStep.samples[14] }),
      '复位逐帧 Δα≤0.12；resetting 期间 bar4 平滑回落'));
    B.push({ name: '1-B 时间线', value: tl });

    /* 2 */
    const t2 = R.t2;
    A.push(record('2-A1 驻车/等灯静息：P+0 速 → 副体压到 0.28 保留（不撤场）',
      t2.parkZero.active && Math.abs(t2.parkZero.laneRatio - 0.28) < 0.06 && t2.parkZero.laneInkRest > 0,
      JSON.stringify(t2.parkZero), 'dimK≈0.28；lane ratio≈0.28；laneInkRest>0'));
    A.push(record('2-A2 主角时间不受静息影响（T0 时间区 Δ0）',
      t2.timeUnaffectedDiff === 0, `timeDiff=${t2.timeUnaffectedDiff}`, '0 px'));
    A.push(record('2-A3 READY=false 同样进入静息（副体 0.28）',
      t2.readyFalse.rest && Math.abs(t2.readyFalse.laneRatio - 0.28) < 0.06,
      JSON.stringify(t2.readyFalse), 'rest=true, laneRatio≈0.28'));
    B.push({ name: '2-B 静息实测', value: t2 });

    /* 3 */
    const t3 = R.t3.lowSpeed;
    A.push(record('3-A1 低速降噪：speed<3 持续 1s → 冻结车道动效（同 t 车道区 Δ0）',
      t3.frozenAt1s && t3.frozenLaneDiff === 0 && t3.fastLaneDiff > 0,
      JSON.stringify(t3), 'frozen=true；frozenLaneDiff=0；fastLaneDiff>0'));
    A.push(record('3-A2 speed>8 恢复；3–8 滞回保持冻结；光场同时冻结',
      t3.stillFrozen && !t3.resumed && t3.hysteresis && t3.fieldFrozen,
      JSON.stringify({ stillFrozen: t3.stillFrozen, resumed: t3.resumed, hysteresis: t3.hysteresis, fieldFrozen: t3.fieldFrozen }),
      '>8 resume；5 仍冻结；背景光场冻结'));
    B.push({ name: '3-B 低速实测', value: R.t3 });

    /* 4 */
    const t4 = R.t4;
    A.push(record('4-A1 告示牌接 VehState：胎压 > 车门/尾门 > 低电量 优先级',
      t4.tire && t4.tire.key === 'tire' && t4.tire.detail.includes('左后') &&
      t4.door && t4.door.key === 'door' && t4.door.detail.includes('主驾门') &&
      t4.trunk && t4.trunk.key === 'door' && t4.trunk.detail.includes('尾门') &&
      t4.soc && t4.soc.key === 'soc' && t4.none === null && t4.priority.key === 'tire' && t4.staleTire === null,
      JSON.stringify(t4), '胎压优先/门/尾门/SOC/无/stale 忽略'));
    B.push({ name: '4-B 告示牌案例', value: t4 });

    /* 5 */
    const t5 = R.t5;
    const a = t5.alpha;
    A.push(record('5-A1 上电唤醒：先 160ms 当前 α 1→0 预淡，再右翼→模式标→时间依次点亮；门开不触发',
      Math.abs(a.w0.wing - 1) < 1e-6 && Math.abs(a.w0.mode - 1) < 1e-6 && Math.abs(a.w0.time - 1) < 1e-6 &&
      Math.abs(a.w80.wing - 0.5) < 1e-6 && Math.abs(a.w80.time - 0.5) < 1e-6 &&
      a.w160.wing === 0 && a.w160.mode === 0 && a.w160.time === 0 &&
      a.w440.wing === 1 && a.w440.mode === 0 && a.w440.time === 0 &&
      Math.abs(a.w940.mode - 1) < 1e-6 && a.w940.time > 0.2 && a.w940.time < 0.23 &&
      a.w1160.wing === 1 && a.w1160.mode === 1 && a.w1160.time === 1 &&
      t5.pixels.timeInk0 > 0 && t5.pixels.timeInk160 === 0 && t5.pixels.timeInk1160 > 0 && t5.doorOpenWake === false,
      JSON.stringify(t5), 'age0 全1 → 80ms 0.5 → 160ms 0 → 440ms 右翼 → 940ms 模式+时间渐亮 → 1160ms 全亮；time 墨 6500→0→恢复'));
    B.push({ name: '5-B 唤醒采样', value: t5 });

    /* 6 */
    const t6 = R.t6;
    const l = t6.luma.map(x => x.luma);
    const mono = l.every((v, i) => i === 0 || v > l[i - 1]);
    A.push(record('6-A1 车速 0–120 连续映射光场强度（亮度单调递增），0 速静止',
      mono && Math.abs(t6.map.s60.k - 0.5) < 1e-9 && t6.map.s0.static && t6.map.s120.k === 1 &&
      t6.static0Diff === 0 && t6.motion60Diff > 0,
      JSON.stringify(t6), 'luma 单调；k(60)=0.5；speed=0 静止；speed=60 有动效'));
    B.push({ name: '6-B 车速光场', value: t6 });

    /* 7 */
    const t7 = R.t7;
    A.push(record('7-A1 设置即预演：7 开关即时生效、取消回退、不落盘',
      t7.previewSwitches['music-wing'] === false && t7.previewSwitches['mode-tag'] === false &&
      t7.previewVis.musicWing === false && t7.previewVis.modeTag === false && t7.previewVis.voice === false && t7.previewVis.lyrics === true && t7.previewVis.imm === true &&
      t7.afterCancelSwitches.lyrics === true && t7.afterCancelSwitches.immersive === false && t7.afterCancelSwitches['music-wing'] === true &&
      t7.cancelVis.lyrics === true && t7.cancelVis.musicWing === true && t7.cancelVis.modeTag === true && t7.cancelVis.imm === false &&
      t7.localStorageWrites === 0,
      JSON.stringify(t7), '预演生效；取消回默认；localStorage 写 0 次'));
    B.push({ name: '7-B 预演实测', value: t7 });

    /* 8 */
    const t8 = R.t8;
    A.push(record('8-A1 VehState v2 共享时间戳 + 跨进程时钟对齐（same-domain 与 rx 校准一致）',
      t8.sameTs.navStartMono === 49900 && t8.sameTs.chargingChangedAt === 49850 && t8.sameTs.wakeEpoch === 49800 &&
      t8.calTs.navStartMono === 900 && t8.calTs.chargingChangedAt === 850 && t8.calTs.wakeEpoch === 800 &&
      t8.calTs.offsetMs === -49000 &&
      t8.runtimeSync.navElapsed === 100 && t8.runtimeSync.chargingElapsed === 150 && t8.runtimeSync.wakeElapsed === 200,
      JSON.stringify(t8), '字段一致；偏移 -49000；elapsed 100/150/200'));
    A.push(record('8-A2 双屏同拍：主屏与远端逐帧进度一致、起始/完成帧差 0',
      t8.dualFrame.maxProgressDiff < 1e-9 && t8.dualFrame.frameDelta === 0 && t8.dualFrame.mainStartFrame === t8.dualFrame.hubStartFrame && t8.dualFrame.mainEndFrame === t8.dualFrame.hubEndFrame,
      JSON.stringify(t8.dualFrame), 'maxDiff<1e-9；frameDelta=0；结束帧相同'));
    A.push(record('8-A3 唤醒按 wakeEpoch 对齐：同一源时刻两端口径一致',
      t8.wakeSync.at1000 === 200 && t8.wakeSync.at800 === 0,
      JSON.stringify(t8.wakeSync), 'local 800→age0；local 1000→age200'));
    B.push({ name: '8-B 同步实测', value: t8 });

    /* 9 stale 快照清空 */
    const t9 = R.t9.stale;
    A.push(record('9-A1 stale 快照（ageMs>1500）：车况整包清空、timestamps null/aligned:false、source=stale、T1→T0 660ms、rest 退出/lowSpeed 保持/光场 300ms 回落',
      t9.ageMs === 2000 && t9.timestamps.aligned === false &&
      Object.values(t9.cleared).every(Boolean) &&
      t9.frameSource === 'stale' && t9.frameStale === true &&
      t9.transition && t9.transition.from === 'T1' && t9.transition.to === 'T0' && t9.transition.duration === 660 &&
      t9.frameSpeed === null && t9.frameReady === null && t9.frameAlert === null &&
      t9.pre.rest && t9.pre.frozen && t9.pre.field &&
      t9.restAtStart === 0.28 && t9.restAtEnd === null && t9.frozenAfter === true &&
      t9.fieldMid && t9.fieldMid.fadingOut === true && t9.fieldMid.gain > 0.25 && t9.fieldMid.gain < 1 && t9.fieldEnd === null,
      JSON.stringify(t9), '车况清空；aligned:false；source=stale；T1>T0 660；rest 200ms 退；lowSpeed 冻结保持；field 300ms 回 null'));
    B.push({ name: '9-B stale 快照', value: t9 });

    /* 10 未校准 / 未知域 */
    const t10 = R.t10.unaligned;
    const tsAllNull = o => o && o.aligned === false && o.navStartMono === null && o.chargingChangedAt === null && o.wakeEpoch === null && o.monoMs === null;
    A.push(record('10-A1 未校准/未知域：换算时间戳全 null、aligned:false、ageMs 省略（非 0）、syncProgress=null、唤醒退回本地边沿',
      tsAllNull(t10.ts) && t10.ageKey === false && t10.ageMs === undefined &&
      tsAllNull(t10.unknownTs) &&
      t10.sync.navStartMono === null && t10.sync.navElapsed === null && t10.syncP === null &&
      t10.wakeActive === true && t10.wakeAge === 100,
      JSON.stringify(t10), 'ts 全 null；无 ageMs；未知域 aligned:false；本地唤醒 age=100'));
    B.push({ name: '10-B 未校准', value: t10 });

    /* 11 nav/charging 退出清零 */
    const t11 = R.t11.navExit;
    A.push(record('11-A1 nav 退出 / chargingChangedAt 归 0：适配层 timestamps 清 null，runtime elapsed/syncProgress 立即 null',
      t11.before.navElapsed === 100 && t11.before.chargingElapsed === 150 &&
      t11.ts.navStartMono === null && t11.ts.chargingChangedAt === null &&
      t11.after.navStartMono === null && t11.after.navElapsed === null &&
      t11.after.chargingChangedAt === null && t11.after.chargingElapsed === null &&
      t11.pNav === null && t11.pChg === null,
      JSON.stringify(t11), 'elapsed 100/150 → 全部 null；syncProgress null'));
    B.push({ name: '11-B 时间戳退出', value: t11 });

    /* 12 严格校验 + base 泄漏 + 非法快照 */
    const t12 = R.t12.sanitize;
    A.push(record('12-A1 严格校验与 base 清理：负 speed/超 400 丢弃不钳 0；base 的 speed/cabin.fanLevel/acTemp 不泄漏；非法快照原样返回；错误帧无墨',
      t12.speedCleared && t12.speedKeyCleared && t12.frameSpeed === null && t12.overSpeed === true &&
      t12.cabin.weather === '小雨' && t12.cabin.acTemp === undefined && t12.cabin.fanLevel === undefined && t12.cabin.acOn === undefined &&
      t12.hvac && t12.hvac.fanKnown === false && t12.hvac.acOn === null &&
      t12.mode === '运动' && t12.modeNoDm === '舒适' &&
      t12.invalidIdentity.every(Boolean) &&
      t12.err.valid === false && t12.err.source === 'error' && t12.err.vis.length === 0 && t12.err.alphaMax === 0,
      JSON.stringify(t12), '负/超速丢弃；base 车况派生清；mode 权威/默认舒适；非法原样；错误帧零墨'));
    B.push({ name: '12-B 校验', value: t12 });

    /* 13 低速解冻连续 */
    const t13 = R.t13.lowSpeed;
    A.push(record('13-A1 低速解冻相位连续：freezeAccumMs 累计，解冻前后 laneTime/backgroundTime 无跳变；缺 speed 保持冻结、pending 清 lowSince',
      t13.frozen1 === true && t13.frozenMissing === true && t13.pendingCleared === true && t13.notFrozenAt1s === true &&
      Math.abs(t13.beforeLane - t13.afterLane) < 1e-9 && Math.abs(t13.beforeBg - t13.afterBg) < 1e-9 &&
      Math.abs(t13.afterLane - 1.0) < 1e-9 && Math.abs(t13.afterBg - 1.0) < 1e-9 &&
      Math.abs(t13.nextLane - 1.1) < 1e-9 && t13.frozenAfter === false && t13.accum === 200,
      JSON.stringify(t13), '解冻前后 1.0/1.0；下一帧 1.1；accum=200ms'));
    B.push({ name: '13-B 低速连续', value: t13 });

    /* 14 光场长时有界与包络 */
    const t14 = R.t14.field;
    A.push(record('14-A1 光场长时 0–120s 有界无线性漂移；增益 300ms 包络（1→0.625）；缺 speed 300ms 回基线并回 null；static≤0.5',
      t14.spread < 3 &&
      t14.staticHalf.static === true && t14.staticAbove.static === false &&
      t14.envelope.g0 === 1 && t14.envelope.g150 > 0.625 && t14.envelope.g150 < 1 && Math.abs(t14.envelope.g300 - 0.625) < 1e-6 &&
      t14.fallback.mid && t14.fallback.mid.fadingOut === true && t14.fallback.mid.gain > 0.625 && t14.fallback.mid.gain < 1 &&
      t14.fallback.near > 0.99 && t14.fallback.end === null,
      JSON.stringify(t14), '长时 luma spread<3；envelope 1→0.625；fallback 300ms→null；static≤0.5'));
    B.push({ name: '14-B 光场长时', value: t14 });

    /* 15 开关淡变 */
    const t15 = R.t15.switchFade;
    A.push(record('15-A1 设置即预演：形态内开关变化 140ms α 包络（首帧不硬切、逐帧 Δα≤0.12），取消回退同包络；lyrics=false→immersive=false',
      t15.previewActive === true && t15.lyricsFalseImm === true &&
      t15.frames[0].ratio > 0.95 && t15.frames[10].ratio < 0.05 && t15.maxDelta <= 0.13 &&
      t15.back[0] < 0.05 && t15.back[10] > 0.95 && t15.maxBackDelta <= 0.13,
      JSON.stringify(t15), '淡出首帧≈1、末帧≈0；淡入首帧≈0、末帧≈1；逐帧Δα≤0.13'));
    B.push({ name: '15-B 开关淡变', value: t15 });

    /* 16 告示牌→静息不跳亮 + R 例外 */
    const t16 = R.t16.alertRest;
    A.push(record('16-A1 告示牌→静息不跳亮；R+ready=false 不静息；R/hint 与告示牌 140ms 交叉淡变（首帧不再硬置 0）',
      Math.abs(t16.ratios.alert - 0.28) < 0.06 && Math.abs(t16.ratios.restAlert - 0.28) < 0.06 && Math.abs(t16.ratios.restOnly - 0.28) < 0.06 &&
      Math.abs(t16.restEntry - 0.28) < 1e-6 &&
      t16.entryVsAlert > 0.9 && t16.entryVsAlert < 1.1 && t16.endVsEntry > 0.9 && t16.endVsEntry < 1.1 &&
      t16.rReadyFalseRest === null && t16.rReadyFalseActive === false &&
      t16.rAlertSeq[0].ink > 3000 && t16.rAlertSeq[0].env === 0 &&
      t16.rAlertSeq[9].env === 1 && t16.rAlertSeq[9].ink > 0 &&
      t16.rAlertSeq.every(x => x.ink > 0),
      JSON.stringify(t16), '三阶段 lane≈0.28；交叉比≈1；R+ready=false 无静息；告示牌起始帧 R 仍可见（交叉淡变），140ms 后告示牌可见'));
    B.push({ name: '16-B 告示牌/静息', value: t16 });

    /* 17 唤醒取消 + 共享 epoch */
    const t17 = R.t17.wake;
    A.push(record('17-A1 唤醒取消 200ms 线性回 1 不瞬跳；共享 wakeEpoch 首帧即中段不重播、同值不重启',
      t17.before && Math.abs(t17.before.wing - 0.5) < 1e-6 && Math.abs(t17.before.mode - 0) < 1e-9 &&
      t17.start && t17.start.phase === 'cancelling' &&
      Math.abs(t17.start.alpha.wing - t17.before.wing) < 1e-9 && Math.abs(t17.start.alpha.mode - t17.before.mode) < 1e-9 &&
      t17.maxDelta <= 0.09 && t17.afterPhase === null &&
      t17.shared && t17.shared.phase === 'running' && t17.shared.age === 500 &&
      Math.abs(t17.shared.alpha.wing - 1) < 1e-6 && t17.shared.alpha.mode === 0 && t17.shared.alpha.time === 0 &&
      t17.epoch1 === 1 && t17.epochSame === 1,
      JSON.stringify(t17), '取消起点连续、逐帧Δα≤0.09、200ms 后 idle；共享 age=500 在预淡后段；同 epoch 不重启'));
    B.push({ name: '17-B 唤醒', value: t17 });

    /* 18 link!=ok / 缺 link / warn / 隐藏帧 */
    const t18 = R.t18.link;
    A.push(record('18-A1 link!=ok / v2 缺 link：车况清空但 switches 仍按配置生效（含 lyrics→immersive 不变量）；tires.warn 布尔/对象；隐藏/错误帧不推进联动',
      t18.degCleared.gear && t18.degCleared.speed && t18.degCleared.doors && t18.degCleared.tires && t18.degCleared.hvac && t18.degCleared.alert === null &&
      t18.switches['music-wing'] === false && t18.previewActive === true && t18.lyricsFalseImm === true &&
      t18.noLinkCleared === true &&
      t18.warnBool === 'tire' && t18.warnObj && t18.warnObj.key === 'tire' && t18.warnObj.sourceKey === 'rr' &&
      t18.hiddenNoAdvance.ok === true && t18.hiddenNoAdvance.ft0 != null,
      JSON.stringify(t18), 'link 非 ok 车况清空但开关生效；warn bool/对象命中；隐藏/错误帧 fieldTime 不变'));
    B.push({ name: '18-B link/开关', value: t18 });

    /* 20 形态切换本地迁移 / stale 不回闪 / HUD PREVIEW */
    const t20 = R.t20.transitions;
    A.push(record('20-A1 signal 驱动形态切换统一走本地 motion 迁移：T2→IMM（+ambient 140ms）、nav off→T0、cruise off→T1-nav（200ms pair）、未校准 T0→T1、chargingChangedAt=0→CHG',
      t20.immTr && t20.immTr.local && t20.immTr.from === 'T2' && t20.immTr.to === 'IMM' && t20.immDiff < 20000 &&
      t20.amb.amb0 === 0 && Math.abs(t20.amb.ambMid - 0.5) < 0.01 && Math.abs(t20.amb.ambEnd - 1) < 1e-6 &&
      t20.navTr && t20.navTr.local && t20.navTr.from === 'T1-nav' && t20.navTr.to === 'T0' && t20.navDiff < 10000 && t20.navTrDone === null &&
      t20.crTr && t20.crTr.local && t20.crTr.from === 'T1-cruise' && t20.crTr.to === 'T1-nav' && t20.crTrAfter === null &&
      t20.uncTr && t20.uncTr.local && t20.uncTr.from === 'T0' && t20.uncTr.to === 'T1-nav' && t20.uncTrDone === null &&
      t20.chgTr && t20.chgTr.local && t20.chgTr.from === 'T1-nav' && t20.chgTr.to === 'CHG' && t20.chgDiff < 150000 && t20.chgTrDone === null,
      JSON.stringify(t20), '各切换首帧 transition 非空且 diff 显著下降；ambient 0→0.5→1；200/600/660ms 后结束'));
    A.push(record('20-A2 稳定 T0 进 stale 不回闪 T1：跳过 T1→T0 过渡，T0 画面逐像素 Δ0',
      t20.staleTr === null && t20.staleDiff === 0,
      JSON.stringify({ staleTr: t20.staleTr, staleDiff: t20.staleDiff }),
      'lastTr=null；T0 静态画面 Δ0（无 T1 内容闪回）'));
    A.push(record('20-A3 HUD PREVIEW 标识：switchesPreviewActive=true 追加，false 时移除残留',
      t20.hudPreview.indexOf('PREVIEW') >= 0 && t20.hudAfter.indexOf('PREVIEW') < 0,
      JSON.stringify({ hudPreview: t20.hudPreview.slice(0, 80), hudAfter: t20.hudAfter.slice(0, 80) }), 'PREVIEW 出现/消失'));

    /* B 级：日间皮 7 条 / L1·L2 叠加 / R+告示牌 / 性能叠加 */
    const t19 = R.t19;
    B.push({ name: '19-B 日间皮 7 条', value: t19.day });
    B.push({ name: '19-B L1/L2 叠加', value: t19.overlay });
    B.push({ name: '19-B R+告示牌', value: t19.rAlert });
    B.push({ name: '19-B 性能叠加（4032×284 20 帧均值 ms）', value: t19.perf });

    /* 可选：保存远端项样片/截图到 deliverables/linkage */
    if (OUT) {
      const dir = path.resolve(ROOT, OUT);
      fs.mkdirSync(dir, { recursive: true });
      const shots = await cdp.evalJs(`(async function(){
        const cv=document.getElementById('cv');
        function infoFrame(form, sig, t, clock, extra){
          const ops=Object.assign({form, signal:sig, gate:1, t, now:clock, clockMs:clock, runtimeClockMs:clock, microMode:false, reducedMotion:false, pos:INFO.layoutFor(null,0,form)}, extra||{});
          INFO.renderInfoFrame(cv.getContext('2d'), ops);
          return cv.toDataURL('image/png');
        }
        const out={};
        function sc(v){ return {v:v,ts:1000,stale:false,ever:true}; }
        function snap(over){ return Object.assign({v:2,seq:1,tsMs:1700000000000,monoMs:50000,clockDomain:'elapsedRealtime',link:'ok',reason:'',stage:'park',
          readyInd:sc(true),gear:sc('D'),speedKmh:sc(30),driveMode:sc(2),charging:sc(false),soc:sc(60),
          doors:{fl:false,fr:false,bl:false,br:false,trunk:false,frunk:false,ts:1000,stale:false,ever:true},
          tiresKPa:{fl:250,fr:250,rl:250,rr:250,ts:1000,stale:false,ever:true},
          hvac:{tempL:22,tempR:22,fan:3,auto:false,ac:false,ambient:18,ts:1000,stale:false,ever:true},
          switches:{nav:true,cruise:true,lyrics:true,immersive:false,'music-wing':true,voice:true,'mode-tag':true},
          switchesPreviewActive:false,switchesPreview:null}, over||{}); }
        // 1 余风
        const s1=INFO.signalFor('T0','default'); delete s1.hvac; s1.cabin={weather:'小雨',acTemp:22,outdoorC:18}; s1.gear='P'; s1.door={row1Left:true};
        INFO.runtime.reset(); infoFrame('T0',s1,0.20,200);
        out['1_2-before.png']=infoFrame('T0',s1,0.20,200);
        out['1_2-step.png']=infoFrame('T0',s1,0.58,580);
        out['1_2-after.png']=infoFrame('T0',s1,1.20,1200);
        // 2 静息
        const base=INFO.signalFor('T1-nav','default'); base.gear='D'; base.speedKmh=30; base.ready=true;
        INFO.runtime.reset(); infoFrame('T1-nav',base,0.5,1000);
        out['2_rest-before.png']=infoFrame('T1-nav',base,0.5,1000);
        const p0=Object.assign({},base,{gear:'P',speedKmh:0});
        INFO.runtime.reset(); infoFrame('T1-nav',p0,0.5,1000);
        out['2_rest-after.png']=infoFrame('T1-nav',p0,0.5,1300);
        // 4 告示牌
        const s4=snap({tiresKPa:{fl:240,fr:240,rl:190,rr:240,ts:1000,stale:false,ever:true},doors:{fl:true,fr:false,bl:false,br:false,trunk:false,frunk:false,ts:1000,stale:false,ever:true},gear:sc('D')});
        const b4=INFO.signalFor('T1-cruise','default'); b4.gear='D';
        const m4=INFO.VehState.toSignal(b4,s4,{sameClockDomain:true});
        INFO.runtime.reset(); infoFrame('T1-cruise',m4,0.5,1000);
        out['4_alert-tire.png']=infoFrame('T1-cruise',m4,0.5,1600);
        // 5 唤醒
        const s5=INFO.signalFor('T0','default'); s5.gear='D'; s5.speedKmh=30; s5.ready=true; s5.door={row1Left:false};
        INFO.runtime.reset(); infoFrame('T0',s5,0.5,1000);
        out['5_wake-wing.png']=infoFrame('T0',s5,0.5,1300);
        out['5_wake-mode.png']=infoFrame('T0',s5,0.5,1640);
        out['5_wake-time.png']=infoFrame('T0',s5,0.5,2020);
        // 6 车速光场
        function sceneShot(sp,t){
          const s=INFO.signalFor('T1-cruise','default'); s.speedKmh=sp; s.gear='D'; s.ready=true;
          INFO_PREVIEW.renderScene(t,{info:false,signal:s,runtimeClockMs:Math.round(t*1000)});
          return cv.toDataURL('image/png');
        }
        out['6_speed-0.png']=sceneShot(0,1.0);
        out['6_speed-60.png']=sceneShot(60,1.0);
        out['6_speed-120.png']=sceneShot(120,1.0);
        INFO.runtime.reset();
        out['6_speed-long-120s.png']=sceneShot(60,120.0);
        // 日间皮样片（速度光场 + 联动态）
        const savedSkin=INFO_PREVIEW.state.skin, savedForm=INFO_PREVIEW.state.form, savedTr=INFO_PREVIEW.state.transition;
        INFO_PREVIEW.state.skin='day'; INFO_PREVIEW.state.form='T1-cruise'; INFO_PREVIEW.state.transition=null;
        const sDay=INFO.signalFor('T1-cruise','default'); sDay.speedKmh=60; sDay.gear='D'; sDay.ready=true;
        INFO.runtime.reset(); INFO_PREVIEW.renderScene(1.0,{info:true,signal:sDay,runtimeClockMs:1000});
        out['day_speed-60.png']=cv.toDataURL('image/png');
        INFO_PREVIEW.state.skin=savedSkin; INFO_PREVIEW.state.form=savedForm; INFO_PREVIEW.state.transition=savedTr;
        // R + 告示牌样片
        const rBase=INFO.signalFor('R','default');
        const rSnap=snap({gear:sc('R'),speedKmh:sc(0),readyInd:sc(false),tiresKPa:{fl:250,fr:250,rl:190,rr:250,ts:1000,stale:false,ever:true}});
        const mR=INFO.VehState.toSignal(rBase,rSnap,{sameClockDomain:true});
        INFO.runtime.reset(); infoFrame('R',mR,0.5,1000);
        out['R_alert.png']=infoFrame('R',mR,0.5,1300);
        // 7 预演
        const base7=INFO.signalFor('T2','default');
        INFO.runtime.reset(); infoFrame('T2',base7,0.5,1000); out['7_preview-default.png']=infoFrame('T2',base7,0.5,1000);
        const pv=snap({switchesPreviewActive:true,switchesPreview:{nav:true,cruise:true,lyrics:true,immersive:true,'music-wing':false,voice:false,'mode-tag':false}});
        const m7=INFO.VehState.toSignal(base7,pv,{sameClockDomain:true});
        INFO.runtime.reset(); infoFrame('T2',m7,0.5,1000); out['7_preview-on.png']=infoFrame('T2',m7,0.5,1000);
        const cancel=snap({switchesPreviewActive:false,switchesPreview:null});
        const m7c=INFO.VehState.toSignal(base7,cancel,{sameClockDomain:true});
        INFO.runtime.reset(); out['7_preview-cancel.png']=infoFrame('T2',m7c,0.5,1000);
        // 8 同步（窗口内 1 帧示例）
        const t8=snap({charging:sc(true),navStartMono:1300,chargingChangedAt:1200,wakeEpoch:1100,monoMs:1500});
        const m8=INFO.VehState.toSignal(INFO.signalFor('T1-nav','default'),t8,{sameClockDomain:true,nowMono:1500});
        INFO.runtime.reset(); infoFrame('T1-nav',m8,0.5,1600); out['8_sync-t1.png']=infoFrame('T1-nav',m8,0.5,1600);
        return out;
      })()`, true);
      for (const [name, dataUrl] of Object.entries(shots)) {
        if (!dataUrl || !dataUrl.startsWith('data:image/png;base64,')) continue;
        fs.writeFileSync(path.join(dir, name), Buffer.from(dataUrl.split(',')[1], 'base64'));
      }
      fs.writeFileSync(path.join(dir, 'metrics-linkage.json'), JSON.stringify({ A, B, summary: { pass: A.filter(x => x.ok).length, total: A.length } }, null, 2));
    }

    const pass = A.filter(x => x.ok).length, fail = A.length - pass;
    const lines = [];
    lines.push('双屏联动门禁（远端 7 条 + 双屏同拍）  A 级硬门禁 / B 级只报不拦');
    lines.push('='.repeat(72));
    for (const r of A) {
      lines.push(`[${r.ok ? 'PASS' : 'FAIL'}] ${r.name}`);
      lines.push(`   实际: ${r.actual}`);
      lines.push(`   期望: ${r.expected}`);
    }
    lines.push('-'.repeat(72));
    for (const b of B) lines.push(`· ${b.name}: ${JSON.stringify(b.value)}`);
    lines.push('='.repeat(72));
    lines.push(`结果: A 级 ${pass}/${A.length} PASS, ${fail} FAIL`);
    console.log(lines.join('\n'));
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
