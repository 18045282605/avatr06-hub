#!/usr/bin/env node
/* 单帧扩展度量：多阈值占用 / 连通域计数（信息元素个数）/ 分区亮度 / 让位窗与系统带。
 * 用法：node still.mjs <video|dir> <t|png> [t ...]  → 输出 JSON 到 stdout
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const W = 4032, H = 284;
const BAND_TOP = 48, BAND_BOT = 236, HZ = 172;
const TH = [24, 64, 128, 200];
const BAY = { x0: 0, y0: 60, x1: 300, y1: 200 };
const BAR = { x0: 40, y0: 218, x1: 404, y1: 236 };

const args = process.argv.slice(2);
const src = args[0];
const targets = args.slice(1);

function decodeVideo(t) {
  return new Promise((resolve, reject) => {
    const p = spawn('ffmpeg', ['-v', 'error', '-ss', String(t), '-i', src, '-frames:v', '1',
      '-vf', 'scale=in_color_matrix=bt709:in_range=tv:out_range=full,format=rgb24',
      '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { stdio: ['ignore', 'pipe', 'inherit'] });
    const chunks = [];
    p.stdout.on('data', c => chunks.push(c));
    p.on('close', c => c === 0 ? resolve(Buffer.concat(chunks)) : reject(new Error('ffmpeg ' + c)));
  });
}
function decodePng(f) {
  return new Promise((resolve, reject) => {
    const p = spawn('ffmpeg', ['-v', 'error', '-i', f, '-vf', 'scale=in_color_matrix=bt709:in_range=tv:out_range=full,format=rgb24',
      '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { stdio: ['ignore', 'pipe', 'inherit'] });
    const chunks = [];
    p.stdout.on('data', c => chunks.push(c));
    p.on('close', c => c === 0 ? resolve(Buffer.concat(chunks)) : reject(new Error('ffmpeg ' + c)));
  });
}

function rect(luma, r) {
  let s = 0, n = 0, mx = 0, ink = 0, hi = 0;
  for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) {
    const v = luma[y * W + x]; s += v; n++; if (v > mx) mx = v; if (v > 24) ink++; if (v > 64) hi++;
  }
  return { mean: +(s / n).toFixed(2), max: +mx.toFixed(2), ink, inkRatio: +(ink / n).toFixed(5), hi, hiRatio: +(hi / n).toFixed(5) };
}

/* 连通域：阈值掩膜 + 3×3 膨胀后 8 连通；返回个数与每个域的面积/外接框 */
function components(luma, th, minArea = 12) {
  const mask = new Uint8Array(W * H);
  for (let y = BAND_TOP; y <= BAND_BOT; y++) for (let x = 0; x < W; x++) if (luma[y * W + x] > th) mask[y * W + x] = 1;
  const dil = new Uint8Array(W * H);
  for (let y = BAND_TOP; y <= BAND_BOT; y++) for (let x = 0; x < W; x++) {
    if (!mask[y * W + x]) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const yy = y + dy, xx = x + dx;
      if (yy >= BAND_TOP && yy <= BAND_BOT && xx >= 0 && xx < W) dil[yy * W + xx] = 1;
    }
  }
  const seen = new Uint8Array(W * H);
  const comps = [];
  const stack = new Int32Array(W * H);
  for (let p = 0; p < W * H; p++) {
    if (!dil[p] || seen[p]) continue;
    let sp = 0; stack[sp++] = p; seen[p] = 1;
    let x0 = W, x1 = 0, y0 = H, y1 = 0, area = 0, inkArea = 0;
    while (sp) {
      const q = stack[--sp], x = q % W, y = (q / W) | 0;
      area++; if (mask[q]) inkArea++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const yy = y + dy, xx = x + dx;
        if (yy < BAND_TOP || yy > BAND_BOT || xx < 0 || xx >= W) continue;
        const n = yy * W + xx;
        if (dil[n] && !seen[n]) { seen[n] = 1; stack[sp++] = n; }
      }
    }
    if (inkArea >= minArea) comps.push({ x0, x1, y0, y1, w: x1 - x0 + 1, h: y1 - y0 + 1, inkArea });
  }
  comps.sort((a, b) => b.inkArea - a.inkArea);
  return comps;
}

