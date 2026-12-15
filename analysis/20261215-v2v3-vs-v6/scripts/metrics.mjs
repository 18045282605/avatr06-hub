#!/usr/bin/env node
/* 观感度量：把 4032×284 帧变成可对比的数值。
 * 口径：luma = Rec.709；ink = luma > 24（沿用 scripts/verify/shot-audit.mjs 默认值）；
 *      内容带 y48–236；BAY = (0,60)-(300,200)；BAR = (40,218)-(404,236)。
 * 用法：
 *   node metrics.mjs --video <mp4> --fps 10 --out <json> [--label v6]
 *   node metrics.mjs --png <png> --out <json> [--label x]
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const W = 4032, H = 284;
const BAND_TOP = 48, BAND_BOT = 236, HORIZON = 172;
const INK = 24, HI = 64, GLARE = 128, PEAK = 200;
const BAY = { x0: 0, y0: 60, x1: 300, y1: 200 };
const BAR = { x0: 40, y0: 218, x1: 404, y1: 236 };

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const flag = n => args.includes('--' + n);

function lumaOf(rgb) {
  const luma = new Float32Array(W * H);
  for (let p = 0, i = 0; p < W * H; p++, i += 3) luma[p] = 0.2126 * rgb[i] + 0.7152 * rgb[i + 1] + 0.0722 * rgb[i + 2];
  return luma;
}
function pct(hist, total, q) {
  let acc = 0;
  const target = total * q;
  for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc >= target) return i; }
  return 255;
}
function rectStats(luma, r) {
  let sum = 0, max = 0, ink = 0, hi = 0, n = 0;
  for (let y = r.y0; y <= r.y1; y++) {
    const row = y * W;
    for (let x = r.x0; x <= r.x1; x++) {
      const v = luma[row + x];
      sum += v; n++;
      if (v > max) max = v;
      if (v > INK) ink++;
      if (v > HI) hi++;
    }
  }
  return { mean: +(sum / n).toFixed(2), max: +max.toFixed(2), ink, inkRatio: +(ink / n).toFixed(5), hi, hiRatio: +(hi / n).toFixed(5) };
}

function analyze(rgb) {
  const luma = lumaOf(rgb);
  const hist = new Uint32Array(256);
  let sum = 0;
  for (let p = 0; p < W * H; p++) { const v = luma[p]; sum += v; hist[Math.min(255, Math.round(v))]++; }
  const total = W * H;

  /* 内容带统计 */
  const band = { x0: 0, y0: BAND_TOP, x1: W - 1, y1: BAND_BOT };
  let bSum = 0, bN = 0, bInk = 0, bHi = 0, bGlare = 0, bPeak = 0, bBlack = 0, bDark = 0;
  let rS = 0, gS = 0, bS = 0, satS = 0, satN = 0;
  const rowMean = new Float64Array(H);
  const colMax = new Float32Array(W);
  let gx = 0, gy = 0, gN = 0;
  for (let y = BAND_TOP; y <= BAND_BOT; y++) {
    let rs = 0;
    for (let x = 0; x < W; x++) {
      const p = y * W + x, v = luma[p], i = p * 3;
      bSum += v; bN++; rs += v;
      if (v > INK) bInk++;
      if (v > HI) bHi++;
      if (v > GLARE) bGlare++;
      if (v > PEAK) bPeak++;
      if (v <= 4) bBlack++;
      if (v <= 12) bDark++;
      rS += rgb[i]; gS += rgb[i + 1]; bS += rgb[i + 2];
      const mx = Math.max(rgb[i], rgb[i + 1], rgb[i + 2]), mn = Math.min(rgb[i], rgb[i + 1], rgb[i + 2]);
      if (mx > 8) { satS += (mx - mn) / mx; satN++; }
      if (v > colMax[x]) colMax[x] = v;
      if (x > 0) { gx += Math.abs(v - luma[p - 1]); gN++; }
      if (y > BAND_TOP) { gy += Math.abs(v - luma[p - W]); }
    }
    rowMean[y] = rs / W;
  }

  /* 横向占用：列最大 luma > INK 记为占用；间隔 < 40px 的并成一簇 */
  const clusters = [];
  let runStart = -1, lastOcc = -1, emptyRun = 0, longestEmpty = 0, occ = 0;
  for (let x = 0; x < W; x++) {
    const o = colMax[x] > INK;
    if (o) {
      occ++;
      if (runStart < 0) runStart = x;
      else if (x - lastOcc > 40) { clusters.push([runStart, lastOcc]); runStart = x; }
      lastOcc = x;
      emptyRun = 0;
    } else {
      emptyRun++;
      if (emptyRun > longestEmpty) longestEmpty = emptyRun;
    }
  }
  if (runStart >= 0) clusters.push([runStart, lastOcc]);
  const wideClusters = clusters.filter(c => c[1] - c[0] >= 12);

  /* 天空 / 地面 / 地平线 */
  let skyS = 0, skyN = 0, gndS = 0, gndN = 0;
  for (let y = BAND_TOP; y < HORIZON; y++) { skyS += rowMean[y]; skyN++; }
  for (let y = HORIZON; y <= BAND_BOT; y++) { gndS += rowMean[y]; gndN++; }
  const hz = (rowMean[HORIZON - 1] + rowMean[HORIZON] + rowMean[HORIZON + 1]) / 3;

  return {
    frame: {
      mean: +(sum / total).toFixed(2),
      p50: pct(hist, total, 0.5), p90: pct(hist, total, 0.9), p99: pct(hist, total, 0.99), max: pct(hist, total, 1) === 255 ? 255 : pct(hist, total, 0.99999)
    },
    band: {
      mean: +(bSum / bN).toFixed(2),
      inkRatio: +(bInk / bN).toFixed(5),
      hiRatio: +(bHi / bN).toFixed(5),
      glareRatio: +(bGlare / bN).toFixed(5),
      peakRatio: +(bPeak / bN).toFixed(6),
      blackRatio: +(bBlack / bN).toFixed(5),
      darkRatio: +(bDark / bN).toFixed(5),
      sat: +(satS / Math.max(1, satN)).toFixed(4),
      r: +(rS / bN).toFixed(2), g: +(gS / bN).toFixed(2), b: +(bS / bN).toFixed(2),
      warmth: +((rS - bS) / bN).toFixed(2),
      gradX: +(gx / gN).toFixed(4),
      gradY: +(gy / gN).toFixed(4),
      skyMean: +(skyS / skyN).toFixed(2),
      gndMean: +(gndS / gndN).toFixed(2),
      horizonMean: +hz.toFixed(2),
      colOcc: +(occ / W).toFixed(4),
      clusters: wideClusters.length,
      clusterList: wideClusters.map(c => [c[0], c[1]]),
      longestEmpty: longestEmpty
    },
    bay: rectStats(luma, BAY),
    bar: rectStats(luma, BAR),
    topBand: rectStats(luma, { x0: 0, y0: 0, x1: W - 1, y1: BAND_TOP - 1 }),
    botBand: rectStats(luma, { x0: 0, y0: BAND_BOT + 1, x1: W - 1, y1: H - 1 })
  };
}

