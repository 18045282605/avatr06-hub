#!/usr/bin/env node
/* 巡航区地图/SR 三版样张（A 透视SR / B 俯视SR / C 地图占位）：在真实 T1-cruise 帧上合成（隐藏旧车道层，不改 main.js）。
 * 输出 1× 全幅 + 3× 局部（带关键亮度标注）到 deliverables/cruise-sr-v1。
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const SERVE = path.join(ROOT, 'render');
const OUT = path.resolve(ROOT, 'deliverables/cruise-sr-v1');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.png': 'image/png' };
const CJK_FONT = '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc';
const VARIANTS = [
  { key: 'A', file: 'sr-A-persp', name: 'A 透视 SR', note: '地平线=发丝线 y172（不压线）· 透视线向中心消失点汇聚 · 底部中央自车尾剪影 · 推荐车道柔和高亮带' },
  { key: 'B', file: 'sr-B-topdown', name: 'B 俯视 SR', note: '横向车道带俯视 · 1px 车道边界 · 中央自车图标 · 推荐车道淡高亮' },
  { key: 'C', file: 'sr-C-map', name: 'C 地图占位', note: '地图窗口占位（静态示意；真机需百度地图 intent 或截图权限）· 信息层压在上面' }
];

function findChrome() {
  for (const c of [process.env.CHROME_PATH, '/opt/google/chrome/chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].filter(Boolean)) if (fs.existsSync(c)) return c;
  throw new Error('找不到 Chrome');
}
function serve(dir) {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const f = path.join(dir, p);
      if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('nf'); return; }
      res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
      fs.createReadStream(f).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, port: srv.address().port }));
  });
}
async function launchChrome() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'sr-v1-'));
  const proc = spawn(findChrome(), ['--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--force-device-scale-factor=1', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--window-size=4032,400', 'about:blank'], { stdio: 'ignore' });
  const pf = path.join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 200 && !fs.existsSync(pf); i++) await new Promise(r => setTimeout(r, 100));
  if (!fs.existsSync(pf)) { proc.kill(); throw new Error('Chrome 未启动'); }
  await new Promise(r => setTimeout(r, 300));
  return { proc, profile, port: parseInt(fs.readFileSync(pf, 'utf8').split('\n')[0], 10) };
}
async function connect(port) {
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const ws = new WebSocket(list.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0; const pending = new Map();
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (!m.id || !pending.has(m.id)) return; const p = pending.get(m.id); pending.delete(m.id); if (m.error) p.rej(new Error(m.error.message)); else p.res(m.result); };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  const evalJs = async (expression, awaitPromise = false) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true });
    if (r.exceptionDetails) throw new Error('页面异常：' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    return r.result.value;
  };
  return { send, evalJs, close: () => ws.close() };
}

function sceneExpr(variant) {
  return `(function(){
    const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
    const t = 0.5;
    INFO_PREVIEW.renderScene(t, { info: false, clockMs: t * 1000 });
    const sig = INFO.signalFor('T1-cruise', 'default');
    sig.lanes = null; sig.turnSignal = { left: false, right: false };
    const pos = INFO.layoutFor(null, 0, 'T1-cruise');
    INFO.renderInfoFrame(ctx, { form: 'T1-cruise', signal: sig, gate: 1, t, now: t * 1000, clockMs: t * 1000, microMode: false, reducedMotion: false, pos });
    const base = document.createElement('canvas'); base.width = 4032; base.height = 284; base.getContext('2d').drawImage(cv, 0, 0);
    const layer = document.createElement('canvas'); layer.width = 4032; layer.height = 284; const L = layer.getContext('2d');
    const LX = (pos && pos.laneX != null) ? pos.laneX : 1250, LY = 96, LW = 404, LH = 100, CX = LX + LW / 2, HAIR = 172;
    const W = a => 'rgba(255,255,255,' + a + ')';
    function line(c, x1, y1, x2, y2, a, lw) { c.strokeStyle = W(a); c.lineWidth = lw || 1; c.lineCap = 'round'; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }
    function hline(c, x1, x2, y, a, lw) { line(c, x1, y + 0.5, x2, y + 0.5, a, lw); }
    function rrect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r); c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath(); }
    const V = ${JSON.stringify(variant)};
    if (V === 'A') {
      /* 透视 SR：地平线 y=172（复用发丝线，不压线）；道路在 y173..195；中心消失点 (CX,171.5) */
      L.save(); L.beginPath(); L.rect(LX, HAIR + 1, LW, LY + LH - (HAIR + 1)); L.clip();
      const yb = 195, vpy = 171.5;
      const g = L.createLinearGradient(0, HAIR, 0, yb);
      g.addColorStop(0, W(0.04)); g.addColorStop(0.55, W(0.09)); g.addColorStop(1, W(0.15));
      L.fillStyle = g; L.beginPath(); L.moveTo(CX - 21, yb); L.lineTo(CX, vpy); L.lineTo(CX + 21, yb); L.closePath(); L.fill();
      const offs = [-64, -21, 21, 64];
      offs.forEach((o, i) => line(L, CX + o, yb, CX, vpy, (i === 1 || i === 2) ? 0.28 : 0.24, 1));
      L.restore();
      /* 自车尾部剪影：高 10px（y185..195），1px 线 0.68 + 低填充 0.20（叠合≤0.74） */
      L.save(); L.lineJoin = 'round';
      L.beginPath();
      L.moveTo(CX - 8, 195); L.lineTo(CX - 6.6, 191.5); L.lineTo(CX - 4.6, 188); L.lineTo(CX - 3.8, 185);
      L.lineTo(CX + 3.8, 185); L.lineTo(CX + 4.6, 188); L.lineTo(CX + 6.6, 191.5); L.lineTo(CX + 8, 195); L.closePath();
      L.fillStyle = W(0.20); L.fill();
      L.strokeStyle = W(0.68); L.lineWidth = 1; L.stroke();
      L.restore();
    } else if (V === 'B') {
      /* 俯视 SR：横向车道带（y104..164 三条），1px 边界；推荐中道高亮 0.12；中央自车图标 */
      const rl = LX + 10, rr = LX + LW - 10;
      L.fillStyle = W(0.12); L.fillRect(rl, 124, rr - rl, 20);
      hline(L, rl, rr, 104, 0.36, 1); hline(L, rl, rr, 124, 0.28, 1); hline(L, rl, rr, 144, 0.28, 1); hline(L, rl, rr, 164, 0.36, 1);
      const cy = 134;
      rrect(L, CX - 8, cy - 4, 16, 8, 2.2);
      L.fillStyle = W(0.20); L.fill();
      L.strokeStyle = W(0.68); L.lineWidth = 1; L.stroke();
      line(L, CX + 2, cy - 3, CX + 2, cy + 3, 0.30, 1);
    } else if (V === 'C') {
      /* 地图占位窗口：x LX..LX+404, y100..168（不压 y172）；静态示意，信息层压上 */
      const px = LX, py = 100, pw = LW, ph = 68;
      L.fillStyle = W(0.04); L.fillRect(px, py, pw, ph);
      L.strokeStyle = W(0.28); L.lineWidth = 1; L.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);
      /* 地图底：街区/支路（装饰≤0.36） */
      L.fillStyle = W(0.05); L.fillRect(px + 18, py + 26, 84, 20); L.fillRect(px + 122, py + 26, 118, 20); L.fillRect(px + 262, py + 26, 58, 20);
      hline(L, px + 10, px + pw - 10, py + 40, 0.36, 1);      /* 主路 y140 */
      line(L, px + 110, py + 26, px + 110, py + 46, 0.24, 1);
      line(L, px + 300, py + 26, px + 300, py + 46, 0.24, 1);
      hline(L, px + 10, px + pw - 10, py + 26, 0.24, 1);
      /* 推荐路线：柔和高亮带 0.10 + 1px 线 0.40 */
      const pts = [[px + 22, py + 44], [px + 130, py + 36], [px + 260, py + 40], [px + 382, py + 30]];
      L.strokeStyle = W(0.09); L.lineWidth = 10; L.lineJoin = 'round'; L.lineCap = 'round';
      L.beginPath(); pts.forEach((p, i) => i ? L.lineTo(p[0], p[1]) : L.moveTo(p[0], p[1])); L.stroke();
      L.strokeStyle = W(0.38); L.lineWidth = 1; L.beginPath(); pts.forEach((p, i) => i ? L.lineTo(p[0], p[1]) : L.moveTo(p[0], p[1])); L.stroke();
      /* 自车/终点标记（0.60 叠路线 0.40 → ≤0.76） */
      L.fillStyle = W(0.52); L.beginPath(); L.arc(CX, py + 39.5, 2.2, 0, Math.PI * 2); L.fill();
      L.beginPath(); L.arc(px + 382, py + 30, 2.0, 0, Math.PI * 2); L.fill();
      /* 信息层压在上面：文字 0.72 / 0.60（均≤0.76） */
      L.textBaseline = 'alphabetic';
      L.font = '500 15px "Noto Sans SC","Noto Sans CJK SC",sans-serif';
      L.fillStyle = W(0.70); L.textAlign = 'left'; L.fillText('地图 · 占位', px + 14, py + 22);
      L.textAlign = 'right'; L.fillText('推荐 · 主路 1.2 km', px + pw - 14, py + 22);
      L.textAlign = 'left';
      L.font = '400 11px "Noto Sans SC","Noto Sans CJK SC",sans-serif';
      L.fillStyle = W(0.58); L.fillText('真机需百度地图 intent 或截屏权限', px + 14, py + 60);
    }
    /* 度量：白墨最高 α、y172 行层墨、区域外墨 */
    const d = L.getImageData(LX - 20, 90, LW + 40, 110).data;
    let maxW = 0, row172 = 0, ink = 0;
    for (let y = 0; y < 110; y++) for (let x = 0; x < LW + 40; x++) {
      const i = (y * (LW + 40) + x) * 4, a = d[i + 3];
      if (a > 4 && d[i] > 200 || a > 4 && d[i] === 0 && d[i + 3] > 0) { /* count ink */ }
      if (a > 8) { ink++; if (d[i] > 180 && a / 255 > maxW) maxW = a / 255; }
      if ((y + 90) === 172 && a > 0) row172 = Math.max(row172, a);
    }
    const full = L.getImageData(0, 0, 4032, 284).data;
    let outInk = 0;
    for (let y = 0; y < 284; y++) for (let x = 0; x < 4032; x++) {
      const a = full[(y * 4032 + x) * 4 + 3];
      if (a > 0 && (x < LX || x >= LX + LW || y < LY || y >= LY + LH)) outInk++;
    }
    const out = document.createElement('canvas'); out.width = 4032; out.height = 284; const O = out.getContext('2d');
    O.drawImage(base, 0, 0); O.drawImage(layer, 0, 0);
    return { png: out.toDataURL('image/png'), metrics: { laneX: LX, laneY: LY, laneW: LW, laneH: LH, maxWhiteA: +maxW.toFixed(3), row172Axis: row172, inkPx: ink, outInk } };
  })()`;
}
function savePng(dataUrl, file) { fs.writeFileSync(file, Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64')); }
function run(cmd, a) { execFileSync(cmd, a, { stdio: ['ignore', 'ignore', 'pipe'] }); }
function cropAnnotated(src, dst, title, line2, line3) {
  const esc = s => s.replace(/\\/g, '\\\\').replace(/:/g, '\\:').replace(/'/g, "\\'").replace(/,/g, '\\,');
  const sw = 484 * 3, sh = 136 * 3, bar = 106, th = sh + bar;
  const vf = [
    'crop=484:136:1190:80', `scale=${sw}:${sh}:flags=neighbor`, `pad=${sw}:${th}:0:${bar}:color=0x07090f`,
    `drawtext=fontfile=${CJK_FONT}:text='${esc(title)}':x=16:y=10:fontsize=26:fontcolor=0xf4f7ff`,
    `drawtext=fontfile=${CJK_FONT}:text='${esc(line2)}':x=16:y=46:fontsize=17:fontcolor=0xaab6c8`,
    `drawtext=fontfile=${CJK_FONT}:text='${esc(line3)}':x=16:y=72:fontsize=16:fontcolor=0x9fd0b0`
  ].join(',');
  run('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-vf', vf, dst]);
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const { srv, port: httpPort } = await serve(SERVE);
  const chrome = await launchChrome();
  let cdp = null;
  const metrics = {};
  try {
    cdp = await connect(chrome.port);
    await cdp.send('Page.enable');
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${httpPort}/surge-info.html` });
    for (let i = 0; i < 200; i++) { if (await cdp.evalJs('typeof window.__init === "function" && typeof INFO !== "undefined"')) break; await new Promise(r => setTimeout(r, 100)); }
    const init = await cdp.evalJs('window.__init()', true);
    console.log('INIT ' + JSON.stringify({ ok: init && init.ok, size: init && init.size }));
    for (const v of VARIANTS) {
      const res = await cdp.evalJs(sceneExpr(v.key));
      if (!res || res === 'ERR') throw new Error('页面未就绪 ' + v.key);
      metrics[v.key] = res.metrics;
      const full = path.join(OUT, `${v.file}-full.png`);
      savePng(res.png, full);
      const m = res.metrics;
      const bright = {
        A: `关键亮度：自车线 0.68 + 填充 0.20（叠合≤0.74）· 车道线 0.24/0.28 · 高亮带 0.04–0.15 · 装饰≤0.40 · 文字/最高≤0.76`,
        B: `关键亮度：自车线 0.68 + 填充 0.20（叠合≤0.74）· 车道边界 1px 0.28/0.36（叠高亮≤0.37）· 高亮带 0.12 · 最高≤0.76`,
        C: `关键亮度：文字 0.70/0.58 · 路线 0.38 + 标记 0.52（叠合≤0.76）· 道路 0.24/0.36 · 高亮带 0.09 · 面板 0.04 · 最高≤0.76`
      }[v.key];
      cropAnnotated(full, path.join(OUT, `${v.file}-3x.png`),
        `${v.name} ｜ 真实 T1-cruise 帧（隐藏旧车道层）· 3× 局部 ｜ 区域 x${m.laneX}..${m.laneX + m.laneW} / y96..196`,
        bright,
        `实测白墨最高 α=${m.maxWhiteA}（≤0.76）· y172 层墨=${m.row172Axis} · 区域外墨=${m.outInk} · ${v.note}`);
      console.log(v.key, JSON.stringify(m));
    }
    fs.writeFileSync(path.join(OUT, 'metrics.json'), JSON.stringify(metrics, null, 2));
  } finally {
    try { cdp?.close(); } catch {}
    try { chrome?.proc?.kill(); } catch {}
    try { srv?.close(); } catch {}
    await new Promise(r => setTimeout(r, 200));
    try { fs.rmSync(chrome.profile, { recursive: true, force: true }); } catch {}
  }
}
main().catch(err => { console.error(err); process.exit(1); });
