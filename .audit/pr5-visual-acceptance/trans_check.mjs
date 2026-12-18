#!/usr/bin/env node
/* 转场抽样检查：T2>R / T1-nav>T0 / T1-nav>T2 逐帧差分与首/中/末截图 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { spawn } from 'node:child_process';

const ROOT = process.env.PR5_ROOT || '/tmp/pr5-head';
const SERVE = path.join(ROOT, 'render');
const OUT = '/workspace/avatr06-hub-ysr3asy9/.audit/pr5-visual-acceptance';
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
  for (const c of [process.env.CHROME_PATH, '/opt/google/chrome/chrome', '/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/local/bin/chromium', '/usr/bin/chromium'].filter(Boolean)) if (fs.existsSync(c)) return c;
  throw new Error('no chrome');
}
async function launchChrome() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'pr5-trans-'));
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
      function render(form, tr, ms){
        const st=INFO_PREVIEW.state; st.form=form; st.caseName='default'; st.skin='night'; st.transition=tr;
        if(INFO.runtime.reset) INFO.runtime.reset();
        const c=mk(); INFO_PREVIEW.setCanvas(c);
        INFO_PREVIEW.renderScene(ms/1000,{info:true,clockMs:10000+ms,runtimeClockMs:10000+ms,signal:INFO.signalFor(form,'default'),realCarOverlay:false});
        return c;
      }
      function lum(d,i){ return 0.2126*d[i]+0.7152*d[i+1]+0.0722*d[i+2]; }
      function bboxDiff(a,b,th){
        let n=0,minX=1e9,minY=1e9,maxX=-1,maxY=-1,sum=0;
        for(let y=48;y<236;y++) for(let x=0;x<W;x++){
          const i=(y*W+x)*4; const dd=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
          if(dd>th){ n++; sum+=dd; if(x<minX)minX=x; if(x>maxX)maxX=x; if(y<minY)minY=y; if(y>maxY)maxY=y; }
        }
        return {n,sum,bbox:n?[minX,minY,maxX,maxY]:null};
      }
      const cases=[
        {name:'T2>R',from:'T2',to:'R',dur:440},
        {name:'T1-nav>T0',from:'T1-nav',to:'T0',dur:660},
        {name:'T1-nav>T2',from:'T1-nav',to:'T2',dur:1500},
        {name:'T0>T1-nav',from:'T0',to:'T1-nav',dur:660}
      ];
      function regionDiff(a,b,x0,y0,x1,y1,th){
        let n=0; for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++){ const i=(y*W+x)*4; const dd=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]); if(dd>th)n++; } return n;
      }
      const out={};
      for(const cs of cases){
        let prev=null; const frames=[]; const shots={};
        for(let ms=0; ms<=cs.dur+0.1; ms+=1000/60){
          const c=render(cs.to,{from:cs.from,to:cs.to,ms},ms);
          const d=c.getContext('2d').getImageData(0,0,W,H).data;
          let r=null; if(prev){
            r=bboxDiff(d,prev,8);
            r.regions={
              card:regionDiff(d,prev,380,48,1150,236,8),
              lane:regionDiff(d,prev,1150,48,1660,236,8),
              center:regionDiff(d,prev,1660,48,2450,236,8),
              music:regionDiff(d,prev,3050,48,3920,236,8)
            };
          }
          frames.push({ms:+ms.toFixed(1), n:r?r.n:0, bbox:r?r.bbox:null, regions:r?r.regions:null});
          const saveMs = (cs.name==='T2>R' && (Math.abs(ms-183.333)<1 || Math.abs(ms-200)<1 || Math.abs(ms-216.667)<1))
            || Math.abs(ms-0)<1 || Math.abs(ms-cs.dur/2)<9 || Math.abs(ms-cs.dur)<1;
          if(saveMs) shots['ms'+Math.round(ms)]=c.toDataURL('image/png');
          prev=d;
        }
        out[cs.name]={frames,shots};
      }
      return out;
    })()`);
    const summary = {};
    const prefix = process.env.PR5_ROOT && process.env.PR5_ROOT.includes('base') ? 'base_' : '';
    for (const [name, v] of Object.entries(res)) {
      summary[name] = v.frames;
      for (const [k, dataUrl] of Object.entries(v.shots)) {
        const fn = `${prefix}tr_${name.replace(/[^A-Za-z0-9]+/g,'_')}_${k}.png`;
        fs.writeFileSync(path.join(OUT, fn), Buffer.from(dataUrl.split(',')[1], 'base64'));
      }
      const top = v.frames.slice().sort((a, b) => b.n - a.n).slice(0, 5);
      console.log(name, 'max5', JSON.stringify(top));
    }
    fs.writeFileSync(path.join(OUT, prefix + 'trans-result.json'), JSON.stringify(summary, null, 2));
  } finally {
    try { cdp.close(); } catch (e) {}
    try { ch.proc.kill(); } catch (e) {}
    srv.close();
  }
}
main().catch(e => { console.error('FAIL', e); process.exit(1); });
