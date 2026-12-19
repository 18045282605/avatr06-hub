#!/usr/bin/env node
/**
 * v16 视觉机检（夜间皮、renderFrame(t) 纯函数口径；2026-12-16 判据补丁）
 * 1) 发丝线：影片页指定 9 帧最亮行 y==172（硬项）、行均 luma≤60、扣背景局部线宽≤1px；
 *    局部线宽：以 y=172 为中心行，基线 = (L(y171)+L(y173))/2，统计 L(y) ≥ 基线 + 0.5×(L(172)−基线) 的连续行数；
 *    t=21.0 爆表帧例外：按 y=172 局部剖面判线墨（y=172 行均 ≤60 且高于 y=171/173 邻行）
 * 2) 绿像素占比：内容带内饱和绿像素 ≤5%
 * 3) y≥210 正文镜像（因果判据）：同帧渲「开倒影 / 关倒影」两版，取 y≥210 逐像素亮度差 Δluma；
 *    若 |Δluma| 与上方 tx 核心墨翻转掩膜的相关 ≥0.25 且掩膜内强差值像素（|Δluma|>1.0）≥200px，才判镜像
 *    （背景光场倒影的差值分布不与正文翻转形态相关，天然不命中）
 * 4) 次级对比度逐区（D-14 两段口径）：静置下限 ≥2.5:1（不再按静态 10:1）；
 *    歌手（T2）另测切歌触发窗口 ≥10:1（t=11.3s 触发，取 t=12.0s 即窗口内 0.7s；信息层预览静态 t=13.000s）
 * 5) D-13 / D-16 模式色常驻（B5，2026-12-17 改色）：背景 S≤30%/|R−B|≤20（节能另加 G−max(R,B)≤7）；
 *    模式标按固定色板目标色相（舒适188°/运动22.5°/节能84°/智能217.5°）±6° 且 S≥15%（峰值色晕 H18.5°）；
 *    其余 UI ΔH≤3°；绿像素≤5% 不变；四模式各一帧，缺模式 unresolved 计 FAIL
 *
 * 可由 scripts/check-redlines.mjs 导入 runVisualGates()，也可单独运行：
 *   node scripts/check-visual-gates.mjs
 */
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import http from "node:http";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SERVE = path.join(ROOT, "render");
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg" };

export const FILM_TIMES = [2.0, 3.6, 5.0, 9.0, 13.0, 17.0, 21.0, 30.5, 33.0];
export const INFO_FORMS = ["T0", "T1-nav", "T1-cruise", "T2", "T3", "R", "CHG", "voice", "IMM"];
export const CONTRAST_ZONES = [
  /* A++ v3 定稿：红绿灯落在可见 SR 右上角（环心 781,72 / r20 / 墨框 [759,50,802,117]），
   * 原「前方路口」旧环位 y202–234 区已随旧几何撤除；本区改测新「绿灯」标签（实测墨框约 [760,98,800,117]），
   * 判据/阈值不变（D-14 次级静置 ≥2.5:1）。 */
  { form: "T1-nav", name: "绿灯（A++ v3 可见 SR 右上角）", x0: 759, x1: 803, y0: 95, y1: 121 },
  { form: "T1-nav", name: "前方·右转", x0: 1836, x1: 2130, y0: 80, y1: 104 },
  { form: "T2", name: "歌手", x0: 3110, x1: 3420, y0: 126, y1: 152, trigger: "music" },
  { form: "T2", name: "时间码", x0: 3110, x1: 3460, y0: 188, y1: 214 },
  { form: "T2", name: "下一句", x0: 1616, x1: 2416, y0: 186, y1: 224 },
  { form: "T0", name: "问候", x0: 1216, x1: 2816, y0: 194, y1: 224 },
  { form: "T0", name: "天气副行", x0: 3110, x1: 3690, y0: 130, y1: 156 }
];

const HAIRLINE_LUMA_MAX = 60;
const HAIRLINE_HALF_WIDTH_MAX = 1;
const HAIRLINE_BURST_T = 21.0;
const GREEN_RATIO_MAX = 5.0;
const MIRROR_CORR_MIN = 0.25;
/* 因果判据：开/关倒影两版逐像素 |Δluma| 与翻转核心墨掩膜的相关 ≥0.25，且掩膜内 |Δluma|>1.0 的像素 ≥200px 判镜像 */
const MIRROR_DIFF_MIN = 1.0;
const MIRROR_PIX_MIN = 200;
const CONTRAST_MIN = 10;
/* D-14 两段口径（2026-12-16 用户裁决）：次级静置 ≥2.5:1；字段值变更触发窗口 0–800ms 内 ≥10:1 */
const D14_STATIC_MIN = 2.5;
const D14_TRIGGER_MIN = 10;
const D14_TRIGGER_T = 12.0; // 切歌触发 t0=11.3s，取 t0+0.7s（处于 0–800ms 保持窗内）
/* D-13 / D-15 / D-16 / B5（2026-12-17 模式色改色）：背景 / 模式标 / 其余 UI 三项拆开 */
const B5_BG_MAX_S = 30, B5_BG_MAX_RB = 20, B5_BG_ECO_GMAX = 7;
const B5_TAG_HUE_TOL = 6, B5_TAG_MIN_S = 15;
const B5_MODE_HUES = { "舒适": 188, "运动": 22.5, "节能": 84, "智能": 217.5 };
const B5_PEAK_HALO_HUE = 18.5, B5_PEAK_HALO_RGB = [244, 136, 88];
const B5_UI_MAX_HUE_DEG = 3;
const B5_SAMPLES = [
  { name: "舒适", t: 10.0 },
  { name: "运动", t: 20.5 },
  { name: "节能", t: 30.5 },
  { name: "智能", t: 31.85 }
];
const B5_ZONES = {
  bg: [620, 1000, 60, 150],
  /* 驾驶模式标移到接缝右对齐 1042（大标 x≈913–1042 / y≈127–204 含四档三角）；仅更新采样区，色相/饱和度阈值不变 */
  modeTag: [900, 1052, 118, 212],
  stage: [1500, 2500, 55, 230],
  right: [3400, 3960, 40, 240]
};

function findChrome() {
  const cands = [
    process.env.CHROME_PATH,
    "/opt/google/chrome/chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/local/bin/google-chrome",
    "/usr/local/bin/chromium"
  ].filter(Boolean);
  for (const c of cands) if (fs.existsSync(c)) return c;
  throw new Error("找不到 Chrome/Chromium（可用 CHROME_PATH 指定）");
}

function serve(dir) {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
      const file = path.join(dir, p);
      if (!file.startsWith(dir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404); res.end("nf"); return;
      }
      res.writeHead(200, { "content-type": MIME[path.extname(file)] || "application/octet-stream", "cache-control": "no-store" });
      fs.createReadStream(file).pipe(res);
    });
    srv.listen(0, "127.0.0.1", () => resolve({ srv, port: srv.address().port }));
  });
}

