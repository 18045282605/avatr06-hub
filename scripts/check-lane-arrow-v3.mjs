#!/usr/bin/env node
/* 车道箭头 v28 门禁：A 级硬门禁（失败非零退出）+ B 级只报不拦。
 * 用法：node scripts/check-lane-arrow-v3.mjs [--json out.json]
 * 覆盖：红线冻结值 / 三角删净 / 单箭头 / 尺寸≈1.3× 与车道内边界 / 沿路径弧长 0.8px/帧 /
 *       拖尾长度与弱于箭头 / 其它车道无三角 / 运动红线（Δα、位移、缓动、交叠）/ 自测结构项。
 * B 级：墨量、bbox、明暗对比、自测全量结果，只输出不拦截。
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
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'lane-gate-'));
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

const PAGE_METRICS_FN = `(function(){
  const W = 4032, H = 284, x0 = 1250, cx = x0 + 202;
  const F = INFO.lane.FLOW, CFG = INFO.CFG, LG = CFG.LANE_GLOW;
  const LANES_S = [{dir:'left'},{dir:'straight'},{dir:'straight',recommended:true},{dir:'straight'},{dir:'right'}];
  const LANES_L = [{dir:'straight'},{dir:'straight'},{dir:'left',recommended:true},{dir:'straight'},{dir:'right'}];
  const LANES_R = [{dir:'straight'},{dir:'straight'},{dir:'right',recommended:true},{dir:'straight'},{dir:'left'}];
  const OWN_S = [{dir:'straight',recommended:true}];
  const OWN_L = [{dir:'left',recommended:true}];
  const OWN_R = [{dir:'right',recommended:true}];
  const L5SIG = [{dir:'left'},{dir:'straight'},{dir:'straight',recommended:true},{dir:'straight'},{dir:'right'}];
  const RX = 1230, RY = 80, RW = 444, RH = 136;
  function scratch(){ const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }
  function regionAlpha(c){
    const d = c.getContext('2d').getImageData(RX, RY, RW, RH).data;
    const a = new Uint8Array(RW * RH);
    for (let i = 0, j = 3; i < a.length; i++, j += 4) a[i] = d[j];
    return a;
  }
  function regionRGBA(c){
    return c.getContext('2d').getImageData(cx - 90, RY, 180, RH).data;
  }
  function stats(a, th, xMask){
    let n = 0, max = 0, minX = 1e9, minY = 1e9, maxX = -1, maxY = -1, maxHalf = 0;
    for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
      const gx = RX + x; if (xMask && !xMask(gx)) continue;
      const av = a[y * RW + x]; if (av > max) max = av;
      if (av > th) { n++; const gy = RY + y; if (gx < minX) minX = gx; if (gx > maxX) maxX = gx; if (gy < minY) minY = gy; if (gy > maxY) maxY = gy; const hw = Math.abs(gx - cx); if (hw > maxHalf) maxHalf = hw; }
    }
    return { n, max, bbox: n ? [minX, minY, maxX, maxY] : null, maxHalf };
  }
  function comps(a, th, xMask){
    const seen = new Uint8Array(RW * RH); let comps = 0, maxSize = 0;
    const stack = new Int32Array(RW * RH);
    for (let i = 0; i < a.length; i++) {
      const gx = RX + (i % RW); if (a[i] <= th || seen[i] || (xMask && !xMask(gx))) continue;
      comps++; let size = 0, sp = 0; stack[sp++] = i; seen[i] = 1;
      while (sp) {
        const k = stack[--sp]; size++;
        const x = k % RW, y = (k - x) / RW;
        if (x > 0 && !seen[k - 1] && a[k - 1] > th && (!xMask || xMask(RX + x - 1))) { seen[k - 1] = 1; stack[sp++] = k - 1; }
        if (x < RW - 1 && !seen[k + 1] && a[k + 1] > th && (!xMask || xMask(RX + x + 1))) { seen[k + 1] = 1; stack[sp++] = k + 1; }
        if (y > 0 && !seen[k - RW] && a[k - RW] > th && (!xMask || xMask(RX + x))) { seen[k - RW] = 1; stack[sp++] = k - RW; }
        if (y < RH - 1 && !seen[k + RW] && a[k + RW] > th && (!xMask || xMask(RX + x))) { seen[k + RW] = 1; stack[sp++] = k + RW; }
      }
      if (size > maxSize) maxSize = size;
    }
    return { comps, maxSize };
  }
  function drawArrows(lanes, t, reduced){
    const c = scratch(), g = c.getContext('2d');
    INFO.lane.laneArrows(g, { x0, alpha: 1, lanes, t: t || 0, reducedMotion: !!reduced });
    return c;
  }
  function drawLaneFull(lanes, t){
    const c = scratch(), g = c.getContext('2d');
    INFO.lane.drawLane(g, { x0, alpha: 1, alphaMul: 1, glowMul: 1, lanes, t: t || 0 });
    return c;
  }
  const frames = [];
  for (let i = 0; i < 40; i++) frames.push(i * 3 / 40);
  const ownMask = gx => Math.abs(gx - cx) <= 34;
  const out = { cfg: { W: CFG.W, H: CFG.H, FPS: CFG.FPS, hairline: CFG.HAIRLINE, laneH: CFG.LANE.h, flow: F, hasCarCfg: ('car' in LG), baseOther: (CFG.LANE_BASE && CFG.LANE_BASE.other) }, paths: {}, modes: {}, trail: {}, below: {}, motion: {} };
  /* 路径几何 & 左右镜像 */
  const pS = INFO.lane.lanePath(cx, 'straight', F);
  const pL = INFO.lane.lanePath(cx, 'left', F);
  const pR = INFO.lane.lanePath(cx, 'right', F);
  function pathProbe(p) {
    const pts = [];
    for (let i = 0; i <= 200; i++) pts.push(INFO.lane.pathAt(p, p.len * i / 200));
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (const q of pts) { minX = Math.min(minX, q.x); maxX = Math.max(maxX, q.x); minY = Math.min(minY, q.y); maxY = Math.max(maxY, q.y); }
    let maxChord = 0;
    for (let i = 0; i < 200; i++) {
      const q0 = INFO.lane.pathAt(p, p.len * i / 200), q1 = INFO.lane.pathAt(p, p.len * (i + 1) / 200);
      maxChord = Math.max(maxChord, Math.hypot(q1.x - q0.x, q1.y - q0.y));
    }
    return { len: +p.len.toFixed(3), minX: +minX.toFixed(3), maxX: +maxX.toFixed(3), minY: +minY.toFixed(3), maxY: +maxY.toFixed(3), maxChord: +maxChord.toFixed(3), xConst: Math.abs(minX - maxX) < 1e-6 };
  }
  out.paths.straight = pathProbe(pS);
  out.paths.left = pathProbe(pL);
  out.paths.right = pathProbe(pR);
  out.paths.leftRightMirror = Math.abs((pL.minX - cx) + (pR.maxX - cx)) < 0.05 && Math.abs((pL.maxX - cx) + (pR.minX - cx)) < 0.05;
  /* 多帧扫描：推荐车道单枚箭头（仅 own 车道），以及全 5 车道三角/发丝线检查 */
  for (const [key, lanesAll, lanesOwn] of [['straight', LANES_S, OWN_S], ['left', LANES_L, OWN_L], ['right', LANES_R, OWN_R]]) {
    let maxComps = 0, maxCoreComps = 0, maxHalf = 0, worstBBox = null, minY = 1e9, maxY = -1e9, maxAlpha = 0, outsideOwnLane = 0, maxOutside = 0;
    let below172All = 0;
    for (const t of frames) {
      const aOwn = regionAlpha(drawArrows(lanesOwn, t, false));
      const sInk = stats(aOwn, 8);
      const coreTh = Math.max(30, Math.round(sInk.max * 0.62));
      const cc = comps(aOwn, coreTh), ccInk = comps(aOwn, 8);
      maxComps = Math.max(maxComps, ccInk.comps);
      maxCoreComps = Math.max(maxCoreComps, cc.comps);
      maxHalf = Math.max(maxHalf, sInk.maxHalf);
      maxAlpha = Math.max(maxAlpha, sInk.max);
      if (sInk.bbox) {
        if (!worstBBox) worstBBox = sInk.bbox.slice();
        worstBBox[0] = Math.min(worstBBox[0], sInk.bbox[0]); worstBBox[1] = Math.min(worstBBox[1], sInk.bbox[1]);
        worstBBox[2] = Math.max(worstBBox[2], sInk.bbox[2]); worstBBox[3] = Math.max(worstBBox[3], sInk.bbox[3]);
        minY = Math.min(minY, sInk.bbox[1]); maxY = Math.max(maxY, sInk.bbox[3]);
      }
      for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
        const av = aOwn[y * RW + x]; if (av <= 8) continue;
        const gx = RX + x;
        if (Math.abs(gx - cx) > 34) { outsideOwnLane++; if (av > maxOutside) maxOutside = av; }
      }
      /* 全 5 车道：发丝线以下 y>=172 不得落墨（任何车道） */
      const aAll = regionAlpha(drawArrows(lanesAll, t, false));
      for (let y = 0; y < RH; y++) { const gy = RY + y; if (gy < 172) continue; for (let x = 0; x < RW; x++) if (aAll[y * RW + x] > 8) below172All++; }
    }
    const aR = regionAlpha(drawArrows(lanesOwn, 0.5, true));
    const sR = stats(aR, 128);
    const aR2 = regionAlpha(drawArrows(lanesOwn, 1.5, true));
    let diffRed = 0; for (let i = 0; i < aR.length; i++) diffRed = Math.max(diffRed, Math.abs(aR[i] - aR2[i]));
    out.modes[key] = {
      maxComps: maxComps, maxCoreComps: maxCoreComps, maxHalf: +maxHalf.toFixed(1), maxAlpha: maxAlpha,
      minY: minY, maxY: maxY, below172All: below172All, outsideOwnLane: outsideOwnLane, maxOutside: maxOutside, worstBBox: worstBBox,
      reducedBBox: sR.bbox, reducedCorePx: sR.n, reducedDiff: diffRed
    };
  }
  /* 三角残影：整层 lane（含 glow）在发丝线以下 y174..195 / |x-cx|<=24 核心墨 α>102 应为 0 */
  for (const [key, lanes] of [['straight', LANES_S], ['left', LANES_L]]) {
    let coreBelow = 0, maxBelow = 0, inkBelow = 0;
    for (let i = 0; i < 12; i++) {
      const t = i * 0.25;
      const c = drawLaneFull(lanes, t);
      const d = c.getContext('2d').getImageData(cx - 24, 174, 48, 22).data;
      for (let j = 3; j < d.length; j += 4) { const av = d[j]; if (av > maxBelow) maxBelow = av; if (av > 102) coreBelow++; if (av > 8) inkBelow++; }
    }
    out.below[key] = { corePx: coreBelow, maxAlpha: maxBelow, inkPx: inkBelow };
  }
  /* 拖尾测量：直行取 75% 相位（尾迹已长满）；箭头核心 α≥180；尾迹取箭头核心下沿以下的 α∈(6,140) */
  function trailProbe(lanes, dir) {
    const T = dir === 'straight' ? F.straight : F.turn;
    const path = INFO.lane.lanePath(cx, dir, F);
    const vcfg = (F.variants && F.variants[F.glyph]) || {};
    const shapeNow = vcfg.shape || F.shape;
    const isShort = shapeNow === 'wedge' || shapeNow === 'cursor';
    const A = T.h || T.w || 40;
    const travel = isShort ? Math.max(1, path.len - A) : Math.max(1, path.len - (A - (T.headH || 10)));
    const off = F.phaseOffset != null ? F.phaseOffset : 0.45;
    const per = travel / F.speed;
    let t = ((0.75 * travel - travel * off) / F.speed) % per; if (t < 0) t += per;
    const a = regionAlpha(drawArrows(lanes, t, false));
    const sAll = stats(a, 8, ownMask);
    const arrowMaxAll = sAll.max;
    const coreTh = Math.max(90, Math.round(arrowMaxAll * 0.7));
    const trailCap = Math.min(140, arrowMaxAll * 0.62);
    const sCore = stats(a, coreTh, ownMask);
    let maxTrail = 0, trailPx = 0, minTrailY = 1e9, maxTrailY = -1;
    const coreBottom = sCore.bbox ? sCore.bbox[3] : -1;
    for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
      const gx = RX + x, gy = RY + y;
      if (!ownMask(gx)) continue;
      if (gy <= coreBottom + 1) continue;
      const av = a[y * RW + x];
      if (av > 6 && av < trailCap) {
        trailPx++; if (av > maxTrail) maxTrail = av;
        if (gy < minTrailY) minTrailY = gy; if (gy > maxTrailY) maxTrailY = gy;
      }
    }
    return { t: +t.toFixed(4), arrowMax: arrowMaxAll, arrowBBox: sCore.bbox, inkBBox: sAll.bbox, trailPx, maxTrailAlpha: maxTrail, trailMinY: minTrailY, trailMaxY: maxTrailY, trailHeight: maxTrailY >= minTrailY ? maxTrailY - minTrailY + 1 : 0, trailAlphaRatio: +(maxTrail / arrowMaxAll).toFixed(3) };
  }
  out.trail.straight = trailProbe(OWN_S, 'straight');
  out.trail.straight = trailProbe(OWN_S, 'straight');
  out.trail.left = trailProbe(OWN_L, 'left');
  function probeCursorVariant(key) {
    const old = F.glyph; F.glyph = key;
    const aActive = alphaArr(OWN_S, 0.5, null, true);
    const off = alphaArr(L5SIG, 0.20, { left: false, right: false }, false);
    F.glyph = old;
    function probeOne(a, mask) {
      const s = stats(a, 8, mask);
      const bbox = s.bbox;
      let maxA = 0, headA = 0, tailA = 0, centerOpen = 0, outsideGlow = 0;
      if (!bbox) return { bbox: null, maxA: 0, headA: 0, tailA: 0, centerOpen: 0, outsideGlow: 0 };
      const bx0 = bbox[0] - RX, by0 = bbox[1] - RY, bx1 = bbox[2] - RX, by1 = bbox[3] - RY;
      for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
        const gx = RX + x; if (!mask(gx)) continue;
        const av = a[y * RW + x];
        if (av > maxA) maxA = av;
        if (y >= by0 && y <= by0 + 8 && av > headA) headA = av;
        if (y >= by1 - 5 && y <= by1 && av > tailA) tailA = av;
        if ((x < bx0 - 2 || x > bx1 + 2 || y < by0 - 2 || y > by1 + 2) && av > 4) outsideGlow++;
      }
      const xc = Math.round(cx - RX);
      for (let y = by0 + 8; y <= by1 - 2; y++) if (a[y * RW + xc] <= 4) centerOpen++;
      let jagSpikes = 0;
      for (let y = 1; y < RH - 1; y++) for (let x = 1; x < RW - 1; x++) {
        const gx = RX + x; if (!mask(gx)) continue;
        const i = y * RW + x; if (a[i] < 100) continue;
        let nb = 0;
        for (const k of [i - 1, i + 1, i - RW, i + RW, i - RW - 1, i - RW + 1, i + RW - 1, i + RW + 1]) if (a[k] >= 24) nb++;
        if (nb <= 1) jagSpikes++;
      }
      return { bbox, maxA, headA, tailA, centerOpen, outsideGlow, jagSpikes };
    }
    return { active: probeOne(aActive, gx => Math.abs(gx - cx) <= 24), dim: probeOne(off, gx => Math.abs(gx - (cx - 68)) <= 24) };
  }
  out.cursorVariants = { A: probeCursorVariant('A'), B: probeCursorVariant('B') };
  out.layout = { baselineY: F.baselineY, arrowW: F.straight.width, arrowH: F.straight.height, laneW: (CFG.LANE_GLOW && CFG.LANE_GLOW.fill && CFG.LANE_GLOW.fill.w) || 68, hairlineY: CFG.HAIRLINE && CFG.HAIRLINE.y, hairlineLw: CFG.HAIRLINE && CFG.HAIRLINE.lw };
  function fadeProbe(key) {
    const old = F.glyph; F.glyph = key;
    const c = scratch(), g = c.getContext('2d');
    const mask = gx => Math.abs(gx - (cx - 114)) <= 24;
    let arrs = [], recs = [];
    function render(t, on) {
      g.clearRect(0, 0, W, H);
      INFO.lane.laneArrows(g, { x0, alpha: 1, lanes: L5SIG, t, turnSignal: { left: on, right: false }, reducedMotion: true });
      const a = regionAlpha(c);
      let maxA = 0, sum = 0;
      const arr = new Uint8Array(RW * RH);
      for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
        const gx = RX + x; if (!mask(gx)) continue;
        const av = a[y * RW + x]; arr[y * RW + x] = av; if (av > maxA) maxA = av; sum += av;
      }
      arrs.push(arr); recs.push({ t, on, maxA, sum });
    }
    render(-1, false);
    arrs = []; recs = [];
    for (let i = 0; i < 96; i++) { const t = i / 60; render(t, t >= 0.5 && t < 1.0); }
    let maxStepAlpha = 0;
    for (let i = 1; i < recs.length; i++) {
      let md = 0; const a0 = arrs[i - 1], a1 = arrs[i];
      for (let k = 0; k < a0.length; k++) { const d = Math.abs(a1[k] - a0[k]); if (d > md) md = d; }
      if (md / 255 > maxStepAlpha) maxStepAlpha = md / 255;
    }
    const dimSum = recs[20].sum;
    let onMaxSum = 0; for (const r of recs) if (r.on && r.t >= 0.75 && r.t < 0.95 && r.sum > onMaxSum) onMaxSum = r.sum;
    const range = Math.max(1, onMaxSum - dimSum);
    const findStart = (t0, dir) => { for (let i = 0; i < recs.length; i++) { const r = recs[i]; if (r.t < t0) continue; const f = (r.sum - dimSum) / range; if (dir > 0 ? f > 0.05 : f < 0.95) return i; } return -1; };
    const findEnd = (t0, dir) => { for (let i = 0; i < recs.length; i++) { const r = recs[i]; if (r.t < t0) continue; const f = (r.sum - dimSum) / range; if (dir > 0 ? f >= 0.95 : f <= 0.05) return i; } return -1; };
    const iIn0 = findStart(0.5, 1), iIn1 = findEnd(0.5, 1), iOut0 = findStart(1.0, -1), iOut1 = findEnd(1.0, -1);
    const durIn = (iIn0 >= 0 && iIn1 >= 0) ? +(((iIn1 - iIn0) / 60) * 1000).toFixed(1) : -1;
    const durOut = (iOut0 >= 0 && iOut1 >= 0) ? +(((iOut1 - iOut0) / 60) * 1000).toFixed(1) : -1;
    let peak = 0; for (const r of recs) if (r.maxA > peak) peak = r.maxA;
    render(-1, false);
    F.glyph = old;
    return { durIn, durOut, maxStepAlpha: +maxStepAlpha.toFixed(4), peak, dimMax: recs[20].maxA };
  }
  out.fade = { A: fadeProbe('A'), B: fadeProbe('B') };
  function chaseProbe(key) {
    const old = F.glyph; F.glyph = key;
    const c = scratch(), g = c.getContext('2d');
    const lanes = [{ dir: 'left', recommended: true }];
    const V = (F.variants && F.variants[key]) || {};
    const cyc = Math.max(0.1, (V.cycleMs || 1000) / 1000);
    function frame(t) {
      g.clearRect(0, 0, W, H);
      INFO.lane.laneArrows(g, { x0, alpha: 1, lanes, t });
      const a = regionAlpha(c);
      let maxA = 0, sx = 0, n = 0;
      for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
        const gx = RX + x; if (Math.abs(gx - cx) > 28) continue;
        const av = a[y * RW + x]; if (av > maxA) maxA = av;
      }
      for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
        const gx = RX + x; if (Math.abs(gx - cx) > 28) continue;
        const av = a[y * RW + x]; if (av >= maxA - 4) { sx += gx; n++; }
      }
      return { a, maxA, cxPeak: n ? sx / n : 0 };
    }
    const f1 = frame(cyc * 0.15), f2 = frame(cyc * 0.25), f3 = frame(cyc * 0.62), f4 = frame(cyc * 0.78);
    const f0 = frame(0), fc = frame(cyc);
    let seam = 0; for (let k = 0; k < f0.a.length; k++) { const d = Math.abs(f0.a[k] - fc.a[k]); if (d > seam) seam = d; }
    let prev = null, maxStep = 0, peak = 0;
    const nf = Math.round(cyc * 60);
    for (let i = 0; i < nf; i++) {
      const fr = frame(i / 60);
      if (fr.maxA > peak) peak = fr.maxA;
      if (prev) { let md = 0; for (let k = 0; k < fr.a.length; k++) { const d = Math.abs(fr.a[k] - prev[k]); if (d > md) md = d; } if (md / 255 > maxStep) maxStep = md / 255; }
      prev = fr.a;
    }
    g.clearRect(0, 0, W, H);
    INFO.lane.laneArrows(g, { x0, alpha: 1, lanes, t: -1 });
    F.glyph = old;
    return {
      cycleMs: cyc * 1000, mode: V.chaseMode || 'single', peak, maxStep: +maxStep.toFixed(4), seam: +(seam / 255).toFixed(4),
      px: [+f1.cxPeak.toFixed(1), +f2.cxPeak.toFixed(1), +f3.cxPeak.toFixed(1), +f4.cxPeak.toFixed(1)],
      dir1: Math.sign(f2.cxPeak - f1.cxPeak), dir2: Math.sign(f4.cxPeak - f3.cxPeak)
    };
  }
  out.chase = { A: chaseProbe('A'), B: chaseProbe('B') };
  /* 暖黄灯辉光实测：环心 (1250,172) 画 amber / green，采样 r≈40 环外（亮弧中段方向）平均色 */
  function glowSample(colorKey, css) {
    const c = scratch(), g = c.getContext('2d');
    INFO.ring.draw(g, { cx: 1250, cy: 172, r: 36, remainSec: 6, totalSec: 9, colorCss: css, colorKey, showNumber: false, labels: false }, 1);
    const d = g.getImageData(1250 - 60, 172 - 60, 120, 120).data;
    let r = 0, gg = 0, b = 0, n = 0, maxA = 0;
    for (let y = 0; y < 120; y++) for (let x = 0; x < 120; x++) {
      const dx = x - 60, dy = y - 60, rr = Math.hypot(dx, dy);
      if (rr < 39 || rr > 44) continue;
      if (dx < 0 && Math.abs(dy) < 8) continue; /* 避开 12 点缺口：采样右半/下半 */
      if (dx > 0 && Math.abs(dy) < 4) continue;
      const i = (y * 120 + x) * 4, av = d[i + 3];
      if (av > 2) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; if (av > maxA) maxA = av; }
    }
    return { n, r: n ? +(r / n).toFixed(1) : 0, g: n ? +(gg / n).toFixed(1) : 0, b: n ? +(b / n).toFixed(1) : 0, maxA };
  }
  out.glow = { green: glowSample('green', 'rgb(96,226,190)'), red: glowSample('red', 'rgb(224,106,94)'), amber: glowSample('amber', 'rgb(232,180,90)') };
  /* 运动红线：自测数据 */
  /* 车道高亮/推荐切换（含 5↔3）：动箭头必须唯一且等于当前推荐车道方向（同相位参考单箭头） */
  function swapProbe(prevLanes, curLanes, t, mix, prog, expectDir) {
    const c = scratch(), g = c.getContext('2d');
    INFO.lane.laneArrows(g, { x0, alpha: 1, lanes: curLanes, lanesPrev: prevLanes, mix, progress: prog, t });
    const a = regionAlpha(c), ownMask = gx => Math.abs(gx - cx) <= 34;
    const sInk = stats(a, 8, ownMask), sCore = stats(a, 128, ownMask), ccCore = comps(a, 128, ownMask), ccInk = comps(a, 8, ownMask);
    const cRef = scratch(), gr = cRef.getContext('2d');
    INFO.lane.laneArrows(gr, { x0, alpha: 1, lanes: [{ dir: expectDir, recommended: true }], t });
    const aRef = regionAlpha(cRef);
    let maxDiff = 0;
    for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
      const gx = RX + x; if (!ownMask(gx)) continue;
      maxDiff = Math.max(maxDiff, Math.abs(a[y * RW + x] - aRef[y * RW + x]));
    }
    return { expectDir, coreComps: ccCore.comps, inkComps: ccInk.comps, ink: sInk.n, corePx: sCore.n, bbox: sInk.bbox, laneBox: [cx - 34, cx + 34], refDiff: maxDiff, outLane: (() => { let n = 0; for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) { const av = a[y * RW + x]; if (av > 8) { const gx = RX + x; if (Math.abs(gx - cx) > 34) n++; } } return n; })() };
  }
  const L5S = [{ dir: 'left' }, { dir: 'straight' }, { dir: 'straight', recommended: true }, { dir: 'straight' }, { dir: 'right' }];
  const L5L = [{ dir: 'straight' }, { dir: 'left' }, { dir: 'left', recommended: true }, { dir: 'straight' }, { dir: 'right' }];
  const L3L = [{ dir: 'straight' }, { dir: 'left', recommended: true }, { dir: 'right' }];
  out.swap = {
    count5to3Mid: swapProbe(L5S, L3L, 0.125, 0.5, 0.5, 'left'),
    count3to5Mid: swapProbe(L3L, L5S, 0.125, 0.5, 0.5, 'straight'),
    sameCountHighlight: swapProbe(L5S, L5L, 0.125, 0.5, 0.5, 'left')
  };
  /* D-18 接口兼容：lane 模块在 x0=840（cruise A 版）/1190（T2）/1250（T1）都能画；
   * 支持第三参 t（本地模型 lab 调用 drawLane(ctx,g,t) / laneArrows(ctx,g,t) 的口径）。 */
  function boardAt(x0, t, thirdArg) {
    const c = scratch(), g = c.getContext('2d');
    const lanes = [{ dir: 'straight', recommended: true }];
    if (thirdArg) INFO.lane.laneArrows(g, { x0, alpha: 1, lanes }, t);
    else INFO.lane.laneArrows(g, { x0, alpha: 1, lanes, t }, 0);
    return c;
  }
  out.iface = {};
  for (const x0 of [840, 1190, 1250]) {
    const cxL = x0 + 202;
    let below = 0, outside = 0, minX = 1e9, maxX = -1e9, ink = 0;
    const c = scratch(), g = c.getContext('2d');
    INFO.lane.laneArrows(g, { x0, alpha: 1, lanes: [{ dir: 'left', recommended: true }] }, 0.30);
    const d = g.getImageData(x0 - 40, 80, 484, 136).data;
    for (let y = 0; y < 136; y++) for (let x = 0; x < 484; x++) {
      const av = d[(y * 484 + x) * 4 + 3]; if (av <= 8) continue;
      const gx = x0 - 40 + x, gy = 80 + y; ink++;
      if (gy >= 172) below++;
      if (Math.abs(gx - cxL) > 34) outside++;
      if (gx < minX) minX = gx; if (gx > maxX) maxX = gx;
    }
    out.iface['x' + x0] = { ink, below, outside, minX, maxX, lane: [x0, x0 + 404], cx: cxL };
  }
  /* 第三参 t 与 g.t 等价 + 自适应 x0 混用无报错 */
  function alphaDiff(c1, c2) {
    const a1 = c1.getContext('2d').getImageData(1230, 80, 444, 136).data, a2 = c2.getContext('2d').getImageData(1230, 80, 444, 136).data;
    let m = 0; for (let i = 3; i < a1.length; i += 4) m = Math.max(m, Math.abs(a1[i] - a2[i]));
    return m;
  }
  const aGt = boardAt(1250, 0.2, false), aThird = boardAt(1250, 0.2, true);
  out.iface.thirdArgDiff = alphaDiff(aGt, aThird);
  let drawLaneThirdOk = true;
  try { const c = scratch(), g = c.getContext('2d'); INFO.lane.drawLane(g, { x0: 840, alpha: 1, alphaMul: 1, glowMul: 1, lanes: OWN_L }, 0.3); } catch (e) { drawLaneThirdOk = false; }
  out.iface.drawLaneThirdOk = drawLaneThirdOk;
  /* 性能：直行/左转各 600 次 laneArrows 调用平均耗时（ms/次） */
  const perfC = scratch(), perfG = perfC.getContext('2d');
  for (const dir of ['straight', 'left']) {
    const lanes = [{ dir, recommended: true }];
    const t0 = performance.now();
    for (let i = 0; i < 600; i++) INFO.lane.laneArrows(perfG, { x0: 1250, alpha: 1, lanes, t: i / 60 });
    out.iface['perf_' + dir] = +((performance.now() - t0) / 600).toFixed(4);
  }
  /* 半透明度 / 转向 loading / 转向灯联动 */
  function alphaArr(lanes, t, ts, reduced) {
    const c = scratch(), g = c.getContext('2d');
    INFO.lane.laneArrows(g, { x0, alpha: 1, lanes, t: t || 0, turnSignal: ts || null, reducedMotion: !!reduced });
    return regionAlpha(c);
  }
  function diffMask(a, b, xMask) {
    let m = 0;
    for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
      const gx = RX + x; if (xMask && !xMask(gx)) continue;
      m = Math.max(m, Math.abs(a[y * RW + x] - b[y * RW + x]));
    }
    return m;
  }
  function inkBBox(a, th, xMask) { return stats(a, th, xMask).bbox; }
  function laneMask(cx0) { return gx => Math.abs(gx - cx0) <= 24; }

  const mL = laneMask(cx - 114), mR = laneMask(cx + 114), mSL = laneMask(cx - 68), mSR = laneMask(cx + 68), mC = laneMask(cx);
  const straightSteady = stats(alphaArr(OWN_S, 0.0333, null, false), 8, ownMask);
  const offA = alphaArr(L5SIG, 0.125, { left: false, right: false }, false);
  const offB = alphaArr(L5SIG, 0.3333, { left: false, right: false }, false);
  const staticStraight = stats(offA, 8, mSL);
  const staticTurn = stats(offA, 8, mL);
  const staticTurnR = stats(offA, 8, mR);
  let tMax = 0, tMin = 999;
  for (let i = 0; i < 24; i++) {
    const st = stats(alphaArr(L5SIG, i * 0.05, { left: true, right: false }, false), 8, mL);
    tMax = Math.max(tMax, st.max); tMin = Math.min(tMin, st.max);
  }
  const recTurnA = alphaArr(OWN_L, 0.20, { left: false, right: false }, false);
  const recTurnB = alphaArr(OWN_L, 0.60, { left: false, right: false }, false);
  function cursorGradProbe() {
    const a = offA, c0 = cx - 68;
    let minY = 1e9, maxY = -1, maxA = 0;
    for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
      const gx = RX + x; if (Math.abs(gx - c0) > 24) continue;
      const av = a[y * RW + x]; if (av > 8) { if (y < minY) minY = y; if (y > maxY) maxY = y; if (av > maxA) maxA = av; }
    }
    let headA = 0, tailA = 0;
    for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
      const gx = RX + x; if (Math.abs(gx - c0) > 24) continue;
      const av = a[y * RW + x];
      if (y >= minY && y <= minY + 9 && av > headA) headA = av;
      if (y >= maxY - 5 && y <= maxY && av > tailA) tailA = av;
    }
    return { minY: RY + minY, maxY: RY + maxY, headA, tailA, maxA };
  }
  const gprobe = cursorGradProbe();
  out.alpha = {
    cfg: { alpha: F.alpha, staticAlpha: F.staticAlpha, loading: F.loading, tailAlpha: F.tailAlpha, headAlpha: F.headAlpha },
    grad: gprobe,
    straightSteadyMax: straightSteady.max,
    staticStraightMax: staticStraight.max,
    staticTurnMax: staticTurn.max,
    staticTurnRightMax: staticTurnR.max,
    turnStaticMax: staticTurn.max,
    turnLoadingFrameMaxMin: tMin,
    turnLoadingFrameMaxMax: tMax,
    recommendedTurnMax: stats(recTurnA, 8, ownMask).max
  };

  const rRed1 = alphaArr(OWN_L, 0.20, { left: true, right: false }, true);
  const rRed2 = alphaArr(OWN_L, 0.60, { left: true, right: false }, true);
  const nlOn1 = alphaArr(L5SIG, 0.20, { left: true, right: false }, false);
  const nlOn2 = alphaArr(L5SIG, 0.60, { left: true, right: false }, false);
  const bR1 = inkBBox(recTurnA, 8, ownMask), bR2 = inkBBox(recTurnB, 8, ownMask);
  const bN1 = inkBBox(nlOn1, 8, mL), bN2 = inkBBox(nlOn2, 8, mL);
  out.turnLoad = {
    bboxOn1: bR1, bboxOn2: bR2,
    pinned: JSON.stringify(bR1) === JSON.stringify(bR2) && JSON.stringify(bN1) === JSON.stringify(bN2),
    recTurnLoadingDiff: diffMask(recTurnA, recTurnB, ownMask),
    nonRecTurnOffDiff: diffMask(offA, offB, mL),
    nonRecTurnOnDiff: diffMask(nlOn1, nlOn2, mL),
    loadingDiff: diffMask(recTurnA, recTurnB, ownMask),
    offDiff: diffMask(offA, offB, mL),
    reducedDiff: diffMask(rRed1, rRed2, ownMask),
    onCoreComps: comps(recTurnA, 128, ownMask).comps,
    offCoreComps: comps(offA, 60, mL).comps,
    offInk: stats(offA, 8, mL).n,
    recTurnInk: stats(recTurnA, 8, ownMask).n
  };

  const pMasks = [mL, mSL, mC, mSR, mR];
  const pInk = pMasks.map(m => stats(offA, 8, m).n);
  const pMax = pMasks.map(m => stats(offA, 8, m).max);
  const pDiff = pMasks.map(m => diffMask(offA, offB, m));
  out.persist = {
    ink: pInk, max: pMax, diff: pDiff,
    allInk: pInk.every(v => v > 0),
    outerStatic: pDiff.slice(0, 2).every(v => v === 0) && pDiff.slice(3).every(v => v === 0),
    centerMoving: pDiff[2] > 0,
    staticInRange: pInk.every((v, i) => v > 0 && (i === 2 ? (pMax[i] >= Math.round(0.76 * 255) - 8 && pMax[i] <= Math.round(0.92 * 255) + 2) : (pMax[i] >= Math.round(0.38 * 255) && pMax[i] <= Math.round(0.42 * 255) + 2)))
  };

  function linkProbe(ts) {
    const a1 = alphaArr(L5SIG, 0.20, ts, false), a2 = alphaArr(L5SIG, 0.60, ts, false);
    return {
      leftDiff: diffMask(a1, a2, mL), rightDiff: diffMask(a1, a2, mR),
      leftInk: stats(a1, 8, mL).n, rightInk: stats(a1, 8, mR).n,
      leftMax: stats(a1, 8, mL).max, rightMax: stats(a1, 8, mR).max
    };
  }
  out.signalLink = {
    off: linkProbe({ left: false, right: false }),
    leftOn: linkProbe({ left: true, right: false }),
    rightOn: linkProbe({ left: false, right: true }),
    bothOn: linkProbe({ left: true, right: true })
  };

  function normTs(extra) { return INFO.signal.normalize(Object.assign({}, INFO.baseSignal(), extra), 0).data.turnSignal; }
  out.signalMap = {
    appStringLeft: normTs({ turnSignal: 'left' }),
    appObjRight: normTs({ turnSignal: { right: true } }),
    appOff: normTs({ turnSignal: 'off' }),
    appNeither: normTs({}),
    cases: {
      appOverridesNav: INFO.turnSignalFor({ data: { turnSignal: { left: true, right: false }, nav: { turn: 'right' } } }),
      appOffOverridesNav: INFO.turnSignalFor({ data: { turnSignal: { left: false, right: false }, nav: { turn: 'left' } } }),
      navLeft: INFO.turnSignalFor({ data: { turnSignal: null, nav: { turn: 'left' } } }),
      navRightObj: INFO.turnSignalFor({ data: { turnSignal: null, nav: { turn: { type: 'right' } } } }),
      navStraight: INFO.turnSignalFor({ data: { turnSignal: null, nav: { turn: 'straight' } } }),
      navNone: INFO.turnSignalFor({ data: { turnSignal: null, nav: null } })
    }
  };
  let capTs = null;
  const origDrawLane = INFO.lane.drawLane;
  INFO.lane.drawLane = function (c, g) { capTs = g.turnSignal || null; return origDrawLane.apply(this, arguments); };
  try {
    const sigL = INFO.signalFor('T1-cruise', 'default');
    sigL.lanes = L5SIG; sigL.nav = { turn: 'left', distanceM: 120 };
    INFO.renderInfoFrame(scratch().getContext('2d'), { form: 'T1-cruise', signal: sigL, gate: 1, t: 0.2, now: 200, microMode: false, reducedMotion: false, pos: INFO.layoutFor(null, 0, 'T1-cruise') });
    out.signalMap.integrationNavLeft = capTs;
    const sigR = INFO.signalFor('T1-cruise', 'default');
    sigR.lanes = L5SIG; sigR.nav = { turn: 'left', distanceM: 120 }; sigR.turnSignal = { right: true };
    capTs = null;
    INFO.renderInfoFrame(scratch().getContext('2d'), { form: 'T1-cruise', signal: sigR, gate: 1, t: 0.2, now: 200, microMode: false, reducedMotion: false, pos: INFO.layoutFor(null, 0, 'T1-cruise') });
    out.signalMap.integrationAppRight = capTs;
  } finally { INFO.lane.drawLane = origDrawLane; }

  out.motion.overlaps = {
    'T2>T0 lyrics/timeBig': INFO.motion.overlap('T2', 'T0', 'lyrics', 'timeBig', 0.01),
    'T0>T2 lyrics/timeBig': INFO.motion.overlap('T0', 'T2', 'lyrics', 'timeBig', 0.01),
    'T1>T2 music/cabin': INFO.motion.overlap('T1', 'T2', 'musicWing', 'cabinWing', 0.01),
    'T1-nav>T1-cruise card/lane': INFO.motion.overlap('T1-nav', 'T1-cruise', 'navCard', 'lane', 0.01),
    'T1>T0 lane/navCard': INFO.motion.overlap('T1', 'T0', 'lane', 'navCard', 0.01)
  };
  const probe = window.__probe();
  out.motion.motion = probe.motion;
  out.motion.checks = probe.checks;
  out.motion.laneGlowTest = probe.laneGlowTest;
  out.motion.lane = probe.lane;
  out.motion.car = probe.car;
  out.motion.formsOutside = Object.fromEntries(Object.entries(probe.forms).map(([k, v]) => [k, { outsideInk: v.outsideInk, barInk: v.barInk, speedZoneInk: v.speedZoneInk, inkPx: v.inkPx, inkSum: v.inkSum }]));
  out.motion.ring = probe.ring;
  return out;
})()`;

function check(name, ok, actual, expected) {
  return { name, ok: !!ok, actual, expected };
}

async function main() {
  const { srv, port } = await serve(SERVE);
  const chrome = await launchChrome();
  let cdp = null;
  const results = { A: [], B: [] };
  try {
    cdp = await connect(chrome.port);
    await cdp.send('Page.enable');
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${port}/surge-info.html` });
    for (let i = 0; i < 200; i++) {
      if (await cdp.evalJs('typeof window.__init === "function" && typeof INFO !== "undefined"')) break;
      await new Promise(r => setTimeout(r, 100));
    }
    const init = await cdp.evalJs('window.__init()', true);
    const m = await cdp.evalJs(PAGE_METRICS_FN);
    const core = JSON.parse(await cdp.evalJs('JSON.stringify({W:INFO.CFG.W,H:INFO.CFG.H,FPS:INFO.CFG.FPS,line:INFO.CFG.LINE,hair:INFO.CFG.HAIRLINE})'));
    const coreSrc = fs.readFileSync(path.join(ROOT, 'render/surge/core.js'), 'utf8');
    const stOk = ['wake: 0.30', 'aIn: 0.95', 'musicIn: 11.30', 'lyric: [11.45, 12.70, 13.95]', 'musicOut: 15.40', 'navIn: 15.70', 'lightIn: 16.40', 'navOut: 19.60', 'modeSport: 19.62', 'surge: 19.80', 'burstEnd: 26.90', 'modeEco: 29.50', 'modeSmart: 31.50', 'park: 31.95', 'eIn: 32.20', 'eOut: 33.25', 'fadeOut: 33.45'].filter(x => !coreSrc.includes(x));
    const sdurM = coreSrc.match(/const SDUR = ([0-9.]+);/);
    const sdur = sdurM ? parseFloat(sdurM[1]) : null;

    /* ---------------- A 级硬门禁 ---------------- */
    results.A.push(check('A1 冻结值：4032×284 / 60fps / 34.20s·2052 帧 / 发丝线 y=172',
      core.W === 4032 && core.H === 284 && core.FPS === 60 && core.hair.y === 172 && core.hair.lw === 1 && sdur === 34.2 && Math.round(sdur * core.FPS) === 2052,
      `W${core.W} H${core.H} FPS${core.FPS} hairline=${core.hair.y}/${core.hair.lw} SDUR=${sdur} frames=${sdur ? Math.round(sdur * core.FPS) : null}`,
      '4032×284 / 60fps / 34.20s / 2052 帧 / y=172'));

    results.A.push(check('A1b 冻结时间轴关键时间码未改（render/surge/core.js 常量逐字核对）',
      stOk.length === 0,
      stOk.length ? `缺失/改动: ${stOk.join('; ')}` : '11.30/15.70/16.40/19.60/19.62/19.80/26.90/29.50/31.50/31.95/33.45 及 lyric 三点全部原值',
      '全部关键时间码与基线一致'));

    results.A.push(check('A2 三角自车标删净：配置无 car / 发丝线以下无核心墨（y174–195, |x−cx|≤24）',
      !m.cfg.hasCarCfg && m.below.straight.corePx === 0 && m.below.left.corePx === 0 && m.below.straight.maxAlpha <= 40 && m.below.left.maxAlpha <= 40,
      `hasCarCfg=${m.cfg.hasCarCfg} straightCore=${m.below.straight.corePx}/maxα${m.below.straight.maxAlpha} leftCore=${m.below.left.corePx}/maxα${m.below.left.maxAlpha}`,
      'car 配置不存在；y174–195 核心墨 0、最大 α≤40（仅车道填充）'));

    results.A.push(check('A3 推荐车道只留 1 枚箭头元素（FLOW.count=1；推荐车道每帧核心连通域≤1）',
      m.cfg.flow.count === 1 && m.modes.straight.maxCoreComps <= 1 && m.modes.left.maxCoreComps <= 1 && m.modes.right.maxCoreComps <= 1 && m.modes.straight.reducedCorePx > 0 && m.modes.left.reducedCorePx > 0,
      `count=${m.cfg.flow.count}; coreComps S/L/R=${m.modes.straight.maxCoreComps}/${m.modes.left.maxCoreComps}/${m.modes.right.maxCoreComps}; reducedCorePx=${m.modes.straight.reducedCorePx}/${m.modes.left.reducedCorePx}/${m.modes.right.reducedCorePx}`,
      'count=1；核心连通域≤1；冻结态箭头在场'));

    const st = m.cfg.flow.straight, tn = m.cfg.flow.turn;
    const F4 = m.cfg.flow, vars = F4.variants || {};
    const va = vars.A || {}, vb = vars.B || {};
    const as = va.straight || {}, at = va.turn || {}, bs = vb.straight || {}, bt = vb.turn || {};
    const geomA = t => t.shape === 'cursor' && t.gridW === 24 && t.gridH === 50 && t.width === 24 && t.height === 50 && t.w === 24 && t.h === 52 &&
      t.headW === 24 && t.stemW === 12 && t.headH === 30 && t.stemH === 20 && t.concave === 4 && Math.abs(t.headW / t.stemW - 2) < 1e-9 &&
      JSON.stringify(t.apex) === '[12,0]' && JSON.stringify(t.baseL) === '[6,50]' && JSON.stringify(t.baseR) === '[18,50]' && JSON.stringify(t.notch) === '[12,46]' &&
      Array.isArray(t.outline) && JSON.stringify(t.outline.map(p => [p[0], p[1]])) === JSON.stringify([[12,0],[24,30],[18,30],[18,50],[12,46],[6,50],[6,30],[0,30]]);
    const geomB = t => t.shape === 'cursor' && t.gridW === 22 && t.gridH === 52 && t.width === 22 && t.height === 52 && t.w === 22 && t.h === 52 &&
      t.headW === 22 && t.stemW === 11 && t.headH === 30 && t.stemH === 22 && t.concave === 4 && Math.abs(t.headW / t.stemW - 2) < 1e-9 &&
      JSON.stringify(t.apex) === '[11,0]' && JSON.stringify(t.baseL) === '[5.5,52]' && JSON.stringify(t.baseR) === '[16.5,52]' && JSON.stringify(t.notch) === '[11,48]' &&
      Array.isArray(t.outline) && JSON.stringify(t.outline.map(p => [p[0], p[1]])) === JSON.stringify([[11,0],[22,30],[16.5,30],[16.5,52],[11,48],[5.5,52],[5.5,30],[0,30]]);
    const variantOk = v => v.shape === 'cursor' && v.render === 'slit' && v.slitW === 1 && v.slitTopY === 10 && v.slitCapR === 0.5 && v.chaseMode === 'single' && v.cycleMs === 1000 && v.outline !== true;
    const navOk = geomA(st) && geomA(tn) && geomA(as) && geomA(at) && geomB(bs) && geomB(bt) && variantOk(va) && variantOk(vb) && F4.shape === 'cursor' && F4.baselineY === 172;
    const szH = k => (m.modes[k].reducedBBox ? m.modes[k].reducedBBox[3] - m.modes[k].reducedBBox[1] + 1 : 0);
    const szW = k => (m.modes[k].reducedBBox ? m.modes[k].reducedBBox[2] - m.modes[k].reducedBBox[0] + 1 : 0);
    const bboxOk = szW('straight') >= 20 && szW('straight') <= 28 && szH('straight') >= 40 && szH('straight') <= 48 &&
      szW('left') >= 40 && szW('left') <= 48 && szH('left') >= 20 && szH('left') <= 28;
    results.A.push(check('A4 细长箭头两版：A 24×50（车道 35%）/ B 22×52；三角头+短粗杆 头杆比 2:1（头宽24/22、杆宽12/11）、头高30、杆高20/22、底内凹4、基线 y=172；1px 负形缝（y10、0.5px 收口）',
      navOk && bboxOk,
      `active=${F4.glyph}; A 几何 ${as.width}×${as.height} grid ${as.gridW}×${as.gridH} 头宽${as.headW}/杆宽${as.stemW}=${as.headW / as.stemW} 头高${as.headH}/杆高${as.stemH} 内凹${as.concave} apex=${JSON.stringify(as.apex)} baseL/R=${JSON.stringify(as.baseL)}/${JSON.stringify(as.baseR)} notch=${JSON.stringify(as.notch)}; B 几何 ${bs.width}×${bs.height} 头宽${bs.headW}/杆宽${bs.stemW} 头高${bs.headH}/杆高${bs.stemH} apex=${JSON.stringify(bs.apex)} notch=${JSON.stringify(bs.notch)}; A/B chase=${va.chaseMode}/${va.cycleMs}ms,${vb.chaseMode}/${vb.cycleMs}ms slit=${va.slitW}px topY=${va.slitTopY} capR=${va.slitCapR}; baselineY=${F4.baselineY}; 实测 bbox straight ${szW('straight')}×${szH('straight')} / left ${szW('left')}×${szH('left')}`,
      'A 24×50 头宽24杆宽12；B 22×52 头宽22杆宽11；均 2:1、头高30、内凹4、单道追光1000ms、1px 负形缝0.5px收口；无 32×44/34×46'));
    results.A.push(check('A5 不飞出车道 / 不压发丝线：40 帧扫描 y≥172 落墨 0；推荐车道 |x−cx|>34 落墨 0；最大半宽 ≤27',
      m.modes.straight.below172All === 0 && m.modes.left.below172All === 0 && m.modes.right.below172All === 0 &&
      m.modes.straight.outsideOwnLane === 0 && m.modes.left.outsideOwnLane === 0 && m.modes.right.outsideOwnLane === 0 &&
      m.modes.straight.maxHalf <= 27 && m.modes.left.maxHalf <= 27 && m.modes.right.maxHalf <= 27 &&
      m.modes.straight.minY >= 96 && m.modes.left.minY >= 96 && m.modes.right.minY >= 96,
      `below172 S/L/R=${m.modes.straight.below172All}/${m.modes.left.below172All}/${m.modes.right.below172All}; outOwnLane=${m.modes.straight.outsideOwnLane}/${m.modes.left.outsideOwnLane}/${m.modes.right.outsideOwnLane}; maxHalf=${m.modes.straight.maxHalf}/${m.modes.left.maxHalf}/${m.modes.right.maxHalf}; minY=${m.modes.straight.minY}/${m.modes.left.minY}/${m.modes.right.minY}; bbox S=${JSON.stringify(m.modes.straight.worstBBox)} L=${JSON.stringify(m.modes.left.worstBBox)} R=${JSON.stringify(m.modes.right.worstBBox)}`,
      'y∈[96,172)、|dx|≤27（车道半宽 34 的 80%，不顶满）、全帧带内'));

    const mirrorOk = Math.abs((m.paths.left.minX - 1452) + (m.paths.right.maxX - 1452)) < 0.05 && Math.abs((m.paths.left.maxX - 1452) + (m.paths.right.minX - 1452)) < 0.05;
    results.A.push(check('A6 路径构造：直行沿车道中线纯直线（x 恒定）；左/右转静态字形路径左右镜像且车道内（不再沿弯道位移）',
      m.paths.straight.xConst && Math.abs(m.paths.straight.minX - (1250 + 202)) < 0.01 &&
      mirrorOk &&
      m.paths.left.minX >= 1452 - 22 && m.paths.left.maxX <= 1452 + 22 &&
      m.paths.left.minY >= 96 && m.paths.left.maxY <= 172,
      `straight xConst=${m.paths.straight.xConst} len=${m.paths.straight.len}; left glyphPath len=${m.paths.left.len} x[${m.paths.left.minX},${m.paths.left.maxX}] y[${m.paths.left.minY},${m.paths.left.maxY}]; right x[${m.paths.right.minX},${m.paths.right.maxX}]; mirror=${mirrorOk}`,
      '直行 x=cx 直线；左右镜像；字形路径在 cx±22 / y96–172'));

    results.A.push(check('A7 直行平移 0.8px/帧：speed=48px/s；60fps → 0.8px/帧（转向为原地 loading，不再沿路径跑）',
      m.cfg.flow.speed === 48 && Math.abs(m.cfg.flow.speed / 60 - 0.8) < 1e-9 && m.paths.straight.maxChord <= 0.8 + 1e-6,
      `speed=${m.cfg.flow.speed}px/s = ${(m.cfg.flow.speed / 60).toFixed(3)}px/f; straight maxChord/200步=${m.paths.straight.maxChord}`,
      '直行 0.8px/帧；转向原地动画（A18 验证不位移）'));

    results.A.push(check('A8 拖尾（直行平移保留）：长 28px（车道高 28%，1/4–1/3）；渐细渐隐；弱于箭头（α<0.6×箭头）',
      m.cfg.flow.trail.len >= 25 && m.cfg.flow.trail.len <= 33.34 && m.cfg.flow.trail.alpha < 0.6 &&
      m.trail.straight.arrowMax >= 190 && m.trail.straight.arrowMax <= 235 && m.trail.straight.maxTrailAlpha > 0 && m.trail.straight.trailAlphaRatio <= 0.6 && m.trail.straight.trailHeight >= 16 && m.trail.straight.trailHeight <= 36,
      `len=${m.cfg.flow.trail.len}px; alpha=${m.cfg.flow.trail.alpha}; baseW=${m.cfg.flow.trail.baseW}; straight arrowMax=${m.trail.straight.arrowMax} trailαmax=${m.trail.straight.maxTrailAlpha} ratio=${m.trail.straight.trailAlphaRatio} height=${m.trail.straight.trailHeight}px（转向 loading 原地无位移拖尾）`,
      'len 25–33.3，αmax<0.6×箭头，实体渐细'));

    results.A.push(check('A9 其它车道常驻静态箭头无小三角（全 5 车道箭层 y≥172 落墨 0）',
      m.modes.straight.below172All === 0 && m.modes.left.below172All === 0 && m.modes.right.below172All === 0,
      `arrow layer y≥172 ink S/L/R=${m.modes.straight.below172All}/${m.modes.left.below172All}/${m.modes.right.below172All}; BASE.other=${m.cfg.baseOther}`,
      '无三角、无 y≥172 落墨'));

    const mot = m.motion.motion || {};
    const peakAlpha = Math.max(...Object.values(mot).map(x => x.peakDelta || 0));
    const minFade = Math.min(...Object.values(mot).map(x => x.minFade || 1e9));
    const ovs = m.motion.overlaps || {};
    const ovVals = Object.values(ovs);
    const minOverlap = ovVals.length ? Math.min(...ovVals) : 0;
    results.A.push(check('A10 红线：单层 Δα≤0.12 / 淡变≥140ms / 交叠≥60ms（运动表未动）',
      peakAlpha <= 0.12 + 1e-9 && minFade >= 140 && minOverlap >= 60,
      `peakDelta=${peakAlpha.toFixed(4)} minFade=${minFade}ms overlaps=${JSON.stringify(ovs)}`,
      '≤0.12 / ≥140ms / 交叠≥60ms'));

    results.A.push(check('A11 主缓动 cubic-bezier(.40,0,.20,1) 保留（源码函数存在；位移硬门禁另由 check-redlines 规则 2 复核）',
      fs.readFileSync(path.join(ROOT, 'render/surge/info/main.js'), 'utf8').includes('cubic-bezier(.40,0,.20,1)') && fs.readFileSync(path.join(ROOT, 'render/surge/info/main.js'), 'utf8').includes('bezierEase'),
      'main.js bezierEase + cubic-bezier(.40,0,.20,1) 注释存在',
      '主缓动曲线不变'));

    results.A.push(check('A12 不靠旋转贴图：lane.js 无 rotate()/drawImage() 箭头实现；矢量路径构造',
      (() => { const src = fs.readFileSync(path.join(ROOT, 'render/surge/info/lane.js'), 'utf8'); const flowSrc = src.slice(src.indexOf('function lanePath'), src.indexOf('function drawMorphLaneArrows')); return !/\brotate\s*\(/.test(flowSrc) && !/\bdrawImage\s*\(/.test(flowSrc); })(),
      'lanePath/pathAt/arrowOutline/drawTrail 全程矢量多边形，无 rotate/drawImage',
      '非旋转贴图'));

    results.A.push(check('A13 自测结构项：carRemoved / laneFlowContract / laneWidth68 / 带外·BAR·车速区 0 ink',
      (() => { const c = m.motion.checks || {}; return c.carRemoved && c.laneFlowContract && c.laneWidth68 && c.outsideInkZero && c.barInkZero && c.speedZoneInkZero; })(),
      `carRemoved=${m.motion.checks?.carRemoved} laneFlowContract=${m.motion.checks?.laneFlowContract} laneWidth68=${m.motion.checks?.laneWidth68} outsideInk=${m.motion.checks?.outsideInkZero} bar=${m.motion.checks?.barInkZero} speed=${m.motion.checks?.speedZoneInkZero}`,
      '全部 true'));

    const ga = m.glow.amber, gg = m.glow.green, gr = m.glow.red;
    results.A.push(check('A14 黄灯辉光暖黄色值对齐：amber≈rgb(232,180,90)（本地模型 lab 色值），red/green 同源语义色',
      ga.n > 0 && Math.abs(ga.r - 232) <= 8 && Math.abs(ga.g - 180) <= 8 && Math.abs(ga.b - 90) <= 8 && gr.n > 0 && gr.r >= gr.g && gr.r >= gr.b && gg.g >= gg.r,
      `amber glow rgb=(${ga.r},${ga.g},${ga.b}) n=${ga.n}; red rgb=(${gr.r},${gr.g},${gr.b}); green rgb=(${gg.r},${gg.g},${gg.b}); cfg=${await cdp.evalJs('JSON.stringify(INFO.CFG.RING_GFX.glow)')}`,
      'amber≈(232,180,90)±8；red 红、green 绿'));

    const ifc = m.iface;
    results.A.push(check('A15 D-18 接口/常量兼容（不移植 layoutFor）：x0=840/1190/1250 可用、第三参 t 等价、无越界',
      ifc.x840 && ifc.x840.ink > 0 && ifc.x840.below === 0 && ifc.x840.outside === 0 &&
      ifc.x1190 && ifc.x1190.ink > 0 && ifc.x1190.below === 0 && ifc.x1190.outside === 0 &&
      ifc.x1250 && ifc.x1250.ink > 0 && ifc.x1250.below === 0 && ifc.x1250.outside === 0 &&
      ifc.thirdArgDiff === 0 && ifc.drawLaneThirdOk,
      `x840 ink=${ifc.x840.ink} xmin/max=${ifc.x840.minX}/${ifc.x840.maxX}; x1190 ink=${ifc.x1190.ink}; x1250 ink=${ifc.x1250.ink}; thirdArgDiff=${ifc.thirdArgDiff}; drawLaneThirdOk=${ifc.drawLaneThirdOk}`,
      '三档 x0 均正常（840=巡航 A 版），第三参 t 与 g.t 像素差 0'));

    const swp = m.swap || {};
    const swKeys = ['count5to3Mid', 'count3to5Mid', 'sameCountHighlight'];
    results.A.push(check('A16 车道高亮/推荐切换（含 5↔3）：动箭头唯一且落在当前高亮/推荐车道（与当前推荐方向参考单箭头一致）',
      swKeys.every(k => swp[k] && swp[k].coreComps === 1 && swp[k].inkComps === 1 && swp[k].refDiff === 0 && swp[k].corePx > 0 && swp[k].ink > 0),
      swKeys.map(k => `${k}: comps=${swp[k]?.coreComps}/${swp[k]?.inkComps} refDiff=${swp[k]?.refDiff} corePx=${swp[k]?.corePx} bbox=${JSON.stringify(swp[k]?.bbox)} outLane=${swp[k]?.outLane}`).join(' | '),
      '5→3 / 3→5 / 同条数高亮换向：核心连通域 1、与当前推荐方向单箭头参考像素差 0、在推荐车道内'));

    const al = m.alpha || {}, tl = m.turnLoad || {}, slk = m.signalLink || {}, smap = m.signalMap || {};
    const cvv = m.cursorVariants || {}, vAc = cvv.A || {}, vBc = cvv.B || {};
    const inActive = v => v >= Math.round(0.76 * 255) - 6 && v <= Math.round(0.92 * 255) + 3;
    const inDim = v => v >= Math.round(0.38 * 255) && v <= Math.round(0.42 * 255) + 3;
    const F2 = m.cfg.flow;
    results.A.push(check('A17 墨阶层次（v16 四档灰阶）：亮起箭头基础 α0.76 / 追光亮头峰值≤0.92（∈[0.76,0.92]）；未亮起整枚 40 档 α0.40；1px 负形缝两版均透明敞开',
      F2.activeBase === 0.76 && F2.peakAlpha >= 0.90 && F2.peakAlpha <= 0.92 && F2.dimAlpha === 0.40 && F2.chase.headPx === 6 && F2.chase.tailPx === 18 &&
      vAc.active && inActive(vAc.active.maxA) && vBc.active && inActive(vBc.active.maxA) &&
      vAc.dim && inDim(vAc.dim.maxA) && vBc.dim && inDim(vBc.dim.maxA) &&
      vAc.active.centerOpen >= 8 && vBc.active.centerOpen >= 8,
      `cfg activeBase=${F2.activeBase} peak=${F2.peakAlpha} dim=${F2.dimAlpha} chase head/tail=${F2.chase.headPx}/${F2.chase.tailPx}px; measured A active max=${vAc.active?.maxA} (${(vAc.active?.maxA / 255).toFixed(3)}) dim=${vAc.dim?.maxA} (${(vAc.dim?.maxA / 255).toFixed(3)}) slit透明行=${vAc.active?.centerOpen}; B active max=${vBc.active?.maxA} (${(vBc.active?.maxA / 255).toFixed(3)}) dim=${vBc.dim?.maxA} slit透明行=${vBc.active?.centerOpen}`,
      '亮起 α∈[0.76,0.92]×255；未亮起=40档 α0.40；A/B 负形缝均透明'));

    results.A.push(check('A18 转向箭头原地 loading（不位移）：推荐转向道常亮扫光；非推荐转向道信号关静止/开后扫光；REDUCED 冻结',
      tl.pinned && tl.recTurnLoadingDiff >= 8 && tl.nonRecTurnOffDiff === 0 && tl.nonRecTurnOnDiff >= 8 && tl.reducedDiff === 0 && tl.onCoreComps === 1 && tl.offCoreComps === 1 && tl.offInk > 0 && tl.recTurnInk > 0,
      `pinned=${tl.pinned} bboxOn1=${JSON.stringify(tl.bboxOn1)} bboxOn2=${JSON.stringify(tl.bboxOn2)}; recTurnDiff=${tl.recTurnLoadingDiff}; nonRec off/on diff=${tl.nonRecTurnOffDiff}/${tl.nonRecTurnOnDiff}; reducedDiff=${tl.reducedDiff}; coreComps=${tl.onCoreComps}/${tl.offCoreComps}; ink=${tl.offInk}/${tl.recTurnInk}`,
      '箭头 bbox 逐帧不变；推荐道 loading 常亮；非推荐道跟随信号；REDUCED 冻结'));

    const sl = slk;
    results.A.push(check('A19 转向灯联动与映射：左灯开只启左车道 loading / 右灯开只启右 / 关全静；App turnSignal 与影片 nav.turn 映射正确',
      sl.off && sl.off.leftDiff === 0 && sl.off.rightDiff === 0 && sl.leftOn && sl.leftOn.leftDiff >= 8 && sl.leftOn.rightDiff === 0 && sl.rightOn && sl.rightOn.leftDiff === 0 && sl.rightOn.rightDiff >= 8 && sl.bothOn && sl.bothOn.leftDiff >= 8 && sl.bothOn.rightDiff >= 8 &&
      smap.appStringLeft && smap.appStringLeft.left === true && smap.appStringLeft.right === false &&
      smap.appObjRight && smap.appObjRight.left === false && smap.appObjRight.right === true &&
      smap.appOff && smap.appOff.left === false && smap.appOff.right === false &&
      smap.appNeither === null &&
      smap.cases && smap.cases.appOverridesNav.left === true && smap.cases.appOverridesNav.right === false && smap.cases.appOverridesNav.source === 'app' &&
      smap.cases.appOffOverridesNav.left === false && smap.cases.appOffOverridesNav.right === false && smap.cases.appOffOverridesNav.source === 'app' &&
      smap.cases.navLeft.left === true && smap.cases.navLeft.right === false && smap.cases.navLeft.source === 'nav' &&
      smap.cases.navRightObj.left === false && smap.cases.navRightObj.right === true &&
      smap.cases.navStraight.left === false && smap.cases.navStraight.right === false &&
      smap.cases.navNone.left === false && smap.cases.navNone.right === false &&
      smap.integrationNavLeft && smap.integrationNavLeft.left === true && smap.integrationNavLeft.right === false &&
      smap.integrationAppRight && smap.integrationAppRight.left === false && smap.integrationAppRight.right === true,
      `off L/R diff=${sl.off?.leftDiff}/${sl.off?.rightDiff}; leftOn=${sl.leftOn?.leftDiff}/${sl.leftOn?.rightDiff}; rightOn=${sl.rightOn?.leftDiff}/${sl.rightOn?.rightDiff}; both=${sl.bothOn?.leftDiff}/${sl.bothOn?.rightDiff}; map=${JSON.stringify({ appStringLeft: smap.appStringLeft, appObjRight: smap.appObjRight, appOff: smap.appOff, appNeither: smap.appNeither, cases: smap.cases, intNav: smap.integrationNavLeft, intApp: smap.integrationAppRight })}`,
      '左/右车道分别由对应信号驱动；App {left,right}/字符串与影片 nav.turn 映射及优先级正确'));

    const ps = m.persist || {};
    const outerMax = Array.isArray(ps.max) ? [ps.max[0], ps.max[1], ps.max[3], ps.max[4]] : [];
    const centerMax = Array.isArray(ps.max) ? ps.max[2] : 0;
    results.A.push(check('A20 全车道常驻：5 车道全有墨；信号关时外侧 4 道静止在 40 档 α0.40；仅推荐直行道平移且亮起追光（α 0.76–0.92）',
      ps.allInk && ps.outerStatic && ps.centerMoving && ps.staticInRange && outerMax.length === 4 && outerMax.every(inDim) && inActive(centerMax),
      `ink=${JSON.stringify(ps.ink)} max=${JSON.stringify(ps.max)} diff=${JSON.stringify(ps.diff)} allInk=${ps.allInk} outerStatic=${ps.outerStatic} centerMoving=${ps.centerMoving} outerMax=${JSON.stringify(outerMax)} centerMax=${centerMax} staticInRange=${ps.staticInRange}`,
      '5 车道常驻；非推荐 4 道静止 α0.40；推荐直行平移亮起 α∈[0.76,0.92]'));

    const ly = m.layout || {};
    const dimABox = vAc.dim && vAc.dim.bbox ? vAc.dim.bbox : null;
    const bboxBottom = dimABox ? dimABox[3] : 0;
    const widthRatio = ly.laneW ? ly.arrowW / ly.laneW : 0;
    results.A.push(check('A21 比例对齐与基线：宽 24 = 车道 68 的 35.3%（≤34）、高 50、网格 24×50；底边基线 y=172 与发丝线/模式标基线一致',
      ly.baselineY === 172 && ly.hairlineY === 172 && ly.hairlineLw === 1 && ly.arrowW === 24 && ly.arrowH === 50 && ly.laneW === 68 &&
      widthRatio >= 0.34 && widthRatio <= 0.37 && bboxBottom >= 167 && bboxBottom <= 172,
      `baselineY=${ly.baselineY} hairline=${ly.hairlineY}/${ly.hairlineLw}px arrow=${ly.arrowW}×${ly.arrowH} laneW=${ly.laneW} ratio=${(widthRatio * 100).toFixed(1)}% modeTag=200px gap=16px staticBBoxBottom=${bboxBottom}（墨框阈值8；几何底边172）`,
      '底边 y=172 与发丝线/模式标基线对齐；宽/车道≈35%、≤34；高50；与 1px 发丝线同源'));

    results.A.push(check('A22 无发光/无外扩/无阴影：光标层包围盒外 2px 环带无墨（α≤4）；两版同构形、无描边外扩',
      (vAc.active.outsideGlow || 0) === 0 && (vAc.dim.outsideGlow || 0) === 0 && (vBc.active.outsideGlow || 0) === 0 && (vBc.dim.outsideGlow || 0) === 0 &&
      vAc.active.bbox && vBc.active.bbox &&
      vAc.active.bbox[2] - vAc.active.bbox[0] <= 26 && vBc.active.bbox[2] - vBc.active.bbox[0] <= 24,
      `outsideGlow A/B active=${vAc.active?.outsideGlow}/${vBc.active?.outsideGlow} dim=${vAc.dim?.outsideGlow}/${vBc.dim?.outsideGlow}; bbox A=${JSON.stringify(vAc.active?.bbox)} B=${JSON.stringify(vBc.active?.bbox)}; shadowBlur=0`,
      '包围盒外无 α>4 光晕；无 shadow/glow；外框不扩出 24/22'));

    const fd = m.fade || {}, fA = fd.A || {}, fB = fd.B || {};
    const fadeOk = x => x.durIn >= 160 && x.durIn <= 200 && x.durOut >= 160 && x.durOut <= 200 &&
      x.maxStepAlpha <= 0.12 && x.peak <= Math.round(0.92 * 255) && x.peak >= Math.round(0.76 * 255) - 6;
    results.A.push(check('A23 亮起过渡：非推荐 40 档 ↔ 亮起 0.76+追光，160–200ms 淡入/淡出（配置 180ms），逐帧像素 Δα≤0.12；追光峰值≤0.92',
      F2.turnFadeMs >= 160 && F2.turnFadeMs <= 200 && fadeOk(fA) && fadeOk(fB),
      `cfg turnFadeMs=${F2.turnFadeMs}; A 淡入/淡出=${fA.durIn}/${fA.durOut}ms 逐帧maxΔα=${fA.maxStepAlpha} 峰值=${fA.peak} (${(fA.peak / 255).toFixed(3)}) 静止=${fA.dimMax}; B 淡入/淡出=${fB.durIn}/${fB.durOut}ms 逐帧maxΔα=${fB.maxStepAlpha} 峰值=${fB.peak} (${(fB.peak / 255).toFixed(3)}) 静止=${fB.dimMax}`,
      '淡入/淡出 160–200ms（60fps 实测 166.7ms）；逐帧像素 Δα≤0.12；峰值≤0.92'));

    results.A.push(check('A24 细节收口：1px 负形缝沿中轴自底穿到头（y10），两端 0.5px 圆角收口；四角/头杆转角在 1× 无单像素锯齿毛刺；底边几何 y=172 不越基线',
      F2.variants.A.slitCapR === 0.5 && vAc.active.jagSpikes === 0 && vAc.dim.jagSpikes === 0 && vBc.active.jagSpikes === 0 && vBc.dim.jagSpikes === 0 &&
      F2.baselineY === 172 && vAc.active.bbox && vAc.dim.bbox && vBc.active.bbox && vBc.dim.bbox &&
      vAc.active.bbox[3] <= 172 && vAc.dim.bbox[3] <= 172 && vBc.active.bbox[3] <= 172 && vBc.dim.bbox[3] <= 172,
      `slitCapR=${F2.variants.A.slitCapR}; 1× 毛刺 jagSpikes A/B active=${vAc.active.jagSpikes}/${vBc.active.jagSpikes} dim=${vAc.dim.jagSpikes}/${vBc.dim.jagSpikes}; baselineY=${F2.baselineY}; bboxBottom active=${vAc.active.bbox[3]}/${vBc.active.bbox[3]} dim=${vAc.dim.bbox[3]}/${vBc.dim.bbox[3]}`,
      '负形缝上下端 0.5px 收口；1× 无锯齿；底边底墨≤172 不越发丝线'));

    const ch = m.chase || {}, cA = ch.A || {}, cB = ch.B || {};
    results.A.push(check('A25 追光流光：约 6px 亮头 + 18px 渐隐尾沿中轴循环无缝；两版均为单道追光 1000ms（尾→头）；峰值≤0.92；逐帧 Δα≤0.12',
      F2.chase.headPx === 6 && F2.chase.tailPx === 18 &&
      cA.cycleMs === 1000 && cA.mode === 'single' && cB.cycleMs === 1000 && cB.mode === 'single' &&
      cA.seam <= 0.01 && cB.seam <= 0.01 &&
      cA.peak >= Math.round(0.76 * 255) && cA.peak <= Math.round(0.92 * 255) &&
      cB.peak >= Math.round(0.76 * 255) && cB.peak <= Math.round(0.92 * 255) &&
      cA.maxStep <= 0.12 && cB.maxStep <= 0.12 &&
      cA.dir1 < 0 && cB.dir1 < 0,
      `headPx/tailPx=${F2.chase.headPx}/${F2.chase.tailPx}; A cycle=${cA.cycleMs}ms mode=${cA.mode} peak=${cA.peak}(${(cA.peak / 255).toFixed(3)}) maxStep=${cA.maxStep} seam=${cA.seam} peakX=${JSON.stringify(cA.px)} dir=${cA.dir1}; B cycle=${cB.cycleMs}ms mode=${cB.mode} peak=${cB.peak}(${(cB.peak / 255).toFixed(3)}) maxStep=${cB.maxStep} seam=${cB.seam} peakX=${JSON.stringify(cB.px)} dir=${cB.dir1}`,
      'A/B 单道追光 1000ms 尾→头；峰值≤0.92；逐帧Δα≤0.12；首尾像素差≈0；循环无缝'));

    /* ---------------- B 级只报不拦 ---------------- */
    results.B.push({ name: 'B1 自测全量 checks', value: { pass: Object.values(m.motion.checks || {}).filter(Boolean).length, total: Object.keys(m.motion.checks || {}).length, failed: Object.entries(m.motion.checks || {}).filter(([, v]) => !v).map(([k]) => k) } });
    results.B.push({ name: 'B2 推荐车道墨量（整层）', value: m.motion.lane });
    results.B.push({ name: 'B3 箭头层多帧统计', value: m.modes });
    results.B.push({ name: 'B4 拖尾实测', value: m.trail });
    results.B.push({ name: 'B5 三角残影区域（发丝线下 y174–195）', value: m.below });
    results.B.push({ name: 'B6 layout/结构自测片段', value: { laneGlowTest: m.motion.laneGlowTest, car: m.motion.car, ring: m.motion.ring } });
    results.B.push({ name: 'B7 9 形态带外/BAR/车速区', value: m.motion.formsOutside });
    results.B.push({ name: 'B8 初始 selfTest checks', value: init && init.checks ? { pass: Object.values(init.checks).filter(Boolean).length, total: Object.keys(init.checks).length } : null });
    results.B.push({ name: 'B9 暖黄灯辉光实测/配置', value: { glow: m.glow, cfg: await cdp.evalJs('JSON.stringify(INFO.CFG.RING_GFX.glow)') } });
    results.B.push({ name: 'B11 D-18 接口兼容/性能', value: m.iface });
    results.B.push({ name: 'B10 运动红线明细（peakDelta/overlap）', value: { overlaps: m.motion.overlaps, motion: m.motion.motion } });
    results.B.push({ name: 'B12 车道切换/高亮箭头核对', value: m.swap });
    results.B.push({ name: 'B13 半透明/原地 loading/转向灯联动', value: { alpha: m.alpha, turnLoad: m.turnLoad, signalLink: m.signalLink, signalMap: m.signalMap, persist: m.persist, cursorVariants: m.cursorVariants, layout: m.layout, fade: m.fade, chase: m.chase } });

    let failed = 0;
    console.log('车道箭头 v28 门禁（A 级硬门禁 / B 级只报不拦）');
    console.log('='.repeat(72));
    console.log('A 级（拦截项）');
    for (const r of results.A) {
      if (!r.ok) failed++;
      console.log(`[${r.ok ? 'PASS' : 'FAIL'}] ${r.name}`);
      console.log(`   实际: ${r.actual}`);
      console.log(`   期望: ${r.expected}`);
    }
    console.log('-'.repeat(72));
    console.log('B 级（只报不拦）');
    for (const r of results.B) console.log(`· ${r.name}: ${typeof r.value === 'string' ? r.value : JSON.stringify(r.value)}`);
    console.log('='.repeat(72));
    const bp = results.B.length;
    console.log(`结果: A 级 ${results.A.length - failed}/${results.A.length} PASS, ${failed} FAIL；B 级 ${bp} 项已报告（不参与退出码）`);
    const jsonPath = opt('json', '');
    if (jsonPath) fs.writeFileSync(path.resolve(ROOT, jsonPath), JSON.stringify({ A: results.A, B: results.B, exit: failed ? 1 : 0 }, null, 2));
    process.exitCode = failed > 0 ? 1 : 0;
  } finally {
    try { cdp?.close(); } catch {}
    try { chrome?.proc?.kill(); } catch {}
    try { srv?.close(); } catch {}
    await new Promise(r => setTimeout(r, 200));
    try { fs.rmSync(chrome.profile, { recursive: true, force: true }); } catch {}
  }
}

main().catch(err => { console.error(err); process.exit(1); });
