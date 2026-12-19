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

const PAGE_TESTS = `(async function(){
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

  /* ============ 9 宿主桥：首帧锁存 / 心跳不重算 / 丢包 stale / 未校准 ============ */
  (function test9(){
    const o={};
    const base=baseSig('T1-nav');
    const b=INFO.HostBridge.create({hostDomain:'browserMono'});
    const s1=snap({seq:1,monoMs:50000,navStartMono:49900,chargingChangedAt:49850,wakeEpoch:49800});
    const r1=b.feed({snapshotJson:JSON.stringify(s1),nowLocal:1000,hostDomain:'browserMono',base});
    // 第二包 mono/到达时间都漂移：offset 不得重算
    const s2=snap({seq:2,monoMs:50200,navStartMono:49900,chargingChangedAt:49850,wakeEpoch:49800});
    const r2=b.feed({snapshotJson:JSON.stringify(s2),nowLocal:1250,hostDomain:'browserMono',base});
    o.latch={off1:r1.timestamps.offsetMs,off2:r2.timestamps.offsetMs,latched:r2.timestamps.latched,aligned:r2.timestamps.aligned,
      nav1:r1.timestamps.navStartMono,nav2:r2.timestamps.navStartMono,age1:r1.ageMs,age2:r2.ageMs};
    // 心跳复用旧 monoMs（旧 JSON），nowLocal=5000：offset 不变、age=0（刷新 lastRxLocalMs）
    const r3=b.feed({snapshotJson:JSON.stringify(s1),nowLocal:5000,hostDomain:'browserMono',base});
    const r4=b.tick(6000,base);
    const r5=b.tick(6501,base);
    const f5=INFO.signal.normalize(r5,6501);
    o.heartbeat={off:r3.timestamps.offsetMs,age:r3.ageMs,nav:r3.timestamps.navStartMono,ageTick:r4.ageMs,
      staleAge:r5.ageMs,stale:r5.vehStateStale,gear:r5.gear==null?null:r5.gear,speed:r5.speedKmh==null?null:r5.speedKmh,
      ready:r5.ready==null?null:r5.ready,timestamps:r5.timestamps,linkSettings:r5.linkSettings,
      mode:r5.mode==null?null:r5.mode,guideState:r5.guideState==null?null:r5.guideState,
      frameStale:f5.stale,transition:f5.transition};
    // 未校准：clockDomain 不受支持 → latched=true 但 aligned=false，共享时间戳置 null
    const bu=INFO.HostBridge.create({hostDomain:'browserMono'});
    const su=snap({clockDomain:'wallClock',seq:1,monoMs:50000,navStartMono:49900,chargingChangedAt:49850,wakeEpoch:49800});
    const ru=bu.feed({snapshotJson:JSON.stringify(su),nowLocal:1000,hostDomain:'browserMono',base});
    o.unaligned={aligned:ru.timestamps.aligned,latched:ru.timestamps.latched,supported:ru.timestamps.domainSupported,
      nav:ru.timestamps.navStartMono,charge:ru.timestamps.chargingChangedAt,wake:ru.timestamps.wakeEpoch,offset:ru.timestamps.offsetMs};
    // 未对齐 runtime 忽略共享时间戳并只打一次 aligned=false 日志，走本地边沿
    INFO.runtime.reset();
    const fU=INFO.signal.normalize(ru,1000);
    INFO.runtime.observe(fU,1000);
    INFO.runtime.observe(INFO.signal.normalize(ru,1100),1100);
    const wU=INFO.runtime.wakeState(1000);
    const logs=INFO.runtime.getPerfState().logs.filter(x=>x.includes('aligned=false'));
    o.unalignedRuntime={startAt:wU?wU.startAt:null,logCount:logs.length,sync:INFO.runtime.syncState(1000)};
    out.t9=o;
  })();

  /* ============ 10 字段级 stale（fields 元数据）与 link down 清理 ============ */
  (function test10(){
    const o={};
    const base=baseSig('T1-cruise',{gear:'D',ready:true});
    const fs={stale:true,ever:true};
    const s=snap({
      gear:sc('D'),
      doors:{fl:false,fr:false,bl:false,br:false,trunk:true,frunk:false,stale:true,ever:true,
        fields:{fl:{stale:false,ever:true},fr:{stale:true,ever:true},bl:{stale:false,ever:true},br:{stale:false,ever:true},trunk:{stale:false,ever:true},frunk:{stale:false,ever:true}}},
      tiresKPa:{fl:250,fr:250,rl:190,rr:180,stale:true,ever:true,
        fields:{fl:{stale:false,ever:true},fr:{stale:false,ever:true},rl:{stale:false,ever:true},rr:{stale:true,ever:true}}},
      hvac:{tempL:22,tempR:22,fan:3,auto:false,ac:true,ambient:18,stale:true,ever:true,
        fields:{tempL:{stale:false,ever:true},tempR:{stale:false,ever:true},fan:{stale:false,ever:true},auto:{stale:false,ever:true},ac:{stale:true,ever:true},ambient:{stale:false,ever:true}}},
      light:{low:true,high:false,mode:1,stale:true,ever:true,
        fields:{low:{stale:false,ever:true},high:{stale:true,ever:true},mode:{stale:false,ever:true}}}
    });
    const merged=INFO.VehState.toSignal(base,s,{sameClockDomain:true});
    const f=INFO.signal.normalize(merged,0);
    o.fields={
      doors:merged.doors,tires:merged.tires,hvac:merged.hvac,cabin:merged.cabin,vehicleLight:merged.vehicleLight,
      fanKnown:f.data.hvac.fanKnown,fanLevel:f.data.hvac.fanLevel,acOn:f.data.hvac.acOn,
      cabinAcTemp:f.data.cabin&&f.data.cabin.acTemp,cabinOutdoor:f.data.cabin&&f.data.cabin.outdoorC,
      alert:f.data.alert
    };
    // 仅失效轮 rr 低压（stale）不得报胎压；新鲜轮 rl 低压必须报
    const onlyStale=snap({gear:sc('D'),
      doors:{fl:false,fr:false,bl:false,br:false,trunk:false,frunk:false,stale:true,ever:true,
        fields:{fl:{stale:false,ever:true},fr:{stale:false,ever:true},bl:{stale:false,ever:true},br:{stale:false,ever:true},trunk:{stale:false,ever:true},frunk:{stale:false,ever:true}}},
      tiresKPa:{fl:250,fr:250,rl:250,rr:150,stale:true,ever:true,
        fields:{fl:{stale:false,ever:true},fr:{stale:false,ever:true},rl:{stale:false,ever:true},rr:{stale:true,ever:true}}},
      soc:sc(60)});
    const f2=INFO.signal.normalize(INFO.VehState.toSignal(base,onlyStale,{sameClockDomain:true}),0);
    o.staleTireOnly={alert:f2.data.alert};
    // 新鲜单门（组 stale）仍能触发告示牌
    const doorOnly=snap({gear:sc('D'),
      doors:{fl:true,fr:false,bl:false,br:false,trunk:false,frunk:false,stale:true,ever:true,
        fields:{fl:{stale:false,ever:true},fr:{stale:true,ever:true},bl:{stale:false,ever:true},br:{stale:false,ever:true},trunk:{stale:false,ever:true},frunk:{stale:false,ever:true}}},
      tiresKPa:{fl:250,fr:250,rl:250,rr:250,stale:true,ever:true,
        fields:{fl:{stale:false,ever:true},fr:{stale:false,ever:true},rl:{stale:false,ever:true},rr:{stale:false,ever:true}}},
      soc:sc(60)});
    const f3=INFO.signal.normalize(INFO.VehState.toSignal(base,doorOnly,{sameClockDomain:true}),0);
    o.freshDoorInStaleGroup={alert:f3.data.alert,doors:INFO.VehState.toSignal(base,doorOnly,{sameClockDomain:true}).doors};
    // link down 清理 mode/guideState/旧 linkSettings/timestamps
    const oldBase=baseSig('T1-nav',{gear:'D',speedKmh:33,ready:true,mode:'运动',guideState:'navigating',linkSettings:{nav:false,dayNight:'night'}});
    const down=snap({link:'down',navGuideState:'navigating',driveMode:sc(2),linkSettings:{nav:false,dayNight:'night'}});
    const mDown=INFO.VehState.toSignal(oldBase,down,{sameClockDomain:true});
    o.linkDownClear={mode:mDown.mode==null?null:mDown.mode,guideState:mDown.guideState==null?null:mDown.guideState,
      linkSettings:mDown.linkSettings,timestamps:mDown.timestamps,gear:mDown.gear==null?null:mDown.gear};
    out.t10=o;
  })();

  /* ============ 11 压暗优先级：绝对上限夹紧（不连乘；R/静息不叠 0.078） ============ */
  (function test11(){
    const o={};
    // R + 静息（ready=false）：基线 R vs R+rest 车道区 alpha 比应≈1（均为 0.28），不是 0.28 倍
    INFO.runtime.reset();
    const rBase=baseSig('R',{gear:'R',ready:true,speedKmh:30});
    renderInfo('R',rBase,0.5,1000);
    const rNo=renderInfo('R',rBase,0.5,1200);
    const laneNo=meanAlpha(rNo,1230,80,1654,236);
    INFO.runtime.reset();
    const rRest=baseSig('R',{gear:'R',ready:false,speedKmh:30});
    renderInfo('R',rRest,0.5,1000);
    const rWith=renderInfo('R',rRest,0.5,1200);
    const laneWith=meanAlpha(rWith,1230,80,1654,236);
    o.rRest={active:INFO.runtime.restState(1200).active,laneNo:+laneNo.toFixed(4),laneWith:+laneWith.toFixed(4),ratio:+(laneWith/Math.max(1e-6,laneNo)).toFixed(4)};
    // R + 告示牌（低电量）：min(0.28,0.28)=0.28，不叠 0.078
    INFO.runtime.reset();
    const rAlert=baseSig('R',{gear:'R',ready:true,speedKmh:30,soc:10});
    renderInfo('R',rAlert,0.5,1000);
    const rAlertD=renderInfo('R',rAlert,0.5,1200);
    const laneAlert=meanAlpha(rAlertD,1230,80,1654,236);
    o.rAlert={lane:+laneAlert.toFixed(4),ratio:+(laneAlert/Math.max(1e-6,laneNo)).toFixed(4),alert:!!INFO.runtime.alertState(1200)};
    // 告示牌 > 唤醒：告示牌激活时时间区按 0.28 显示（不是被 wake.time=0 乘成 0）
    INFO.runtime.reset();
    const wAlert=baseSig('T0',{gear:'D',speedKmh:30,ready:true,door:{row1Left:false},soc:10});
    renderInfo('T0',wAlert,0.5,1000);
    const dWA=renderInfo('T0',wAlert,0.5,1500);
    const timeWA=regionMaxA(1850,70,2190,165);
    const wStateAt=INFO.runtime.wakeState(1500);
    const wakeTimeAlpha=wStateAt?wStateAt.alpha.time:null;
    INFO.runtime.reset();
    const aOnly=baseSig('T0',{gear:'D',speedKmh:30,ready:true,soc:10});
    renderInfo('T0',aOnly,0.5,1000);
    const dAO=renderInfo('T0',aOnly,0.5,1500);
    const timeAO=regionMaxA(1850,70,2190,165);
    o.alertOverWake={timeInkWithWake:timeWA.ink,timeInkAlertOnly:timeAO.ink,maxWithWake:timeWA.max,maxAlertOnly:timeAO.max,
      wakeTimeAlpha};
    // 余风 > 静息：P+0速+主驾门开（余风 active 且 rest active），cabin 图标区 alpha 按余风 clusterAlpha≈0.5（非 0.28/0.14）
    INFO.runtime.reset();
    const abBase=baseSig('T0',{gear:'D',speedKmh:30,ready:true});
    renderInfo('T0',abBase,0.5,1000);
    const dAbBase=renderInfo('T0',abBase,0.5,1400);
    const iconBase=meanAlpha(dAbBase,3120,86,3156,122);
    INFO.runtime.reset();
    const abSig=baseSig('T0',{gear:'P',speedKmh:0,ready:true,door:{row1Left:true}});
    renderInfo('T0',abSig,0.5,1000);
    const dAb=renderInfo('T0',abSig,0.5,1400);
    const iconAb=meanAlpha(dAb,3120,86,3156,122);
    const wing=INFO.runtime.cabinWing(INFO.signal.normalize(abSig,1400),1400);
    o.afterbreezeOverRest={iconBase:+iconBase.toFixed(3),iconWith:+iconAb.toFixed(3),ratio:+(iconAb/Math.max(1e-6,iconBase)).toFixed(3),
      clusterAlpha:+wing.clusterAlpha.toFixed(3),restActive:INFO.runtime.restState(1400).active,wingActive:wing.active};
    out.t11=o;
  })();

  /* ============ 12 唤醒中途条件破坏：渐回不闪帧 ============ */
  (function test12(){
    const o={};
    INFO.runtime.reset();
    const sOn=baseSig('T0',{gear:'D',speedKmh:30,ready:true,door:{row1Left:false}});
    INFO.runtime.observe(INFO.signal.normalize(sOn,1000),1000);
    INFO.runtime.observe(INFO.signal.normalize(sOn,1500),1500);
    const before=INFO.runtime.wakeState(1500);
    const sOff=baseSig('T0',{gear:'D',speedKmh:30,ready:true,door:{row1Left:true}});
    INFO.runtime.observe(INFO.signal.normalize(sOff,1500),1500);
    const at=INFO.runtime.wakeState(1500);
    const next=INFO.runtime.wakeState(1516);
    const mid=INFO.runtime.wakeState(1620);
    const end=INFO.runtime.wakeState(1500+241);
    o.wakeBreak={before:before?before.alpha:null,at:at?at.alpha:null,atReleasing:at?!!at.releasing:false,
      next:next?next.alpha:null,mid:mid?mid.alpha:null,end:end?end.alpha:null};
    // 中途破坏同刻不得瞬回 1（mode 层仍在半途），随后平滑上升
    o.noSnap=!!at && at.releasing===true && Math.abs(at.alpha.mode-before.alpha.mode)<1e-9 &&
      at.alpha.mode<0.7 && next && next.alpha.mode>at.alpha.mode && next.alpha.mode<1 &&
      mid && mid.alpha.mode>next.alpha.mode && mid.alpha.mode<1 && end===null;
    out.t12=o;
  })();

  /* ============ 13 speed=null：退出冻结态，offset 不随 clock 增长 ============ */
  (function test13(){
    const o={};
    INFO.runtime.reset();
    const low=baseSig('T1-cruise',{speedKmh:2,gear:'D',ready:true});
    renderInfo('T1-cruise',low,0,0);
    renderInfo('T1-cruise',low,0.5,500);
    renderInfo('T1-cruise',low,1.0,1000);
    const frozenAt1s=INFO.runtime.getState().linkage.lowSpeed.frozen;
    const sNull=baseSig('T1-cruise',{gear:'D',ready:true});
    delete sNull.speedKmh; delete sNull.speed;
    renderInfo('T1-cruise',sNull,3.0,3000);
    const st=INFO.runtime.getState().linkage.lowSpeed;
    const t1=INFO.runtime.laneTime(3.0,3000);
    const t2=INFO.runtime.laneTime(3.5,3500);
    const b1=INFO.runtime.backgroundTime(3.0,3000);
    const b2=INFO.runtime.backgroundTime(3.5,3500);
    o.speedNull={frozenAt1s,frozenAfterNull:st.frozen,heldMs:st.heldMs,
      laneStep:+(t2-t1).toFixed(4),bgStep:+(b2-b1).toFixed(4),laneT1:+t1.toFixed(4)};
    out.t13=o;
  })();

  /* ============ 14 开关投影 / 预演不变式 / 双层 !lyrics⇒immersive=false ============ */
  (function test14(){
    const o={};
    const base=baseSig('T2');
    const s=snap({switches:{nav:true,cruise:true,lyrics:false,immersive:true,'music-wing':false,voice:true,'mode-tag':true},
      linkSettings:{nav:false,cruise:false,lyrics:true,immersive:true,musicWing:true,voice:false,modeTag:false,dayNight:'night',dayNightSource:'manual',mapLaneMode:'lane'}});
    const m=INFO.VehState.toSignal(base,s,{sameClockDomain:true});
    const f=INFO.signal.normalize(m,0);
    o.v2Authoritative={switches:m.switches,linkSettings:m.linkSettings,imm:f.immersive,lyricsVis:f.visibility.lyrics};
    // 预演不变式：active=false ⇒ preview=null；active=true 且 preview 缺失 ⇒ false/null
    const bad1=snap({switchesPreviewActive:false,switchesPreview:{nav:false,lyrics:false}});
    const m1=INFO.VehState.toSignal(base,bad1,{sameClockDomain:true});
    const bad2=snap({switchesPreviewActive:true,switchesPreview:null});
    const m2=INFO.VehState.toSignal(base,bad2,{sameClockDomain:true});
    const ok=snap({switchesPreviewActive:true,switchesPreview:{nav:true,cruise:true,lyrics:false,immersive:true,'music-wing':true,voice:true,'mode-tag':true}});
    const m3=INFO.VehState.toSignal(base,ok,{sameClockDomain:true});
    o.previewInvariant={a1:m1.switchesPreviewActive,p1:m1.switchesPreview,nav1:m1.switches.nav,
      a2:m2.switchesPreviewActive,p2:m2.switchesPreview,a3:m3.switchesPreviewActive,p3:m3.switchesPreview&&m3.switchesPreview.lyrics,
      imm3:m3.switches.immersive};
    // v2 仅 switches（surge 实发形态）：linkSettings 7 项由生效 switches 派生，后三项缺数 null
    const onlySw=snap({switches:{nav:true,cruise:false,lyrics:true,immersive:true,'music-wing':false,voice:true,'mode-tag':false}});
    const mOnly=INFO.VehState.toSignal(base,onlySw,{sameClockDomain:true});
    // 预演态 sanitize：!lyrics ⇒ immersive=false 同步到 switches/switchesPreview/linkSettings
    const prevBad=snap({switches:{nav:true,cruise:true,lyrics:true,immersive:false,'music-wing':true,voice:true,'mode-tag':true},
      switchesPreviewActive:true,switchesPreview:{nav:true,cruise:true,lyrics:false,immersive:true,'music-wing':true,voice:true,'mode-tag':true}});
    const mPrev=INFO.VehState.toSignal(base,prevBad,{sameClockDomain:true});
    // 非法快照：清空 base 旧投影（含 linkSettings/timestamps/mode/guideState）
    const dirtyBase=Object.assign({},base,{gear:'D',mode:'运动',guideState:'navigating',linkSettings:{nav:false,dayNight:'night'},timestamps:{navStartMono:1}});
    const mBad=INFO.VehState.toSignal(dirtyBase,'{bad',{sameClockDomain:true});
    o.onlySwitches={switches:mOnly.switches,linkSettings:mOnly.linkSettings};
    o.previewSanitized={switches:mPrev.switches,switchesPreview:mPrev.switchesPreview,linkSettings:mPrev.linkSettings};
    o.invalidClears={linkSettings:mBad.linkSettings,timestamps:mBad.timestamps,mode:mBad.mode,guideState:mBad.guideState,gear:mBad.gear==null?null:mBad.gear};
    out.t14=o;
  })();

  /* ============ 15 预览页模拟快照流四态可用 ============ */
  (function test15(){
    const o={};
    o.states=INFO.HostBridge.SIM_STATES.slice();
    o.labels=INFO.HostBridge.SIM_LABELS;
    const b=INFO.HostBridge.create({hostDomain:'browserMono'});
    const base=baseSig('T1-nav');
    const now=2000;
    const l=b.feed({snapshotJson:null,nowLocal:now,hostDomain:'browserMono',base});
    o.loading={loading:l.vehStateLoading,visible:l.visible!==false,gear:l.gear==null?null:l.gear};
    const es=INFO.HostBridge.makeSimSnapshot('empty',{nowLocal:now,monoMs:now});
    const rE=b.feed({snapshotJson:JSON.stringify(es),nowLocal:now,hostDomain:'browserMono',base});
    o.empty={loading:rE.vehStateLoading,gear:rE.gear==null?null:rE.gear,guide:rE.guideState==null?null:rE.guideState};
    const ls=INFO.HostBridge.makeSimSnapshot('link-down',{nowLocal:now,monoMs:now});
    const rL=b.feed({snapshotJson:JSON.stringify(ls),nowLocal:now,hostDomain:'browserMono',base});
    o.linkDown={link:ls.link,gear:rL.gear==null?null:rL.gear,guide:rL.guideState==null?null:rL.guideState};
    const us=INFO.HostBridge.makeSimSnapshot('unaligned',{nowLocal:now,monoMs:now});
    const rU=b.feed({snapshotJson:JSON.stringify(us),nowLocal:now,hostDomain:'browserMono',base});
    o.unaligned={domain:us.clockDomain,aligned:rU.timestamps.aligned,wake:rU.timestamps.wakeEpoch};
    const box=document.getElementById('hoststates');
    o.buttons=box?Array.from(box.children).map(x=>x.getAttribute('data-host-state')):[];
    out.t15=o;
  })();

  /* ============ 16 预览页自动初始化 + 36 项自检面板 ============ */
  (function test16(){
    const o={};
    const inf=window.__info?window.__info():null;
    o.ready=!!(inf&&inf.state&&inf.state.ready);
    const hud=document.getElementById('hud');
    o.hud=hud?hud.textContent:'';
    const rows=Array.from(document.querySelectorAll('#selftest .st-item'));
    o.items=rows.length;
    o.pass=rows.filter(x=>x.getAttribute('data-status')==='PASS').length;
    o.fail=rows.filter(x=>x.getAttribute('data-status')==='FAIL').length;
    const sum=document.querySelector('#selftest .st-summary');
    o.summary=sum?sum.textContent:'';
    o.overlayButtons=Array.from(document.querySelectorAll('#overlaymodes button')).map(b=>({id:b.id,text:b.textContent,overlay:b.getAttribute('data-overlay'),on:b.classList.contains('on')}));
    o.overlayMode=inf&&inf.state?inf.state.overlayMode:null;
    out.t16=o;
  })();

  /* ============ 17 断链态清空 base 导航/绿灯/时间/座舱 ============ */
  (function test17(){
    const o={};
    const base=baseSig('T1-nav');
    INFO.runtime.reset();
    const normal=renderInfo('T1-nav', base, 0.5, 1000);
    const merged=INFO.VehState.toSignal(base, snap({link:'down'}), {sameClockDomain:true});
    const f=INFO.signal.normalize(merged,1000);
    INFO.runtime.reset();
    const down=renderInfo('T1-nav', merged, 0.5, 1000);
    o.merged={nav:merged.nav==null?null:merged.nav,light:merged.light==null?null:merged.light,clock:merged.clock==null?null:merged.clock,cabin:merged.cabin==null?null:merged.cabin,guideState:merged.guideState==null?null:merged.guideState};
    o.vis={navCard:!!f.visibility.navCard,ring:!!f.visibility.ring,time:!!f.visibility.time,cabinWing:!!f.visibility.cabinWing};
    o.diff=diffPixels(normal,down,0,0,W,H);
    o.regionDiff={
      time:diffPixels(normal,down,1850,70,2190,165),
      navCard:diffPixels(normal,down,1600,72,2416,224),
      ring:diffPixels(normal,down,1100,132,1210,212),
      cabin:diffPixels(normal,down,3080,40,3920,244)
    };
    out.t17=o;
  })();

  /* ============ 18 唤醒 releasing 中途重新触发：续接斜坡不闪帧（3 轮，均保持半途） ============ */
  (function test18(){
    const o={};
    INFO.runtime.reset();
    const sOn=baseSig('T0',{gear:'D',speedKmh:30,ready:true,door:{row1Left:false}});
    const sOff=baseSig('T0',{gear:'D',speedKmh:30,ready:true,door:{row1Left:true}});
    const obs=(s,c)=>INFO.runtime.observe(INFO.signal.normalize(s,c),c);
    let clock=1000;
    const snapAlpha=()=>{const w=INFO.runtime.wakeState(clock);return w?{wing:w.alpha.wing,mode:w.alpha.mode,time:w.alpha.time,releasing:!!w.releasing,startAt:w.startAt}:null;};
    let maxDelta=0; const rounds=[];
    const stepDelta=(a,b)=>{if(!a||!b)return;for(const l of ['wing','mode','time'])maxDelta=Math.max(maxDelta,Math.abs(b[l]-a[l]));};
    for(let r=0;r<3;r++){
      INFO.runtime.reset(); clock=1000; obs(sOn,clock);
      for(let f=0;f<4;f++){const p=snapAlpha();clock+=1000/60;obs(sOn,clock);stepDelta(p,snapAlpha());}
      const before=snapAlpha();
      obs(sOff,clock);
      const atBreak=snapAlpha();
      for(let f=0;f<3;f++){const p=snapAlpha();clock+=1000/60;obs(sOff,clock);stepDelta(p,snapAlpha());}
      const pre=snapAlpha();
      obs(sOn,clock);
      const at=snapAlpha();
      stepDelta(pre,at);
      rounds.push({before,atBreak,pre,at});
      for(let f=0;f<2;f++){const p=snapAlpha();clock+=1000/60;obs(sOn,clock);stepDelta(p,snapAlpha());}
    }
    o.wakeResume={maxDelta:+maxDelta.toFixed(4),rounds};
    out.t18=o;
  })();

  /* ============ 19 告示牌条件清除：复用既有 140ms 线性淡出，不单帧硬切 ============ */
  (function test19(){
    const o={};
    INFO.runtime.reset();
    const base=baseSig('T1-cruise',{gear:'D'});
    const cond=baseSig('T1-cruise',{gear:'D',tires:{fl:{kpa:240},fr:{kpa:240},rl:{kpa:190},rr:{kpa:240}}});
    renderInfo('T1-cruise', cond, 0.5, 1000);
    const on=INFO.runtime.alertState(1200);
    const dOn=renderInfo('T1-cruise', cond, 0.5, 1200);
    renderInfo('T1-cruise', base, 0.5, 1200);           // 条件消失同刻：进入淡出，不硬切
    const atClear=INFO.runtime.alertState(1200);
    const stClear=INFO.runtime.getState().p1.alert;
    const dClear=renderInfo('T1-cruise', base, 0.5, 1200);
    const mid=INFO.runtime.alertState(1270);
    renderInfo('T1-cruise', base, 0.5, 1216);
    const st1216=INFO.runtime.getState().p1.alert;
    /* 用 α 通道度量「单帧突变」：RGB 在 α 0↔1 边缘会因预乘/反预乘跳 255，不能代表可见量突变 */
    const alphaDelta=(A,B)=>{ let max=0,n40=0; for(let i=3;i<A.length;i+=4){ const d=Math.abs(A[i]-B[i]); if(d>max)max=d; if(d>40)n40++; } return {max,n40}; };
    const step=1000/60; let maxFrameDiff=0, maxAlphaDelta=0, big40=0, prev=dClear, lastAt1333=null, worst=null;
    for(let c=1216.6666667; c<1340; c+=step){
      const cur=renderInfo('T1-cruise', base, 0.5, c);
      maxFrameDiff=Math.max(maxFrameDiff, diffPixels(prev,cur,0,0,W,H));
      const fd=alphaDelta(prev,cur);
      if(fd.max>maxAlphaDelta){ maxAlphaDelta=fd.max; worst={c:+c.toFixed(2),max:fd.max,n40:fd.n40}; }
      if(fd.n40>big40) big40=fd.n40;
      prev=cur;
      if(c<=1333.34) lastAt1333=INFO.runtime.alertState(c);
    }
    const d1340=renderInfo('T1-cruise', base, 0.5, 1340);
    maxFrameDiff=Math.max(maxFrameDiff, diffPixels(prev,d1340,0,0,W,H));
    { const fd=alphaDelta(prev,d1340); if(fd.max>maxAlphaDelta){maxAlphaDelta=fd.max;worst={c:1340,max:fd.max,n40:fd.n40};} if(fd.n40>big40) big40=fd.n40; }
    const at1340=INFO.runtime.alertState(1340);
    const stDone=INFO.runtime.getState().p1.alert;
    INFO.runtime.reset();
    renderInfo('T1-cruise', base, 0.5, 500);
    const dBase=renderInfo('T1-cruise', base, 0.5, 1340);
    const endDiff=diffPixels(d1340,dBase,0,0,W,H);
    const hardCut=alphaDelta(dOn,dBase);
    o.alertClear={on:!!on,onEnv:on?+on.env.toFixed(4):null,
      atClear:!!atClear,atClearEnv:atClear?+atClear.env.toFixed(4):null,atClearDim:atClear?+atClear.dimK.toFixed(4):null,
      exiting:stClear.exiting,activeAtClear:stClear.active,condAtClear:!!stClear.cond,keyAtClear:stClear.key,
      sameFrameDiff:diffPixels(dOn,dClear,0,0,W,H),
      midEnv:mid?+mid.env.toFixed(4):null,midDim:mid?+mid.dimK.toFixed(4):null,
      stillAt132:!!lastAt1333,at1216Active:st1216.active,end:at1340==null?null:at1340,
      doneActive:stDone.active,doneCond:stDone.cond,doneKey:stDone.key,
      maxFrameDiff,maxAlphaDelta,big40,worst,hardCut:{max:hardCut.max,n40:hardCut.n40},endDiff};
    out.t19=o;
  })();

  /* ============ 20 宿主状态切换无残留（unaligned→empty，60ms 后） ============ */
  await (async function test20(){
    const o={};
    window.__setHostState('empty');
    await new Promise(r=>setTimeout(r,80));
    const ref=pageData().slice();
    window.__setHostState('unaligned');
    await new Promise(r=>setTimeout(r,420));
    window.__setHostState('empty');
    await new Promise(r=>setTimeout(r,60));
    const after=pageData().slice();
    let diff=0;
    for(let i=0;i<ref.length;i+=4){
      if(ref[i]!==after[i]||ref[i+1]!==after[i+1]||ref[i+2]!==after[i+2]||ref[i+3]!==after[i+3]) diff++;
    }
    o.hostSwitch={diff,state:window.__info().state};
    window.__setHostState('off');
    await new Promise(r=>setTimeout(r,20));
    out.t20=o;
  })();

  /* ============ 21 实车叠层预览：洞内暗底/0 墨、光场差分 0、发丝线渐入、__frame 不变 ============ */
  (function test21(){
    const o={};
    const base0=baseSig('T1-cruise',{gear:'D',ready:true,speedKmh:0});
    const base60=baseSig('T1-cruise',{gear:'D',ready:true,speedKmh:60});
    INFO.runtime.reset();
    INFO_PREVIEW.renderScene(1.0,{info:true, signal:base0, runtimeClockMs:1000, realCarOverlay:true});
    const d0=pageData().slice();
    INFO.runtime.reset();
    INFO_PREVIEW.renderScene(1.0,{info:true, signal:base60, runtimeClockMs:1000, realCarOverlay:true});
    const d60=pageData().slice();
    let holeDiff=0, holeNonDark=0;
    for(let y=0;y<H;y++) for(let x=0;x<1042;x++){
      const i=(y*W+x)*4;
      if(d0[i]!==d60[i]||d0[i+1]!==d60[i+1]||d0[i+2]!==d60[i+2]||d0[i+3]!==d60[i+3]) holeDiff++;
      if(d0[i]!==10||d0[i+1]!==10||d0[i+2]!==10) holeNonDark++;
    }
    INFO.runtime.reset();
    INFO_PREVIEW.renderScene(1.0,{info:true, signal:base60, runtimeClockMs:1000});
    const dFull=pageData().slice();
    const lumaAtPx=(d,x,y)=>{const i=(y*W+x)*4;return 0.2126*d[i]+0.7152*d[i+1]+0.0722*d[i+2];};
    const hair={
      full1042:+lumaAtPx(dFull,1042,172).toFixed(2), ov1042:+lumaAtPx(d60,1042,172).toFixed(2),
      full1074:+lumaAtPx(dFull,1074,172).toFixed(2), ov1074:+lumaAtPx(d60,1074,172).toFixed(2),
      ov1058:+lumaAtPx(d60,1058,172).toFixed(2)
    };
    window.__setOverlayMode('full');
    const fA=window.__frame(1.0);
    window.__setOverlayMode('car');
    const fB=window.__frame(1.0);
    window.__setOverlayMode('full');
    o.overlay={holeDiff,holeNonDark,hair,fadeW:32,frameSame:fA===fB};
    out.t21=o;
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
      'typeof window.__init === "function" && typeof INFO !== "undefined" && !!INFO.runtime && !!INFO.VehState && !!(window.__info && window.__info().state && window.__info().state.ready)');
    const autoInit = await cdp.evalJs('(function(){const i=window.__info?window.__info():null;const rows=Array.from(document.querySelectorAll("#selftest .st-item"));return {ready:!!(i&&i.state&&i.state.ready),hud:document.getElementById("hud")?document.getElementById("hud").textContent:"",items:rows.length,pass:rows.filter(x=>x.getAttribute("data-status")==="PASS").length};})()');
    const initRes = await cdp.evalJs('window.__init()', true);
    const R = await cdp.evalJs(PAGE_TESTS, true);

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

    /* 9 */
    const t9 = R.t9;
    const lt = t9.latch, hb = t9.heartbeat;
    A.push(record('9-A1 首帧锁存 offset 不随包抖动重算；心跳复用旧 monoMs 不重算、按 lastRxLocalMs 刷新新鲜度；>1500ms 丢包 stale 清车辆字段并过渡',
      lt.off1 === -49000 && lt.off2 === -49000 && lt.latched === true && lt.aligned === true &&
      lt.nav1 === 900 && lt.nav2 === 900 && lt.age1 === 0 && lt.age2 === 0 &&
      hb.off === -49000 && hb.age === 0 && hb.nav === 900 && hb.ageTick === 1000 &&
      hb.staleAge === 1501 && hb.stale === true && hb.gear === null && hb.speed === null && hb.ready === null &&
      hb.timestamps === null && hb.linkSettings === null && hb.mode === null && hb.guideState === null &&
      hb.frameStale === true && hb.transition && hb.transition.to === 'T0',
      JSON.stringify({ latch: lt, heartbeat: hb }),
      'offset=-49000 恒定；心跳 age=0；tick 6501 → stale 清空 + T1→T0'));
    const un = t9.unaligned, ur = t9.unalignedRuntime;
    A.push(record('9-A2 未校准（clockDomain 不受支持）aligned=false 共享时间戳置 null；runtime 忽略并只打一次 aligned=false 日志、走本地边沿',
      un.aligned === false && un.latched === true && un.supported === false &&
      un.nav === null && un.charge === null && un.wake === null && un.offset === -49000 &&
      ur.startAt === 1000 && ur.logCount === 1 &&
      ur.sync.navStartMono === null && ur.sync.chargingChangedAt === null && ur.sync.wakeEpoch === null,
      JSON.stringify({ unaligned: un, runtime: ur }),
      'aligned=false；三个时间戳 null；日志仅 1 次；startAt=1000 本地'));
    B.push({ name: '9-B 宿主桥时钟/新鲜度', value: t9 });

    /* 10 */
    const t10 = R.t10, fd = t10.fields;
    A.push(record('10-A1 字段级 stale：doors/tiresKPa/hvac/light 逐字段判定，不因组 stale 丢整组；hvac.ac 缺失不影响 fan/tempL',
      fd.doors && fd.doors.row1Left === false && fd.doors.trunk === true && fd.doors.row1Right === undefined &&
      fd.tires && fd.tires.fl === 250 && fd.tires.fr === 250 && fd.tires.rl === 190 && fd.tires.rr === undefined &&
      fd.hvac && fd.hvac.fanKnown === true && fd.hvac.fanLevel === 3 && fd.hvac.acOn === null &&
      fd.fanKnown === true && fd.fanLevel === 3 && fd.acOn === null &&
      fd.cabinAcTemp === 22 && fd.cabinOutdoor === 18 &&
      fd.vehicleLight && fd.vehicleLight.low === true && fd.vehicleLight.high === null && fd.vehicleLight.mode === 1 &&
      fd.alert && fd.alert.key === 'tire' && fd.alert.detail.includes('左后'),
      JSON.stringify(fd),
      'fr/rr/ac/high 失效被剔除；其余成员保留；rl 低压告警'));
    A.push(record('10-A2 告示牌按单轮/单门新鲜度：仅 stale 轮低压不报，组 stale 内新鲜单门仍报；link down 清 mode/guideState/linkSettings/timestamps',
      t10.staleTireOnly.alert === null &&
      t10.freshDoorInStaleGroup.alert && t10.freshDoorInStaleGroup.alert.key === 'door' &&
      t10.freshDoorInStaleGroup.alert.detail.includes('主驾门') &&
      t10.freshDoorInStaleGroup.doors && t10.freshDoorInStaleGroup.doors.row1Left === true &&
      t10.linkDownClear.mode === null && t10.linkDownClear.guideState === null &&
      t10.linkDownClear.linkSettings === null && t10.linkDownClear.timestamps === null && t10.linkDownClear.gear === null,
      JSON.stringify(t10),
      'stale rr 不报；新鲜 fl 报主驾门；link down 四项全清'));
    B.push({ name: '10-B 字段级 stale', value: t10 });

    /* 11 */
    const t11 = R.t11;
    A.push(record('11-A1 压暗绝对上限：R+静息、R+告示牌均保持 0.28，不叠乘到 0.078',
      t11.rRest.active === true && t11.rRest.ratio > 0.9 && t11.rRest.ratio < 1.1 &&
      t11.rAlert.alert === true && t11.rAlert.ratio > 0.9 && t11.rAlert.ratio < 1.1,
      JSON.stringify({ rRest: t11.rRest, rAlert: t11.rAlert }),
      'R 基线 lane α0.28；叠静息/告示牌 ratio≈1（非 0.28）'));
    A.push(record('11-A2 压暗优先级 告示牌 > 余风 > 静息 > 唤醒：告示牌压下仍可见时间；余风按 clusterAlpha 覆盖静息',
      t11.alertOverWake.timeInkWithWake > 0 && t11.alertOverWake.maxWithWake > 20 &&
      t11.alertOverWake.maxWithWake / Math.max(1, t11.alertOverWake.maxAlertOnly) > 0.6 &&
      t11.afterbreezeOverRest.restActive === true && t11.afterbreezeOverRest.wingActive === true &&
      Math.abs(t11.afterbreezeOverRest.clusterAlpha - 0.5) < 0.06 &&
      Math.abs(t11.afterbreezeOverRest.ratio - t11.afterbreezeOverRest.clusterAlpha) < 0.12,
      JSON.stringify({ alertOverWake: t11.alertOverWake, afterbreezeOverRest: t11.afterbreezeOverRest }),
      '告示牌+唤醒 time 仍可见（≈0.28）；余风+静息 cabin ratio≈clusterAlpha≈0.5'));
    B.push({ name: '11-B 压暗优先级', value: t11 });

    /* 12 */
    const t12 = R.t12;
    A.push(record('12-A1 唤醒中途条件破坏：进入 release 从当前 α 渐回 1，不瞬回 α=1 闪帧',
      t12.noSnap === true && t12.wakeBreak.atReleasing === true &&
      t12.wakeBreak.at && t12.wakeBreak.at.mode < 0.7 && t12.wakeBreak.next && t12.wakeBreak.next.mode < 1 &&
      t12.wakeBreak.end === null,
      JSON.stringify(t12.wakeBreak),
      'break 同刻保持当前 mode α 并 releasing；下一帧平滑上升；240ms 后结束'));
    B.push({ name: '12-B 唤醒释放', value: t12 });

    /* 13 */
    const t13 = R.t13;
    A.push(record('13-A1 speed=null 退出低速冻结态，heldMs 固定不随 clock 增长，相位连续前进',
      t13.speedNull.frozenAt1s === true && t13.speedNull.frozenAfterNull === false &&
      t13.speedNull.laneStep > 0.45 && t13.speedNull.laneStep < 0.55 &&
      t13.speedNull.bgStep > 0.45 && t13.speedNull.bgStep < 0.55,
      JSON.stringify(t13.speedNull), 'frozen=false；0.5s 相位步进≈0.5'));
    B.push({ name: '13-B speed=null', value: t13 });

    /* 14 */
    const t14 = R.t14;
    A.push(record('14-A1 v2 switches 权威并派生 linkSettings 投影（camelCase + dayNight/dayNightSource/mapLaneMode）；!lyrics⇒immersive=false；预演不变式',
      t14.v2Authoritative.switches.lyrics === false && t14.v2Authoritative.switches.immersive === false &&
      t14.v2Authoritative.imm === false &&
      t14.v2Authoritative.linkSettings.nav === true && t14.v2Authoritative.linkSettings.lyrics === false &&
      t14.v2Authoritative.linkSettings.immersive === false && t14.v2Authoritative.linkSettings.musicWing === false &&
      t14.v2Authoritative.linkSettings.dayNight === 'night' &&
      t14.v2Authoritative.linkSettings.dayNightSource === 'manual' &&
      t14.v2Authoritative.linkSettings.mapLaneMode === 'lane' &&
      t14.previewInvariant.a1 === false && t14.previewInvariant.p1 === null && t14.previewInvariant.nav1 === true &&
      t14.previewInvariant.a2 === false && t14.previewInvariant.p2 === null &&
      t14.previewInvariant.a3 === true && t14.previewInvariant.p3 === false && t14.previewInvariant.imm3 === false &&
      t14.onlySwitches.linkSettings && t14.onlySwitches.linkSettings.nav === true &&
      t14.onlySwitches.linkSettings.cruise === false && t14.onlySwitches.linkSettings.musicWing === false &&
      t14.onlySwitches.linkSettings.modeTag === false && t14.onlySwitches.linkSettings.dayNight === null &&
      t14.onlySwitches.linkSettings.dayNightSource === null && t14.onlySwitches.linkSettings.mapLaneMode === null &&
      t14.previewSanitized.switches.immersive === false && t14.previewSanitized.switchesPreview.immersive === false &&
      t14.previewSanitized.linkSettings.immersive === false &&
      t14.invalidClears.linkSettings === null && t14.invalidClears.timestamps === null &&
      t14.invalidClears.mode === null && t14.invalidClears.guideState === null && t14.invalidClears.gear === null,
      JSON.stringify(t14), '投影一致；不变式成立；imm 双层兜底 false；仅 switches 可派生；非法快照清旧投影'));
    B.push({ name: '14-B 开关投影', value: t14 });

    /* 15 */
    const t15 = R.t15;
    A.push(record('15-A1 预览页宿主桥模拟流四态（加载/空/断链/未校准）可用且按钮齐全',
      t15.states.join(',') === 'loading,empty,link-down,unaligned' &&
      t15.buttons.join(',') === 'off,loading,empty,link-down,unaligned' &&
      t15.loading.loading === true && t15.loading.gear === null &&
      t15.empty.gear === null && t15.empty.guide === 'idle' &&
      t15.linkDown.link === 'down' && t15.linkDown.gear === null && t15.linkDown.guide === null &&
      t15.unaligned.domain === 'wallClock' && t15.unaligned.aligned === false && t15.unaligned.wake === null,
      JSON.stringify(t15), '四态按钮与信号语义齐全'));
    B.push({ name: '15-B 模拟流四态', value: t15 });

    /* 16 */
    const t16 = R.t16;
    A.push(record('16-A1 预览页打开自动 __init（不调用手动初始化）且 36 项自检面板逐项显示 PASS/FAIL',
      autoInit.ready === true && autoInit.hud !== '初始化…' && autoInit.items === 36 && autoInit.pass === 36 &&
      initRes && initRes.ok === true && t16.ready === true &&
      t16.items === 36 && t16.pass === 36 && t16.fail === 0 && /36\/36 PASS/.test(t16.summary) &&
      t16.overlayButtons.length === 2 && t16.overlayMode === 'full' &&
      t16.overlayButtons[0].overlay === 'full' && t16.overlayButtons[1].overlay === 'car' &&
      t16.overlayButtons[0].on === true,
      JSON.stringify({ autoInit, t16 }),
      '自动初始化 ready；HUD 非初始化…；36/36 PASS；全幅母版/实车叠层按钮默认全幅'));
    B.push({ name: '16-B 自动初始化与自检面板', value: { autoInit, t16 } });

    /* 17 */
    const t17 = R.t17;
    A.push(record('17-A1 断链态清空 base 的导航距离/绿灯/时间/座舱：无 266m/21:47 残留，画面与正常 T1-nav 明显不同',
      t17.merged.nav === null && t17.merged.light === null && t17.merged.clock === null && t17.merged.cabin === null && t17.merged.guideState === null &&
      t17.vis.navCard === false && t17.vis.ring === false && t17.vis.time === false && t17.vis.cabinWing === false &&
      t17.diff > 5000 && t17.regionDiff.time > 0 && t17.regionDiff.navCard > 0 && t17.regionDiff.ring > 0 && t17.regionDiff.cabin > 0,
      JSON.stringify(t17),
      'nav/light/clock/cabin 全 null；四区可见性 false；与正常 T1-nav 差异大'));
    B.push({ name: '17-B 断链清值', value: t17 });

    /* 18 */
    const t18 = R.t18;
    const wr = t18.wakeResume;
    const roundOk = wr.rounds.length === 3 && wr.rounds.every(r =>
      r.atBreak && r.atBreak.releasing === true &&
      r.pre && r.at &&
      Math.abs(r.at.wing - r.pre.wing) < 1e-9 && Math.abs(r.at.mode - r.pre.mode) < 1e-9 && Math.abs(r.at.time - r.pre.time) < 1e-9 &&
      r.at.startAt !== undefined && r.at.startAt !== null);
    A.push(record('18-A1 唤醒 releasing 中途重新触发：按当前各层 α 反算 startAt 续接，3 轮单帧 Δα 不突跳',
      roundOk && wr.maxDelta < 0.12,
      JSON.stringify(wr),
      '3 轮 retrigger 同刻 α 连续；maxDelta<0.12'));
    B.push({ name: '18-B 唤醒续接', value: wr });

    /* 19 */
    const t19 = R.t19;
    A.push(record('19-A1 告示牌条件清除：复用既有 140ms 线性淡出（同刻 Δ0、中点 env≈0.5、140ms 后清 cond/active），不单帧硬切',
      t19.alertClear.on === true && t19.alertClear.atClear === true &&
      t19.alertClear.atClearEnv === 1 && Math.abs(t19.alertClear.atClearDim - 0.28) < 0.001 &&
      t19.alertClear.exiting === true && t19.alertClear.activeAtClear === true &&
      t19.alertClear.sameFrameDiff === 0 &&
      Math.abs(t19.alertClear.midEnv - 0.5) < 0.03 && Math.abs(t19.alertClear.midDim - 0.64) < 0.03 &&
      t19.alertClear.at1216Active === true && t19.alertClear.stillAt132 === true &&
      t19.alertClear.end === null && t19.alertClear.doneActive === false &&
      t19.alertClear.doneCond === null && t19.alertClear.doneKey === null &&
      t19.alertClear.maxAlphaDelta <= 40 && t19.alertClear.big40 === 0 &&
      t19.alertClear.hardCut.max >= 120 && t19.alertClear.hardCut.n40 > 5000 &&
      t19.alertClear.maxAlphaDelta * 3 < t19.alertClear.hardCut.max &&
      t19.alertClear.endDiff === 0,
      JSON.stringify(t19.alertClear),
      '清除同刻 env=1/Δ0；70ms env=0.5/dimK=0.64；132ms 仍活跃；140ms 清空回基准；逐帧最大 Δα≤40 且 >40 像素 0（硬切 Δα≈209、>40 像素 13982）；回基准 0 差异'));
    B.push({ name: '19-B 告示释放', value: t19 });

    /* 20 */
    const t20 = R.t20;
    A.push(record('20-A1 宿主状态切换（unaligned→empty）重置 runtime，60ms 后无千像素级残留',
      t20.hostSwitch.state.hostMode === 'empty' && t20.hostSwitch.diff < 1000,
      JSON.stringify(t20.hostSwitch),
      '60ms 后与干净 empty 基准差异 <1000 px'));
    B.push({ name: '20-B 宿主切换', value: t20 });

    /* 21 */
    const t21 = R.t21;
    const ov = t21.overlay;
    A.push(record('21-A1 实车叠层预览：洞 [0,0,1042,284] 暗底 0 墨且车速光场洞内差分 0；发丝线 32px 渐入；__frame 不变',
      ov.holeNonDark === 0 && ov.holeDiff === 0 && ov.fadeW === 32 &&
      ov.hair.full1042 - ov.hair.ov1042 > 10 &&
      Math.abs(ov.hair.ov1074 - ov.hair.full1074) < 1.5 &&
      ov.hair.ov1058 > ov.hair.ov1042 + 5 && ov.hair.ov1058 < ov.hair.ov1074 &&
      ov.frameSame === true,
      JSON.stringify(ov),
      '洞内全 RGB(10,10,10) 且差分 0；y172 x1042 无发丝线、x1074 恢复 0.12；__frame 前后一致'));
    B.push({ name: '21-B 实车叠层', value: t21 });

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