async function launchChrome() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "visual-gate-"));
  const proc = spawn(findChrome(), [
    "--headless=new", "--disable-gpu", "--no-sandbox", "--no-first-run", "--no-default-browser-check", "--hide-scrollbars",
    "--force-device-scale-factor=1", "--remote-debugging-port=0", `--user-data-dir=${profile}`,
    "--window-size=4032,400", "about:blank"
  ], { stdio: "ignore" });
  const portFile = path.join(profile, "DevToolsActivePort");
  for (let i = 0; i < 200 && !fs.existsSync(portFile); i++) await new Promise(r => setTimeout(r, 100));
  if (!fs.existsSync(portFile)) { proc.kill(); throw new Error("Chrome 未启动：缺少 DevToolsActivePort"); }
  await new Promise(r => setTimeout(r, 300));
  return { proc, profile, port: parseInt(fs.readFileSync(portFile, "utf8").split("\n")[0], 10) };
}

async function connect(port) {
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = list.find(t => t.type === "page");
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (!msg.id || !pending.has(msg.id)) return;
    const p = pending.get(msg.id); pending.delete(msg.id);
    if (msg.error) p.rej(new Error(msg.error.message)); else p.res(msg.result);
  };
  const send = (method, params = {}) => new Promise((res, rej) => {
    const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params }));
  });
  const evalJs = async (expression, awaitPromise = false) => {
    const r = await send("Runtime.evaluate", { expression, awaitPromise, returnByValue: true });
    if (r.exceptionDetails) throw new Error("页面异常：" + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    return r.result.value;
  };
  return { send, evalJs, close: () => ws.close() };
}

async function openPage(cdp, url) {
  await cdp.send("Page.enable");
  await cdp.send("Page.navigate", { url });
  for (let i = 0; i < 300; i++) {
    if (await cdp.evalJs('typeof window.__init === "function"')) break;
    await new Promise(r => setTimeout(r, 100));
  }
  const info = await cdp.evalJs("window.__init()", true);
  if (!info || info.ok === false) throw new Error("页面 __init 失败：" + JSON.stringify(info));
  return info;
}

const installReflectionToggleExpr = `(function(){
  if (typeof window.drawGround !== "function") return false;
  if (window.__setReflOff) return true;
  const orig = window.drawGround;
  let off = false;
  /* 关倒影：仅跳过 drawGround 内部的 drawImage（湿地面反射行），保留底色与压暗；运行时不改渲染源码 */
  window.drawGround = function(m, bg, tx, t, S, hy) {
    if (!off) return orig(m, bg, tx, t, S, hy);
    const proto = CanvasRenderingContext2D.prototype;
    const od = proto.drawImage;
    proto.drawImage = function() {};
    try { return orig(m, bg, tx, t, S, hy); } finally { proto.drawImage = od; }
  };
  window.__setReflOff = v => { off = !!v; };
  window.__render = t => renderFrame(t, false, true);
  return true;
})()`;

const filmMetricsExpr = `(function(t){
  window.__setReflOff(false);
  window.__render(t);
  const W = 4032, H = 284;
  const lum = (arr, i) => 0.2126 * arr[i] + 0.7152 * arr[i + 1] + 0.0722 * arr[i + 2];
  const d = m.getImageData(0, 0, W, H).data;
  window.__setReflOff(true);
  window.__render(t);
  const dOff = m.getImageData(0, 0, W, H).data;
  window.__setReflOff(false);
  // 1) hairline: row mean luma in x 336..3944
  const rowMeans = new Array(H).fill(0);
  let best = { y: -1, mean: -1 };
  for (let y = 48; y < 236; y++) {
    let sum = 0, n = 0;
    for (let x = 336; x < 3944; x++) { const i = (y * W + x) * 4; sum += lum(d, i); n++; }
    const mean = sum / n;
    rowMeans[y] = mean;
    if (mean > best.mean) best = { y, mean };
  }
  let halfWidth = 0;
  for (let y = Math.max(48, best.y - 6); y <= Math.min(235, best.y + 6); y++) {
    if (rowMeans[y] >= best.mean * 0.5) halfWidth++;
  }
  const localProfile = { y171: rowMeans[171], y172: rowMeans[172], y173: rowMeans[173] };
  /* 扣背景的局部线宽：中心行 y=172 减去上下邻基线 (L(171)+L(173))/2，再取连续半高宽 */
  const lbBase = (rowMeans[171] + rowMeans[173]) / 2;
  const lbExcess = rowMeans[172] - lbBase;
  let localWidth = 0;
  if (lbExcess > 0) {
    const lbHalf = lbBase + lbExcess * 0.5;
    if (rowMeans[172] >= lbHalf) {
      localWidth = 1;
      for (let y = 171; y >= 48 && rowMeans[y] >= lbHalf; y--) localWidth++;
      for (let y = 173; y < 236 && rowMeans[y] >= lbHalf; y++) localWidth++;
    }
  }
  // 2) green pixel ratio in content band
  let green = 0, total = 0;
  for (let y = 48; y < 236; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2];
      total++;
      if (g >= 80 && g >= 1.15 * r + 4 && g >= 1.05 * b + 2) green++;
    }
  }
  // 3) 因果镜像判据：开关倒影两版差值像素集 vs 上方 tx 核心墨翻转形态
  //    背景光场倒影（规格允许）在开/关两版间也会产生差值，但其分布不与上方正文墨翻转形态相关，天然不命中；
  //    只有关掉倒影会一并消失、且位置与翻转核心墨重合的差值像素才判为文字镜像。
  //    仍排除 y>=210 的 tx 直接墨像素（直接层上下几何对称不算倒影）。
  const S = surgeState(t), hy = 172 + S.pitch;
  const td = tx.getContext('2d').getImageData(0, 0, W, H).data;
  const directBottom = new Uint8Array(26 * W);
  for (let y = 210; y < 236; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (td[i + 3] > 12 && lum(td, i) > 12) directBottom[(y - 210) * W + x] = 1;
    }
  }
  const src = [];
  for (let ys = 48; ys < 236; ys++) {
    for (let x = 0; x < W; x++) {
      const i = (ys * W + x) * 4;
      /* 翻转源只取上方 tx 核心墨（alpha>64 且 luma>12）：低 α 光晕/水雾不算正文墨 */
      if (td[i + 3] > 64 && lum(td, i) > 12) src.push(x, ys);
    }
  }
  /* 开/关倒影差值：y>=210 且非直接墨，Δ=|Δluma|；同时统计差值集（Δ > MIRROR_DIFF_MIN）总量 */
  const diffAbs = new Float32Array(26 * W);
  let diffN = 0, diffSum = 0, diffSum2 = 0, diffPx = 0;
  for (let y = 210; y < 236; y++) {
    for (let x = 0; x < W; x++) {
      const mi = (y - 210) * W + x;
      if (directBottom[mi]) continue;
      const i = (y * W + x) * 4;
      const ad = Math.abs(lum(d, i) - lum(dOff, i));
      diffAbs[mi] = ad;
      diffN++; diffSum += ad; diffSum2 += ad * ad;
      if (ad > ${MIRROR_DIFF_MIN}) diffPx++;
    }
  }
  const diffMean = diffSum / diffN;
  const diffStd = Math.sqrt(Math.max(0, diffSum2 / diffN - diffMean * diffMean));
  let bestMirror = { corr: 0, matchPx: 0, s: 0, maskN: 0 };
  for (const s of [1.0, 1.15, 1.3, 1.45, 1.6]) {
    const mask = new Uint8Array(26 * W);
    let maskN = 0;
    for (let k = 0; k < src.length; k += 2) {
      const x = src[k], ys = src[k + 1];
      const y = Math.round(hy + (hy - 1 - ys) / s);
      if (y >= 210 && y < 236) {
        const mi = (y - 210) * W + x;
        if (directBottom[mi]) continue; /* 排除 tx 直接墨：直接层上下几何对称不算倒影 */
        if (!mask[mi]) { mask[mi] = 1; maskN++; }
      }
    }
    if (maskN < ${MIRROR_PIX_MIN}) continue;
    /* 点二列相关：翻转核心墨掩膜 M 与差值强度 |Δluma| 的相关（等效 Pearson） */
    let onSum = 0, matchPx = 0;
    for (let y = 210; y < 236; y++) {
      for (let x = 0; x < W; x++) {
        const mi = (y - 210) * W + x;
        if (!mask[mi]) continue;
        const ad = diffAbs[mi];
        onSum += ad;
        if (ad > ${MIRROR_DIFF_MIN}) matchPx++;
      }
    }
    const meanOn = onSum / maskN;
    const meanOff = (diffSum - onSum) / (diffN - maskN);
    const p = maskN / diffN;
    const corr = diffStd > 0 ? ((meanOn - meanOff) * Math.sqrt(p * (1 - p))) / diffStd : 0;
    if (corr > bestMirror.corr) bestMirror = { corr, matchPx, s, maskN };
  }
  return {
    t,
    hairline: { bestY: best.y, bestMean: best.mean, halfWidth, localWidth, localProfile },
    greenPct: 100 * green / total,
    mirror: { corr: bestMirror.corr, matchPx: bestMirror.matchPx, s: bestMirror.s, maskN: bestMirror.maskN, diffPx }
  };
})`;

