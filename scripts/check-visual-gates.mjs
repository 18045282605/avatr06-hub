#!/usr/bin/env node
/**
 * v16 视觉机检四门（夜间皮、renderFrame(t) 纯函数口径）
 * 1) 发丝线：影片页指定 9 帧最亮行 y==172、行均 luma≤45、半高宽≤1px
 * 2) 绿像素占比：内容带内饱和绿像素 ≤5%
 * 3) y≥210 正文镜像：由正文层 tx 构造镜像掩膜，与底带 luma 相关判定
 * 4) 次级对比度逐区 p99/p10 ≥10:1（信息层预览 9 形态 t=13.000s）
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
  { form: "T1-nav", name: "路名", x0: 1836, x1: 2200, y0: 185, y1: 222 },
  { form: "T1-nav", name: "前方路口", x0: 1070, x1: 1235, y0: 202, y1: 234 },
  { form: "T1-nav", name: "前方·右转", x0: 1836, x1: 2130, y0: 80, y1: 104 },
  { form: "T2", name: "歌手", x0: 3110, x1: 3420, y0: 126, y1: 152 },
  { form: "T2", name: "时间码", x0: 3110, x1: 3460, y0: 188, y1: 214 },
  { form: "T2", name: "下一句", x0: 1616, x1: 2416, y0: 186, y1: 224 },
  { form: "T0", name: "问候", x0: 1216, x1: 2816, y0: 194, y1: 224 },
  { form: "T0", name: "天气副行", x0: 3110, x1: 3690, y0: 130, y1: 156 }
];

const HAIRLINE_LUMA_MAX = 45;
const HAIRLINE_HALF_WIDTH_MAX = 1;
const GREEN_RATIO_MAX = 5.0;
const MIRROR_CORR_MIN = 0.25;
const MIRROR_DELTA_MIN = 1.0;
const MIRROR_PIX_MIN = 200;
const CONTRAST_MIN = 10;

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

const filmMetricsExpr = `(function(t){
  window.__frame(t);
  const W = 4032, H = 284;
  const d = m.getImageData(0, 0, W, H).data;
  const lum = (arr, i) => 0.2126 * arr[i] + 0.7152 * arr[i + 1] + 0.0722 * arr[i + 2];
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
  // 2) green pixel ratio in content band
  let green = 0, total = 0;
  for (let y = 48; y < 236; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2];
      total++;
      if (g >= 80 && g >= 1.15 * r + 4 && g >= 1.05 * b + 2) green++;
    }
  }
  // 3) mirror of body text layer tx in y >= 210
  const S = surgeState(t), hy = 172 + S.pitch;
  const td = tx.getContext('2d').getImageData(0, 0, W, H).data;
  const src = [];
  for (let ys = 48; ys < 236; ys++) {
    for (let x = 0; x < W; x++) {
      const i = (ys * W + x) * 4;
      if (td[i + 3] > 12 && lum(td, i) > 12) src.push(x, ys);
    }
  }
  // precompute bottom band luma stats y 210..235
  let bN = 0, bSum = 0, bSum2 = 0;
  for (let y = 210; y < 236; y++) {
    for (let x = 0; x < W; x++) {
      const l = lum(d, (y * W + x) * 4);
      bN++; bSum += l; bSum2 += l * l;
    }
  }
  const bMean = bSum / bN, bVar = Math.max(0, bSum2 / bN - bMean * bMean), bStd = Math.sqrt(bVar);
  let bestMirror = { corr: 0, delta: 0, s: 0, maskN: 0 };
  for (const s of [1.0, 1.15, 1.3, 1.45, 1.6]) {
    const mask = new Uint8Array(26 * W);
    let maskN = 0;
    for (let k = 0; k < src.length; k += 2) {
      const x = src[k], ys = src[k + 1];
      const y = Math.round(hy + (hy - 1 - ys) / s);
      if (y >= 210 && y < 236) {
        const mi = (y - 210) * W + x;
        if (!mask[mi]) { mask[mi] = 1; maskN++; }
      }
    }
    if (maskN < ${MIRROR_PIX_MIN}) continue;
    let onSum = 0;
    for (let y = 210; y < 236; y++) {
      for (let x = 0; x < W; x++) {
        if (mask[(y - 210) * W + x]) onSum += lum(d, (y * W + x) * 4);
      }
    }
    const meanOn = onSum / maskN;
    const meanOff = (bSum - onSum) / (bN - maskN);
    const p = maskN / bN;
    const corr = bStd > 0 ? ((meanOn - meanOff) * Math.sqrt(p * (1 - p))) / bStd : 0;
    if (corr > bestMirror.corr) bestMirror = { corr, delta: meanOn - meanOff, s, maskN };
  }
  return {
    t,
    hairline: { bestY: best.y, bestMean: best.mean, halfWidth },
    greenPct: 100 * green / total,
    mirror: { corr: bestMirror.corr, delta: bestMirror.delta, s: bestMirror.s, maskN: bestMirror.maskN }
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
      const okY = h.bestY === 172;
      const okL = h.bestMean <= HAIRLINE_LUMA_MAX;
      const okW = h.halfWidth <= HAIRLINE_HALF_WIDTH_MAX;
      if (okY && okL && okW) {
        r1Details.push(ok(`${loc}: 最亮行 y=${h.bestY}，行均 luma=${f2(h.bestMean)}，半高宽=${h.halfWidth}px`));
      } else {
        r1Details.push(fail(
          loc,
          `最亮行 y=${h.bestY}，行均 luma=${f2(h.bestMean)}，半高宽=${h.halfWidth}px`,
          `y=172；luma≤${HAIRLINE_LUMA_MAX}；半高宽≤${HAIRLINE_HALF_WIDTH_MAX}px`,
          "发丝线门禁不通过（最亮行位置 / 亮度 / 线宽）"
        ));
      }
    }
    const ruleHairline = {
      name: "v16 发丝线（y=172 / luma≤45 / 宽≤1px）",
      ok: r1Details.every(d => d.ok),
      details: r1Details,
      passSummary: "9 帧指定帧最亮行均为 y=172、行均 luma≤45、半高宽≤1px",
      expected: "指定 9 帧逐帧：最亮行 y==172，行均 luma≤45，半高宽≤1px"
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

    // ---------- rule 3: body mirror in y>=210 ----------
    const r3Details = [];
    for (const m of film) {
      const loc = `surge-film.html t=${m.t.toFixed(2)}s`;
      const mi = m.mirror;
      const hit = mi.corr >= MIRROR_CORR_MIN && mi.delta >= MIRROR_DELTA_MIN && mi.maskN >= MIRROR_PIX_MIN;
      const actual = `corr=${mi.corr.toFixed(3)}，镜像区均值高出=${f2(mi.delta)} luma，镜像像素=${mi.maskN}（最佳压缩比 s=${mi.s}）`;
      if (!hit) r3Details.push(ok(`${loc}: 未检出镜像（${actual}）`));
      else r3Details.push(fail(loc, actual, `corr<${MIRROR_CORR_MIN} 或 均值差<${MIRROR_DELTA_MIN} 或 镜像像素<${MIRROR_PIX_MIN}`, "y≥210 出现正文镜像副本"));
    }
    const ruleMirror = {
      name: "v16 y≥210 无正文镜像",
      ok: r3Details.every(d => d.ok),
      details: r3Details,
      passSummary: "9 帧 y≥210 均未检出正文镜像",
      expected: "指定 9 帧逐帧：正文镜像掩膜相关性 <0.25 或亮度差 <1.0 luma 或掩膜 <200px"
    };

    // ---------- rule 4: secondary contrast ----------
    const r4Details = [];
    for (const z of contrasts) {
      const loc = `surge-info.html ${z.form} t=13.00s · ${z.name}（x${z.x0}–${z.x1}, y${z.y0}–${z.y1}）`;
      const actual = `p99=${f2(z.p99)} / p10=${f2(z.p10)} → CR=${f2(z.cr)}:1`;
      if (z.cr >= CONTRAST_MIN) r4Details.push(ok(`${loc}: ${actual}`));
      else r4Details.push(fail(loc, actual, `≥${CONTRAST_MIN}:1`, "次级文字对比度不足 10:1"));
    }
    const ruleContrast = {
      name: "v16 次级对比度逐区（p99/p10 ≥10:1）",
      ok: r4Details.every(d => d.ok),
      details: r4Details,
      passSummary: "8 个次级区 p99/p10 线性化对比度均 ≥10:1",
      expected: `8 区逐区：WCAG CR=(lin(p99)+0.05)/(lin(p10)+0.05) ≥${CONTRAST_MIN}`
    };

    return [ruleHairline, ruleGreen, ruleMirror, ruleContrast];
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
      mk("v16 发丝线（y=172 / luma≤45 / 宽≤1px）", "Chrome 可用且完成渲染"),
      mk("v16 绿像素占比（内容带 ≤5%）", "Chrome 可用且完成渲染"),
      mk("v16 y≥210 无正文镜像", "Chrome 可用且完成渲染"),
      mk("v16 次级对比度逐区（p99/p10 ≥10:1）", "Chrome 可用且完成渲染")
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
