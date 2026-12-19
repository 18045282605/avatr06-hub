import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../..');
const OUT=process.argv[2]||'/tmp/rgy_frames';
const MODE=process.argv[3]||'all'; // all | sample
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.json':'application/json','.css':'text/css'};
const srv=http.createServer((req,res)=>{
  const p=decodeURIComponent(new URL(req.url,'http://x').pathname);
  const f=path.join(ROOT,p);
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});
  fs.createReadStream(f).pipe(res);
});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const port=srv.address().port;
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'rgy-'));
const proc=spawn('/opt/google/chrome/chrome',['--headless=new','--disable-gpu','--no-sandbox','--hide-scrollbars','--force-device-scale-factor=1','--remote-debugging-port=0',`--user-data-dir=${profile}`,'--window-size=4032,500','about:blank'],{stdio:'ignore'});
const pf=path.join(profile,'DevToolsActivePort');
for(let i=0;i<200&&!fs.existsSync(pf);i++) await new Promise(r=>setTimeout(r,100));
await new Promise(r=>setTimeout(r,300));
const dport=parseInt(fs.readFileSync(pf,'utf8').split('\n')[0],10);
const list=await (await fetch(`http://127.0.0.1:${dport}/json/list`)).json();
const page=list.find(t=>t.type==='page');
const ws=new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});
let id=0; const pend=new Map();
ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){const p=pend.get(m.id);pend.delete(m.id); m.error?p.rej(new Error(m.error.message)):p.res(m.result);}};
const send=(method,params={})=>new Promise((res,rej)=>{const i=++id;pend.set(i,{res,rej});ws.send(JSON.stringify({id:i,method,params}));});
const evalJs=async(expr,aw=false)=>{const r=await send('Runtime.evaluate',{expression:expr,awaitPromise:aw,returnByValue:true}); if(r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text); return r.result.value;};
await send('Page.enable');
await send('Page.navigate',{url:`http://127.0.0.1:${port}/render/surge-info.html?demo=light-rgy&form=T1-nav&skin=night&t=0.4`});
for(let i=0;i<300;i++){ const ok=await evalJs('typeof window.__init==="function" && !!window.INFO && !!window.INFO.lightSeq').catch(()=>false); if(ok) break; await new Promise(r=>setTimeout(r,100)); }
const initErr=await evalJs('window.__init().then(r=>({ok:r.ok, lightSeq:INFO.lightSeq?INFO.lightSeq.selfTest():null}))',true);
console.log('init',JSON.stringify(initErr));
fs.mkdirSync(OUT,{recursive:true});
fs.writeFileSync(path.join(OUT,'lightseq-selftest.json'),JSON.stringify(initErr.lightSeq,null,1));
fs.mkdirSync(OUT,{recursive:true});
let frames=[];
if(MODE==='sample'){
  frames=[['green',0.4],['green_amber_mid',0.95],['amber',1.45],['amber_red_mid',1.95],['red',2.45],['red_green_mid',2.95],['green2',3.55]];
  for(const [name,t] of frames){
    const data=await evalJs(`__frame(${t})`);
    fs.writeFileSync(path.join(OUT,`${name}.png`),Buffer.from(data.split(',')[1],'base64'));
    console.log(name,t,'saved');
  }
}else{
  for(let f=0;f<240;f++){
    const data=await evalJs(`__frame(${f/60})`);
    fs.writeFileSync(path.join(OUT,`f_${String(f).padStart(4,'0')}.png`),Buffer.from(data.split(',')[1],'base64'));
    if(f%30===0) console.log('frame',f,'/240');
  }
}
ws.close(); proc.kill(); srv.close(); await new Promise(r=>setTimeout(r,200)); fs.rmSync(profile,{recursive:true,force:true});
