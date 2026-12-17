#!/usr/bin/env node
/* C 地图占位 · 接缝(40/80px 渐变 [+1px 极淡描边]) × 统一色层(α0.04/0.06 暖中性灰) 四组合静帧。
 * 真实 4032×284 T1-cruise 帧（隐藏旧车道层），输出 1× 全幅 + 3× 接缝局部 + 指标表。不改 main、不提交。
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
const OUT = path.resolve(ROOT, 'deliverables/cruise-sr-v1/seams');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.png': 'image/png' };
const CJK_FONT = '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc';
const COMBOS = [
  { seam: 'A', tint: 'A', file: 'sr-C-seamA-tintA', seamPx: 40, tintA: 0.04, border: false },
  { seam: 'A', tint: 'B', file: 'sr-C-seamA-tintB', seamPx: 40, tintA: 0.06, border: false },
  { seam: 'B', tint: 'A', file: 'sr-C-seamB-tintA', seamPx: 80, tintA: 0.04, border: true },
  { seam: 'B', tint: 'B', file: 'sr-C-seamB-tintB', seamPx: 80, tintA: 0.06, border: true }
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
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'seam-v1-'));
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

function expr(combo) {
  return `(function(){
    const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
    const t = 0.5;
    INFO_PREVIEW.renderScene(t, { info: false, clockMs: t * 1000 });
    const sig = INFO.signalFor('T1-cruise', 'default');
    sig.lanes = null; sig.turnSignal = { left: false, right: false };
    const pos = INFO.layoutFor(null, 0, 'T1-cruise');
    INFO.renderInfoFrame(ctx, { form: 'T1-cruise', signal: sig, gate: 1, t, now: t * 1000, clockMs: t * 1000, microMode: false, reducedMotion: false, pos });
    const base = document.createElement('canvas'); base.width = 4032; base.height = 284; base.getContext('2d').drawImage(cv, 0, 0);
    const bctx = base.getContext('2d');
    const LX = (pos && pos.laneX != null) ? pos.laneX : 1250, LY = 96, LW = 404, LH = 100, CX = LX + LW / 2;
    const px = LX, py = 100, pw = LW, ph = 68;
    const W = a => 'rgba(255,255,255,' + a + ')';
    function line(c, x1, y1, x2, y2, a, lw) { c.strokeStyle = W(a); c.lineWidth = lw || 1; c.lineCap = 'round'; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }
    function hline(c, x1, x2, y, a, lw) { line(c, x1, y + 0.5, x2, y + 0.5, a, lw); }
    function scratch() { const c = document.createElement('canvas'); c.width = 4032; c.height = 284; return c; }
    const SEAM = ${JSON.stringify(combo.seam)};
    const TINT_A = ${combo.tintA};
    const HAS_BORDER = ${combo.border ? 'true' : 'false'};
    const TINT = [160, 153, 143]; /* 中性灰偏暖 H≈36° S≈10.6% */
    const fx = ${combo.seamPx}, fy = SEAM === 'A' ? 24 : 28;
    function smooth(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
    function maskAt(i, j) { return smooth(Math.min(i, pw - 1 - i) / fx) * smooth(Math.min(j, ph - 1 - j) / fy); }
    function applyMask(layer) {
      const lc = layer.getContext('2d');
      const img = lc.getImageData(px, py, pw, ph), d = img.data;
      for (let j = 0; j < ph; j++) for (let i = 0; i < pw; i++) {
        const m = maskAt(i, j), k = (j * pw + i) * 4 + 3;
        d[k] = Math.round(d[k] * m);
      }
      lc.putImageData(img, px, py);
    }
    /* ---- 地图层（结构/路线/标记，不含文字） ---- */
    const map = scratch(), L = map.getContext('2d');
    L.fillStyle = 'rgba(0,0,0,0.30)'; L.fillRect(px, py, pw, ph);
    L.fillStyle = W(0.04); L.fillRect(px, py, pw, ph);
    L.fillStyle = W(0.05); L.fillRect(px + 18, py + 26, 84, 20); L.fillRect(px + 122, py + 26, 118, 20); L.fillRect(px + 262, py + 26, 58, 20);
    hline(L, px + 10, px + pw - 10, py + 40, 0.36, 1);
    line(L, px + 110, py + 26, px + 110, py + 46, 0.24, 1);
    line(L, px + 300, py + 26, px + 300, py + 46, 0.24, 1);
    hline(L, px + 10, px + pw - 10, py + 26, 0.24, 1);
    const pts = [[px + 22, py + 44], [px + 130, py + 36], [px + 260, py + 40], [px + 382, py + 30]];
    L.strokeStyle = W(0.09); L.lineWidth = 10; L.lineJoin = 'round'; L.lineCap = 'round';
    L.beginPath(); pts.forEach((p, i) => i ? L.lineTo(p[0], p[1]) : L.moveTo(p[0], p[1])); L.stroke();
    L.strokeStyle = W(0.38); L.lineWidth = 1; L.beginPath(); pts.forEach((p, i) => i ? L.lineTo(p[0], p[1]) : L.moveTo(p[0], p[1])); L.stroke();
    L.fillStyle = W(0.52); L.beginPath(); L.arc(CX, py + 39.5, 2.2, 0, Math.PI * 2); L.fill();
    L.beginPath(); L.arc(px + 382, py + 30, 2.0, 0, Math.PI * 2); L.fill();
    applyMask(map);
    /* ---- 色层（统一色调 α0.04/0.06，同一羽化蒙版） ---- */
    const tintLayer = scratch(), TL = tintLayer.getContext('2d');
    TL.fillStyle = 'rgba(' + TINT[0] + ',' + TINT[1] + ',' + TINT[2] + ',' + TINT_A + ')';
    TL.fillRect(px, py, pw, ph);
    applyMask(tintLayer);
    /* ---- 信息层文字规格（压在最上，不参与羽化；先量宽度，合成时在 preText 上垫深色底板以保证对比度） ---- */
    const textLayer = scratch(), TX = textLayer.getContext('2d');
    const boxes = [];
    const specs = [
      { str: '地图 · 占位', x: px + 14, y: py + 22, font: '500 15px "Noto Sans SC","Noto Sans CJK SC",sans-serif', align: 'left', alpha: 0.75, boxUp: 16, boxH: 21 },
      { str: '推荐 · 主路 1.2 km', x: px + pw - 14, y: py + 22, font: '500 15px "Noto Sans SC","Noto Sans CJK SC",sans-serif', align: 'right', alpha: 0.75, boxUp: 16, boxH: 21 },
      { str: '真机需百度地图 intent 或截屏权限', x: px + 14, y: py + 60, font: '400 11px "Noto Sans SC","Noto Sans CJK SC",sans-serif', align: 'left', alpha: 0.74, boxUp: 11, boxH: 15 }
    ];
    TX.textBaseline = 'alphabetic';
    for (const sp of specs) {
      TX.font = sp.font; const w = TX.measureText(sp.str).width;
      const bx = sp.align === 'right' ? Math.floor(sp.x - w - 2) : Math.floor(sp.x - 2);
      boxes.push({ str: sp.str, box: [bx, Math.floor(sp.y - sp.boxUp), Math.ceil(w + 4), sp.boxH], alpha: sp.alpha, spec: sp });
    }
    /* ---- 合成：base + map + tint + (border B) + 文字底板 + text ---- */
    const preText = scratch(), PC = preText.getContext('2d');
    PC.drawImage(base, 0, 0); PC.drawImage(map, 0, 0); PC.drawImage(tintLayer, 0, 0);
    let borderInfo = null;
    if (HAS_BORDER) {
      /* 1px 极淡描边：内缩 1px（不触碰外层羽化边界，保证接缝相邻 Δluma≤2），α=0.16≤0.20 */
      PC.strokeStyle = 'rgba(238,232,222,0.16)';
      PC.lineWidth = 1; PC.strokeRect(px + 1.5, py + 1.5, pw - 3, ph - 3);
      borderInfo = { insetPx: 1, color: [238, 232, 222], alpha: 0.16 };
    }
    /* 信息层文字深色底板（0.40 黑，不提亮、不扩边；避开窗口外缘） */
    PC.fillStyle = 'rgba(0,0,0,0.40)';
    for (const bx of boxes) {
      const bx0 = Math.max(px + 3, bx.box[0] - 2), by0 = Math.max(py + 3, bx.box[1] - 2);
      const bx1 = Math.min(px + pw - 3, bx.box[0] + bx.box[2] + 2), by1 = Math.min(py + ph - 3, bx.box[1] + bx.box[3] + 2);
      PC.fillRect(bx0, by0, bx1 - bx0, by1 - by0);
    }
    for (const bx of boxes) {
      TX.font = bx.spec.font; TX.textAlign = bx.spec.align; TX.fillStyle = W(bx.spec.alpha);
      TX.fillText(bx.str, bx.spec.x, bx.spec.y);
    }
    /* ---- 指标：地图区颜色/接缝 ---- */
    const preImg = PC.getImageData(0, 0, 4032, 284);
    const pd = preImg.data;
    const baseData = bctx.getImageData(0, 0, 4032, 284).data;
    function pix(data, x, y) { const i = (y * 4032 + x) * 4; return [data[i], data[i + 1], data[i + 2]]; }
    function lumaS(r, g, b) { return 0.2126 * r + 0.7152 * g + 0.0722 * b; }
    function lin(c) { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
    function relLum(r, g, b) { return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); }
    /* 信息层文字对比度：文字核心像素 vs 同位置文字前背景 */
    const txImg = TX.getImageData(0, 0, 4032, 284).data;
    let minContrast = 999, contrastDetails = [];
    for (const bx of boxes) {
      const [bx0, by0, bw, bh] = bx.box;
      let maxA = 0;
      for (let y = by0; y < by0 + bh; y++) for (let x = bx0; x < bx0 + bw; x++) { const a = txImg[(y * 4032 + x) * 4 + 3]; if (a > maxA) maxA = a; }
      let lumFg = 0, lumBg = 0, cn = 0;
      for (let y = by0; y < by0 + bh; y++) for (let x = bx0; x < bx0 + bw; x++) {
        const i = (y * 4032 + x) * 4, a = txImg[i + 3];
        if (a < maxA * 0.86) continue;
        const ta = a / 255;
        const bg = pix(pd, x, y);
        const fr = bg[0] * (1 - ta) + 255 * ta, fg = bg[1] * (1 - ta) + 255 * ta, fb = bg[2] * (1 - ta) + 255 * ta;
        lumFg += relLum(fr, fg, fb); lumBg += relLum(bg[0], bg[1], bg[2]); cn++;
      }
      if (!cn) continue;
      const L1 = lumFg / cn, L2 = lumBg / cn;
      const c = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      contrastDetails.push({ text: bx.str, contrast: +c.toFixed(2), alpha: bx.alpha });
      if (c < minContrast) minContrast = c;
    }
    /* 最终帧 */
    const out = scratch(), O = out.getContext('2d');
    O.drawImage(preText, 0, 0); O.drawImage(textLayer, 0, 0);
    const fImg = O.getImageData(0, 0, 4032, 284), fd = fImg.data;
    let green = 0, sMax = 0, rbMax = 0, rbSum = 0, nPix = 0;
    for (let y = py; y < py + ph; y++) for (let x = px; x < px + pw; x++) {
      const i = (y * 4032 + x) * 4, r = fd[i], g = fd[i + 1], b = fd[i + 2];
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      const S = mx > 0 ? (mx - mn) / mx : 0;
      if (S > sMax) sMax = S;
      const rb = Math.abs(r - b); if (rb > rbMax) rbMax = rb; rbSum += rb;
      if (g > r + 8 && g > b + 8) green++;
      nPix++;
    }
    /* 接缝相邻像素 Δluma：窗口四条边内外相邻像素 */
    let seamMax = 0, seamSum = 0, seamN = 0;
    function seamPair(x1, y1, x2, y2) {
      const p1 = pix(fd, x1, y1), p2 = pix(fd, x2, y2);
      const d = Math.abs(lumaS(p1[0], p1[1], p1[2]) - lumaS(p2[0], p2[1], p2[2]));
      if (d > seamMax) seamMax = d; seamSum += d; seamN++;
    }
    for (let y = py; y < py + ph; y++) { seamPair(px, y, px - 1, y); seamPair(px + pw - 1, y, px + pw, y); }
    for (let x = px; x < px + pw; x++) { seamPair(x, py, x, py - 1); seamPair(x, py + ph - 1, x, py + ph); }
    /* 层约束 */
    const lay = map.getContext('2d').getImageData(px, py, pw, ph).data;
    let y172 = 0, outInk = 0; const fullLayer = map.getContext('2d').getImageData(0, 0, 4032, 284).data;
    for (let y = 0; y < 284; y++) for (let x = 0; x < 4032; x++) {
      const a = fullLayer[(y * 4032 + x) * 4 + 3];
      if (a > 0 && (x < px || x >= px + pw || y < py || y >= py + ph)) outInk++;
      if (y === 172 && a > 0) y172 = Math.max(y172, a);
    }
    return {
      png: out.toDataURL('image/png'),
      metrics: {
        seam: SEAM, seamPx: fx, featherY: fy, tint: TINT, tintA: TINT_A, border: HAS_BORDER, borderInfo,
        laneX: LX, laneY: LY, laneW: LW, laneH: LH, mapBox: [px, py, pw, ph],
        greenRatio: +(green / nPix).toFixed(5), greenPx: green, nPx: nPix,
        sMax: +sMax.toFixed(4), rbMax: +rbMax.toFixed(2), rbMean: +(rbSum / nPix).toFixed(2),
        seamDeltaLumaMax: +seamMax.toFixed(3), seamDeltaLumaMean: +(seamSum / seamN).toFixed(3),
        textContrastMin: +minContrast.toFixed(2), textContrast: contrastDetails,
        y172LayerAlpha: y172, outInk
      }
    };
  })()`;
}
function savePng(dataUrl, file) { fs.writeFileSync(file, Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64')); }
function run(cmd, a) { execFileSync(cmd, a, { stdio: ['ignore', 'ignore', 'pipe'] }); }
function cropSeam(src, dst, title, line2, line3) {
  const esc = s => s.replace(/\\/g, '\\\\').replace(/:/g, '\\:').replace(/'/g, "\\'").replace(/,/g, '\\,');
  const sw = 484 * 3, sh = 96 * 3, bar = 102, th = sh + bar;
  const vf = [
    'crop=484:96:1210:88', `scale=${sw}:${sh}:flags=neighbor`, `pad=${sw}:${th}:0:${bar}:color=0x07090f`,
    `drawtext=fontfile=${CJK_FONT}:text='${esc(title)}':x=16:y=10:fontsize=25:fontcolor=0xf4f7ff`,
    `drawtext=fontfile=${CJK_FONT}:text='${esc(line2)}':x=16:y=44:fontsize=17:fontcolor=0xaab6c8`,
    `drawtext=fontfile=${CJK_FONT}:text='${esc(line3)}':x=16:y=70:fontsize=16:fontcolor=0x9fd0b0`
  ].join(',');
  run('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-vf', vf, dst]);
}
function fmtPct(v) { return (v * 100).toFixed(2) + '%'; }

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const { srv, port: httpPort } = await serve(SERVE);
  const chrome = await launchChrome();
  let cdp = null; const all = [];
  try {
    cdp = await connect(chrome.port);
    await cdp.send('Page.enable');
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${httpPort}/surge-info.html` });
    for (let i = 0; i < 200; i++) { if (await cdp.evalJs('typeof window.__init === "function" && typeof INFO !== "undefined"')) break; await new Promise(r => setTimeout(r, 100)); }
    const init = await cdp.evalJs('window.__init()', true);
    console.log('INIT ' + JSON.stringify({ ok: init && init.ok, size: init && init.size }));
    for (const combo of COMBOS) {
      const res = await cdp.evalJs(expr(combo));
      if (!res || res === 'ERR') throw new Error('页面未就绪 ' + combo.file);
      const m = res.metrics; m.file = combo.file; all.push(m);
      const full = path.join(OUT, `${combo.file}-full.png`);
      savePng(res.png, full);
      const title = `${combo.file} ｜ 接缝${combo.seam}（${combo.seamPx}px 渐变${combo.border ? ' + 1px 极淡描边 α0.16' : ''}）+ 色层${combo.tint}（α=${combo.tintA} 暖中性灰）｜ 3× 接缝局部`;
      const l2 = `绿像素 ${fmtPct(m.greenRatio)}（≤0.5%）· S max ${(m.sMax * 100).toFixed(1)}% · |R−B| max ${m.rbMax}/mean ${m.rbMean} · 接缝 Δluma max ${m.seamDeltaLumaMax}/mean ${m.seamDeltaLumaMean}（≤2）`;
      const l3 = `信息文字对比度 min ${m.textContrastMin}:1（≥8.9:1）· y172 层墨 ${m.y172LayerAlpha} · 区域外墨 ${m.outInk} · 真实 T1-cruise 帧（隐藏旧车道层）`;
      cropSeam(full, path.join(OUT, `${combo.file}-seam3x.png`), title, l2, l3);
      console.log(combo.file, JSON.stringify({ green: m.greenRatio, sMax: m.sMax, rbMax: m.rbMax, seamMax: m.seamDeltaLumaMax, seamMean: m.seamDeltaLumaMean, contrast: m.textContrastMin, y172: m.y172LayerAlpha, outInk: m.outInk }));
    }
    fs.writeFileSync(path.join(OUT, 'metrics.json'), JSON.stringify(all, null, 2));
    const header = '组合,接缝,渐宽px,色层α,绿像素占比,绿像素阈值,G像素数,地图区像素,S_max,|R−B|_max,|R−B|_mean,接缝Δluma_max,接缝Δluma_mean,文字对比度_min,文字对比度≥8.9,接缝Δluma≤2,绿像素≤0.5%,y172层墨α,区域外墨\n';
    const rows = all.map(m => [m.file, m.seam, m.seamPx, m.tintA, fmtPct(m.greenRatio), 'G>R+8 且 G>B+8', m.greenPx, m.nPx, (m.sMax * 100).toFixed(2) + '%', m.rbMax, m.rbMean, m.seamDeltaLumaMax, m.seamDeltaLumaMean, m.textContrastMin, m.textContrastMin >= 8.9 ? 'PASS' : 'FAIL', m.seamDeltaLumaMax <= 2 ? 'PASS' : 'FAIL', m.greenRatio <= 0.005 ? 'PASS' : 'FAIL', m.y172LayerAlpha, m.outInk].join(',')).join('\n');
    fs.writeFileSync(path.join(OUT, 'metrics.csv'), header + rows + '\n');
    let md = '# C 地图占位 · 接缝 × 色层 四组合指标表\n\n';
    md += '- 底图：真实 T1-cruise 4032×284（t=0.5，隐藏旧车道层；不改 main.js）；地图窗口 x1250–1654 y100–168（不压 y172 发丝线）。\n';
    md += '- 接缝：水平 40px（A）/80px（B）渐变蒙版；窗口高 68px，垂直羽化按 24px(A)/28px(B) 收口以保留核心区，边缘底色由透明蒙版取回背景同色。B 另加 1px 极淡暖中性描边（α=0.16≤0.20，内缩 1px 不碰最外羽化边界）。\n';
    md += '- 色层：暖中性灰 RGB(160,153,143)（中性灰偏暖），A α=0.04 / B α=0.06，同一羽化蒙版叠加；信息层文字压在最上（α0.75/0.74）。\n';
    md += '- 绿像素定义：`G > R+8 且 G > B+8`；S 为 HSV 饱和度；Δluma = |0.2126ΔR+0.7152ΔG+0.0722ΔB|，逐一对窗口四边内外相邻像素取最大/均值；对比度用 WCAG 相对亮度，取文字核心像素前景 vs 同位置文字前背景。\n\n';
    md += '| 组合 | 接缝 | 色层 α | 绿像素占比 | S max | \\|R−B\\| max / mean | 接缝 Δluma max / mean | 文字对比度 min | y172 层墨 | 区域外墨 |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |\n';
    for (const m of all) md += `| ${m.file} | ${m.seam}${m.border ? '（80px+1px 描边）' : '（40px）'} | ${m.tintA} | ${fmtPct(m.greenRatio)} | ${(m.sMax * 100).toFixed(1)}% | ${m.rbMax} / ${m.rbMean} | ${m.seamDeltaLumaMax} / ${m.seamDeltaLumaMean} | ${m.textContrastMin}:1 | ${m.y172LayerAlpha} | ${m.outInk} |\n`;
    md += '\n阈值判定：绿像素≤0.5% — ' + (all.every(m => m.greenRatio <= 0.005) ? '全部 PASS' : '存在 FAIL') + '；接缝 Δluma≤2 — ' + (all.every(m => m.seamDeltaLumaMax <= 2) ? '全部 PASS' : '存在 FAIL') + '；文字对比度≥8.9:1 — ' + (all.every(m => m.textContrastMin >= 8.9) ? '全部 PASS' : '存在 FAIL') + '。\n';
    fs.writeFileSync(path.join(OUT, 'metrics.md'), md);
  } finally {
    try { cdp?.close(); } catch {}
    try { chrome?.proc?.kill(); } catch {}
    try { srv?.close(); } catch {}
    await new Promise(r => setTimeout(r, 200));
    try { fs.rmSync(chrome.profile, { recursive: true, force: true }); } catch {}
  }
}
main().catch(err => { console.error(err); process.exit(1); });
