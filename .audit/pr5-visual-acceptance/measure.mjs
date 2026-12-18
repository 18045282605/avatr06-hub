#!/usr/bin/env node
/* PR #5 视觉验收独立测量（只读，不改仓库）
 * 服务 /tmp/pr5-head/render，Chrome headless + CDP，取 canvas PNG 与像素统计。
 * 用法：node measure.mjs [outDir]
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { spawn } from 'node:child_process';

const ROOT = '/tmp/pr5-head';
const SERVE = path.join(ROOT, 'render');
const OUT = process.argv[2] || '/workspace/avatr06-hub-ysr3asy9/.audit/pr5-visual-acceptance';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.png': 'image/png' };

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
function findChrome() {
  const cands = [process.env.CHROME_PATH, '/opt/google/chrome/chrome', '/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/local/bin/chromium'].filter(Boolean);
  for (const c of cands) if (fs.existsSync(c)) return c;
  throw new Error('找不到 Chrome/Chromium');
}
async function launchChrome() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'pr5-accept-'));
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
  return { send, close: () => ws.close() };
}
const evalJs = async (cdp, expression, awaitPromise = true) => {
  const r = await cdp.send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true });
  if (r.exceptionDetails) throw new Error('页面异常：' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
  return r.result.value;
};

const PAGE_HELPERS = `(function(){
  const W=4032,H=284;
  function mk(){ const c=document.createElement('canvas'); c.width=W; c.height=H; return c; }
  function data(c){ return c.getContext('2d').getImageData(0,0,W,H).data; }
  function png(c){ return c.toDataURL('image/png'); }
  function renderSceneOn(form, opts){
    opts=opts||{};
    const st=INFO_PREVIEW.state;
    st.form=form; st.caseName=opts.caseName||'default'; st.skin=opts.skin||'night';
    st.transition=opts.transition||null;
    if(!opts.keepRuntime && INFO.runtime.reset) INFO.runtime.reset();
    const c=opts.canvas||mk();
    INFO_PREVIEW.setCanvas(c);
    const clock=opts.clock!=null?opts.clock:10000;
    const sig=opts.signal||INFO.signalFor(form, st.caseName);
    INFO_PREVIEW.renderScene(opts.t!=null?opts.t:0,{info:opts.info!==false, clockMs:clock, runtimeClockMs:clock, signal:sig, realCarOverlay:opts.overlay==='car'});
    return c;
  }
  function luma(d,i){ return 0.2126*d[i]+0.7152*d[i+1]+0.0722*d[i+2]; }
  function diffRegion(a,b,x0,y0,x1,y1,th){
    th=th==null?0:th; let n=0,sum=0,max=0;
    for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++){
      const i=(y*W+x)*4;
      const dd=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])+Math.abs(a[i+3]-b[i+3]);
      if(dd>max) max=dd;
      if(dd>th){ n++; sum+=dd; }
    }
    return {n,sum,max};
  }
  function inkVsPlate(on, off, x0,y0,x1,y1, th){
    th=th==null?3:th; let n=0,sum=0,max=0;
    for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++){
      const i=(y*W+x)*4;
      const dl=luma(on,i)-luma(off,i);
      if(dl>th){ n++; sum+=dl; if(dl>max) max=dl; }
    }
    return {n, sum:+sum.toFixed(2), max:+max.toFixed(2)};
  }
  function regionStats(d,x0,y0,x1,y1){
    let sr=0,sg=0,sb=0,sl=0,n=0,minL=1e9,maxL=-1;
    for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++){
      const i=(y*W+x)*4; sr+=d[i]; sg+=d[i+1]; sb+=d[i+2];
      const L=luma(d,i); sl+=L; if(L<minL)minL=L; if(L>maxL)maxL=L; n++;
    }
    return {meanRGB:[+(sr/n).toFixed(2),+(sg/n).toFixed(2),+(sb/n).toFixed(2)], meanLuma:+(sl/n).toFixed(3), minLuma:+minL.toFixed(2), maxLuma:+maxL.toFixed(2), n};
  }
  function holeStats(c){
    const d=data(c); let nonDark=0,sum=0,min=255,max=0;
    for(let y=0;y<H;y++) for(let x=0;x<1042;x++){
      const i=(y*W+x)*4;
      if(d[i]!==10||d[i+1]!==10||d[i+2]!==10||d[i+3]!==255) nonDark++;
      const L=luma(d,i); sum+=L; if(L<min)min=L; if(L>max)max=L;
    }
    return {pixels:1042*H, nonDark, meanLuma:+(sum/(1042*H)).toFixed(4), min:+min.toFixed(3), max:+max.toFixed(3)};
  }
  function rowPixels(c,y,x0,x1){
    const d=data(c); const out=[];
    for(let x=x0;x<=x1;x++){ const i=(y*W+x)*4; out.push([x,d[i],d[i+1],d[i+2]]); }
    return out;
  }
  function columnStats(c,x0,x1){
    const d=data(c); const out=[];
    for(let x=x0;x<=x1;x++){ let sl=0; for(let y=0;y<H;y++){ const i=(y*W+x)*4; sl+=luma(d,i); } out.push([x,+(sl/H).toFixed(3)]); }
    return out;
  }
  function savePng(c){ return png(c); }
  window.__acc={mk,data,png,renderSceneOn,luma,diffRegion,inkVsPlate,regionStats,holeStats,rowPixels,columnStats,savePng};
  return true;
})()`;

const results = {};
const shots = {};
function saveShot(name, dataUrl) {
  const b64 = dataUrl.replace(/^data:image\/png;base64,/, '');
  fs.writeFileSync(path.join(OUT, name), Buffer.from(b64, 'base64'));
  shots[name] = true;
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const { srv, port } = await serve(SERVE);
  const ch = await launchChrome();
  const cdp = await connect(ch.port);
  try {
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    const url = `http://127.0.0.1:${port}/surge-info.html?skin=night`;
    await cdp.send('Page.navigate', { url });
    for (let i = 0; i < 300; i++) {
      const ok = await evalJs(cdp, `!!(window.__info && window.__info().state && window.__info().state.ready)`);
      if (ok) break;
      await new Promise(r => setTimeout(r, 100));
    }
    await evalJs(cdp, `(async()=>{ if(document.fonts&&document.fonts.ready) await document.fonts.ready; return true; })()`);
    await evalJs(cdp, PAGE_HELPERS);

    /* ---------- V1 + V2：洞暗底、洞内差分、发丝线渐入 ---------- */
    const v1v2 = await evalJs(cdp, `(function(){
      const A=window.__acc, W=4032,H=284;
      const sigNav=INFO.signalFor('T1-nav','default');
      const cNav=A.renderSceneOn('T1-nav',{signal:sigNav,overlay:'car',clock:10000,t:0});
      const dNav=A.data(cNav);
      const cChg=A.renderSceneOn('CHG',{signal:INFO.signalFor('CHG','default'),overlay:'car',clock:10000,t:0});
      const dChg=A.data(cChg);
      const cNavFull=A.renderSceneOn('T1-nav',{signal:sigNav,overlay:'full',clock:10000,t:0});
      const dNavFull=A.data(cNavFull);
      /* 车速 0 vs 120 洞内差分 */
      const sig0=JSON.parse(JSON.stringify(sigNav)); sig0.speedKmh=0;
      const sig120=JSON.parse(JSON.stringify(sigNav)); sig120.speedKmh=120;
      const cS0=A.renderSceneOn('T1-nav',{signal:sig0,overlay:'car',clock:10000,t:0});
      const cS120=A.renderSceneOn('T1-nav',{signal:sig120,overlay:'car',clock:10000,t:0});
      const dS0=A.data(cS0), dS120=A.data(cS120);
      const holeT1=A.holeStats(cNav), holeChg=A.holeStats(cChg);
      const holeDiffNavChg=A.diffRegion(dNav,dChg,0,0,1042,284,0);
      const holeDiffSpeed=A.diffRegion(dS0,dS120,0,0,1042,284,0);
      /* 发丝线：y=172 行，car vs full 以及背景估计反算 alpha */
      const rowCar=A.rowPixels(cNav,172,1038,1080);
      const rowFull=A.rowPixels(cNavFull,172,1038,1080);
      const dCar=A.data(cNav), dFull=A.data(cNavFull);
      const bgRows=[168,169,170,171,173,174,175,176];
      function bgAt(x){ let s=0; for(const y of bgRows){ const i=(y*W+x)*4; s+=A.luma(dCar,i); } return s/bgRows.length; }
      const alphaProfile=[];
      for(let x=1040;x<=1078;x++){
        const i=(172*W+x)*4; const Lc=A.luma(dCar,i), Lf=A.luma(dFull,i);
        const bg=bgAt(x);
        alphaProfile.push({x, Lcar:+Lc.toFixed(3), Lfull:+Lf.toFixed(3), alphaEst:+(((Lc-bg)/Math.max(1,255-bg))).toFixed(5)});
      }
      /* 线性拟合 1042..1073（x=1042 期望 0；x=1074 期望 0.12） */
      const pts=alphaProfile.filter(p=>p.x>=1042&&p.x<=1074);
      let sx=0,sy=0,sxx=0,sxy=0; for(const p of pts){ const u=p.x-1042; sx+=u; sy+=p.alphaEst; sxx+=u*u; sxy+=u*p.alphaEst; }
      const nn=pts.length; const slope=(nn*sxy-sx*sy)/(nn*sxx-sx*sx); const intercept=(sy-slope*sx)/nn;
      let maxResid=0; for(const p of pts){ const fit=intercept+slope*(p.x-1042); const r=Math.abs(p.alphaEst-fit); if(r>maxResid)maxResid=r; }
      /* 洞边接缝：x=1041/1042 列均值 + 邻列差 */
      const colMean=A.columnStats(cNav,1035,1050);
      const d= A.data(cNav);
      let seamMax=0, seamAvg=0, seamN=0;
      for(let y=0;y<H;y++){
        const i1=(y*W+1041)*4, i2=(y*W+1042)*4;
        const dd=Math.abs(d[i1]-d[i2])+Math.abs(d[i1+1]-d[i2+1])+Math.abs(d[i1+2]-d[i2+2]);
        if(dd>seamMax) seamMax=dd; seamAvg+=dd; seamN++;
      }
      /* 洞内 y=172 是否全暗 */
      let holeRowNonDark=0; for(let x=0;x<1042;x++){ const i=(172*W+x)*4; if(d[i]!==10||d[i+1]!==10||d[i+2]!==10) holeRowNonDark++; }
      return {
        holeT1, holeChg, holeDiffNavChg, holeDiffSpeed, holeRowNonDark,
        hair:{ alphaProfile, slopePerPx:+slope.toFixed(6), intercept:+intercept.toFixed(6), maxResid:+maxResid.toFixed(5),
               expectedSlope:+(0.12/32).toFixed(6), a1042:alphaProfile.find(p=>p.x===1042).alphaEst,
               a1058:alphaProfile.find(p=>p.x===1058).alphaEst, a1074:alphaProfile.find(p=>p.x===1074).alphaEst,
               fullAt1042:alphaProfile.find(p=>p.x===1042).Lfull, carAt1042:alphaProfile.find(p=>p.x===1042).Lcar },
        seam:{ maxChannelSumDiff:+seamMax.toFixed(1), avgChannelSumDiff:+(seamAvg/seamN).toFixed(3), colMean },
        pngNav:A.savePng(cNav), pngChg:A.savePng(cChg), pngNavFull:A.savePng(cNavFull)
      };
    })()`);
    saveShot('v1_T1nav_car.png', v1v2.pngNav);
    saveShot('v1_CHG_car.png', v1v2.pngChg);
    saveShot('v1_T1nav_full.png', v1v2.pngNavFull);
    delete v1v2.pngNav; delete v1v2.pngChg; delete v1v2.pngNavFull;
    results.v1v2 = v1v2;

    /* ---------- V3：双屏唤醒同帧（JS 同源快照流） ---------- */
    results.v3 = await evalJs(cdp, `(function(){
      function sc(v,ts){ return {v:v,ts:ts,stale:false,ever:true}; }
      function snap(mono){ return {
        v:2,seq:1,tsMs:1700000000000,monoMs:mono,clockDomain:'elapsedRealtime',link:'ok',reason:'',stage:'comfort',
        readyInd:sc(true,mono),gear:sc('D',mono),speedKmh:sc(30,mono),driveMode:sc(2,mono),charging:sc(false,mono),soc:sc(60,mono),
        light:{low:false,high:false,mode:3,ts:mono,stale:false,ever:true},
        doors:{fl:false,fr:false,bl:false,br:false,trunk:false,frunk:false,ts:mono,stale:false,ever:true},
        windows:{fl:0,fr:0,bl:0,br:0,ts:mono,stale:false,ever:true},
        tiresKPa:{fl:250,fr:250,rl:250,rr:250,ts:mono,stale:false,ever:true},
        hvac:{tempL:22,tempR:22,fan:3,auto:false,ac:true,ambient:18,ts:mono,stale:false,ever:true},
        navGuideState:'navigating', navStartMono:mono-100, chargingChangedAt:mono-50, wakeEpoch:mono,
        switches:{nav:true,cruise:true,lyrics:true,immersive:false,'music-wing':true,voice:true,'mode-tag':true},
        switchesPreviewActive:false, switchesPreview:null
      }; }
      const S=JSON.stringify(snap(50000));
      const mainB=INFO.HostBridge.create({hostDomain:'elapsedRealtime'});
      const remB=INFO.HostBridge.create({});
      const frames=48, dt=1000/60, dur=660;
      const out={main:[],rem:[],diffs:[]};
      for(let k=0;k<frames;k++){
        const mNow=50000+k*dt, rNow=1000+k*dt;
        const baseM=INFO.signalFor('T1-nav','default');
        const baseR=INFO.signalFor('T1-nav','default');
        const sigM=mainB.feed({snapshotJson:S,nowLocal:mNow,hostDomain:'elapsedRealtime',base:baseM});
        const sigR=remB.feed({snapshotJson:S,nowLocal:rNow,base:baseR});
        INFO.runtime.reset();
        const fM=INFO.signal.normalize(sigM,mNow);
        INFO.runtime.observe(fM,mNow);
        const wM=INFO.runtime.wakeState(mNow);
        const pM=INFO.runtime.syncProgress('wake',mNow,dur);
        INFO.runtime.reset();
        const fR=INFO.signal.normalize(sigR,rNow);
        INFO.runtime.observe(fR,rNow);
        const wR=INFO.runtime.wakeState(rNow);
        const pR=INFO.runtime.syncProgress('wake',rNow,dur);
        const offM=mainB.state.offsetMs, offR=remB.state.offsetMs;
        out.main.push({k,startAt:wM&&wM.startAt,p:pM,alpha:wM?wM.alpha:null});
        out.rem.push({k,startAt:wR&&wR.startAt,p:pR,alpha:wR?wR.alpha:null});
        const sharedStartM = wM ? wM.startAt - offM : null;
        const sharedStartR = wR ? wR.startAt - offR : null;
        out.diffs.push({k,pDiff:Math.abs((pM==null?0:pM)-(pR==null?0:pR)),startDiff:Math.abs((sharedStartM==null?0:sharedStartM)-(sharedStartR==null?0:sharedStartR))});
      }
      function frameOf(list,pred){ const i=list.findIndex(pred); return i<0?null:i; }
      const startM=frameOf(out.main,x=>x.startAt!=null), startR=frameOf(out.rem,x=>x.startAt!=null);
      const endM=frameOf(out.main,x=>x.p!=null&&x.p>=1-1e-9), endR=frameOf(out.rem,x=>x.p!=null&&x.p>=1-1e-9);
      const maxPDiff=Math.max(...out.diffs.map(x=>x.pDiff));
      const maxStartDiff=Math.max(...out.diffs.map(x=>x.startDiff));
      const maxAlphaDiff=Math.max(...out.main.map((m,i)=>{
        const r=out.rem[i]; if(!m.alpha||!r.alpha) return 0;
        return Math.max(Math.abs(m.alpha.wing-r.alpha.wing),Math.abs(m.alpha.mode-r.alpha.mode),Math.abs(m.alpha.time-r.alpha.time));
      }));
      return {offsets:[mainB.state.offsetMs,remB.state.offsetMs],aligned:[mainB.state.aligned,remB.state.aligned],
        startFrame:[startM,startR],endFrame:[endM,endR],maxProgressDiff:maxPDiff,maxStartAtDiff:maxStartDiff,maxAlphaDiff,
        startAt:[out.main[startM]&&out.main[startM].startAt,out.rem[startR]&&out.rem[startR].startAt],
        sample:out.main.filter((_,i)=>i<4||i===10||i===20||i===40||i===47).map(m=>({k:m.k,p:m.p,startAt:m.startAt}))};
    })()`);

    /* ---------- V4：低速冻结相位连续与 heldMs ---------- */
    results.v4 = await evalJs(cdp, `(function(){
      function rawAt(speed){ const s=INFO.signalFor('T1-nav','default'); s.gear='D'; s.speedKmh=speed; s.ready=true; return s; }
      function step(clock,speed){ const sig=rawAt(speed); const f=INFO.signal.normalize(sig,clock); INFO.runtime.observe(f,clock); return f; }
      INFO.runtime.reset();
      const log=[];
      function snap(clock,label,speed){ const st=INFO.runtime.getState().linkage.lowSpeed; const lt=INFO.runtime.laneTime(clock/1000,clock); const bg=INFO.runtime.backgroundTime(clock/1000,clock); log.push({clock,label,speed,frozen:st.frozen,heldMs:st.heldMs,freezeClock:st.freezeClock,laneTime:+lt.toFixed(6),bgTime:+bg.toFixed(6)}); }
      step(0,0); snap(0,'start',0);
      step(999,0); snap(999,'pre-hold',0);
      step(1000,0); snap(1000,'freeze',0);
      step(1500,0); snap(1500,'frozen+500',0);
      /* resume: measure before/after observe at same clock */
      const preLane=INFO.runtime.laneTime(2.0,2000);
      step(2000,10);
      const postLane=INFO.runtime.laneTime(2.0,2000);
      snap(2000,'resume',10);
      step(2500,10); snap(2500,'resumed+500',10);
      /* second cycle */
      step(3000,1); snap(3000,'cycle2 low',1);
      step(3999,1); snap(3999,'cycle2 pre-hold',1);
      step(4000,1); snap(4000,'cycle2 freeze',1);
      const preLane2=INFO.runtime.laneTime(4.5,4500);
      step(4500,10);
      const postLane2=INFO.runtime.laneTime(4.5,4500);
      snap(4500,'cycle2 resume',10);
      /* third: speed=null while frozen */
      step(5000,0); step(5999,0); step(6000,0); snap(6000,'cycle3 freeze',0);
      const preLane3=INFO.runtime.laneTime(6.5,6500);
      step(6500,null);
      const postLane3=INFO.runtime.laneTime(6.5,6500);
      snap(6500,'cycle3 speed null',null);
      step(7000,null); snap(7000,'after null +500',null);
      return {log,jumpResume:+(postLane-preLane).toFixed(9),jumpResume2:+(postLane2-preLane2).toFixed(9),jumpSpeedNull:+(postLane3-preLane3).toFixed(9)};
    })()`);

    /* ---------- V5：压暗不叠乘（R + 静息 / 告示牌） ---------- */
    const v5 = await evalJs(cdp, `(function(){
      const A=window.__acc;
      function rawBase(){ const s=INFO.signalFor('R','default'); s.gear='R'; s.ready=true; s.speedKmh=0; return s; }
      /* baseline R（同为 0 速，仅 rest 条件不成立，背景一致） */
      const rBase=rawBase();
      const cBase=A.renderSceneOn('R',{signal:rBase,clock:1400,t:0});
      const cBaseOff=A.renderSceneOn('R',{signal:rBase,clock:1400,t:0,info:false});
      /* R + rest：gear R + ready=false (restCond 第二条) */
      const rRest=rawBase(); rRest.ready=false;
      INFO.runtime.reset(); INFO.runtime.observe(INFO.signal.normalize(rRest,1000),1000);
      const restSt=INFO.runtime.restState(1400);
      const cRest=A.renderSceneOn('R',{signal:rRest,clock:1400,t:0,keepRuntime:true});
      const cRestOff=A.renderSceneOn('R',{signal:rRest,clock:1400,t:0,info:false,keepRuntime:true});
      /* R + alert：胎压 rl 190kPa */
      const rAlert=rawBase(); rAlert.tiresKPa={fl:250,fr:250,rl:190,rr:250};
      INFO.runtime.reset(); INFO.runtime.observe(INFO.signal.normalize(rAlert,1000),1000);
      const alertSt=INFO.runtime.alertState(1400);
      const cAlert=A.renderSceneOn('R',{signal:rAlert,clock:1400,t:0,keepRuntime:true});
      const cAlertOff=A.renderSceneOn('R',{signal:rAlert,clock:1400,t:0,info:false,keepRuntime:true});
      /* R + rest + alert */
      const rBoth=rawBase(); rBoth.ready=false; rBoth.tiresKPa={fl:250,fr:250,rl:190,rr:250};
      INFO.runtime.reset(); INFO.runtime.observe(INFO.signal.normalize(rBoth,1000),1000);
      const cBoth=A.renderSceneOn('R',{signal:rBoth,clock:1400,t:0,keepRuntime:true});
      const cBothOff=A.renderSceneOn('R',{signal:rBoth,clock:1400,t:0,info:false,keepRuntime:true});
      const laneBox=[1230,80,1654,236];
      const inkBase=A.inkVsPlate(A.data(cBase),A.data(cBaseOff),...laneBox,3);
      const inkRest=A.inkVsPlate(A.data(cRest),A.data(cRestOff),...laneBox,3);
      const inkAlert=A.inkVsPlate(A.data(cAlert),A.data(cAlertOff),...laneBox,3);
      const inkBoth=A.inkVsPlate(A.data(cBoth),A.data(cBothOff),...laneBox,3);
      const dBase=A.data(cBase), dRest=A.data(cRest), dAlert=A.data(cAlert), dBoth=A.data(cBoth);
      const diffBaseRest=A.diffRegion(dBase,dRest,...laneBox,0);
      const diffBaseAlert=A.diffRegion(dBase,dAlert,...laneBox,0);
      const diffBaseBoth=A.diffRegion(dBase,dBoth,...laneBox,0);
      /* 全带差分（不只车道） */
      const bandBox=[0,48,4032,236];
      const diffBandBaseRest=A.diffRegion(dBase,dRest,...bandBox,6);
      const diffBandBaseAlert=A.diffRegion(dBase,dAlert,...bandBox,6);
      return {
        restState:restSt, alertState:alertSt?{dimK:alertSt.dimK,env:alertSt.env}:null,
        frameAlphaLane:INFO.signal.normalize(rawBase(),1000).alpha.lane,
        laneInk:{base:inkBase,rest:inkRest,alert:inkAlert,both:inkBoth},
        ratios:{rest:+(inkRest.sum/inkBase.sum).toFixed(5),alert:+(inkAlert.sum/inkBase.sum).toFixed(5),both:+(inkBoth.sum/inkBase.sum).toFixed(5)},
        laneDiff:{baseRest:diffBaseRest,baseAlert:diffBaseAlert,baseBoth:diffBaseBoth},
        bandDiff:{baseRest:diffBandBaseRest,baseAlert:diffBandBaseAlert},
        pngBase:A.savePng(cBase),pngRest:A.savePng(cRest),pngBoth:A.savePng(cBoth)
      };
    })()`);
    saveShot('v5_R_base.png', v5.pngBase);
    saveShot('v5_R_rest.png', v5.pngRest);
    saveShot('v5_R_alert_rest.png', v5.pngBoth);
    delete v5.pngBase; delete v5.pngRest; delete v5.pngBoth;
    results.v5 = v5;

    /* ---------- V6：断链画面干净 ---------- */
    const v6 = await evalJs(cdp, `(function(){
      const A=window.__acc;
      const b=INFO.HostBridge.create({hostDomain:'elapsedRealtime'});
      const now=50000;
      const snap=INFO.HostBridge.makeSimSnapshot('link-down',{nowLocal:now,monoMs:now,seq:1});
      const base=INFO.signalFor('T1-nav','default');
      const sig= b.feed({snapshotJson:snap,nowLocal:now,hostDomain:'elapsedRealtime',base});
      const cDown=A.renderSceneOn('T1-nav',{signal:sig,clock:now,t:0});
      const cDownOff=A.renderSceneOn('T1-nav',{signal:sig,clock:now,t:0,info:false});
      const cNav=A.renderSceneOn('T1-nav',{signal:INFO.signalFor('T1-nav','default'),clock:now,t:0});
      const regions={
        time:[1840,100,2192,210],
        navCard:[1376,72,2016,224],
        ring:[1110,128,1200,216],
        cabinWing:[3120,48,3868,236]
      };
      const out={regions:{}};
      for(const [k,box] of Object.entries(regions)){
        out.regions[k]=A.inkVsPlate(A.data(cDown),A.data(cDownOff),...box,3);
      }
      out.diffVsT1=A.diffRegion(A.data(cDown),A.data(cNav),0,0,4032,284,6);
      out.frameData={nav:sig.nav==null?null:'present',light:sig.light==null?null:'present',clock:sig.clock==null?null:'present',cabin:sig.cabin==null?null:'present',guide:sig.guideState,gear:sig.gear,vehStale:sig.vehStateStale,hostLink:sig.vehState&&sig.vehState.link};
      out.pngDown=A.savePng(cDown); out.pngNav=A.savePng(cNav);
      return out;
    })()`);
    saveShot('v6_linkdown.png', v6.pngDown);
    saveShot('v6_T1nav.png', v6.pngNav);
    delete v6.pngDown; delete v6.pngNav;
    results.v6 = v6;

    /* ---------- V7：日间皮（本分支 ?skin=day 实际形态） ---------- */
    const v7 = await evalJs(cdp, `(function(){
      const A=window.__acc;
      const cNight=A.renderSceneOn('T1-nav',{skin:'night',clock:10000,t:0});
      const cDay=A.renderSceneOn('T1-nav',{skin:'day',clock:10000,t:0});
      const cDayOff=A.renderSceneOn('T1-nav',{skin:'day',clock:10000,t:0,info:false});
      const dN=A.data(cNight), dD=A.data(cDay);
      /* 背景统计（不含信息墨迹：取无信息底板 day） */
      const bg=A.regionStats(A.data(cDayOff),0,0,4032,284);
      const bgBand=A.regionStats(A.data(cDayOff),0,48,4032,236);
      /* 主文字区（时间）墨迹像素与对比度估算：取 day 有信息 vs 无信息差集里最亮像素 */
      const on=A.data(cDay), off=A.data(cDayOff);
      function maxContrast(box){
        let maxL=0; for(let y=box[1];y<box[3];y++) for(let x=box[0];x<box[2];x++){
          const i=(y*4032+x)*4; const dl=A.luma(on,i)-A.luma(off,i);
          if(dl>5){ const L=A.luma(on,i); if(L>maxL)maxL=L; }
        }
        return maxL;
      }
      const bgL=bg.meanLuma;
      const timeMaxL=maxContrast([1840,100,2192,210]);
      const contrast=(Math.max(timeMaxL,0.05)/(bgL/255+0.05));
      /* 洞边在日间皮下的对比（overlay car） */
      const cDayCar=A.renderSceneOn('T1-nav',{skin:'day',overlay:'car',clock:10000,t:0});
      const dDC=A.data(cDayCar);
      const holeDay=A.holeStats(cDayCar);
      const seamDay=A.columnStats(cDayCar,1035,1050);
      /* 日间皮 7 联动可渲染性：构造 rest / alert / afterbreeze 帧 */
      const rRest=INFO.signalFor('T2','default'); rRest.gear='P'; rRest.speedKmh=0; rRest.ready=true;
      INFO.runtime.reset(); INFO.runtime.observe(INFO.signal.normalize(rRest,1000),1000);
      const cDayRest=A.renderSceneOn('T2',{skin:'day',signal:rRest,clock:1400,t:0,keepRuntime:true});
      const restSt=INFO.runtime.restState(1400);
      const rAlert=INFO.signalFor('T1-nav','default'); rAlert.tiresKPa={fl:250,fr:250,rl:190,rr:250};
      INFO.runtime.reset(); INFO.runtime.observe(INFO.signal.normalize(rAlert,1000),1000);
      const cDayAlert=A.renderSceneOn('T1-nav',{skin:'day',signal:rAlert,clock:1300,t:0,keepRuntime:true});
      const alertSt=INFO.runtime.alertState(1300);
      const rWing=INFO.signalFor('T0','default'); rWing.gear='P'; rWing.door={row1Left:true}; delete rWing.hvac; rWing.cabin={weather:'小雨',acTemp:22,outdoorC:18};
      INFO.runtime.reset(); INFO.runtime.observe(INFO.signal.normalize(rWing,200),200);
      const wing=INFO.runtime.cabinWing(INFO.signal.normalize(rWing,200),200);
      return {
        nightBg:A.regionStats(dN,0,0,4032,284), dayBg:bg, dayBand:bgBand,
        dayMainTextMaxL:+timeMaxL.toFixed(2), contrastEstimate:+contrast.toFixed(2),
        isPositivePolarity: bg.meanLuma>128,
        holeDay, seamDay,
        rest:{state:restSt,rendered:!!cDayRest}, alert:{state:alertSt?{dimK:alertSt.dimK}:null,rendered:!!cDayAlert}, wing:{active:wing.active,clusterAlpha:wing.clusterAlpha,fanLevel:wing.fanLevel},
        pngDay:A.savePng(cDay), pngDayRest:A.savePng(cDayRest), pngDayAlert:A.savePng(cDayAlert), pngDayCar:A.savePng(cDayCar)
      };
    })()`);
    saveShot('v7_day_T1nav.png', v7.pngDay);
    saveShot('v7_day_rest.png', v7.pngDayRest);
    saveShot('v7_day_alert.png', v7.pngDayAlert);
    saveShot('v7_day_overlay_car.png', v7.pngDayCar);
    delete v7.pngDay; delete v7.pngDayRest; delete v7.pngDayAlert; delete v7.pngDayCar;
    results.v7 = v7;

    /* ---------- V9：宿主状态切换 unaligned → empty ---------- */
    results.v9 = await evalJs(cdp, `(async function(){
      const cv=document.getElementById('cv');
      INFO_PREVIEW.setCanvas(cv);
      window.__setSkin('night');
      const ctx=cv.getContext('2d');
      const W=4032,H=284;
      function pix(){ return ctx.getImageData(0,0,W,H).data; }
      function diff(a,b){ let n=0,sum=0; for(let i=0;i<a.length;i+=4){ const dd=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]); if(dd>6){ n++; sum+=dd; } } return {n,sum}; }
      function wait(ms){ return new Promise(r=>setTimeout(r,ms)); }
      /* 干净 empty 基准：先 off 再 empty，等一帧稳定 */
      window.__setHostState('off'); await wait(50);
      window.__setHostState('empty'); await wait(250);
      const base=pix();
      const baseInfo=window.__info();
      /* 切 unaligned 并运行一会（唤醒/边沿启动） */
      window.__setHostState('unaligned'); await wait(600);
      const unInfo=window.__info();
      const unPix=pix();
      /* 切 empty，立即取帧与 60ms 后取帧 */
      window.__setHostState('empty');
      const imm=pix();
      const immInfo=window.__info();
      await wait(60);
      const after60=pix();
      const after60Info=window.__info();
      const out={
        baseState:baseInfo.state, unState:unInfo.state, unHost:unInfo.host,
        immState:immInfo.state, after60State:after60Info.state,
        diffImmVsBase:diff(imm,base), diff60VsBase:diff(after60,base), diffImmVsAfter60:diff(imm,after60),
        diffUnVsBase:diff(unPix,base),
        pngAfter:cv.toDataURL('image/png')
      };
      window.__setHostState('off');
      return out;
    })()`);
    saveShot('v9_empty_after_unaligned.png', results.v9.pngAfter);
    delete results.v9.pngAfter;

    /* ---------- 四态/形态切换连续性：逐帧差分找硬切 ---------- */
    results.transitions = await evalJs(cdp, `(function(){
      const A=window.__acc, W=4032,H=284;
      const pairs=[['T0','T1-nav'],['T1-nav','T0'],['T1-nav','T1-cruise'],['T2','R'],['R','T0'],['T1-nav','T2'],['T0','CHG'],['CHG','T0']];
      const out={};
      for(const [from,to] of pairs){
        const dur=660; let prev=null, maxJump=0, maxAt=0; const series=[];
        for(let ms=0;ms<=dur;ms+=1000/60){
          const c=A.renderSceneOn(to,{transition:{from,to,ms},clock:10000+ms,t:ms/1000});
          const d=A.data(c);
          if(prev){ const r=A.diffRegion(d,prev,0,48,W,236,8); if(r.n>maxJump){maxJump=r.n; maxAt=ms;} series.push({ms:Math.round(ms),n:r.n}); }
          prev=d;
        }
        out[from+'>'+to]={maxBandJumpPx:maxJump,maxAtMs:+maxAt.toFixed(1),series:series.filter((_,i)=>i%3===0)};
      }
      return out;
    })()`);

    fs.writeFileSync(path.join(OUT, 'measure-result.json'), JSON.stringify(results, null, 2));
    console.log('OK shots=' + Object.keys(shots).length);
  } finally {
    try { cdp.close(); } catch (e) {}
    try { ch.proc.kill(); } catch (e) {}
    srv.close();
  }
}
main().catch(e => { console.error('FAIL', e); process.exit(1); });
