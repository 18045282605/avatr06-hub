import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';

const ROOT = process.env.ROOT || '/workspace/avatr06-hub-jqc01xiq';
const OUT = process.env.OUT || '/tmp/qa_final';
const FORMS = ['T0', 'T1-nav', 'T1-cruise', 'T2', 'T3', 'R', 'CHG', 'voice', 'IMM'];
const SKINS = ['night', 'day'];
const RGY_TIMES = [['green', 0.4], ['amber', 1.45], ['red', 2.45], ['green_return', 3.55]];

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.woff': 'font/woff',
  '.ttf': 'font/ttf', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml'
};
const srv = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('nf'); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(f).pipe(res);
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const port = srv.address().port;
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-final-'));
const proc = spawn('/opt/google/chrome/chrome', [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check',
  '--hide-scrollbars', '--force-device-scale-factor=1', '--remote-debugging-port=0',
  `--user-data-dir=${profile}`, '--window-size=4032,500', 'about:blank'
], { stdio: 'ignore' });
const pf = path.join(profile, 'DevToolsActivePort');
for (let i = 0; i < 200 && !fs.existsSync(pf); i++) await new Promise(r => setTimeout(r, 100));
if (!fs.existsSync(pf)) throw new Error('Chrome 未启动');
await new Promise(r => setTimeout(r, 300));
const dport = parseInt(fs.readFileSync(pf, 'utf8').split('\n')[0], 10);
const list = await (await fetch(`http://127.0.0.1:${dport}/json/list`)).json();
const page = list.find(t => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0; const pend = new Map();
ws.onmessage = ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); }
};
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
const evalJs = async (expr, aw = false) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: aw, returnByValue: true });
  if (r.exceptionDetails) throw new Error('页面异常：' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
  return r.result.value;
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function openPage(url) {
  await send('Page.enable');
  await send('Page.navigate', { url });
  for (let i = 0; i < 400; i++) {
    const ok = await evalJs('typeof window.__init === "function" && !!window.INFO && !!window.INFO.sprites && !!window.INFO_PREVIEW').catch(() => false);
    if (ok) break;
    await sleep(100);
  }
  const info = await evalJs('window.__init()', true);
  if (!info || info.ok === false) throw new Error('__init 失败：' + JSON.stringify(info));
  return info;
}
function saveDataUrl(data, file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
}
fs.mkdirSync(path.join(OUT, 'raw', 'forms'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'raw', 'rgy'), { recursive: true });
const manifest = { source: { root: ROOT, head: null }, forms: {}, rgy: {} };

for (const form of FORMS) {
  for (const skin of SKINS) {
    const url = `http://127.0.0.1:${port}/render/surge-info.html?form=${encodeURIComponent(form)}&skin=${skin}&t=13`;
    const init = await openPage(url);
    const meta = await evalJs(`(function(){
      const f = INFO.evalInfoFrame({ form: ${JSON.stringify(form)}, now: 13000 });
      const anchor = INFO.modeAnchor(${JSON.stringify(form)});
      const pos = INFO.layoutFor(null, 0, ${JSON.stringify(form)});
      return {
        frameForm: f.frame.form, state: f.frame.state, variant: f.frame.variant,
        alpha: f.frame.alpha, visibility: f.frame.visibility,
        mode: f.frame.data && f.frame.data.mode,
        navDistanceM: f.frame.data && f.frame.data.nav ? f.frame.data.nav.distanceM : null,
        light: f.frame.data && f.frame.data.light,
        anchor, pos, microMode: f.microMode,
        ringCfg: INFO.CFG.RING, modeTagCfg: INFO.CFG.MODE_TAG
      };
    })()`);
    meta.checks = init.checks ? Object.keys(init.checks).length : 0;
    meta.failedChecks = init.checks ? Object.keys(init.checks).filter(k => !init.checks[k]) : [];
    const withData = await evalJs('window.__frame(13)');
    saveDataUrl(withData, path.join(OUT, 'raw', 'forms', form, `${skin}.png`));
    const noData = await evalJs(`(function(){
      INFO_PREVIEW.renderScene(13, { info: false });
      return document.getElementById('cv').toDataURL('image/png');
    })()`);
    saveDataUrl(noData, path.join(OUT, 'raw', 'forms', form, `${skin}-noinfo.png`));
    manifest.forms[form] = manifest.forms[form] || {};
    manifest.forms[form][skin] = meta;
    console.log('form', form, skin, 'ok', meta.frameForm, 'ringAlpha', meta.alpha.ring, 'modeAlpha', meta.alpha.modeTag);
  }
}

for (const skin of SKINS) {
  const url = `http://127.0.0.1:${port}/render/surge-info.html?demo=light-rgy&form=T1-nav&skin=${skin}&t=0.4`;
  const init = await openPage(url);
  const selfTest = await evalJs('INFO.lightSeq.selfTest()');
  manifest.rgy.skin ??= {};
  manifest.rgy.skin[skin] = { selfTest, states: {} };
  for (const [name, t] of RGY_TIMES) {
    const seq = await evalJs(`INFO.lightSeq.at(${t})`);
    const withData = await evalJs(`window.__frame(${t})`);
    saveDataUrl(withData, path.join(OUT, 'raw', 'rgy', `${skin}_${name}.png`));
    const noData = await evalJs(`(function(){
      INFO_PREVIEW.renderScene(${t}, { info: false });
      return document.getElementById('cv').toDataURL('image/png');
    })()`);
    saveDataUrl(noData, path.join(OUT, 'raw', 'rgy', `${skin}_${name}-noinfo.png`));
    manifest.rgy.skin[skin].states[name] = { t, seq };
    console.log('rgy', skin, name, t, seq.label, JSON.stringify(seq.layers.map(l => [l.key, l.alpha, l.showNumber])));
  }
}

ws.close(); proc.kill(); srv.close();
await sleep(200);
fs.rmSync(profile, { recursive: true, force: true });
fs.writeFileSync(path.join(OUT, 'raw', 'manifest.json'), JSON.stringify(manifest, null, 1));
console.log('DONE', OUT);