const filmZoneCRExpr = `(function(t, x0, x1, y0, y1){
  window.__frame(t);
  const W = 4032, H = 284;
  const d = m.getImageData(0, 0, W, H).data;
  const arr = [];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = (y * W + x) * 4;
    arr.push(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]);
  }
  arr.sort((a, b) => a - b);
  const q = p => arr[Math.min(arr.length - 1, Math.floor((arr.length - 1) * p))];
  const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const p99 = q(0.99), p10 = q(0.10);
  return { t, p99, p10, cr: (lin(p99) + 0.05) / (lin(p10) + 0.05) };
})`;

/* 影片路径导航标签 vs 转向箭头：用「跳过 navLabel 绘制」同帧 tx 差分隔离标签墨，再与 drawTurnArrow 墨框求交 */
const filmNavOverlapExpr = `(function(t){
  const W = 4032, H = 284;
  const S = INFO.sprites;
  const origDraw = S.draw;
  const st = filmInfoState(t, surgeState(t));
  const pos = st.pos;
  const showTurn = st.frame.data.showTurn !== false;
  const ax = pos.arrowX != null ? pos.arrowX : pos.cardX + 24;
  const AR = INFO.CFG.ARROW;
  window.__frame(t);
  const txCtx = tx.getContext('2d');
  const normal = txCtx.getImageData(0, 0, W, H).data;
  S.draw = function(ctx, key) { if (key === 'navLabel') return; return origDraw.apply(S, arguments); };
  let skipped;
  try { window.__frame(t); skipped = txCtx.getImageData(0, 0, W, H).data; } finally { S.draw = origDraw; }
  const lab = { x0: 1e9, y0: 1e9, x1: -1, y1: -1, n: 0 };
  const labMask = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    if (normal[i + 3] - skipped[i + 3] > 4) {
      labMask[y * W + x] = 1; lab.n++;
      if (x < lab.x0) lab.x0 = x; if (x > lab.x1) lab.x1 = x;
      if (y < lab.y0) lab.y0 = y; if (y > lab.y1) lab.y1 = y;
    }
  }
  let arrow = null, overlap = 0;
  if (showTurn) {
    const ac = document.createElement('canvas'); ac.width = W; ac.height = H;
    const actx = ac.getContext('2d');
    INFO.nav.drawTurnArrow(actx, { x: ax, y: AR.yT1, w: AR.w, h: AR.h }, 1, 0, 0);
    const ad = actx.getImageData(0, 0, W, H).data;
    arrow = { x0: 1e9, y0: 1e9, x1: -1, y1: -1, n: 0 };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (ad[i + 3] > 4) {
        arrow.n++;
        if (x < arrow.x0) arrow.x0 = x; if (x > arrow.x1) arrow.x1 = x;
        if (y < arrow.y0) arrow.y0 = y; if (y > arrow.y1) arrow.y1 = y;
        if (labMask[y * W + x]) overlap++;
      }
    }
  }
  /* 灯环墨隔离：skipped 已只去掉 navLabel，环区（x740–820 / y30–140）内只剩灯环/「绿灯」标签（T1-nav/T2 该区无其它元素） */
  const ring = { x0: 1e9, y0: 1e9, x1: -1, y1: -1, n: 0 };
  let ringOverlap = 0;
  for (let y = 30; y < 140; y++) for (let x = 740; x < 820; x++) {
    const i = (y * W + x) * 4;
    if (skipped[i + 3] > 4) {
      ring.n++;
      if (x < ring.x0) ring.x0 = x; if (x > ring.x1) ring.x1 = x;
      if (y < ring.y0) ring.y0 = y; if (y > ring.y1) ring.y1 = y;
      if (labMask[y * W + x]) ringOverlap++;
    }
  }
  return { t, form: st.targetForm, cardX: pos.cardX, arrowX: ax, showTurn, label: lab.n ? lab : null, arrow, overlap, ring: ring.n ? ring : null, ringOverlap };
})`;