function analyze(rgb) {
  const luma = new Float32Array(W * H);
  for (let p = 0, i = 0; p < W * H; p++, i += 3) luma[p] = 0.2126 * rgb[i] + 0.7152 * rgb[i + 1] + 0.0722 * rgb[i + 2];
  const out = { band: {}, zones: {} };
  const bandRect = { x0: 0, y0: BAND_TOP, x1: W - 1, y1: BAND_BOT };
  out.band = rect(luma, bandRect);
  /* 分区：左 0–1042 / 中 1042–3200 / 右 3200–4031；天空 / 地面 */
  out.zones = {
    left: rect(luma, { x0: 0, y0: BAND_TOP, x1: 1041, y1: BAND_BOT }),
    center: rect(luma, { x0: 1042, y0: BAND_TOP, x1: 3199, y1: BAND_BOT }),
    right: rect(luma, { x0: 3200, y0: BAND_TOP, x1: W - 1, y1: BAND_BOT }),
    sky: rect(luma, { x0: 0, y0: BAND_TOP, x1: W - 1, y1: HZ - 1 }),
    ground: rect(luma, { x0: 0, y0: HZ, x1: W - 1, y1: BAND_BOT }),
    horizon: rect(luma, { x0: 0, y0: HZ - 1, x1: W - 1, y1: HZ + 1 })
  };
  out.bay = rect(luma, BAY);
  out.bar = rect(luma, BAR);
  out.topBand = rect(luma, { x0: 0, y0: 0, x1: W - 1, y1: BAND_TOP - 1 });
  out.botBand = rect(luma, { x0: 0, y0: BAND_BOT + 1, x1: W - 1, y1: H - 1 });
  /* 多阈值面积占比（内容带） */
  out.ratios = {};
  const n = (BAND_BOT - BAND_TOP + 1) * W;
  for (const th of TH) {
    let c = 0;
    for (let y = BAND_TOP; y <= BAND_BOT; y++) for (let x = 0; x < W; x++) if (luma[y * W + x] > th) c++;
    out.ratios['gt' + th] = +(c / n).toFixed(5);
  }
  let dark = 0, black = 0;
  for (let y = BAND_TOP; y <= BAND_BOT; y++) for (let x = 0; x < W; x++) { const v = luma[y * W + x]; if (v <= 12) dark++; if (v <= 4) black++; }
  out.ratios.le12 = +(dark / n).toFixed(5);
  out.ratios.le4 = +(black / n).toFixed(5);
  /* 颜色：内容带均值与饱和度 */
  let r = 0, g = 0, b = 0, sat = 0, sn = 0, cnt = 0;
  for (let y = BAND_TOP; y <= BAND_BOT; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 3; r += rgb[i]; g += rgb[i + 1]; b += rgb[i + 2]; cnt++;
    const mx = Math.max(rgb[i], rgb[i + 1], rgb[i + 2]), mn = Math.min(rgb[i], rgb[i + 1], rgb[i + 2]);
    if (mx > 8) { sat += (mx - mn) / mx; sn++; }
  }
  out.color = { r: +(r / cnt).toFixed(2), g: +(g / cnt).toFixed(2), b: +(b / cnt).toFixed(2), warmth: +((r - b) / cnt).toFixed(2), sat: +(sat / Math.max(1, sn)).toFixed(4) };
  /* 连通域（信息元素个数） */
  out.elements = {};
  for (const th of [24, 64, 128]) {
    const comps = components(luma, th);
    out.elements['gt' + th] = { count: comps.length, totalInk: comps.reduce((a, c) => a + c.inkArea, 0), top: comps.slice(0, 12).map(c => `${c.x0}-${c.x1}×${c.y0}-${c.y1}(${c.inkArea})`) };
  }
  /* 横向留白节奏：按 96px 一格统计「整格无 >24 像素」的空格子数与最长连续空格 */
  const cell = 96, cells = Math.ceil(W / cell);
  const empty = [];
  for (let i = 0; i < cells; i++) {
    let any = false;
    for (let y = BAND_TOP; y <= BAND_BOT && !any; y++) for (let x = i * cell; x < Math.min(W, (i + 1) * cell); x++) if (luma[y * W + x] > 24) { any = true; break; }
    empty.push(!any);
  }
  let run = 0, best = 0, bestEnd = 0, emptyCount = 0;
  empty.forEach((e, i) => { if (e) { emptyCount++; run++; if (run > best) { best = run; bestEnd = i; } } else run = 0; });
  out.rhythm = { cell, cells, emptyCells: emptyCount, longestEmptyRun: best, longestEmptyRunEndX: (bestEnd + 1) * cell, map: empty.map(e => e ? '·' : '#').join('') };
  /* 纹理：内容带水平 / 垂直梯度能量 */
  let gx = 0, gy = 0, gn = 0;
  for (let y = BAND_TOP; y <= BAND_BOT; y++) for (let x = 1; x < W; x++) {
    const v = luma[y * W + x]; gx += Math.abs(v - luma[y * W + x - 1]);
    if (y > BAND_TOP) { gy += Math.abs(v - luma[(y - 1) * W + x]); gn++; }
  }
  out.texture = { gradX: +(gx / ((BAND_BOT - BAND_TOP + 1) * (W - 1))).toFixed(4), gradY: +(gy / gn).toFixed(4) };
  return out;
}

const results = {};
for (const t of targets) {
  const isPng = t.endsWith('.png');
  const buf = isPng ? await decodePng(t) : await decodeVideo(Number(t));
  if (buf.length < W * H * 3) { results[t] = { error: 'short buffer ' + buf.length }; continue; }
  results[t] = analyze(new Uint8Array(buf.buffer, buf.byteOffset, W * H * 3));
}
console.log(JSON.stringify({ src, results }, null, 1));
