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
    const times=[0.20,0.30,0.44,0.58,0.72,0.86,1.10];
    o.timeline=[];
    for(const t of times){
      const sf=sigAt(t, 0.30);
      renderInfo('T0', sf, t, t*1000);
      const bars=[0,1,2,3,4].map(barMax);
      const w=INFO.runtime.cabinWing(INFO.signal.normalize(sf, t*1000), t*1000);
      o.timeline.push({t, lit:bars.filter(v=>v>120).length, cluster:+w.clusterAlpha.toFixed(4), startLevel:w.startLevel, active:w.active, barMix:!!w.barMix});
    }
    // 通过 VehState v2 适配（无 hvac）确认同一条实车链路
    const s=snap({gear:sc('P'), doors:{fl:true}, hvac:{ever:false,stale:true,tempL:null,tempR:null,fan:null,auto:null,ac:null,ambient:null}});
    const b=baseSig('T0'); b.cabin={weather:'小雨',acTemp:22,outdoorC:18}; delete b.hvac;
    const merged=INFO.VehState.toSignal(b, s, {sameClockDomain:true});
    const f=INFO.signal.normalize(merged, 300);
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
    // 恢复连续性：冻结到 6s 后在 6.000s 恢复，车道/光场时间不得跳回实时相位
    INFO.runtime.reset();
    renderInfo('T1-cruise', low, 0, 0);
    renderInfo('T1-cruise', low, 0.5, 500);
    renderInfo('T1-cruise', low, 1.0, 1000);
    renderInfo('T1-cruise', low, 6.0, 6000);
    const tBefore=INFO.runtime.laneTime(6.0, 6000);
    const bBefore=INFO.runtime.backgroundTime(6.0, 6000);
    renderInfo('T1-cruise', resume, 6.0, 6000); // 同刻恢复
    const tAt=INFO.runtime.laneTime(6.0, 6000);
    const bAt=INFO.runtime.backgroundTime(6.0, 6000);
    renderInfo('T1-cruise', resume, 6.016, 6016);
    const tNext=INFO.runtime.laneTime(6.016, 6016);
    o.continuity={before:+tBefore.toFixed(4), at:+tAt.toFixed(4), next:+tNext.toFixed(4),
      jumpAtResume:+(tAt-tBefore).toFixed(6), stepAfter:+(tNext-tAt).toFixed(6), bgJumpAtResume:+(bAt-bBefore).toFixed(6)};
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
    // link down：base 旧车辆值必须被清掉，不得再输出 D/33
    const base4=baseSig('T1-nav', {gear:'D', speedKmh:33, ready:true});
    base4.cabin=Object.assign({}, base4.cabin, {fanLevel:5, acTemp:22, outdoorC:18});
    const down=snap({link:'down', gear:sc('D'), speedKmh:sc(33), readyInd:sc(true), soc:sc(80)});
    const mergedDown=INFO.VehState.toSignal(base4, down, {sameClockDomain:true});
    const fDown=INFO.signal.normalize(mergedDown, 0);
    o.linkDown={
      gear:mergedDown.gear==null?null:mergedDown.gear,
      speedKmh:mergedDown.speedKmh==null?null:mergedDown.speedKmh,
      speed:fDown.data.speed, ready:fDown.data.ready,
      soc:mergedDown.soc==null?null:mergedDown.soc,
      fanKnown:fDown.data.hvac.fanKnown, acOn:fDown.data.hvac.acOn,
      cabinAcTemp:(fDown.data.cabin&&fDown.data.cabin.acTemp!=null)?fDown.data.cabin.acTemp:null,
      switches:mergedDown.switches
    };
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
    const a0=INFO.runtime.wakeState(1000).alpha;
    const a280=INFO.runtime.wakeState(1280).alpha;
    const a620=INFO.runtime.wakeState(1620).alpha;
    const a1000=INFO.runtime.wakeState(2000).alpha;
    o.alpha={a0,a280,a620,a1000};
    // 像素：age 0 时间不可见，age 900 时间可见；右翼依次
    INFO.runtime.reset();
    clear();
    INFO.renderInfoFrame(ctx, {form:'T0', signal:s, gate:1, t:0.5, now:1000, clockMs:1000, runtimeClockMs:1000, microMode:false, reducedMotion:false, pos:INFO.layoutFor(null,0,'T0')});
    const timeInk0=regionMaxA(1850,70,2190,165).ink;
    const dAfter=renderInfo('T0', s, 0.5, 2000);
    const timeInk900=regionMaxA(1850,70,2190,165).ink;
    o.pixels={timeInk0, timeInk900};
    // 门开不触发
    INFO.runtime.reset();
    renderInfo('T0', sig(true, false), 0.5, 1000);
    o.doorOpenWake=!!INFO.runtime.wakeState(1500);
    // 未校准（aligned=false）的共享 wakeEpoch 必须忽略，退回本地门/READY 边沿并打日志
    INFO.runtime.reset();
    const sUnaligned=baseSig('T0', {gear:'D', speedKmh:30, ready:true, door:{row1Left:false},
      timestamps:{navStartMono:0,chargingChangedAt:0,wakeEpoch:54321,monoMs:54000,aligned:false,clockDomain:'elapsedRealtime'}});
    renderInfo('T0', sUnaligned, 0.5, 1000);
    const w0=INFO.runtime.wakeState(1000);
    const w280=INFO.runtime.wakeState(1280);
    const logs=INFO.runtime.getPerfState().logs;
    o.unaligned={startAt:w0?w0.startAt:null, age0:w0?w0.age:null, wing0:w0?w0.alpha.wing:null,
      wing280:w280?w280.alpha.wing:null, ignoredLog:logs.some(x=>x.includes('aligned=false'))};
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
    // v1 兼容：architect VehState v1 的 linkSettings（camelCase）→ 7 开关
    const v1={v:1,seq:9,tsMs:1700000000000,monoMs:1000,link:'ok',reason:'',stage:'comfort',
      readyInd:sc(true),gear:sc('D'),speedKmh:sc(30),driveMode:sc(2),charging:sc(false),soc:sc(60),
      light:{low:false,high:false,mode:3,ts:1,stale:false,ever:true},
      doors:{fl:false,fr:false,bl:false,br:false,trunk:false,frunk:false,ts:1,stale:false,ever:true},
      tiresKPa:{fl:250,fr:250,rl:250,rr:250,ts:1,stale:false,ever:true},
      hvac:{tempL:22,tempR:22,fan:3,auto:false,ac:false,ambient:18,ts:1,stale:false,ever:true},
      linkSettings:{nav:true,cruise:true,lyrics:true,immersive:true,musicWing:false,voice:false,modeTag:false}};
    const m1=INFO.VehState.toSignal(base, v1, {sameClockDomain:true});
    const f1=INFO.signal.normalize(m1,0);
    o.v1Compat={switches:m1.switches, vis:{musicWing:f1.visibility.musicWing, modeTag:f1.visibility.modeTag, voice:f1.visibility.voice, lyrics:f1.visibility.lyrics, imm:f1.immersive}};
    out.t7=o;
  })();

  /* ============ 8 双屏同拍（VehState v2 时间戳 + 跨进程时钟对齐） ============ */
  (function test8(){
    const o={};
    const duration=(INFO.CFG && INFO.CFG.MOTION && INFO.CFG.MOTION.T01) || 660;
    const probeJson=JSON.stringify(snap({seq:1,monoMs:50000,tsMs:1700000500000,charging:sc(true),navStartMono:49900,chargingChangedAt:49850,wakeEpoch:49800,navGuideState:'navigating'}));
    const base=baseSig('T1-nav');
    const same=INFO.VehState.toSignal(base, probeJson, {sameClockDomain:true, nowMono:50000});
    const cal=INFO.VehState.toSignal(base, probeJson, {rxLocalMs:1000});
    o.sameTs=same.timestamps;
    o.calTs=cal.timestamps;
    o.clockAlign={sameOffset:0, calOffset:cal.timestamps.offsetMs, calNav:cal.timestamps.navStartMono, calCharge:cal.timestamps.chargingChangedAt, calWake:cal.timestamps.wakeEpoch};
    // 远端 runtime 消费单帧快照
    INFO.runtime.reset();
    const f=INFO.signal.normalize(same, 50000);
    INFO.runtime.observe(f, 50000);
    const st=INFO.runtime.syncState(50000);
    o.runtimeSync={navElapsed:st.navElapsed, chargingElapsed:st.chargingElapsed, wakeElapsed:st.wakeElapsed,
      navP100:INFO.runtime.syncProgress('nav',50000,duration), navP760:INFO.runtime.syncProgress('nav',50760,duration)};

    /* 真快照流喂两边：发布端按帧生成 VehState JSON（含 seq/monoMs/guideState 边沿派生 navStartMono）；
     * 主屏侧独立 JSON.parse 快照按 elapsedRealtime 起算；远端侧经 INFO.VehState.toSignal(JSON, rxLocalMs)
     * 校准偏移后消费同一份 JSON，并加 30ms 传输延迟。两边都不得使用硬编码 navStart。 */
    const hubOffset=-49000, latency=30, srcBase=49800, navEdge=49900;
    const pub={seq:0, navStart:0, charging:false, chargingAt:0};
    function publish(mono){
      const guide = mono >= navEdge ? 'navigating' : 'idle';
      if (guide==='navigating' && pub.navStart===0) pub.navStart=mono;
      const charging = mono >= 49950;
      if (charging && !pub.charging) { pub.charging=true; pub.chargingAt=mono; }
      pub.seq++;
      return JSON.stringify(snap({
        seq:pub.seq, monoMs:mono, tsMs:1700000000000+mono,
        navStartMono:pub.navStart, chargingChangedAt:pub.chargingAt, wakeEpoch:49820,
        charging:sc(charging), navGuideState:guide
      }));
    }
    INFO.runtime.reset();
    let maxDiff=0, mainStart=-1, hubStart=-1, mainEnd=-1, hubEnd=-1;
    const mainSamples=[], hubSamples=[];
    for (let k=0;k<=90;k++){
      const mono = srcBase + k*1000/60;
      const json = publish(mono);
      // 主屏：同 elapsedRealtime 域，真 JSON.parse
      const mainSnap = JSON.parse(json);
      const ms = mainSnap.navStartMono || 0;
      const mainP = ms>0 ? Math.min(1, Math.max(0,(mono-ms)/duration)) : 0;
      // 远端：同一份 JSON 经 30ms 延迟到达，本地时钟域 = 源域 + hubOffset
      const hubNow = mono + hubOffset + latency;
      const raw = INFO.VehState.toSignal(base, json, {rxLocalMs:hubNow});
      const fr = INFO.signal.normalize(raw, hubNow);
      INFO.runtime.observe(fr, hubNow);
      const hp0 = INFO.runtime.syncProgress('nav', hubNow, duration);
      const hp = hp0==null?0:hp0;
      if (Math.abs(mainP-hp)>maxDiff) maxDiff=Math.abs(mainP-hp);
      if (mainStart<0 && mainP>0) mainStart=k;
      if (hubStart<0 && hp>0) hubStart=k;
      if (mainEnd<0 && mainP>=1) mainEnd=k;
      if (hubEnd<0 && hp>=1) hubEnd=k;
      if (k===0 || k===7 || k===8 || k===46 || k===47) {
        mainSamples.push({k, progress:+mainP.toFixed(4), navStartMono:ms});
        hubSamples.push({k, progress:+hp.toFixed(4), localNavStart:raw.timestamps.navStartMono, aligned:raw.timestamps.aligned, offset:raw.timestamps.offsetMs});
      }
    }
    o.dualFrame={maxProgressDiff:maxDiff, mainStartFrame:mainStart, hubStartFrame:hubStart, mainEndFrame:mainEnd, hubEndFrame:hubEnd,
      frameDelta:(hubStart-mainStart), duration, source:'snapshot-stream(latency=30ms)', mainSamples, hubSamples};
    // 唤醒也按共享 wakeEpoch 对齐：cal 本地 wakeEpoch=800，本地 clock 1000 → age=200 == 源 50000-49800
    INFO.runtime.reset();
    const fCal=INFO.signal.normalize(cal, 800);
    INFO.runtime.observe(fCal, 800);
    const w1=INFO.runtime.wakeState(800);
    const w2=INFO.runtime.wakeState(1000);
    o.wakeSync={at800:w1?w1.age:null, at1000:w2?w2.age:null, expectedAt1000:200};
    out.t8=o;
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
    await cdp.evalJs('window.__init()', true);
    const R = await cdp.evalJs(PAGE_TESTS);

    const A = [], B = [];
    /* 1 */
    const t1 = R.t1, tl = t1.timeline;
    const byT = t => tl.find(x => Math.abs(x.t - t) < 1e-6);
    const seq = [0.30, 0.44, 0.58, 0.72, 0.86].map(t => byT(t).lit);
    A.push(record('1-A1 实车余风散场：P+主驾门开（无 HVAC 信号）触发，风量柱 5→4→3→2→1 逐档回落',
      seq.join(',') === '5,4,3,2,1' && byT(0.30).active && byT(0.30).startLevel === 5,
      `lit序列(0.30/0.44/0.58/0.72/0.86)=${seq.join('/')}, 0.30 active=${byT(0.30).active} startLevel=${byT(0.30).startLevel}`,
      '5→4→3→2→1；trigger startLevel=5（无 HVAC 降级）'));
    A.push(record('1-A2 随后整簇 240ms 线性淡出至 0（0.86→1.10）',
      Math.abs(byT(0.86).cluster - 1) < 1e-4 && byT(1.10).cluster === 0,
      `cluster(0.86)=${byT(0.86).cluster}, (1.10)=${byT(1.10).cluster}`,
      '0.86=1 → 1.10=0'));
    A.push(record('1-A3 VehState v2 适配实车字段：gear=P / doors.fl=true / hvac 缺失 → 触发',
      t1.vehState.gear === 'P' && t1.vehState.doorOpen === true && t1.vehState.fanKnown === false && t1.vehState.acOn === null && t1.vehState.trigger,
      JSON.stringify(t1.vehState), 'gear=P doorOpen=true fanKnown=false acOn=null active=true'));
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
    const c3 = R.t3.continuity;
    A.push(record('3-A3 低速恢复连续：同刻恢复相位不跳（lane/光场），后续按帧步进',
      Math.abs(c3.jumpAtResume) < 1e-9 && Math.abs(c3.bgJumpAtResume) < 1e-9 &&
      c3.stepAfter > 0.010 && c3.stepAfter < 0.020,
      JSON.stringify(c3), '恢复同刻相位差≈0；下一帧步进≈0.016s；背景光场同刻差 0'));
    B.push({ name: '3-B 低速实测', value: R.t3 });

    /* 4 */
    const t4 = R.t4;
    A.push(record('4-A1 告示牌接 VehState：胎压 > 车门/尾门 > 低电量 优先级',
      t4.tire && t4.tire.key === 'tire' && t4.tire.detail.includes('左后') &&
      t4.door && t4.door.key === 'door' && t4.door.detail.includes('主驾门') &&
      t4.trunk && t4.trunk.key === 'door' && t4.trunk.detail.includes('尾门') &&
      t4.soc && t4.soc.key === 'soc' && t4.none === null && t4.priority.key === 'tire' && t4.staleTire === null,
      JSON.stringify(t4), '胎压优先/门/尾门/SOC/无/stale 忽略'));
    const ld = t4.linkDown;
    A.push(record('4-A2 link down 清空 base 旧车辆值：不输出 D/33 / soc / fan（缺数铁律）',
      ld.gear === null && ld.speedKmh === null && ld.speed === null && ld.ready === null &&
      ld.soc === null && ld.fanKnown === false && ld.acOn === null && ld.cabinAcTemp === null,
      JSON.stringify(ld), 'gear/speed/ready/soc/hvac 全部 null；不保留 base 的 D/33'));
    B.push({ name: '4-B 告示牌案例', value: t4 });

    /* 5 */
    const t5 = R.t5;
    const a = t5.alpha;
    A.push(record('5-A1 上电唤醒单屏版：READY+门关 → 右翼→模式标→时间 依次点亮',
      a.a0.wing === 0 && a.a0.mode === 0 && a.a0.time === 0 &&
      a.a280.wing === 1 && a.a280.mode === 0 && a.a280.time === 0 &&
      a.a620.wing === 1 && a.a620.mode === 1 && a.a620.time === 0 &&
      a.a1000.wing === 1 && a.a1000.mode === 1 && a.a1000.time === 1 &&
      t5.pixels.timeInk0 === 0 && t5.pixels.timeInk900 > 0 && t5.doorOpenWake === false,
      JSON.stringify(t5), 'age0 全 0 → 280 仅右翼 → 620 右翼+模式标 → 1000 时间全亮；门开不触发'));
    const ua = t5.unaligned;
    A.push(record('5-A2 wakeEpoch 未对齐（aligned=false）必须忽略：走本地边沿不永久不可见，并打日志',
      ua.startAt === 1000 && ua.age0 === 0 && ua.wing0 === 0 && ua.wing280 === 1 && ua.ignoredLog === true,
      JSON.stringify(ua), 'startAt=1000(本地)；age0=0；wing 0→1；日志含 aligned=false'));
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
    const v1 = t7.v1Compat;
    A.push(record('7-A2 v1 linkSettings 兼容：camelCase 7 开关正确映射并驱动可见性',
      v1.switches['music-wing'] === false && v1.switches['mode-tag'] === false &&
      v1.switches.voice === false && v1.switches.immersive === true &&
      v1.vis.musicWing === false && v1.vis.modeTag === false && v1.vis.voice === false &&
      v1.vis.lyrics === true && v1.vis.imm === true,
      JSON.stringify(v1), 'musicWing/modeTag/voice→false；immersive/vis.imm→true'));
    B.push({ name: '7-B 预演实测', value: t7 });

    /* 8 */
    const t8 = R.t8;
    A.push(record('8-A1 VehState v2 共享时间戳 + 跨进程时钟对齐（same-domain 与 rx 校准一致）',
      t8.sameTs.navStartMono === 49900 && t8.sameTs.chargingChangedAt === 49850 && t8.sameTs.wakeEpoch === 49800 &&
      t8.calTs.navStartMono === 900 && t8.calTs.chargingChangedAt === 850 && t8.calTs.wakeEpoch === 800 &&
      t8.calTs.offsetMs === -49000 &&
      t8.runtimeSync.navElapsed === 100 && t8.runtimeSync.chargingElapsed === 150 && t8.runtimeSync.wakeElapsed === 200,
      JSON.stringify({sameTs:t8.sameTs,calTs:t8.calTs,runtimeSync:t8.runtimeSync}), '字段一致；偏移 -49000；elapsed 100/150/200'));
    A.push(record('8-A2 双屏同拍（真快照流喂两边）：主屏 JSON.parse vs 远端 toSignal+30ms 延迟，逐帧一致、帧差 0',
      t8.dualFrame.maxProgressDiff < 1e-9 && t8.dualFrame.frameDelta === 0 && t8.dualFrame.mainStartFrame === t8.dualFrame.hubStartFrame && t8.dualFrame.mainEndFrame === t8.dualFrame.hubEndFrame,
      JSON.stringify(t8.dualFrame), 'maxDiff<1e-9；frameDelta=0；起止帧相同（快照流，非硬编码 start）'));
    A.push(record('8-A3 唤醒按 wakeEpoch 对齐：同一源时刻两端口径一致',
      t8.wakeSync.at1000 === 200 && t8.wakeSync.at800 === 0,
      JSON.stringify(t8.wakeSync), 'local 800→age0；local 1000→age200'));
    B.push({ name: '8-B 同步实测', value: t8 });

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
          readyInd:sc(true),gear:sc('P'),speedKmh:sc(0),driveMode:sc(2),charging:sc(false),soc:sc(60),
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