/* 影片导航标签/箭头边界逐帧：捕获实际 draw 调用的层 α 与锚点，tx 差分给墨框/重叠（避免 8bit 像素量化把 Δα 测偏） */
const filmNavBoundaryExpr = `(function(times, labelRefT, arrowRefT){
  const W = 4032, H = 284;
  const S = INFO.sprites, origDraw = S.draw;
  const AR = INFO.CFG.ARROW;
  const refSt = filmInfoState(labelRefT, surgeState(labelRefT));
  const AX = refSt.pos.arrowX != null ? refSt.pos.arrowX : refSt.pos.cardX + 24;
  const txC = tx.getContext('2d');
  const origDI = txC.drawImage;
  const ac = document.createElement('canvas'); ac.width = W; ac.height = H;
  INFO.nav.drawTurnArrow(ac.getContext('2d'), { x: AX, y: AR.yT1, w: AR.w, h: AR.h }, 1, 0, 0);
  const ad = ac.getContext('2d').getImageData(0, 0, W, H).data;
  const arrowMask = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (ad[(y * W + x) * 4 + 3] > 4) arrowMask[y * W + x] = 1;
  }
  function captureFrame(t) {
    const calls = [], arrowCalls = [];
    S.draw = function(ctx, key, cx, baseY, alpha) {
      if (key === 'navLabel') {
        const sp = S.get('navLabel');
        calls.push({ x: cx - sp.visW / 2, a: alpha });
      }
      return origDraw.apply(S, arguments);
    };
    txC.drawImage = function(img, dx, dy, dw, dh) {
      if (dw === AR.w && dh === AR.h && dy === AR.yT1 && Math.abs(dx - AX) <= 4) arrowCalls.push(txC.globalAlpha);
      return origDI.apply(this, arguments);
    };
    let normal, skip;
    try {
      window.__frame(t);
      normal = txC.getImageData(0, 0, W, H).data;
      S.draw = function(ctx, key) { if (key === 'navLabel') return; return origDraw.apply(S, arguments); };
      txC.drawImage = origDI;
      window.__frame(t);
      skip = txC.getImageData(0, 0, W, H).data;
    } finally { S.draw = origDraw; txC.drawImage = origDI; }
    const lab = { x0: 1e9, y0: 1e9, x1: -1, y1: -1, n: 0 };
    let overlapPx = 0, ringOverlapPx = 0;
    for (let y = 78; y < 108; y++) for (let x = 420; x < 840; x++) {
      const i = (y * W + x) * 4;
      if (normal[i + 3] - skip[i + 3] > 4) {
        if (x < lab.x0) lab.x0 = x; if (x > lab.x1) lab.x1 = x;
        if (y < lab.y0) lab.y0 = y; if (y > lab.y1) lab.y1 = y; lab.n++;
        if (arrowMask[y * W + x]) overlapPx++;
        if (x >= 740 && x < 820 && y >= 30 && y < 140 && skip[i + 3] > 4) ringOverlapPx++;
      }
    }
    return { t, calls, arrowCalls, label: lab.n ? lab : null, overlapPx, ringOverlapPx };
  }
  const refL = captureFrame(labelRefT), refA = captureFrame(arrowRefT);
  let labelRef = 0, arrowRef = 0;
  for (const c of refL.calls) if (c.a > labelRef) labelRef = c.a;
  for (const a of refA.arrowCalls) if (a > arrowRef) arrowRef = a;
  if (!(labelRef > 0)) labelRef = 1;
  if (!(arrowRef > 0)) arrowRef = 1;
  const out = [];
  for (const t of times) {
    const m = captureFrame(t);
    let labelA = 0, anchor = null;
    const anchors = [];
    for (const c of m.calls) {
      const a = c.a / labelRef, x = Math.round(c.x);
      anchors.push({ x, a });
      if (a > labelA) { labelA = a; anchor = x; }
    }
    let arrowA = 0;
    for (const a of m.arrowCalls) if (a > arrowA) arrowA = a;
    arrowA /= arrowRef;
    out.push({ t, labelA, arrowA, anchor, anchors, label: m.label, overlapPx: m.overlapPx, ringOverlapPx: m.ringOverlapPx });
  }
  return out;
})`;

const b5MetricsExpr = `(function(t){
  window.__frame(t);
  const W = 4032, H = 284;
  const d = m.getImageData(0, 0, W, H).data;
  const td = tx.getContext('2d').getImageData(0, 0, W, H).data;
  const lum = (arr, i) => 0.2126 * arr[i] + 0.7152 * arr[i + 1] + 0.0722 * arr[i + 2];
  const satHSL = (r, g, b) => {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
    const den = 1 - Math.abs(2 * l - 1);
    return den > 1e-9 ? ((mx - mn) / den) * 100 : 0;
  };
  const hueOf = (r, g, b) => {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), df = mx - mn;
    if (df < 1e-6) return null;
    let h;
    if (mx === r) h = ((g - b) / df) % 6;
    else if (mx === g) h = (b - r) / df + 2;
    else h = (r - g) / df + 4;
    h *= 60; if (h < 0) h += 360;
    return h;
  };
  const meanArea = (x0, x1, y0, y1) => {
    let r = 0, g = 0, b = 0, n = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = (y * W + x) * 4; r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
    }
    const rr = r / n, gg = g / n, bb = b / n;
    return { s: satHSL(rr, gg, bb), rb: rr - bb, gmax: gg - Math.max(rr, bb), hue: hueOf(rr, gg, bb), rgb: [rr, gg, bb] };
  };
  const inkArea = (x0, x1, y0, y1) => {
    /* 用 tx 层 alpha>96 隔离信息层 UI 像素，避免把亮背景当 UI */
    let r = 0, g = 0, b = 0, n = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = (y * W + x) * 4;
      if (td[i + 3] > 96) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
    }
    if (n < 20) return null;
    const rr = r / n, gg = g / n, bb = b / n;
    return { n, s: satHSL(rr, gg, bb), rb: rr - bb, hue: hueOf(rr, gg, bb), rgb: [rr, gg, bb] };
  };
  let green = 0, total = 0;
  for (let y = 48; y < 236; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2];
    total++;
    if (g >= 80 && g >= 1.15 * r + 4 && g >= 1.05 * b + 2) green++;
  }
  const modes = (typeof MODES !== 'undefined' && Array.isArray(MODES)) ? MODES.map(x => x.zh) : [];
  const S = (typeof surgeState === 'function') ? surgeState(t) : null;
  const curMode = S && S.M && typeof S.M.b === 'number' && modes[S.M.b] ? modes[S.M.b] : null;
  const BZ = ${JSON.stringify(B5_ZONES)};
  const bg = meanArea(BZ.bg[0], BZ.bg[1], BZ.bg[2], BZ.bg[3]);
  return {
    t,
    modes,
    curMode,
    bg,
    ui: {
      modeTag: inkArea(BZ.modeTag[0], BZ.modeTag[1], BZ.modeTag[2], BZ.modeTag[3]),
      stage: inkArea(BZ.stage[0], BZ.stage[1], BZ.stage[2], BZ.stage[3]),
      right: inkArea(BZ.right[0], BZ.right[1], BZ.right[2], BZ.right[3])
    },
    greenPct: 100 * green / total
  };
})`;

const setContrastModeExpr = `(function(){
  window.__lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  window.__zoneCR = function(x0, x1, y0, y1) {
    const cv = document.getElementById('cv');
    const dd = cv.getContext('2d').getImageData(0, 0, 4032, 284).data;
    const arr = [];
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = (y * 4032 + x) * 4;
      arr.push(0.2126 * dd[i] + 0.7152 * dd[i + 1] + 0.0722 * dd[i + 2]);
    }
    arr.sort((a, b) => a - b);
    const q = p => arr[Math.min(arr.length - 1, Math.floor((arr.length - 1) * p))];
    const p99 = q(0.99), p10 = q(0.10);
    const cr = (window.__lin(p99) + 0.05) / (window.__lin(p10) + 0.05);
    return { p99, p10, cr };
  };
  return true;
})()`;

const ok = (message) => ({ ok: true, message });
const fail = (location, actual, expected, message) => ({ ok: false, location, actual, expected, message });
const f2 = (n) => Number(n).toFixed(2);

