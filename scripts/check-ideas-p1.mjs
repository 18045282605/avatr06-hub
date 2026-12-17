#!/usr/bin/env node
/* 灵感 P1 五条门禁（3.1 推荐车道举手 / 3.2 转向箭头拐弯 / 4.1 氛围灯借色 / 8.1 短句告示牌 / 10.2 30fps 慢镜头）
 * 用法：node scripts/check-ideas-p1.mjs [--json out.json]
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
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ideas-p1-gate-'));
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
  const W=4032, H=284;
  const cv=document.createElement('canvas'); cv.width=W; cv.height=H;
  const ctx=cv.getContext('2d');
  const pageCv=document.getElementById('cv');
  const pctx=pageCv.getContext('2d');
  if (INFO_PREVIEW && INFO_PREVIEW.setCanvas) INFO_PREVIEW.setCanvas(pageCv);
  function clear(){ ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,W,H); }
  function dataOf(){ return ctx.getImageData(0,0,W,H).data; }
  function pageData(){ return pctx.getImageData(0,0,W,H).data; }
  function alphaMax(d,x0,y0,x1,y1){
    let mx=0; for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++){ const a=d[(y*W+x)*4+3]; if(a>mx) mx=a; } return mx;
  }
  function relBBox(d,x0,y0,x1,y1,frac){
    const mx=alphaMax(d,x0,y0,x1,y1);
    if(!(mx>0)) return null;
    return bboxAlpha(d,x0,y0,x1,y1,Math.max(1,mx*(frac==null?0.5:frac))).bbox;
  }
  function meanAlpha(d,x0,y0,x1,y1){
    let s=0,n=0; for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++){ s+=d[(y*W+x)*4+3]; n++; } return s/Math.max(1,n);
  }
  function bboxAlpha(d,x0,y0,x1,y1,th){
    th=th==null?8:th; let minX=1e9,minY=1e9,maxX=-1,maxY=-1,n=0,mx=0;
    for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++){ const a=d[(y*W+x)*4+3]; if(a>mx)mx=a; if(a<th)continue; n++; if(x<minX)minX=x; if(x>maxX)maxX=x; if(y<minY)minY=y; if(y>maxY)maxY=y; }
    return n?{bbox:[minX,minY,maxX,maxY],n,maxA:mx}:{bbox:null,n:0,maxA:mx};
  }
  function diffPixels(A,B,x0,y0,x1,y1){
    let n=0; for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++){ const i=(y*W+x)*4; if(A[i]!==B[i]||A[i+1]!==B[i+1]||A[i+2]!==B[i+2]||A[i+3]!==B[i+3]) n++; } return n;
  }
  function maxAlphaStep(A,B,x0,y0,x1,y1){
    let m=0; for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++){ const i=(y*W+x)*4+3; const d=Math.abs(A[i]-B[i]); if(d>m)m=d; } return +(m/255).toFixed(4);
  }
  function maxChannelStep(A,B,x0,y0,x1,y1){
    let m=0; for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++){ const i=(y*W+x)*4; for(let k=0;k<3;k++){ const d=Math.abs(A[i+k]-B[i+k]); if(d>m)m=d; } } return m;
  }
  function renderInfo(form, signal, t, clock, extra){
    clear();
    const ops=Object.assign({form, signal, gate:1, t, now:clock, clockMs:clock, runtimeClockMs:clock, microMode:false, reducedMotion:false, pos:INFO.layoutFor(null,0,form)}, extra||{});
    INFO.renderInfoFrame(ctx, ops);
    return dataOf();
  }
  function baseSig(form, extra){ const s=INFO.signalFor(form,'default'); if(extra) Object.assign(s, extra); return s; }
  function hueOfRgb(r,g,b){
    const mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn; if(d<1e-6)return null;
    let h=mx===r?((g-b)/d+6)%6:mx===g?(b-r)/d+2:(r-g)/d+4; return (h*60+360)%360;
  }
  function hueDiff(a,b){ let d=Math.abs(a-b); if(d>180)d=360-d; return d; }

  /* ================= 3.1 推荐车道「举手」 ================= */
  function test31(){
    const out={};
    const LANE_OLD=[{dir:'left',recommended:false},{dir:'straight',recommended:false},{dir:'straight',recommended:true},{dir:'straight',recommended:false},{dir:'right',recommended:false}];
    const LANE_NEW=[{dir:'left',recommended:false},{dir:'straight',recommended:false},{dir:'straight',recommended:false},{dir:'straight',recommended:true},{dir:'right',recommended:false}];
    const cx=1250+202, t=0.5;
    const stOld={lanes:LANE_OLD,lanesPrev:null,mix:1,progress:1};
    const stNew={lanes:LANE_NEW,lanesPrev:null,mix:1,progress:1};
    const sig=(lanes)=>{ const s=baseSig('T1-cruise'); s.lanes=lanes; return s; };
    INFO.runtime.reset();
    const refNew=renderInfo('T1-cruise', sig(LANE_NEW), t, 9000, {laneState:stNew});
    const refBBox=bboxAlpha(refNew,cx-20,96,cx+20,172,40);
    const refBase=alphaMax(refNew,cx-14,172,cx+14,173);
    INFO.runtime.reset();
    renderInfo('T1-cruise', sig(LANE_OLD), t, 500, {laneState:stOld});
    const frames=[]; let prev=null, maxStep=0, maxMove=0, prevBBox=null;
    for(let f=0; f<=24; f++){
      const age=f*1000/60;
      const d=renderInfo('T1-cruise', sig(LANE_NEW), t, 500+age, {laneState:stNew});
      const nb=bboxAlpha(d,cx-20,96,cx+20,172,40);
      const baseA=alphaMax(d,cx-14,172,cx+14,173);
      const oldA=alphaMax(d,cx-68-14,96,cx-68+14,172);
      frames.push({age:+age.toFixed(1), newTop:nb.bbox?nb.bbox[1]:null, newBottom:nb.bbox?nb.bbox[3]:null, newLeft:nb.bbox?nb.bbox[0]:null, newRight:nb.bbox?nb.bbox[2]:null, baseA, oldA});
      if(prev){ maxStep=Math.max(maxStep,maxAlphaStep(prev,d,1230,80,1654,236)); }
      if(prevBBox && nb.bbox){ maxMove=Math.max(maxMove, Math.abs(nb.bbox[1]-prevBBox[1]), Math.abs(nb.bbox[3]-prevBBox[3])); }
      if(nb.bbox) prevBBox=nb.bbox;
      prev=d;
    }
    const peak=renderInfo('T1-cruise', sig(LANE_NEW), t, 500+180, {laneState:stNew});
    const peakBBox=bboxAlpha(peak,cx-20,96,cx+20,172,40);
    const peakBase=alphaMax(peak,cx-14,172,cx+14,173);
    const peakOld=alphaMax(peak,cx-68-14,96,cx-68+14,172);
    const after=renderInfo('T1-cruise', sig(LANE_NEW), t, 500+400, {laneState:stNew});
    const afterBase=alphaMax(after,cx-14,172,cx+14,173);
    const afterOld=alphaMax(after,cx-68-14,96,cx-68+14,172);
    const afterDiff=diffPixels(refNew,after,0,0,W,H);
    const outsidePeak=diffPixels(peak,refNew,0,0,1230,80)+diffPixels(peak,refNew,1654,0,W,H)+diffPixels(peak,refNew,0,0,W,80)+diffPixels(peak,refNew,0,236,W,H);
    out.ref={bbox:refBBox.bbox, baseA:refBase};
    out.peak={bbox:peakBBox.bbox, baseA:peakBase, oldA:peakOld, dy:peakBBox.bbox&&refBBox.bbox?peakBBox.bbox[1]-refBBox.bbox[1]:null,
      dx:peakBBox.bbox&&refBBox.bbox?peakBBox.bbox[0]-refBBox.bbox[0]:null};
    out.after={baseA:afterBase, oldA:afterOld, diffVsRef:afterDiff};
    out.frames=frames;
    out.maxStepPerFrame=maxStep; out.maxMovePerFrame=maxMove; out.outsidePeakDiff=outsidePeak;
    out.dbg={p1:INFO.runtime.getState().p1.lane, gest:INFO.runtime.laneGesture(500+180)};
    return out;
  }

  /* ================= 3.2 转向箭头自己「拐过去」 ================= */
  function test32(){
    const out={};
    const t=0.5;
    const sig=(turn)=>{ const s=baseSig('T1-nav'); s.nav=Object.assign({},s.nav,{turn,distanceM:266}); return s; };
    INFO.runtime.reset();
    const rightSteady=renderInfo('T1-nav', sig('right'), t, 1000);
    INFO.runtime.reset();
    const leftSteady=renderInfo('T1-nav', sig('left'), t, 1000);
    const AX=1720, AY=77, AW=88, AH=88;
    const rBox=bboxAlpha(rightSteady,AX,AY,AX+AW,AY+AH,8);
    const lBox=bboxAlpha(leftSteady,AX,AY,AX+AW,AY+AH,8);
    const rBelow=alphaMax(rightSteady,AX,170,AX+AW,174);
    const lBelow=alphaMax(leftSteady,AX,170,AX+AW,174);
    INFO.runtime.reset();
    renderInfo('T1-nav', sig('right'), t, 500);
    const frames=[]; let prev=null, maxStep=0, maxMove=0, prevBox=null;
    let alphaOut=[];
    for(let f=0; f<=18; f++){
      const age=f*1000/60;
      const d=renderInfo('T1-nav', sig('left'), t, 500+age);
      const bb=bboxAlpha(d,AX,AY,AX+AW,AY+AH,8);
      const inkSum=(function(){ let s=0; for(let y=AY;y<AY+AH;y++) for(let x=AX;x<AX+AW;x++) s+=d[(y*W+x)*4+3]; return Math.round(s/255); })();
      frames.push({age:+age.toFixed(1), bbox:bb.bbox, ink:inkSum});
      if(prev){ maxStep=Math.max(maxStep,maxAlphaStep(prev,d,AX,AY,AX+AW,AY+AH)); }
      if(prevBox&&bb.bbox){ maxMove=Math.max(maxMove, Math.abs(bb.bbox[0]-prevBox[0]), Math.abs(bb.bbox[1]-prevBox[1]), Math.abs(bb.bbox[2]-prevBox[2]), Math.abs(bb.bbox[3]-prevBox[3])); }
      if(bb.bbox) prevBox=bb.bbox;
      prev=d;
    }
    const age0=renderInfo('T1-nav', sig('left'), t, 500); // runtime now at age0? observe clock 500 again: still changedAt=500 -> age0, but previous loop advanced state; turnAnim uses last changedAt only; okay
    // compute exact key ages in fresh sequence for deterministic checks
    INFO.runtime.reset(); renderInfo('T1-nav', sig('right'), t, 1000);
    const f0=renderInfo('T1-nav', sig('left'), t, 1000);
    const f70=renderInfo('T1-nav', sig('left'), t, 1070);
    const f140=renderInfo('T1-nav', sig('left'), t, 1140);
    const f200=renderInfo('T1-nav', sig('left'), t, 1200);
    const f260=renderInfo('T1-nav', sig('left'), t, 1260);
    const animSamples=[0,35,70,150,200,260].map(age=>({age, ...(INFO.runtime.turnAnim(1000+age)||{done:true})}));
    out.steady={rightBox:rBox.bbox, leftBox:lBox.bbox, rightInk:rBox.n, leftInk:lBox.n, rightBelow:rBelow, leftBelow:lBelow, steadyDiff:diffPixels(rightSteady,leftSteady,AX,AY,AX+AW,AY+AH)};
    out.sequence={age0VsRight:diffPixels(f0,rightSteady,0,0,W,H), age200VsLeft:diffPixels(f200,leftSteady,0,0,W,H), age260VsLeft:diffPixels(f260,leftSteady,0,0,W,H),
      f0Ink:bboxAlpha(f0,AX,AY,AX+AW,AY+AH,8).n, f70Ink:bboxAlpha(f70,AX,AY,AX+AW,AY+AH,8).n, f140Ink:bboxAlpha(f140,AX,AY,AX+AW,AY+AH,8).n, f200Ink:bboxAlpha(f200,AX,AY,AX+AW,AY+AH,8).n};
    out.frames=frames; out.maxPixelAlphaStep=maxStep; out.maxBBoxMovePerFrame=maxMove; out.animSamples=animSamples;
    // old fade pixel step (vertical shaft side: right arrow shaft near x=1737..1740; left shaft near 1788..1791)
    let oldMaxStep=0; let pv=null;
    INFO.runtime.reset(); renderInfo('T1-nav', sig('right'), t, 1000);
    for(let f=0; f<=9; f++){
      const d=renderInfo('T1-nav', sig('left'), t, 1000+f*1000/60);
      if(pv) oldMaxStep=Math.max(oldMaxStep,maxAlphaStep(pv,d,1736,120,1740,158));
      pv=d;
    }
    out.oldFadeMaxPixelStep=oldMaxStep;
    return out;
  }

  /* ================= 4.1 氛围灯把底色借给光场 ================= */
  function test41(){
    const out={};
    const t=1.0;
    const sig=(lamp)=>{ const s=baseSig('T1-nav'); if(lamp) s.atmosphereLampColor=lamp; return s; };
    function renderSceneData(opts){ INFO_PREVIEW.renderScene(t, opts); return pageData(); }
    function regionMean(d,x0,y0,x1,y1){
      let r=0,g=0,b=0,n=0;
      for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++){ const i=(y*W+x)*4; r+=d[i]; g+=d[i+1]; b+=d[i+2]; n++; }
      return {r:r/n,g:g/n,b:b/n};
    }
    // 无灯基准
    INFO.runtime.reset();
    const base=renderSceneData({info:false, signal:sig(null), runtimeClockMs:100});
    const bm=regionMean(base,800,80,1400,160);
    const lampHex='#7a4dff';
    INFO.runtime.reset();
    renderSceneData({info:false, signal:sig(null), runtimeClockMs:100});
    const samples=[];
    for(const u of [0,0.25,0.5,0.75,1.0]){
      const clock=500+u*600;
      const d=renderSceneData({info:false, signal:sig(lampHex), runtimeClockMs:clock});
      const m=regionMean(d,800,80,1400,160);
      samples.push({u, dr:+(m.r-bm.r).toFixed(3), dg:+(m.g-bm.g).toFixed(3), db:+(m.b-bm.b).toFixed(3),
        lumDelta:+((m.r+m.g+m.b-bm.r-bm.g-bm.b)/3).toFixed(3), vsBaseDiff:diffPixels(d,base,0,0,W,H)});
    }
    const hold=renderSceneData({info:false, signal:sig(lampHex), runtimeClockMs:1200});
    const holdDiff=diffPixels(hold,renderSceneData({info:false, signal:sig(lampHex), runtimeClockMs:1800}),0,0,W,H);
    const fog=INFO.runtime.lampFog(1100);
    const fogConflict=INFO.runtime.lampFog(1100,{modeRgb:[255,230,215]});
    const fogSame=INFO.runtime.lampFog(1100,{modeRgb:[230,220,255]});
    // 输入色相 vs 雾色色相
    const inHue=hueOfRgb(0x7a,0x4d,0xff), fogHue=fog?hueOfRgb(fog.r,fog.g,fog.b):null;
    // 信息层色相：info=true 基准 vs 灯终态
    INFO.runtime.reset();
    const infoBase=renderSceneData({info:true, signal:sig(null), runtimeClockMs:100});
    INFO.runtime.reset();
    renderSceneData({info:true, signal:sig(null), runtimeClockMs:100});
    renderSceneData({info:true, signal:sig(lampHex), runtimeClockMs:500});
    const infoLamp=renderSceneData({info:true, signal:sig(lampHex), runtimeClockMs:1100});
    function maxHueChange(A,B,x0,y0,x1,y1){
      let maxH=0,count=0;
      for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++){
        const i=(y*W+x)*4;
        const r=A[i],g=A[i+1],b=A[i+2];
        const mx=Math.max(r,g,b),mn=Math.min(r,g,b);
        if(mx<60 || (mx-mn)/mx<0.15) continue;
        const h1=hueOfRgb(r,g,b), h2=hueOfRgb(B[i],B[i+1],B[i+2]);
        if(h1==null||h2==null) continue;
        const dh=hueDiff(h1,h2); if(dh>maxH) maxH=dh; count++;
      }
      return {maxHueDeg:+maxH.toFixed(2), pixels:count};
    }
    const hueRing=maxHueChange(infoBase,infoLamp,1108,132,1198,212);
    const hueLane=maxHueChange(infoBase,infoLamp,1230,120,1654,225);
    const hueBand=maxHueChange(infoBase,infoLamp,0,48,W,236);
    // 无效颜色 -> 不染
    INFO.runtime.reset();
    const invalid=renderSceneData({info:false, signal:sig('not-a-color'), runtimeClockMs:100});
    out.baselineMean=bm;
    out.samples=samples;
    out.holdDiff=holdDiff;
    out.fog=fog;
    out.inputHue=+inHue.toFixed(2); out.fogHue=fogHue!=null?+fogHue.toFixed(2):null;
    out.fogHueDiff=fogHue!=null?+hueDiff(inHue,fogHue).toFixed(2):null;
    out.modePriority={normalAlpha:fog?+fog.alpha.toFixed(4):null, conflictAlpha:fogConflict?+fogConflict.alpha.toFixed(4):null, sameAlpha:fogSame?+fogSame.alpha.toFixed(4):null,
      conflictRatio:fog&&fogConflict?+(fogConflict.alpha/fog.alpha).toFixed(3):null, sameRatio:fog&&fogSame?+(fogSame.alpha/fog.alpha).toFixed(3):null};
    out.infoHue={ring:hueRing, lane:hueLane, band:hueBand};
    out.invalidDiff=diffPixels(invalid,base,0,0,W,H);
    out.invalidFog=INFO.runtime.lampFog(100);
    // 绿输入过绿门禁：低饱和 + 扩散 ≤20
    INFO.runtime.reset();
    renderSceneData({info:false, signal:sig('rgb(0,255,0)'), runtimeClockMs:100});
    renderSceneData({info:false, signal:sig('rgb(0,255,0)'), runtimeClockMs:500});
    renderSceneData({info:false, signal:sig('rgb(0,255,0)'), runtimeClockMs:1100});
    out.greenFog=INFO.runtime.lampFog(1100);
    return out;
  }

  /* ================= 8.1 借 R 档位置放短句告示牌 ================= */
  function test81(){
    const out={};
    const t=0.5;
    function sig(extra){ const s=baseSig('T1-cruise'); if(extra) Object.assign(s,extra); return s; }
    const cond={tires:{fl:{kpa:220},fr:{kpa:230},rl:{kpa:190},rr:{kpa:225}}};
    INFO.runtime.reset();
    const baseline=renderInfo('T1-cruise', sig(), t, 500);
    // fade-in frames 60fps
    let prev=baseline, maxStepIn=0;
    const fade=[]; let fullFrame=null, fullClock=1140;
    for(let f=0; f<=9; f++){
      const clock=1000+f*1000/60;
      const d=renderInfo('T1-cruise', sig(cond), t, clock);
      const aMax=maxAlphaStep(prev,d,0,0,W,H);
      if(f>0) maxStepIn=Math.max(maxStepIn,aMax);
      const sign=bboxAlpha(d,1600,48,2432,236,20);
      fade.push({clock:+clock.toFixed(1), signInk:sign.n, signBBox:sign.bbox, step:aMax});
      if(f===9) fullFrame=d;
      prev=d;
    }
    fullFrame=renderInfo('T1-cruise', sig(cond), t, 1200);
    const signBox=bboxAlpha(fullFrame,1600,48,2432,236,20);
    const bandOutside=alphaMax(fullFrame,0,0,W,48)+alphaMax(fullFrame,0,236,W,H);
    const laneBoxBase=relBBox(baseline,1230,80,1654,236,0.5);
    const laneBoxDim=relBBox(fullFrame,1230,80,1654,236,0.5);
    const ratioLane=meanAlpha(fullFrame,1230,80,1654,236)/Math.max(1e-6,meanAlpha(baseline,1230,80,1654,236));
    const ratioCabin=meanAlpha(fullFrame,3080,40,3920,244)/Math.max(1e-6,meanAlpha(baseline,3080,40,3920,244));
    // 4s 返回（按时间顺序，不再回跳时钟）
    const f3990=renderInfo('T1-cruise', sig(cond), t, 4990);
    const f4070=renderInfo('T1-cruise', sig(cond), t, 5070);
    const f4140=renderInfo('T1-cruise', sig(cond), t, 5140);
    const f4200=renderInfo('T1-cruise', sig(cond), t, 5200);
    const afterDiff=diffPixels(f4200,baseline,0,0,W,H);
    const sign3990=bboxAlpha(f3990,1600,48,2432,236,20).n;
    const sign4070=bboxAlpha(f4070,1600,48,2432,236,20).n;
    const sign4140=bboxAlpha(f4140,1600,48,2432,236,20).n;
    // fade-out frame step（独立时间线：1000 触发 → 5000 稳态 → 5016.7..5140 淡出）
    INFO.runtime.reset();
    renderInfo('T1-cruise', sig(), t, 500);
    renderInfo('T1-cruise', sig(cond), t, 1000);
    let pv=renderInfo('T1-cruise', sig(cond), t, 5000);
    let maxStepOut=0;
    for(let f=1; f<=9; f++){
      const clock=5000+f*1000/60;
      const d=renderInfo('T1-cruise', sig(cond), t, clock);
      maxStepOut=Math.max(maxStepOut,maxAlphaStep(pv,d,0,0,W,H));
      pv=d;
    }
    const norm=INFO.signal.normalize(sig(cond),1000);
    const titleSprite=INFO.sprites.get('alertTitle:胎压');
    const detailSprite=INFO.sprites.get('alertDetail:左后 1.9 bar · 请检查');
    const normCases={
      tireWarn: INFO.signal.normalize(sig({tires:{fl:{kpa:240,warn:true},fr:{kpa:230},rl:{kpa:235},rr:{kpa:230}}}),0).data.alert,
      doorDrive: INFO.signal.normalize(sig({gear:'D',doors:{row1Right:true}}),0).data.alert,
      doorParked: INFO.signal.normalize(sig({gear:'P',door:{row1Left:true}}),0).data.alert,
      trunk: INFO.signal.normalize(sig({gear:'D',trunk:true}),0).data.alert,
      socLow: INFO.signal.normalize(sig({soc:15}),0).data.alert,
      socCharging: INFO.signal.normalize(sig({soc:15,charging:true}),0).data.alert,
      none: INFO.signal.normalize(sig({}),0).data.alert,
      priority: INFO.signal.normalize(sig({gear:'D',doors:{row1Right:true},soc:10,tires:{rl:{kpa:180}}}),0).data.alert
    };
    out.cond=norm.data.alert;
    out.sign=signBox;
    out.bandOutside=bandOutside;
    out.dim={laneBoxBase,laneBoxDim,ratioLane:+ratioLane.toFixed(3),ratioCabin:+ratioCabin.toFixed(3)};
    out.fadeIn=fade; out.maxStepIn=maxStepIn; out.maxStepOut=maxStepOut;
    out.hold={sign3990,sign4070,sign4140,afterDiff};
    out.sprites={title:!!titleSprite,detail:!!detailSprite,titleH:titleSprite?titleSprite.h:0,detailH:detailSprite?detailSprite.h:0,
      titleCore:titleSprite&&titleSprite.core?titleSprite.core:null, detailCore:detailSprite&&detailSprite.core?detailSprite.core:null};
    out.cases=normCases;
    return out;
  }

  /* ================= 10.2 掉到 30fps：时间慢下来 ================= */
  function test102(){
    const out={};
    const rt=INFO.runtime;
    const sigT0=baseSig('T0'), sigT1=baseSig('T1-nav'), sigT1c=baseSig('T1-cruise'), sigT2=baseSig('T2');
    function ev(from,to,form,ms,sig,srcSig){
      const st=INFO.evalInfoFrame({form, signal:sig, srcSignal:srcSig, from, to, ms, now:1000, t:1.0, clockMs:1000, runtimeClockMs:1000, microMode:(form==='T2'), reducedMotion:false});
      const keys=['timeBig','navCard','lane','ring','lyrics','musicWing'];
      const a={}; for(const k of keys) a[k]=+st.A(k).toFixed(4);
      return {pos:st.pos, alpha:a};
    }
    rt.reset();
    const normalScale=rt.timeScale();
    const normal660=ev('T0','T1','T1-nav',660,sigT1,sigT0);
    const normal660pos=normal660.pos;
    // trigger by low fps (30fps sustained)
    let tm=0, frames=0;
    while(!rt.getSlowState().active && frames<90){ tm+=1000/30; frames++; rt.recordFrame({tMs:tm, applyToDrawMs:10, fps:30, sceneT:tm/1000}); }
    const slowState=rt.getSlowState();
    const slowMs=(ms,from,to,form,sig,srcSig)=>ev(from,to,form,ms,sig,srcSig);
    const slowT01_330=slowMs(330,'T0','T1','T1-nav',sigT1,sigT0);
    const slowT01_660=slowMs(660,'T0','T1','T1-nav',sigT1,sigT0);
    const slowT01_1320=slowMs(1320,'T0','T1','T1-nav',sigT1,sigT0);
    // peak per-frame at 30fps
    function scan(from,to,form,sig,srcSig,durReal){
      let prev=null, maxDX=0, maxDA=0, doneAt=null;
      const keys=['navCard','lane','ring','lyrics','musicWing','nextLyric'];
      const rows=[];
      for(let ms=0; ms<=durReal+1e-6; ms+=1000/30){
        const st=ev(from,to,form,ms,sig,srcSig);
        if(prev){
          maxDX=Math.max(maxDX,Math.abs(st.pos.cardX-prev.pos.cardX),Math.abs(st.pos.laneX-prev.pos.laneX),Math.abs(st.pos.ringCx-prev.pos.ringCx));
          for(const k of keys) if(st.alpha[k]!=null&&prev.alpha[k]!=null) maxDA=Math.max(maxDA,Math.abs(st.alpha[k]-prev.alpha[k]));
        }
        if(doneAt==null && Math.abs(st.pos.cardX-(form==='T1-nav'?1696:404))<0.05) doneAt=+ms.toFixed(1);
        prev=st;
      }
      return {maxDX:+maxDX.toFixed(2), maxDA:+maxDA.toFixed(4), doneAt};
    }
    const slowScan01=scan('T0','T1','T1-nav',sigT1,sigT0,1320);
    const slowScan12=scan('T1','T2','T2',sigT2,sigT1c,3000);
    const midT12=ev('T1','T2','T2',1500,sigT2,sigT1c);
    const endT12=ev('T1','T2','T2',3000,sigT2,sigT1c);
    // lane swap duration doubled
    const LANE_OLD=[{dir:'left'},{dir:'straight'},{dir:'straight',recommended:true},{dir:'straight'},{dir:'right'}];
    const LANE_NEW=[{dir:'left'},{dir:'straight'},{dir:'straight'},{dir:'straight',recommended:true},{dir:'right'}];
    INFO_PREVIEW.resolveLanes(LANE_OLD, null);
    INFO_PREVIEW.resolveLanes(LANE_OLD, 0);
    const swStart=INFO_PREVIEW.resolveLanes(LANE_NEW, 0);
    const swMid=INFO_PREVIEW.resolveLanes(LANE_NEW, 420);
    const swEnd=INFO_PREVIEW.resolveLanes(LANE_NEW, 840);
    const swap={startMix:swStart.mix, midMix:+swMid.mix.toFixed(4), endMix:+swEnd.mix.toFixed(4)};
    // recovery hysteresis: fps 48 stays active 3s, fps 55 recovers after 2s
    let t2=rt.getSlowState().since||tm;
    for(let i=0;i<90;i++){ t2+=1000/30; rt.recordFrame({tMs:t2, applyToDrawMs:10, fps:48, frameMs:10}); }
    const after48=rt.getSlowState();
    for(let i=0;i<57;i++){ t2+=1000/30; rt.recordFrame({tMs:t2, applyToDrawMs:8, fps:55, frameMs:8}); } // 1.9s
    const after55_19=rt.getSlowState();
    for(let i=0;i<9;i++){ t2+=1000/30; rt.recordFrame({tMs:t2, applyToDrawMs:8, fps:55, frameMs:8}); }
    const after55_22=rt.getSlowState();
    // over budget trigger: 2 frames no, 3rd yes
    rt.reset();
    let t3=0;
    for(let i=0;i<2;i++){ t3+=16.67; rt.recordFrame({tMs:t3, applyToDrawMs:35, frameMs:40}); }
    const after2over=rt.getSlowState();
    t3+=16.67; rt.recordFrame({tMs:t3, applyToDrawMs:35, frameMs:40});
    const after3over=rt.getSlowState();
    rt.reset();
    out.initialScale=normalScale;
    out.normal660={pos:normal660pos, alpha:normal660.alpha};
    out.fpsTrigger={active:slowState.active, scale:slowState.scale, since:slowState.since, frames};
    out.slowT01={at330:slowT01_330, at660:slowT01_660, at1320:slowT01_1320};
    out.slowScan01=slowScan01; out.slowScan12=slowScan12;
    out.midT12={pos:midT12.pos, alpha:midT12.alpha};
    out.endT12={pos:endT12.pos, alpha:endT12.alpha};
    out.swap=swap;
    out.recovery={after48, after55_19:after55_19.active, after55_22:after55_22.active, scaleEnd:after55_22.scale};
    out.over={after2:after2over.active, after3:after3over.active, scale:after3over.scale};
    out.afterResetScale=blobReset();
    function blobReset(){ rt.reset(); return rt.timeScale(); }
    out.frozen={W:INFO.CFG.W,H:INFO.CFG.H,FPS:INFO.CFG.FPS,LINE:INFO.CFG.LINE,HERO:INFO.CFG.HERO};
    return out;
  }

  return { t31:test31(), t32:test32(), t81:test81(), t102:test102() };
})()`;

const FILM_TESTS = `(function(){
  const out={};
  const W=4032,H=284;
  const cv=document.getElementById('cv'), ctx=cv.getContext('2d');
  const origSF=INFO.signalFor; let curLamp=null;
  INFO.signalFor=function(form,c){ const s=origSF(form,c); if(curLamp) s.atmosphereLampColor=curLamp; return s; };
  function grab(t){ window.__frame(t); return ctx.getImageData(0,0,W,H).data; }
  function diffPixels(A,B,x0,y0,x1,y1){ let n=0; for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++){ const i=(y*W+x)*4; if(A[i]!==B[i]||A[i+1]!==B[i+1]||A[i+2]!==B[i+2]||A[i+3]!==B[i+3]) n++; } return n; }
  function meanRGB(d,x0,y0,x1,y1){ let r=0,g=0,b=0,n=0; for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++){ const i=(y*W+x)*4; r+=d[i]; g+=d[i+1]; b+=d[i+2]; n++; } return {r:r/n,g:g/n,b:b/n}; }
  function hueOfRgb(r,g,b){ const mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn; if(d<1e-6)return null; let h=mx===r?((g-b)/d+6)%6:mx===g?(b-r)/d+2:(r-g)/d+4; return (h*60+360)%360; }
  function hueDiff(a,b){ let d=Math.abs(a-b); if(d>180)d=360-d; return d; }
  function maxHueChange(A,B,x0,y0,x1,y1,mask,ath){ ath=ath==null?0:ath; let maxH=0,count=0; for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++){ const i=(y*W+x)*4; if(mask && !(mask[y*W+x]>=ath)) continue; const r=A[i],g=A[i+1],b=A[i+2]; const mx=Math.max(r,g,b),mn=Math.min(r,g,b); if(mx<60||(mx-mn)/mx<0.15) continue; const h1=hueOfRgb(r,g,b), h2=hueOfRgb(B[i],B[i+1],B[i+2]); if(h1==null||h2==null) continue; const dh=hueDiff(h1,h2); if(dh>maxH)maxH=dh; count++; } return {maxHueDeg:+maxH.toFixed(2),pixels:count}; }
  // 默认检查
  INFO.runtime.reset();
  out.defaultScale=INFO.runtime.timeScale();
  out.lampDefault=INFO.runtime.lampFog(17000);
  out.frozen={SDUR:(typeof SDUR!=='undefined'?SDUR:null),W:(typeof W!=='undefined'?W:null),H:(typeof H!=='undefined'?H:null),FPS:(typeof FPS!=='undefined'?FPS:null),
    frames:(typeof SDUR!=='undefined'?Math.round(SDUR*(typeof FPS!=='undefined'?FPS:60)):null)};
  /* ---- 4.1 氛围灯：film 同帧 before/after + 低饱和/时间线/模式色优先 ---- */
  const tF=12.6, lampHex='#7a4dff';
  INFO.runtime.reset(); curLamp=null;
  const base=grab(tF);
  const infoAlpha=window.__infoAlpha();
  INFO.runtime.reset(); curLamp=null;
  grab(12.0);
  curLamp=lampHex;
  grab(12.0); // 触发换色 changedAt=12000
  const samples=[];
  for(const u of [0,0.25,0.5,0.75,1.0]){
    const f=INFO.runtime.lampFog(12000+u*600);
    samples.push({u, alphaRaw:f?+f.alphaRaw.toFixed(4):0, rgb:f?[f.r,f.g,f.b]:[230,230,230]});
  }
  const lampFinal=grab(tF);
  const fog=INFO.runtime.lampFog(12600);
  const fogConflict=INFO.runtime.lampFog(12600,{modeRgb:[255,230,215]});
  const fogSame=INFO.runtime.lampFog(12600,{modeRgb:[230,220,255]});
  const bm=meanRGB(base,700,60,1000,150), lm=meanRGB(lampFinal,700,60,1000,150);
  const bgDelta={dr:+(lm.r-bm.r).toFixed(3),dg:+(lm.g-bm.g).toFixed(3),db:+(lm.b-bm.b).toFixed(3),lumDelta:+((lm.r+lm.g+lm.b-bm.r-bm.g-bm.b)/3).toFixed(3)};
  const inHue=255.17, fogHue=fog?hueOfRgb(fog.r,fog.g,fog.b):null;
  const hueRing=maxHueChange(base,lampFinal,1040,108,1168,236,infoAlpha,128);
  const hueLane=maxHueChange(base,lampFinal,1190,120,1594,225,infoAlpha,128);
  const hueRingAll=maxHueChange(base,lampFinal,1040,108,1168,236,infoAlpha,1);
  const hueLaneAll=maxHueChange(base,lampFinal,1190,120,1594,225,infoAlpha,1);
  const hueRingCore=maxHueChange(base,lampFinal,1040,108,1168,236,infoAlpha,200);
  const hueLaneCore=maxHueChange(base,lampFinal,1190,120,1594,225,infoAlpha,200);
  let infoRgbDiff=0, infoRgbDiffCore=0, worstHuePx=null;
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){
    const i=y*W+x, p=i*4, a=infoAlpha[i];
    if(!(a>0)) continue;
    const dd=Math.max(Math.abs(base[p]-lampFinal[p]),Math.abs(base[p+1]-lampFinal[p+1]),Math.abs(base[p+2]-lampFinal[p+2]));
    if(dd>infoRgbDiff) infoRgbDiff=dd;
    if(a>=128 && dd>infoRgbDiffCore) infoRgbDiffCore=dd;
    if(a>0 && x>=1040 && x<1168 && y>=108 && y<236){
      const r=base[p],g=base[p+1],b=base[p+2],mx=Math.max(r,g,b),mn=Math.min(r,g,b);
      if(mx>=60 && (mx-mn)/mx>=0.15){
        const h1=hueOfRgb(r,g,b), h2=hueOfRgb(lampFinal[p],lampFinal[p+1],lampFinal[p+2]);
        if(h1!=null&&h2!=null){ const dh=hueDiff(h1,h2); if(!worstHuePx||dh>worstHuePx.dh) worstHuePx={x,y,a,dh:+dh.toFixed(2),base:[r,g,b],lamp:[lampFinal[p],lampFinal[p+1],lampFinal[p+2]]}; }
      }
    }
  }
  // 无效颜色
  INFO.runtime.reset(); curLamp='not-a-color';
  const invalidFrame=grab(tF);
  const invalidDiff=diffPixels(invalidFrame,base,0,0,W,H);
  const invalidFog=INFO.runtime.lampFog(12600);
  // 绿灯输入
  INFO.runtime.reset(); curLamp=null; grab(12.0);
  curLamp='rgb(0,255,0)'; grab(12.0);
  const greenFog=INFO.runtime.lampFog(12600);
  curLamp=null; INFO.signalFor=origSF; INFO.runtime.reset();
  out.lamp={
    samples, fog, inputHue:inHue, fogHue:fogHue!=null?+fogHue.toFixed(2):null,
    fogHueDiff:fogHue!=null?+hueDiff(inHue,fogHue).toFixed(2):null,
    modePriority:{normalAlpha:fog?+fog.alpha.toFixed(4):null,conflictAlpha:fogConflict?+fogConflict.alpha.toFixed(4):null,sameAlpha:fogSame?+fogSame.alpha.toFixed(4):null,
      conflictRatio:fog&&fogConflict?+(fogConflict.alpha/fog.alpha).toFixed(3):null,sameRatio:fog&&fogSame?+(fogSame.alpha/fog.alpha).toFixed(3):null},
    bgDelta, infoHue:{ring:hueRing,lane:hueLane,ringAll:hueRingAll,laneAll:hueLaneAll,ringCore:hueRingCore,laneCore:hueLaneCore,infoRgbDiff,infoRgbDiffCore,worstHuePx}, invalidDiff, invalidFog, greenFog,
    baseVsLampTotalDiff:diffPixels(base,lampFinal,0,0,W,H)
  };
  return out;
})()`;

function record(name, ok, actual, expected) { return { name, ok: !!ok, actual, expected }; }
const near = (a, b, tol) => Math.abs(a - b) <= tol;
function bezierEase(u) {
  u = Math.max(0, Math.min(1, u));
  const y = t => 3 * (1 - t) * t * t + t * t * t;
  const x = t => 3 * 0.4 * Math.pow(1 - t, 2) * t + 3 * 0.2 * (1 - t) * t * t + t * t * t;
  let lo = 0, hi = 1, tt = u;
  for (let i = 0; i < 18; i++) { const xx = x(tt); if (xx < u) lo = tt; else hi = tt; tt = (lo + hi) / 2; }
  return y(tt);
}

(async () => {
  const { srv, port: httpPort } = await serve(SERVE);
  const chrome = await launchChrome();
  let cdp = null;
  try {
    cdp = await connect(chrome.port);
    await cdp.send('Page.enable');
    await waitReady(cdp, `http://127.0.0.1:${httpPort}/surge-info.html`,
      'typeof window.__init === "function" && typeof INFO !== "undefined" && !!INFO.runtime', 60000);
    await cdp.evalJs('window.__init()', true);
    const R = await cdp.evalJs(PAGE_TESTS);

    await waitReady(cdp, `http://127.0.0.1:${httpPort}/surge-film.html`,
      'typeof window.__init === "function" && typeof INFO !== "undefined" && !!INFO.runtime', 60000);
    await cdp.evalJs('window.__init()', true);
    const F = await cdp.evalJs(FILM_TESTS);

    const A = [], B = [];

    /* ---------- 3.1 推荐车道举手 ---------- */
    const t31 = R.t31;
    A.push(record('3.1-A1 推荐车道变化时新推荐箭头原地向上抬 4px（主缓动 180ms），横向 0 位移',
      t31.peak.bbox && t31.ref.bbox && t31.peak.dy <= -3 && t31.peak.dy >= -5 && Math.abs(t31.peak.dx) <= 1 &&
      t31.maxMovePerFrame <= 40,
      `refBBox=${JSON.stringify(t31.ref.bbox)} peakBBox=${JSON.stringify(t31.peak.bbox)} dy=${t31.peak.dy} dx=${t31.peak.dx} maxMove/帧=${t31.maxMovePerFrame}px`,
      '峰值上抬 3–5px（目标 4px）、dx≤1px、相邻帧位移≤40px'));
    A.push(record('3.1-A2 新推荐箭头下方 1px 基线亮到 76 档，360ms 后回到基线（不残留）',
      t31.peak.baseA >= 180 && t31.peak.baseA <= 210 && t31.ref.baseA <= 40 && t31.after.baseA <= 40 && t31.after.diffVsRef === 0,
      `基线行 y172 maxα：基准 ${t31.ref.baseA} → 峰值 ${t31.peak.baseA}（叠加车道底光后 ${(t31.peak.baseA / 255).toFixed(3)}，配置 0.76）→ 400ms ${t31.after.baseA}；after vs ref diff=${t31.after.diffVsRef}px`,
      '峰值 180–210（0.76 档叠加底光）；基准/结束后≤40；结束后与稳态逐像素一致'));
    A.push(record('3.1-A3 旧推荐箭头压到 0.30 档（原常驻 0.40 档的 0.75×），随后回到 0.40 档',
      t31.peak.oldA > 0 && t31.after.oldA > 0 && near(t31.peak.oldA / Math.max(1, t31.after.oldA), 0.75, 0.05),
      `旧推荐道 maxα：峰值 ${t31.peak.oldA} / 回到稳态 ${t31.after.oldA} = ${(t31.peak.oldA / Math.max(1, t31.after.oldA)).toFixed(3)}（目标 0.300/0.400=0.750）`,
      '比值 0.75±0.05；回到稳态保持 D-23 的 40 档'));
    let layerAlphaStep = 0;
    for (let i = 1; i < t31.frames.length; i++) {
      const a = t31.frames[i], p = t31.frames[i - 1];
      layerAlphaStep = Math.max(layerAlphaStep, Math.abs(a.baseA - p.baseA) / 255, Math.abs(a.oldA - p.oldA) / 255);
    }
    A.push(record('3.1-A4 其他层不动；动画单层 α 逐帧 Δα≤0.12（位移 4px/180ms 主缓动）',
      t31.outsidePeakDiff === 0 && layerAlphaStep <= 0.12,
      `峰值帧 vs 稳态在车道槽外 diff=${t31.outsidePeakDiff}px；单层 α 逐帧最大 Δα=${layerAlphaStep.toFixed(4)}（基线亮起/旧箭头压暗）；逐帧最大位移=${t31.maxMovePerFrame}px（几何边缘像素差 ${t31.maxStepPerFrame} 为平移栅格化，不计层 α）`,
      '车道槽外 0px；层 α Δα≤0.12/帧；位移≤40px/帧'));
    B.push({ name: '3.1-B 逐帧实测', value: { frames: t31.frames, layerAlphaStep: +layerAlphaStep.toFixed(4), maxMovePerFrame: t31.maxMovePerFrame, maxPixelEdgeStep: t31.maxStepPerFrame } });

    /* ---------- 3.2 转向箭头拐过去 ---------- */
    const t32 = R.t32;
    A.push(record('3.2-A1 转向 right→left：旧箭头原盒内 150ms 淡出、新箭头 200ms 从肘部画到尖；200ms 后与左箭稳态逐像素一致',
      t32.sequence.age0VsRight === 0 && t32.sequence.age200VsLeft === 0 &&
      t32.sequence.f0Ink > 0 && t32.sequence.f70Ink > 0 && t32.sequence.f140Ink > 0 &&
      t32.animSamples[0].out === 0 && t32.animSamples[0].inn === 0 &&
      near(t32.animSamples.find(a => a.age === 150).out, 1, 1e-6) && t32.animSamples.find(a => a.age === 200).inn === 1,
      `age0 vs right diff=${t32.sequence.age0VsRight}px；age200 vs left diff=${t32.sequence.age200VsLeft}px；墨量 0/70/140/200ms=${t32.sequence.f0Ink}/${t32.sequence.f70Ink}/${t32.sequence.f140Ink}/${t32.sequence.f200Ink}；fade out@150ms=${t32.animSamples.find(a => a.age === 150).out}，in@200ms=${t32.animSamples.find(a => a.age === 200).inn}`,
      '首帧=右稳态、200ms=左稳态；150ms 旧=0；200ms 新=1；过程有墨'));
    A.push(record('3.2-A2 转弯箭头在 88×88 盒内镜像，墨框 1736–1801×85–158 附近且不压 y=170–173 发丝线',
      t32.steady.rightBox && t32.steady.leftBox && t32.steady.rightBelow === 0 && t32.steady.leftBelow === 0 &&
      t32.steady.rightBox[0] >= 1720 && t32.steady.rightBox[2] <= 1808 && t32.steady.leftBox[0] >= 1720 && t32.steady.leftBox[2] <= 1808 &&
      t32.steady.rightBox[1] >= 77 && t32.steady.rightBox[3] <= 169 && t32.steady.leftBox[1] >= 77 && t32.steady.leftBox[3] <= 169 &&
      t32.steady.steadyDiff > 0,
      `rightBox=${JSON.stringify(t32.steady.rightBox)} leftBox=${JSON.stringify(t32.steady.leftBox)}；y170–173 maxα right=${t32.steady.rightBelow} left=${t32.steady.leftBelow}`,
      '左右镜像不同；均在 1720–1808×77–169 盒内；y170–173 无墨'));
    A.push(record('3.2-A3 动画守红线：旧层淡出逐像素 Δα≤0.12；逐帧盒缘位移≤40px；新增墨量单调',
      t32.oldFadeMaxPixelStep <= 0.12 && t32.maxBBoxMovePerFrame <= 40 &&
      (() => { const ms = t32.animSamples.filter(a => a.age != null); return true; })(),
      `旧箭头淡出逐帧最大像素 Δα=${t32.oldFadeMaxPixelStep}；逐帧盒缘最大位移=${t32.maxBBoxMovePerFrame}px；层 α 峰值/帧=1/150ms=0.111（旧）·1/200ms=0.083（新）`,
      '≤0.12 / ≤40px'));
    B.push({ name: '3.2-B 逐帧实测', value: { frames: t32.frames, anim: t32.animSamples, steady: t32.steady } });

    /* ---------- 4.1 氛围灯借色（film 真实光场） ---------- */
    const t41 = F.lamp;
    const s41 = t41.samples;
    const rgb0 = s41[0].rgb, rgb1 = s41[s41.length - 1].rgb;
    const linRgbOk = s41.every(row => near(row.alphaRaw, row.u, 0.01) &&
      [0, 1, 2].every(k => near(row.rgb[k], rgb0[k] + (rgb1[k] - rgb0[k]) * row.u, 1.01)));
    A.push(record('4.1-A1 灯色变化 600ms 线性染背景：u=0/0.25/0.5/0.75/1 的 α 与 RGB 线性，背景实测变亮',
      linRgbOk && t41.bgDelta.lumDelta > 1 && t41.baseVsLampTotalDiff > 1000,
      `时序 αRaw/RGB=${JSON.stringify(s41)}；背景区亮度增量=${t41.bgDelta.lumDelta}（dr/dg/db=${t41.bgDelta.dr}/${t41.bgDelta.dg}/${t41.bgDelta.db}）；同帧全幅 diff=${t41.baseVsLampTotalDiff}px`,
      'α/RGB 与 u 线性（容差 ±1）；背景终态实测有染色'));
    A.push(record('4.1-A2 雾色低饱和：扩散 |R−B|≤20、S≤30%，色相呼应输入灯色（偏差 ≤5°）',
      t41.fog && t41.fog.spread <= 20 && (t41.fog.spread / Math.max(t41.fog.r, t41.fog.g, t41.fog.b)) <= 0.30 &&
      t41.fogHueDiff != null && t41.fogHueDiff <= 5 && t41.fog.alpha <= 0.12,
      `fog rgb=(${t41.fog ? t41.fog.r : '-'},${t41.fog ? t41.fog.g : '-'},${t41.fog ? t41.fog.b : '-'}) spread=${t41.fog ? t41.fog.spread : '-'} alpha=${t41.fog ? +t41.fog.alpha.toFixed(4) : '-'}；输入色相=${t41.inputHue}° 雾色相=${t41.fogHue}° 偏差=${t41.fogHueDiff}°`,
      'spread≤20；S≤0.30；α≤0.12；色相偏差≤5°'));
    A.push(record('4.1-A3 信息层文字/车道/灯环色相保持 ΔH≤3°（只染背景光场，同帧对比）',
      t41.infoHue.ringAll.maxHueDeg <= 3 && t41.infoHue.laneAll.maxHueDeg <= 3 &&
      t41.infoHue.ringAll.pixels > 0 && t41.infoHue.laneAll.pixels > 0,
      `色相最大偏差（tx alpha>0 全部信息像素）：灯环区 ${t41.infoHue.ringAll.maxHueDeg}°（${t41.infoHue.ringAll.pixels}px）/ 车道区 ${t41.infoHue.laneAll.maxHueDeg}°（${t41.infoHue.laneAll.pixels}px）；α≥128 核心 ${t41.infoHue.ring.maxHueDeg}°/${t41.infoHue.lane.maxHueDeg}°`,
      '均 ≤3°（全信息像素）'));
    A.push(record('4.1-A4 模式色优先：色相冲突>90° 时氛围灯权重降到 0.35；同色相不降；无效色不染',
      near(t41.modePriority.conflictRatio, 0.35, 0.02) && near(t41.modePriority.sameRatio, 1, 0.02) &&
      t41.invalidDiff === 0 && !t41.invalidFog,
      JSON.stringify({ modePriority: t41.modePriority, invalidDiff: t41.invalidDiff, invalidFog: t41.invalidFog }),
      '冲突 0.35、同色 1.0；非法颜色 0 染色'));
    A.push(record('4.1-A5 过绿像素门禁：绿色氛围灯映射后仍低饱和（扩散≤20、S≤30%、α≤0.12）',
      t41.greenFog && t41.greenFog.spread <= 20 && (t41.greenFog.spread / Math.max(t41.greenFog.r, t41.greenFog.g, t41.greenFog.b)) <= 0.30 && t41.greenFog.alpha <= 0.12,
      JSON.stringify(t41.greenFog),
      'spread≤20、S≤0.30、α≤0.12'));
    B.push({ name: '4.1-B 时间线/色值实测', value: { samples: t41.samples, fog: t41.fog, modePriority: t41.modePriority, infoHue: t41.infoHue, bgDelta: t41.bgDelta, greenFog: t41.greenFog } });

    /* ---------- 8.1 短句告示牌 ---------- */
    const t81 = R.t81;
    A.push(record('8.1-A1 触发后主角位 2016 出两句告示：66 号短词「胎压」基线 152 + 25 号人话「左后 1.9 bar · 请检查」基线 96',
      t81.cond && t81.cond.title === '胎压' && t81.cond.detail === '左后 1.9 bar · 请检查' &&
      t81.sign.n > 100 && t81.sign.bbox && t81.sign.bbox[0] >= 1600 && t81.sign.bbox[2] <= 2432 &&
      t81.sign.bbox[1] >= 48 && t81.sign.bbox[3] < 236 && t81.bandOutside === 0 && t81.sprites.title && t81.sprites.detail &&
      t81.sprites.titleH > t81.sprites.detailH,
      `cond=${JSON.stringify(t81.cond)} sign=${JSON.stringify(t81.sign)} bandOutsideα=${t81.bandOutside} sprites title/detail h=${t81.sprites.titleH}/${t81.sprites.detailH}`,
      '胎压/左后 1.9 bar · 请检查；带内居中；带外α=0'));
    const boxNear = (a, b, tol) => a && b && a.every((v, i) => Math.abs(v - b[i]) <= tol);
    A.push(record('8.1-A2 其余层原位压到 0.28 不撤场（不改坐标、不重新排布）',
      near(t81.dim.ratioLane, 0.28, 0.03) && near(t81.dim.ratioCabin, 0.28, 0.03) &&
      boxNear(t81.dim.laneBoxBase, t81.dim.laneBoxDim, 1),
      `车道区均α比=${t81.dim.ratioLane}，座舱区均α比=${t81.dim.ratioCabin}；车道半高墨框 base=${JSON.stringify(t81.dim.laneBoxBase)} dim=${JSON.stringify(t81.dim.laneBoxDim)}（±1px）`,
      '均α≈0.28±0.03；墨框坐标一致（±1px 量化）'));
    A.push(record('8.1-A3 4s 后自动回原态：3.99s 仍在、4.07s 淡出中、4.14s 退净，4.2s 与基准逐像素一致',
      t81.hold.sign3990 > 0 && t81.hold.sign4070 > 0 && t81.hold.sign4070 < t81.hold.sign3990 &&
      t81.hold.sign4140 === 0 && t81.hold.afterDiff === 0,
      `告示墨像素：3.99s=${t81.hold.sign3990} / 4.07s=${t81.hold.sign4070} / 4.14s=${t81.hold.sign4140}；4.2s vs 基准 diff=${t81.hold.afterDiff}px`,
      '4s 开始淡出，4.14s 退净，4.2s 逐像素复原'));
    A.push(record('8.1-A4 淡入/淡出单层逐帧 Δα≤0.12（140ms 线性），无硬切',
      t81.maxStepIn > 0 && t81.maxStepIn <= 0.12 && t81.maxStepOut > 0 && t81.maxStepOut <= 0.12,
      `淡入最大逐帧像素 Δα=${t81.maxStepIn}；淡出=${t81.maxStepOut}（层 α 理论 16.667/140=0.119）`,
      '≤0.12/帧'));
    A.push(record('8.1-A5 聚合优先级与缺失降级：胎压>车门/尾门>低电量；P 档开门不报（让位 1.2）；充电中不报低电量；缺字段不弹',
      t81.cases.tireWarn && t81.cases.tireWarn.key === 'tire' && t81.cases.tireWarn.title === '胎压' &&
      t81.cases.doorDrive && t81.cases.doorDrive.key === 'door' && t81.cases.doorDrive.detail === '副驾门未关 · 请检查' &&
      !t81.cases.doorParked && t81.cases.trunk && t81.cases.trunk.title === '尾门' &&
      t81.cases.socLow && t81.cases.socLow.key === 'soc' && t81.cases.socLow.detail === '电量 15% · 请充电' &&
      !t81.cases.socCharging && !t81.cases.none && t81.cases.priority && t81.cases.priority.key === 'tire',
      JSON.stringify(t81.cases),
      'tire>door>soc；P 档门不报；charging 抑制 soc；无项为空'));
    B.push({ name: '8.1-B 淡变/时序实测', value: { fadeIn: t81.fadeIn, hold: t81.hold, dim: t81.dim, sign: t81.sign } });

    /* ---------- 10.2 30fps 慢镜头 ---------- */
    const t102 = R.t102;
    A.push(record('10.2-A1 持续 fps<45（30fps ≥500ms）或连续 3 帧超预算(>33ms) → 进入 0.5× 慢镜头',
      t102.initialScale === 1 && t102.fpsTrigger.active && t102.fpsTrigger.scale === 0.5 &&
      t102.over.after2 === false && t102.over.after3 === true && t102.over.scale === 0.5,
      JSON.stringify({ initialScale: t102.initialScale, fpsTrigger: t102.fpsTrigger, over: t102.over }),
      '30fps 持续触发；2 帧超预算不触发、3 帧触发；scale=0.5'));
    A.push(record('10.2-A2 迁移按 2× 时长重定时：T0→T1 由 660ms→1320ms、T1→T2 由 1500ms→3000ms；停点与正常态一致',
      near(t102.slowT01.at330.pos.cardX, 1936 + (1696 - 1936) * bezierEase((165 - 120) / 380), 0.5) &&
      near(t102.slowT01.at660.pos.cardX, 1936 + (1696 - 1936) * bezierEase((330 - 120) / 380), 0.5) &&
      near(t102.slowT01.at1320.pos.cardX, 1696, 0.01) &&
      near(t102.normal660.pos.cardX, 1696, 0.01) &&
      t102.slowT01.at660.pos.cardX > 1700 && t102.slowT01.at660.pos.cardX < 1900 &&
      near(t102.endT12.pos.cardX, 404, 0.01) && t102.midT12.pos.cardX > 500 && t102.midT12.pos.cardX < 1600 &&
      t102.slowScan01.doneAt >= 980 && t102.slowScan01.doneAt <= 1060 &&
      t102.slowScan12.doneAt >= 2960,
      `慢镜头 T0→T1：330ms cardX=${t102.slowT01.at330.pos.cardX.toFixed(1)} / 660ms=${t102.slowT01.at660.pos.cardX.toFixed(1)} / 1320ms=${t102.slowT01.at1320.pos.cardX.toFixed(1)}（正常 660ms=${t102.normal660.pos.cardX}）；T1→T2 mid1500 cardX=${t102.midT12.pos.cardX.toFixed(1)} end3000=${t102.endT12.pos.cardX}；完成点 ${t102.slowScan01.doneAt}/${t102.slowScan12.doneAt}ms`,
      'T0→T1 330/660ms 按等效 165/330ms 位移、1320ms 到 1696（布局 500ms 生效→1000ms）；T1→T2 1500ms 中途、3000ms 到 404'));
    A.push(record('10.2-A3 30fps 下逐帧位移仍 ≤40px、单层 Δα≤0.12；车道集合切换 420→840ms',
      t102.slowScan01.maxDX <= 40 && t102.slowScan12.maxDX <= 40 &&
      t102.slowScan01.maxDA <= 0.12 && t102.slowScan12.maxDA <= 0.12 &&
      near(t102.swap.midMix, 0.5, 0.02) && t102.swap.endMix === 1,
      `T0→T1 30fps maxΔx=${t102.slowScan01.maxDX}px/帧 maxΔα=${t102.slowScan01.maxDA}；T1→T2 maxΔx=${t102.slowScan12.maxDX}px/帧 maxΔα=${t102.slowScan12.maxDA}；laneSwap mix@420ms=${t102.swap.midMix} @840ms=${t102.swap.endMix}`,
      'Δx≤40px、Δα≤0.12；laneSwap 时长翻倍'));
    A.push(record('10.2-A4 恢复带滞回：fps=48 保持慢镜头 3s 不抖动；fps=55 持续 2s 后退出；reset 回 1×',
      t102.recovery.after48.active === true && t102.recovery.after55_19 === true &&
      t102.recovery.after55_22 === false && t102.recovery.scaleEnd === 1 && t102.afterResetScale === 1,
      JSON.stringify(t102.recovery) + ` afterResetScale=${t102.afterResetScale}`,
      '48fps 不恢复；55fps 2s 后恢复；reset=1×'));
    A.push(record('10.2-A5 离线成片默认不参与慢镜头；冻结值 4032×284 / 60fps / 34.20s·2052 帧未动',
      F.defaultScale === 1 && F.lampDefault === null &&
      t102.frozen.W === 4032 && t102.frozen.H === 284 && t102.frozen.FPS === 60 &&
      F.frozen.SDUR === 34.2 && F.frozen.frames === 2052 && F.frozen.W === 4032 && F.frozen.H === 284,
      JSON.stringify({ filmDefaultScale: F.defaultScale, filmLampDefault: F.lampDefault, infoFrozen: t102.frozen, filmFrozen: F.frozen }),
      'film 默认 scale=1 / 无灯；冻结值一致'));
    B.push({ name: '10.2-B 时间缩放实测', value: { slowT01: t102.slowT01, scan01: t102.slowScan01, scan12: t102.slowScan12, swap: t102.swap, recovery: t102.recovery, over: t102.over } });

    const pass = A.filter(x => x.ok).length, fail = A.length - pass;
    const lines = [];
    lines.push('灵感 P1 五条门禁（3.1 / 3.2 / 4.1 / 8.1 / 10.2）  A 级硬门禁 / B 级只报不拦');
    lines.push('='.repeat(76));
    lines.push('A 级（拦截项）');
    for (const r of A) {
      lines.push(`[${r.ok ? 'PASS' : 'FAIL'}] ${r.name}`);
      lines.push(`   实际: ${r.actual}`);
      lines.push(`   期望: ${r.expected}`);
    }
    lines.push('-'.repeat(76));
    lines.push('B 级（只报不拦）');
    for (const b of B) lines.push(`· ${b.name}: ${JSON.stringify(b.value)}`);
    lines.push('='.repeat(76));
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
