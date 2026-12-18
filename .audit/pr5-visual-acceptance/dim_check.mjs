#!/usr/bin/env node
/* 压暗/告示/余风/唤醒逐帧变化量测量（找单帧硬切） */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { spawn } from 'node:child_process';

const ROOT = '/tmp/pr5-head';
const SERVE = path.join(ROOT, 'render');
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
  for (const c of [process.env.CHROME_PATH, '/opt/google/chrome/chrome', '/usr/bin/google-chrome', '/usr/local/bin/chromium'].filter(Boolean)) if (fs.existsSync(c)) return c;
  throw new Error('no chrome');
}
async function launchChrome() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'pr5-dim-'));
  const proc = spawn(findChrome(), ['--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--force-device-scale-factor=1', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--window-size=4032,400', 'about:blank'], { stdio: 'ignore' });
  const portFile = path.join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 200 && !fs.existsSync(portFile); i++) await new Promise(r => setTimeout(r, 100));
  await new Promise(r => setTimeout(r, 300));
  return { proc, port: parseInt(fs.readFileSync(portFile, 'utf8').split('\n')[0], 10) };
}
async function connect(port) {
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = list.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0; const pending = new Map();
  ws.onmessage = ev => { const msg = JSON.parse(ev.data); if (!msg.id || !pending.has(msg.id)) return; const p = pending.get(msg.id); pending.delete(msg.id); if (msg.error) p.rej(new Error(msg.error.message)); else p.res(msg.result); };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  return { send, close: () => ws.close() };
}
const evalJs = async (cdp, expression) => {
  const r = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error('页面异常：' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
  return r.result.value;
};
async function main() {
  const { srv, port } = await serve(SERVE);
  const ch = await launchChrome();
  const cdp = await connect(ch.port);
  try {
    await cdp.send('Page.enable');
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${port}/surge-info.html?skin=night` });
    for (let i = 0; i < 300; i++) { if (await evalJs(cdp, `!!(window.__info && window.__info().state.ready)`)) break; await new Promise(r => setTimeout(r, 100)); }
    await evalJs(cdp, `(async()=>{ if(document.fonts&&document.fonts.ready) await document.fonts.ready; return true; })()`);
    const res = await evalJs(cdp, `(function(){
      const W=4032,H=284;
      function mk(){ const c=document.createElement('canvas'); c.width=W; c.height=H; return c; }
      function frameAt(raw, clock){ return INFO.signal.normalize(raw, clock); }
      function rawBase(form){ return INFO.signalFor(form||'T1-nav','default'); }
      function maxDelta(arr){ let m=0,at=0; for(let i=1;i<arr.length;i++){ const d=Math.abs(arr[i]-arr[i-1]); if(d>m){m=d;at=i;} } return {max:+m.toFixed(4),at}; }
      const out={};
      /* 1. 静息开/关 ramp */
      {
        INFO.runtime.reset();
        const raw=rawBase(); raw.gear='P'; raw.speedKmh=0; raw.ready=true;
        const on=[]; for(let k=0;k<=18;k++){ const clk=1000+k*1000/60; INFO.runtime.observe(frameAt(raw,clk),clk); const rs=INFO.runtime.restState(clk); on.push(rs?rs.dimK:1); }
        const raw2=rawBase(); raw2.gear='D'; raw2.speedKmh=30; raw2.ready=true;
        const off=[]; for(let k=0;k<=18;k++){ const clk=1400+k*1000/60; INFO.runtime.observe(frameAt(raw2,clk),clk); const rs=INFO.runtime.restState(clk); off.push(rs?rs.dimK:1); }
        out.rest={on:on.map(v=>+v.toFixed(4)),onMaxDelta:maxDelta(on),off:off.map(v=>+v.toFixed(4)),offMaxDelta:maxDelta(off)};
      }
      /* 2. 告示牌开/清（关门即释） */
      {
        INFO.runtime.reset();
        const rawA=rawBase(); rawA.tiresKPa={fl:250,fr:250,rl:190,rr:250};
        const dims=[]; for(let k=0;k<=12;k++){ const clk=1000+k*1000/60; INFO.runtime.observe(frameAt(rawA,clk),clk); const al=INFO.runtime.alertState(clk); dims.push(al?al.dimK:1); }
        /* 在 clock=1300 稳定 0.28，下一帧条件消失（无胎压） */
        const clkA=1300; INFO.runtime.observe(frameAt(rawA,clkA),clkA); const before=INFO.runtime.alertState(clkA);
        const rawB=rawBase(); const clkB=1316.667; INFO.runtime.observe(frameAt(rawB,clkB),clkB); const after=INFO.runtime.alertState(clkB);
        out.alert={on:dims.map(v=>+v.toFixed(4)),onMaxDelta:maxDelta(dims),before:before?before.dimK:null,after:after?after.dimK:null,jump:before&&!after?+(1-before.dimK).toFixed(4):null};
      }
      /* 3. 唤醒 wing/mode/time ramp + 中断释放 */
      {
        INFO.runtime.reset();
        const raw=rawBase(); raw.ready=true; raw.door=false;
        const s={wing:[],mode:[],time:[]};
        for(let k=0;k<=70;k++){ const clk=1000+k*1000/60; INFO.runtime.observe(frameAt(raw,clk),clk); s.wing.push(INFO.runtime.wakeAlphaAt('wing',clk)); s.mode.push(INFO.runtime.wakeAlphaAt('mode',clk)); s.time.push(INFO.runtime.wakeAlphaAt('time',clk)); }
        /* 中途破坏：clock 1300 开门 → release */
        INFO.runtime.reset();
        for(let clk=1000;clk<=1300;clk+=1000/60) INFO.runtime.observe(frameAt(raw,clk),clk);
        const rawOpen=rawBase(); rawOpen.ready=true; rawOpen.door=true;
        const rel={wing:[],mode:[],time:[]};
        for(let k=0;k<=18;k++){ const clk=1300+k*1000/60; INFO.runtime.observe(frameAt(rawOpen,clk),clk); rel.wing.push(INFO.runtime.wakeAlphaAt('wing',clk)); rel.mode.push(INFO.runtime.wakeAlphaAt('mode',clk)); rel.time.push(INFO.runtime.wakeAlphaAt('time',clk)); }
        out.wake={wingMaxDelta:maxDelta(s.wing),modeMaxDelta:maxDelta(s.mode),timeMaxDelta:maxDelta(s.time),
          release:{wingMaxDelta:maxDelta(rel.wing),modeMaxDelta:maxDelta(rel.mode),timeMaxDelta:maxDelta(rel.time),start:rel.wing[0],end:rel.wing[rel.wing.length-1]}};
      }
      /* 4. 余风散场 clusterAlpha 逐帧 */
      {
        INFO.runtime.reset();
        const raw=rawBase(); raw.gear='P'; raw.door={row1Left:true}; delete raw.hvac; raw.cabin={weather:'小雨',acTemp:22,outdoorC:18};
        const cl=[]; for(let k=0;k<=75;k++){ const clk=200+k*1000/60; const f=frameAt(raw,clk); INFO.runtime.observe(f,clk); const w=INFO.runtime.cabinWing(f,clk); cl.push(w.clusterAlpha); }
        out.afterbreeze={clusterMaxDelta:maxDelta(cl),first:cl.slice(0,5).map(v=>+v.toFixed(3)),last:cl.slice(-5).map(v=>+v.toFixed(3))};
      }
      /* 5. 告示牌清除瞬间像素硬切：T1-nav 告示态 vs 下一帧清除态 */
      {
        const rawA=rawBase(); rawA.tiresKPa={fl:250,fr:250,rl:190,rr:250};
        const rawB=rawBase();
        INFO.runtime.reset(); INFO.runtime.observe(frameAt(rawA,1000),1000);
        const st=INFO_PREVIEW.state; st.form='T1-nav'; st.caseName='default'; st.skin='night'; st.transition=null;
        const cA=mk(); INFO_PREVIEW.setCanvas(cA); INFO_PREVIEW.renderScene(0,{info:true,clockMs:1300,runtimeClockMs:1300,signal:rawA});
        const cB=mk(); INFO_PREVIEW.setCanvas(cB);
        INFO.runtime.observe(frameAt(rawB,1316.667),1316.667);
        INFO_PREVIEW.renderScene(0,{info:true,clockMs:1316.667,runtimeClockMs:1316.667,signal:rawB});
        const a=cA.getContext('2d').getImageData(0,0,W,H).data, b=cB.getContext('2d').getImageData(0,0,W,H).data;
        let n=0,sum=0,max=0; const regions={lane:[1150,48,1660,236],card:[1376,72,2016,224],ring:[1110,128,1200,216],cabin:[3120,48,3868,236]};
        const rcount={}; for(const k of Object.keys(regions)) rcount[k]=0;
        for(let y=48;y<236;y++) for(let x=0;x<W;x++){
          const i=(y*W+x)*4; const dd=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
          if(dd>8){ n++; sum+=dd; if(dd>max)max=dd; for(const [k,box] of Object.entries(regions)) if(x>=box[0]&&x<box[2]&&y>=box[1]&&y<box[3]) rcount[k]++; }
        }
        out.alertClearPixelJump={bandDiffPx:n,maxChannelSum:max,regionDiff:rcount};
      }
      return out;
    })()`);
    fs.writeFileSync('/workspace/avatr06-hub-ysr3asy9/.audit/pr5-visual-acceptance/dim-result.json', JSON.stringify(res, null, 2));
    console.log(JSON.stringify(res, null, 2));
  } finally {
    try { cdp.close(); } catch (e) {}
    try { ch.proc.kill(); } catch (e) {}
    srv.close();
  }
}
main().catch(e => { console.error('FAIL', e); process.exit(1); });