export async function runVisualGates() {
  let server = null, chrome = null, cdp = null;
  try {
    server = await serve(SERVE);
    chrome = await launchChrome();
    cdp = await connect(chrome.port);

    // ---------- film frames ----------
    await openPage(cdp, `http://127.0.0.1:${server.port}/surge-film.html`);
    const reflToggleOk = await cdp.evalJs(installReflectionToggleExpr);
    if (!reflToggleOk) throw new Error("无法安装倒影开关：页面未暴露 drawGround / renderFrame");
    const film = [];
    for (const t of FILM_TIMES) {
      const m = await cdp.evalJs(`(${filmMetricsExpr})(${t})`);
      film.push(m);
    }

    // ---------- info preview forms for contrast ----------
    await openPage(cdp, `http://127.0.0.1:${server.port}/surge-info.html?form=T0&t=13`);
    await cdp.evalJs(setContrastModeExpr);
    const contrasts = [];
    for (const form of INFO_FORMS) {
      await cdp.evalJs(`window.__setForm(${JSON.stringify(form)}); window.__frame(13);`);
      for (const z of CONTRAST_ZONES.filter(z => z.form === form)) {
        const r = await cdp.evalJs(`window.__zoneCR(${z.x0},${z.x1},${z.y0},${z.y1})`);
        contrasts.push({ ...z, ...r });
      }
    }

    // ---------- rule 1: hairline ----------
    const r1Details = [];
    for (const m of film) {
      const loc = `surge-film.html t=${m.t.toFixed(2)}s`;
      const h = m.hairline;
      const isBurst = Math.abs(m.t - HAIRLINE_BURST_T) < 1e-6;
      if (isBurst) {
        /* 2026-12-16 用户裁决：t=21 爆表帧按 y=172 局部剖面判线墨；背景比线亮属已知例外 */
        const lp = h.localProfile || { y171: NaN, y172: NaN, y173: NaN };
        const okLocal = lp.y172 <= HAIRLINE_LUMA_MAX && lp.y172 > lp.y171 && lp.y172 > lp.y173 && h.localWidth <= HAIRLINE_HALF_WIDTH_MAX;
        const actual = `y=172 局部剖面行均 luma=${f2(lp.y172)}（y171=${f2(lp.y171)} / y173=${f2(lp.y173)}）；扣背景局部线宽=${h.localWidth}px；全局最亮行 y=${h.bestY}（背景更亮，已知例外）`;
        if (okLocal) {
          r1Details.push(ok(`${loc}（爆表帧·局部剖面）: ${actual}`));
        } else {
          r1Details.push(fail(
            loc + "（爆表帧·局部剖面）",
            actual,
            `y=172 行均 luma≤${HAIRLINE_LUMA_MAX} 且高于 y=171 / y=173 邻行；扣背景局部线宽≤${HAIRLINE_HALF_WIDTH_MAX}px`,
            "t=21 爆表帧发丝线局部剖面不通过"
          ));
        }
        continue;
      }
      const okY = h.bestY === 172;
      const okL = h.bestMean <= HAIRLINE_LUMA_MAX;
      const okW = h.localWidth <= HAIRLINE_HALF_WIDTH_MAX;
      if (okY && okL && okW) {
        r1Details.push(ok(`${loc}: 最亮行 y=${h.bestY}（硬项），行均 luma=${f2(h.bestMean)}，扣背景局部线宽=${h.localWidth}px`));
      } else {
        r1Details.push(fail(
          loc,
          `最亮行 y=${h.bestY}，行均 luma=${f2(h.bestMean)}，扣背景局部线宽=${h.localWidth}px`,
          `最亮行 y=172（硬项）；luma≤${HAIRLINE_LUMA_MAX}；扣背景局部线宽≤${HAIRLINE_HALF_WIDTH_MAX}px`,
          "发丝线门禁不通过（最亮行位置 / 亮度 / 线宽）"
        ));
      }
    }
    const ruleHairline = {
      name: "v16 发丝线（y=172 / luma≤60 / 扣背景局部线宽≤1px）",
      ok: r1Details.every(d => d.ok),
      details: r1Details,
      passSummary: "9 帧指定帧：8 帧峰值行 y=172 硬项成立且 luma≤60、扣背景局部线宽≤1px；t=21 爆表帧按 y=172 局部剖面判线墨通过",
      expected: "指定 9 帧逐帧：峰值行 y==172（硬项，t=21 爆表帧按局部剖面：y=172 行均≤60 且高于 y=171/173）；行均 luma≤60；扣背景局部线宽（基线=(L171+L173)/2）≤1px"
    };

    // ---------- rule 2: green ratio ----------
    const r2Details = [];
    for (const m of film) {
      const loc = `surge-film.html t=${m.t.toFixed(2)}s`;
      const g = m.greenPct;
      if (g <= GREEN_RATIO_MAX) r2Details.push(ok(`${loc}: 绿像素占比=${f2(g)}%`));
      else r2Details.push(fail(loc, `${f2(g)}%`, `≤${GREEN_RATIO_MAX}%`, "绿像素占比超过 5%"));
    }
    const ruleGreen = {
      name: "v16 绿像素占比（内容带 ≤5%）",
      ok: r2Details.every(d => d.ok),
      details: r2Details,
      passSummary: "9 帧绿像素占比均 ≤5%",
      expected: `内容带内饱和绿像素 ÷ 内容带像素 ≤${GREEN_RATIO_MAX}%`
    };

    // ---------- rule 3: body mirror in y>=210（因果判据：开/关倒影差值集 vs 翻转核心墨） ----------
    const r3Details = [];
    for (const m of film) {
      const loc = `surge-film.html t=${m.t.toFixed(2)}s`;
      const mi = m.mirror;
      const hit = mi.corr >= MIRROR_CORR_MIN && mi.matchPx >= MIRROR_PIX_MIN;
      const actual = `开/关倒影差值强度与翻转核心墨相关=${mi.corr.toFixed(3)}，掩膜内强差值像素（|Δluma|>${MIRROR_DIFF_MIN}）=${mi.matchPx}（掩膜 ${mi.maskN} / 差值集 ${mi.diffPx}，最佳压缩比 s=${mi.s}）`;
      if (!hit) r3Details.push(ok(`${loc}: 未检出镜像（${actual}）`));
      else r3Details.push(fail(loc, actual, `相关<${MIRROR_CORR_MIN} 或 掩膜内强差值像素<${MIRROR_PIX_MIN}`, "开/关倒影差值强度与翻转核心墨相关，y≥210 出现正文镜像副本"));
    }
    const ruleMirror = {
      name: "v16 y≥210 无正文镜像（因果：开/关倒影差值）",
      ok: r3Details.every(d => d.ok),
      details: r3Details,
      passSummary: "9 帧 y≥210：开/关倒影差值强度与翻转核心墨相关均 <0.25 或掩膜内强差值像素 <200，未检出正文镜像",
      expected: `指定 9 帧逐帧：同帧开/关倒影两版，y≥210 差值强度 |Δluma|（非直接墨）与上方 tx 核心墨翻转掩膜的相关 <${MIRROR_CORR_MIN} 或掩膜内强差值像素（|Δluma|>${MIRROR_DIFF_MIN}）<${MIRROR_PIX_MIN}px`
    };

    // ---------- rule 4: secondary contrast（D-14 两段口径：静置 ≥2.5；歌手触发窗口 ≥10） ----------
    const r4Details = [];
    for (const z of contrasts) {
      const loc = `surge-info.html ${z.form} t=13.00s · ${z.name}（x${z.x0}–${z.x1}, y${z.y0}–${z.y1}）`;
      const actual = `p99=${f2(z.p99)} / p10=${f2(z.p10)} → CR=${f2(z.cr)}:1`;
      if (z.cr >= D14_STATIC_MIN) r4Details.push(ok(`${loc}（静置）: ${actual} ≥${D14_STATIC_MIN}:1`));
      else r4Details.push(fail(loc + "（静置）", actual, `≥${D14_STATIC_MIN}:1`, "次级文字静置对比度低于 2.5:1 下限"));
    }
    const singerZone = CONTRAST_ZONES.find(z => z.name === "歌手" && z.trigger === "music");
    if (singerZone) {
      await openPage(cdp, `http://127.0.0.1:${server.port}/surge-film.html`);
      const trig = await cdp.evalJs(`(${filmZoneCRExpr})(${D14_TRIGGER_T}, ${singerZone.x0}, ${singerZone.x1}, ${singerZone.y0}, ${singerZone.y1})`);
      const loc = `surge-film.html t=${D14_TRIGGER_T.toFixed(2)}s · ${singerZone.name}（切歌触发窗口 0–800ms，t0=11.30s +0.70s；x${singerZone.x0}–${singerZone.x1}, y${singerZone.y0}–${singerZone.y1}）`;
      const actual = `p99=${f2(trig.p99)} / p10=${f2(trig.p10)} → CR=${f2(trig.cr)}:1`;
      if (trig.cr >= D14_TRIGGER_MIN) r4Details.push(ok(`${loc}（触发窗口）: ${actual} ≥${D14_TRIGGER_MIN}:1`));
      else r4Details.push(fail(loc + "（触发窗口）", actual, `≥${D14_TRIGGER_MIN}:1`, "D-14 歌手触发窗口对比度不足 10:1（unresolved 亦不通过）"));
    }
    /* 附加不重叠断言（仅新增检查，不放宽上述判据）：影片 T1-nav / T2 导航标签墨与转向箭头墨重叠 0px */
    await openPage(cdp, `http://127.0.0.1:${server.port}/surge-film.html`);
    for (const t of [17.0, 13.0]) {
      const r = await cdp.evalJs(`(${filmNavOverlapExpr})(${t})`);
      const loc = `surge-film.html ${r.form}（t=${t.toFixed(2)}s）· 导航标签不压转向箭头`;
      const labelTxt = r.label ? `x${r.label.x0}–${r.label.x1} × y${r.label.y0}–${r.label.y1}` : "unresolved（未检出标签墨）";
      const arrowTxt = r.showTurn
        ? (r.arrow && r.arrow.n > 0 ? `x${r.arrow.x0}–${r.arrow.x1} × y${r.arrow.y0}–${r.arrow.y1}` : "unresolved（未检出箭头墨）")
        : "无转向箭头（showTurn=false）";
      const actual = `标签墨 ${labelTxt}；箭头墨 ${arrowTxt}；重叠=${r.overlap}px`;
      const okOverlap = !!r.label && r.overlap === 0 && (!r.showTurn || (!!r.arrow && r.arrow.n > 0));
      if (okOverlap) r4Details.push(ok(`${loc}: ${actual}`));
      else r4Details.push(fail(loc, actual, "标签墨与转向箭头墨重叠 0px（双方可检出）", "影片路径导航标签与转向箭头重叠"));
      const locR = `surge-film.html ${r.form}（t=${t.toFixed(2)}s）· 导航标签不压灯环`;
      const ringTxt = r.ring ? `x${r.ring.x0}–${r.ring.x1} × y${r.ring.y0}–${r.ring.y1}` : "unresolved（未检出灯环墨）";
      const actualR = `标签墨 ${labelTxt}；灯环墨 ${ringTxt}；重叠=${r.ringOverlap}px`;
      const okRing = !!r.label && !!r.ring && r.ring.n > 0 && r.ringOverlap === 0;
      if (okRing) r4Details.push(ok(`${locR}: ${actualR}`));
      else r4Details.push(fail(locR, actualR, "标签墨与灯环/「绿灯」标签墨重叠 0px（双方可检出）", "影片路径导航标签与红绿灯环重叠"));
    }
    /* 附加边界逐帧断言（仅新增检查）：15.70s / 19.60s 附近位移≤40px/帧、单层Δα≤0.12/帧、重叠0 */
    const b15Times = Array.from({ length: 20 }, (_, i) => 15.70 + (i - 1) / 60);
    const b19Times = Array.from({ length: 13 }, (_, i) => 19.60 + (i - 1) / 60);
    const seq15 = await cdp.evalJs(`(${filmNavBoundaryExpr})(${JSON.stringify(b15Times)}, 16.0, 16.0)`);
    const seq19 = await cdp.evalJs(`(${filmNavBoundaryExpr})(${JSON.stringify(b19Times)}, 16.0, ${19.60 - 1 / 60})`);
    const checkNavBoundary = (seq, kind) => {
      const isIn = kind === "in";
      const boundaryT = isIn ? 15.70 : 19.60;
      let maxDisp = 0, maxDLabel = 0, maxDArrow = 0, maxOverlap = 0, maxRingOverlap = 0;
      const problems = [];
      let prev = null;
      for (let i = 0; i < seq.length; i++) {
        const r = seq[i], t = r.t;
        for (const c of r.anchors) {
          if (c.a >= 0.05 && Math.abs(c.x - 544) > 0.5) {
            problems.push(`t=${t.toFixed(3)}s 标签锚点 ${c.x} 不在 544`);
          }
        }
        const activeA = r.labelA;
        const activeX = r.anchor;
        if (activeA >= 0.15) {
          if (!(Math.abs(activeX - 544) <= 0.5)) {
            problems.push(`t=${t.toFixed(3)}s 活动标签锚点 ${activeX} 不在 544`);
          }
          if (prev && prev.activeA >= 0.15) {
            const dx = Math.abs(activeX - prev.activeX);
            maxDisp = Math.max(maxDisp, dx);
            if (dx > 40 + 1e-9) problems.push(`t=${t.toFixed(3)}s 位移 ${dx.toFixed(1)}px/帧 >40`);
          }
        }
        if (prev) {
          const dLabel = Math.abs(r.labelA - prev.labelA), dArr = Math.abs(r.arrowA - prev.arrowA);
          maxDLabel = Math.max(maxDLabel, dLabel);
          maxDArrow = Math.max(maxDArrow, dArr);
          if (dLabel > 0.12 + 1e-9) problems.push(`t=${t.toFixed(3)}s 标签 Δα=${dLabel.toFixed(4)} >0.12`);
          if (dArr > 0.12 + 1e-9) problems.push(`t=${t.toFixed(3)}s 箭头 Δα=${dArr.toFixed(4)} >0.12`);
        }
        const visOverlap = r.arrowA > 0.05 ? r.overlapPx : 0;
        maxOverlap = Math.max(maxOverlap, visOverlap);
        if (visOverlap > 0) problems.push(`t=${t.toFixed(3)}s 标签/箭头可见重叠 ${visOverlap}px`);
        const ringOv = r.ringOverlapPx || 0;
        maxRingOverlap = Math.max(maxRingOverlap, ringOv);
        if (ringOv > 0) problems.push(`t=${t.toFixed(3)}s 标签/灯环可见重叠 ${ringOv}px`);
        prev = { ...r, activeA, activeX };
      }
      const bf = seq.find(r => Math.abs(r.t - boundaryT) < 0.005 + 1e-9);
      if (isIn) {
        if (!bf) problems.push("缺 15.70s 帧");
        else if (bf.labelA < 0.995 || bf.arrowA > 0.001 || Math.round(bf.anchor) !== 544) {
          problems.push(`15.70s 起点应为标签 α=1/箭头=0（label=${bf.labelA.toFixed(3)}, arrow=${bf.arrowA.toFixed(3)}, x=${bf.anchor}）`);
        }
        for (const r of seq) {
          if (r.t >= 15.70 - 1e-6 && r.t < 15.70 + 0.14 - 1e-6 && r.arrowA > 0.001) {
            problems.push(`t=${r.t.toFixed(3)}s 0–140ms 箭头提前可见 α=${r.arrowA.toFixed(3)}`);
          }
        }
        const last = seq[seq.length - 1];
        if (last.t >= 16.0 - 0.005 && (last.labelA < 0.995 || last.arrowA < 0.995 || Math.round(last.anchor) !== 544)) {
          problems.push(`16.00s 应收敛标签 α=1/箭头=1（label=${last.labelA.toFixed(3)}, arrow=${last.arrowA.toFixed(3)}, x=${last.anchor}）`);
        }
      } else {
        if (!bf) problems.push("缺 19.60s 帧");
        else if (bf.labelA < 0.995 || bf.arrowA < 0.995 || Math.round(bf.anchor) !== 544) {
          problems.push(`19.60s 起点应保持锚点 544 满 α（label=${bf.labelA.toFixed(3)}, arrow=${bf.arrowA.toFixed(3)}, x=${bf.anchor}）`);
        }
        const endFrames = seq.filter(r => r.t >= 19.75 - 0.005);
        if (!endFrames.length || endFrames.some(r => r.labelA > 0.001 || r.arrowA > 0.001)) {
          problems.push("19.75s 起标签/箭头应已淡出为 0");
        }
      }
      const keyTimes = isIn ? [15.6833, 15.70, 15.75, 15.85, 15.90, 15.9833] : [19.5833, 19.60, 19.6333, 19.6667, 19.70, 19.75];
      const keyTxt = keyTimes.map(kt => {
        const r = seq.reduce((best, x) => Math.abs(x.t - kt) < Math.abs(best.t - kt) ? x : best, seq[0]);
        const act = r.labelA > 0.001 ? `${r.anchor}, α=${r.labelA.toFixed(3)}` : "无";
        return `${r.t.toFixed(3)}s[${act};arrow=${r.arrowA.toFixed(3)}]`;
      }).join(" → ");
      const loc = `surge-film.html ${isIn ? "T2→T1-nav" : "T1-nav→T1-cruise"}（${boundaryT.toFixed(2)}s 边界逐帧）· 标签/箭头位移·Δα·重叠`;
      const actual = `${seq.length} 帧：最大位移=${maxDisp.toFixed(1)}px/帧；最大 Δα 标签=${maxDLabel.toFixed(4)}、箭头=${maxDArrow.toFixed(4)}；可见重叠(标签/箭头)=${maxOverlap}px；(标签/环)=${maxRingOverlap}px；关键帧 ${keyTxt}`;
      const expect = "位移 ≤40px/帧；单层 Δα ≤0.12/帧；重叠 0px（标签/箭头、标签/环）；15.70 0–140ms 箭头不可见/140–280ms 同步淡入（统一锚点 544）；19.60 0–140ms 原锚点 544 淡出且不回跳";
      if (!problems.length) r4Details.push(ok(`${loc}: ${actual}`));
      else r4Details.push(fail(loc, actual + `；问题：${problems.join("；")}`, expect, problems.join("；")));
    };
    checkNavBoundary(seq15, "in");
    checkNavBoundary(seq19, "out");
    const ruleContrast = {
      name: "v16 次级对比度逐区（D-14：静置≥2.5:1 / 歌手触发窗口≥10:1）",
      ok: r4Details.every(d => d.ok),
      details: r4Details,
      passSummary: "7 个次级区静置 CR 均 ≥2.5:1；歌手切歌触发窗口（t=12.00s，0–800ms 内）CR ≥10:1；影片 T1-nav / T2 导航标签与转向箭头、灯环重叠均 0px；15.70s/19.60s 边界逐帧位移≤40px、单层Δα≤0.12、重叠0",
      expected: `7 区静置：WCAG CR=(lin(p99)+0.05)/(lin(p10)+0.05) ≥${D14_STATIC_MIN}；歌手触发窗口（t0=11.30s，采样 t=12.00s ∈ 0–800ms）CR ≥${D14_TRIGGER_MIN}（不再按静态 10:1 判）；影片导航标签墨与转向箭头墨重叠 0px（T1-nav t=17.00s 含箭头 / T2 t=13.00s 无箭头）；影片导航标签墨与灯环/「绿灯」标签墨重叠 0px（T1-nav t=17.00s / T2 t=13.00s）；15.70s/19.60s 边界逐帧：位移≤40px/帧、单层Δα≤0.12/帧、重叠0（标签/箭头、标签/环）`
    };

    // ---------- rule 5: B5 D-13 模式色常驻（背景 / 模式标 / 其余 UI 三项拆开） ----------
    await openPage(cdp, `http://127.0.0.1:${server.port}/surge-film.html`);
    const b5 = [];
    for (const s of B5_SAMPLES) {
      const mm = await cdp.evalJs(`(${b5MetricsExpr})(${s.t})`);
      b5.push({ ...s, ...mm });
    }
    const b5Base = b5.find(x => x.name === "舒适") || b5[0];
    const r5Details = [];
    for (const s of b5) {
      const loc = `surge-film.html ${s.name}（t=${s.t.toFixed(2)}s）`;
      const modeOk = Array.isArray(s.modes) && s.modes.includes(s.name) && s.curMode === s.name;
      if (!modeOk) {
        const actual = `MODES=[${(s.modes || []).join(", ")}]${s.curMode ? `，当前=${s.curMode}` : ""} → unresolved（缺「${s.name}」模式）`;
        r5Details.push(fail(loc, actual, `四模式齐全且当前模式为「${s.name}」`, "模式未实现，按证据阶梯记 unresolved 并计不通过"));
        continue;
      }
      const bg = s.bg;
      const mt = s.ui?.modeTag;
      const isEco = s.name === "节能";
      const bgOk = bg && bg.s <= B5_BG_MAX_S && Math.abs(bg.rb) <= B5_BG_MAX_RB && (!isEco || bg.gmax <= B5_BG_ECO_GMAX);
      const targetHue = B5_MODE_HUES[s.name];
      let mtHueDelta = null;
      if (mt && mt.hue != null && targetHue != null) {
        const raw = Math.abs(mt.hue - targetHue);
        mtHueDelta = Math.min(raw, 360 - raw);
      }
      const mtOk = mt && mtHueDelta != null && mtHueDelta <= B5_TAG_HUE_TOL && mt.s >= B5_TAG_MIN_S;
      const otherParts = [];
      let uiOk = true;
      for (const key of ["stage", "right"]) {
        const a = s.ui?.[key], b = b5Base?.ui?.[key];
        const label = key === "stage" ? "文字/舞台" : "右翼";
        if (!a || !b || a.hue == null || b.hue == null) {
          uiOk = false;
          otherParts.push(`${label}: unresolved（无 UI 亮墨）`);
          continue;
        }
        const raw = Math.abs(a.hue - b.hue);
        const dH = Math.min(raw, 360 - raw);
        if (dH > B5_UI_MAX_HUE_DEG) uiOk = false;
        otherParts.push(`${label}:ΔH=${f2(dH)}°`);
      }
      const greenOk = s.greenPct <= GREEN_RATIO_MAX;
      const bgTxt = bg ? `S=${f2(bg.s)}%、R−B=${f2(bg.rb)}${isEco ? `、G−max(R,B)=${f2(bg.gmax)}` : ""}` : "unresolved";
      const mtTxt = mt ? `S=${f2(mt.s)}%、H=${mt.hue == null ? "null" : f2(mt.hue)}°、ΔH目标=${mtHueDelta == null ? "unresolved" : f2(mtHueDelta)}°` : "unresolved（无 UI 亮墨）";
      const actual = `背景 ${bgTxt}；模式标 ${mtTxt}；其余 UI ${otherParts.join(" / ")}；绿=${f2(s.greenPct)}%`;
      const expected = `背景 S≤${B5_BG_MAX_S}%/|R−B|≤${B5_BG_MAX_RB}${isEco ? `/G−max(R,B)≤${B5_BG_ECO_GMAX}` : ""}；模式标目标色相 ${targetHue}°±${B5_TAG_HUE_TOL}° 且 S≥${B5_TAG_MIN_S}%；其余 UI ΔH≤${B5_UI_MAX_HUE_DEG}°；绿≤${GREEN_RATIO_MAX}%`;
      if (bgOk && mtOk && uiOk && greenOk) {
        r5Details.push(ok(`${loc}: ${actual}`));
      } else {
        const problems = [];
        if (!bgOk) problems.push(`背景 ${bgTxt}（期望 S≤${B5_BG_MAX_S}% 且 |R−B|≤${B5_BG_MAX_RB}${isEco ? ` 且 G−max(R,B)≤${B5_BG_ECO_GMAX}` : ""}）`);
        if (!mtOk) problems.push(`模式标 ${mtTxt}（期望目标色相 ${targetHue}°±${B5_TAG_HUE_TOL}° 且 S≥${B5_TAG_MIN_S}%）`);
        if (!uiOk) problems.push(`其余 UI 色相偏差 ${otherParts.join(" / ")}（期望 ΔH≤${B5_UI_MAX_HUE_DEG}°，模式标不并入此项）`);
        if (!greenOk) problems.push(`绿像素 ${f2(s.greenPct)}% > ${GREEN_RATIO_MAX}%`);
        r5Details.push(fail(loc, actual, expected, problems.join("；")));
      }
    }
    const ruleModeColor = {
      name: "v16 D-13 / D-16 模式色常驻（B5：背景 / 模式标固定色相 / 其余 UI 分项）",
      ok: r5Details.every(d => d.ok),
      details: r5Details,
      passSummary: "四模式常驻：背景 S≤30%/|R−B|≤20（节能 G−max(R,B)≤7）；模式标按 D-16 目标色相 ±6° 且 S≥15%；其余 UI ΔH≤3°；绿≤5%",
      expected: "四模式各一帧（舒适 10.0 / 运动 20.5 / 节能 30.5 / 智能 31.85s）：背景 S≤30%/|R−B|≤20（节能另加 G−max(R,B)≤7）；模式标按 D-16 色相 188/22.5/84/217.5° ±6° 且 S≥15%；其余 UI ΔH≤3°；绿≤5%；缺模式 unresolved 计 FAIL"
    };

    return [ruleHairline, ruleGreen, ruleMirror, ruleContrast, ruleModeColor];
  } catch (err) {
    const message = err?.message || String(err);
    const mk = (name, expected) => ({
      name,
      ok: false,
      details: [fail("scripts/check-visual-gates.mjs", message, expected, "视觉门禁无法执行（Chrome/渲染异常）")],
      passSummary: "",
      expected
    });
    return [
      mk("v16 发丝线（y=172 / luma≤60 / 扣背景局部线宽≤1px）", "Chrome 可用且完成渲染"),
      mk("v16 绿像素占比（内容带 ≤5%）", "Chrome 可用且完成渲染"),
      mk("v16 y≥210 无正文镜像", "Chrome 可用且完成渲染"),
      mk("v16 次级对比度逐区（D-14：静置≥2.5:1 / 歌手触发窗口≥10:1）", "Chrome 可用且完成渲染"),
      mk("v16 D-13 模式色常驻（B5：背景 / 模式标 / 其余 UI 分项）", "Chrome 可用且完成渲染")
    ];
  } finally {
    try { cdp?.close(); } catch {}
    try { chrome?.proc?.kill(); } catch {}
    try { server?.srv?.close(); } catch {}
    if (chrome?.profile) {
      await new Promise(r => setTimeout(r, 300));
      try { fs.rmSync(chrome.profile, { recursive: true, force: true }); } catch {}
    }
  }
}

async function main() {
  const results = await runVisualGates();
  let failed = 0;
  console.log("v16 视觉机检");
  console.log("=".repeat(60));
  results.forEach((r, idx) => {
    const tag = r.ok ? "PASS" : "FAIL";
    if (!r.ok) failed++;
    console.log(`[${tag}] ${idx + 1}. ${r.name}`);
    if (r.ok) {
      console.log(`  实际值: ${r.passSummary}`);
      console.log(`  期望值: ${r.expected}`);
      for (const d of r.details) if (d.ok) console.log(`  · ${d.message}`);
    } else {
      console.log(`  期望值: ${r.expected}`);
      for (const d of r.details) {
        if (!d.ok) {
          console.log(`  位置: ${d.location}`);
          console.log(`  实际值: ${d.actual}`);
          console.log(`  期望值: ${d.expected}`);
          console.log(`  说明: ${d.message}`);
        }
      }
    }
    console.log("");
  });
  console.log("=".repeat(60));
  console.log(`结果: ${results.length - failed} PASS / ${failed} FAIL`);
  process.exit(failed > 0 ? 1 : 0);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