function readStream(proc) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    proc.stdout.on('data', c => chunks.push(c));
    proc.on('error', reject);
    proc.on('close', code => code === 0 ? resolve(Buffer.concat(chunks)) : reject(new Error('ffmpeg exit ' + code)));
  });
}

async function main() {
  const out = opt('out', null);
  const label = opt('label', 'x');
  const results = [];
  if (opt('png')) {
    const proc = spawn('ffmpeg', ['-v', 'error', '-i', opt('png'), '-vf', 'scale=in_color_matrix=bt709:in_range=tv:out_range=full,format=rgb24', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { stdio: ['ignore', 'pipe', 'inherit'] });
    const buf = await readStream(proc);
    results.push({ t: null, file: opt('png'), ...analyze(new Uint8Array(buf.buffer, buf.byteOffset, W * H * 3)) });
  } else {
    const fps = Number(opt('fps', '10'));
    const vf = `fps=${fps},scale=in_color_matrix=bt709:in_range=tv:out_range=full,format=rgb24`;
    const proc = spawn('ffmpeg', ['-v', 'error', '-i', opt('video'), '-vf', vf, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { stdio: ['ignore', 'pipe', 'inherit'] });
    const frameBytes = W * H * 3;
    let carry = Buffer.alloc(0);
    let idx = 0;
    for await (const chunk of proc.stdout) {
      carry = carry.length ? Buffer.concat([carry, chunk]) : chunk;
      while (carry.length >= frameBytes) {
        const frame = carry.subarray(0, frameBytes);
        carry = carry.subarray(frameBytes);
        results.push({ t: +(idx / fps).toFixed(3), ...analyze(new Uint8Array(frame.buffer, frame.byteOffset, frameBytes)) });
        idx++;
      }
    }
  }
  const payload = { label, source: opt('video') || opt('png'), fps: Number(opt('fps', '10')), width: W, height: H, thresholds: { ink: INK, hi: HI, glare: GLARE, peak: PEAK }, frames: results };
  if (out) { fs.mkdirSync(new URL('.', 'file://' + out).pathname, { recursive: true }); fs.writeFileSync(out, JSON.stringify(payload)); }
  console.log(`${label}: ${results.length} frames`);
}
main().catch(e => { console.error('FAILED', e.message); process.exit(1); });
