#!/usr/bin/env node
/* 由 /tmp/p3-metrics/<id>.json 计算逐帧指标，写 CSV + summary.json + summary.md */
import fs from 'node:fs';
import path from 'node:path';

const MROOT = process.argv[2] || '/tmp/p3-metrics';
const OUT = process.argv[3] || '/tmp/p3-out';
fs.mkdirSync(path.join(OUT, 'csv'), { recursive: true });

const LAYERS = ['time', 'avatar', 'greeting', 'mode', 'nav', 'map', 'ring', 'lyricsMain', 'lyricsNext', 'music', 'cabin', 'rLetter', 'rPrompt', 'island'];
const FPS = 60, FRAME_MS = 1000 / FPS;
const ANCHOR_LAYERS = ['time', 'nav', 'ring', 'mode', 'lyricsMain', 'rLetter', 'rPrompt'];

const HERO = {
  T0_T1: { out: ['time'], in: ['nav'] },
  T1_T0: { out: ['nav'], in: ['time'] },
  T2_T0: { out: ['lyricsMain'], in: ['time'] },
  T0_T2: { out: ['time'], in: ['lyricsMain'] },
  T0_R: { out: ['time'], in: ['rLetter'] },
  R_T0: { out: ['rLetter'], in: ['time'] },
  T1_T2: { out: ['nav'], in: ['lyricsMain'] },
  T2_T1: { out: ['lyricsMain'], in: ['nav'] },
  T2_R: { out: ['lyricsMain'], in: ['rLetter'] },
};
// 广义离场 × 入场（元素在终点相对起点更小/为 0 vs 更大/从 0 起）
const BROAD = {
  T0_T1: { out: ['avatar', 'greeting'], in: ['nav', 'map', 'ring'] },
  T1_T0: { out: ['nav', 'map', 'ring'], in: ['avatar', 'greeting'] },
  T2_T0: { out: ['lyricsMain', 'lyricsNext', 'music', 'island', 'nav', 'ring'], in: ['time', 'avatar', 'greeting'] },
  T0_T2: { out: ['avatar', 'greeting'], in: ['lyricsMain', 'lyricsNext', 'music', 'nav', 'ring', 'island'] },
  T0_R: { out: ['avatar', 'greeting'], in: ['rLetter', 'rPrompt'] },
  R_T0: { out: ['rLetter', 'rPrompt'], in: ['avatar', 'greeting'] },
  T1_T2: { out: ['time', 'map', 'cabin'], in: ['lyricsMain', 'lyricsNext', 'music', 'island'] },
  T2_T1: { out: ['lyricsMain', 'lyricsNext', 'music', 'island'], in: ['time', 'map', 'cabin'] },
  T2_R: { out: ['island', 'lyricsNext'], in: ['rLetter', 'rPrompt'] },
};

function maxAlpha(rows, k, names) {
  let m = 0;
  for (const n of names) m = Math.max(m, rows[k].layers[n]?.alpha || 0);
  return m;
}
// 分段线性插值求 alpha(t) >= th 的时间区间
function intervalsAbove(rows, names, th) {
  const pts = rows.map(r => ({ t: r.tMs, a: maxAlpha([r], 0, names) }));
  const ivs = [];
  let start = null;
  for (let i = 0; i < pts.length; i++) {
    if (pts[i].a >= th) { if (start === null) start = pts[i].t; }
    if (i < pts.length - 1) {
      const a0 = pts[i].a, a1 = pts[i + 1].a, t0 = pts[i].t, t1 = pts[i + 1].t;
      if ((a0 < th && a1 >= th) || (a0 >= th && a1 < th)) {
        if (a1 !== a0) {
          const tc = t0 + (th - a0) / (a1 - a0) * (t1 - t0);
          if (a0 < th && a1 >= th) start = tc;
          else { ivs.push([start, tc]); start = null; }
        }
      }
    }
  }
  if (start !== null) ivs.push([start, pts[pts.length - 1].t]);
  return ivs;
}
function intersectLen(a, b) {
  let len = 0;
  for (const [a0, a1] of a) for (const [b0, b1] of b) {
    const lo = Math.max(a0, b0), hi = Math.min(a1, b1);
    if (hi > lo) len += hi - lo;
  }
  return len;
}
function overlapMs(rows, set, th) {
  const A = intervalsAbove(rows, set.out, th);
  const B = intervalsAbove(rows, set.in, th);
  return intersectLen(A, B);
}
function median(a) { const s = a.filter(x => x != null).slice().sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; }

const files = fs.readdirSync(MROOT).filter(f => f.endsWith('.json')).sort();
const allRows = [];
const summaries = [];

for (const f of files) {
  const data = JSON.parse(fs.readFileSync(path.join(MROOT, f), 'utf8'));
  const { id, dur, label } = data;
  const rows = data.rows;
  const n = rows.length;

  const dispAnchor = new Array(n).fill(0);
  const mainLayer = new Array(n).fill('');
  const dispCentroid = new Array(n).fill(0);
  const dispRight = new Array(n).fill(0);
  const dAlphaMax = new Array(n).fill(0);
  const dAlphaLayer = new Array(n).fill('');
  const maxZ = new Array(n).fill(0);
  const centroidLayer = new Array(n).fill('');

  rows.forEach((r, k) => {
    const L = r.layers;
    let vis = 0;
    for (const name of LAYERS) vis = Math.max(vis, L[name].alpha || 0);
    maxZ[k] = vis;
    if (k === 0) return;
    const P = rows[k - 1];
    // anchors
    for (const name of ANCHOR_LAYERS) {
      const a = r.anchors[name], b = P.anchors[name];
      if (!a || !b) continue;
      const visL = (L[name]?.alpha || 0) > 0.01 || (P.layers[name]?.alpha || 0) > 0.01;
      if (!visL) continue;
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (d > dispAnchor[k]) { dispAnchor[k] = d; mainLayer[k] = name; }
    }
    // pixel centroid + bbox right edge（仅主体/位移层：排除音乐翼/座舱翼等分件错峰入场的簇内重心偏移，及模式标英文后缀淡出的 bbox 跳变）
    for (const name of ['time', 'nav', 'ring', 'lyricsMain', 'rLetter', 'rPrompt']) {
      const a = L[name], b = P.layers[name];
      if (a.cx != null && b.cx != null) {
        const d = Math.hypot(a.cx - b.cx, a.cy - b.cy);
        if (d > dispCentroid[k]) { dispCentroid[k] = d; centroidLayer[k] = name; }
      }
      if (a.x1 != null && b.x1 != null) {
        const d = Math.abs(a.x1 - b.x1);
        if (d > dispRight[k]) dispRight[k] = d;
      }
    }
    // delta alpha
    for (const name of LAYERS) {
      const d = Math.abs((L[name].alpha || 0) - (P.layers[name].alpha || 0));
      if (d > dAlphaMax[k]) { dAlphaMax[k] = d; dAlphaLayer[k] = name; }
    }
  });

  // speed normalized to 60fps grid
  const speeds = [];
  for (let k = 1; k < n; k++) {
    const dt = rows[k].tMs - rows[k - 1].tMs;
    speeds.push(dt > 0 ? dispAnchor[k] * FRAME_MS / dt : 0);
  }
  const meanSpeed = speeds.reduce((a, b) => a + b, 0) / Math.max(1, speeds.length);

  const layerPeakDisp = {}, layerPeakDA = {}, layerPeakRight = {};
  for (const name of ANCHOR_LAYERS) {
    let md = 0, mda = 0, mr = 0;
    for (let k = 1; k < n; k++) {
      const a = rows[k], b = rows[k - 1];
      if (a.anchors[name] && b.anchors[name]) {
        const vis = (a.layers[name]?.alpha || 0) > 0.01 || (b.layers[name]?.alpha || 0) > 0.01;
        if (vis) md = Math.max(md, Math.hypot(a.anchors[name][0] - b.anchors[name][0], a.anchors[name][1] - b.anchors[name][1]));
      }
      mda = Math.max(mda, Math.abs((a.layers[name]?.alpha || 0) - (b.layers[name]?.alpha || 0)));
      if (a.layers[name]?.x1 != null && b.layers[name]?.x1 != null) mr = Math.max(mr, Math.abs(a.layers[name].x1 - b.layers[name].x1));
    }
    layerPeakDisp[name] = +md.toFixed(3);
    layerPeakDA[name] = +mda.toFixed(4);
    layerPeakRight[name] = +mr.toFixed(1);
  }

  const csvLines = [];
  const header = ['帧号', '时间_ms', '位移_锚点px', '主体层', '位移_墨迹质心px', '质心层', '位移_墨迹右缘px', '峰值比', 'dAlpha_max', 'dAlpha层',
    ...LAYERS.map(x => 'alpha_' + x), '帧间MAD', 'changed_frac', 'maxZ_alpha', '是否超线', '超线项'];
  csvLines.push(header.join(','));
  let peakDisp = 0, peakDispFrame = 0, peakAnchorLayer = '';
  let peakCentroid = 0, peakCentroidFrame = 0, peakCentroidLayer = '';
  let peakRight = 0, peakRightFrame = 0, peakRightLayer = '';
  let peakDA = 0, peakDAFrame = 0, peakDALayer = '';
  let overCount = 0;
  const overFrames = [];
  let minZ = 1, minZFrame = 0;
  let peakRatio = 0, peakRatioFrame = 0;

  rows.forEach((r, k) => {
    const dt = k === 0 ? 0 : rows[k].tMs - rows[k - 1].tMs;
    const speed = k === 0 || dt <= 0 ? 0 : dispAnchor[k] * FRAME_MS / dt;
    const ratio = meanSpeed > 0 ? speed / meanSpeed : 0;
    if (dispAnchor[k] > peakDisp) { peakDisp = dispAnchor[k]; peakDispFrame = k; peakAnchorLayer = mainLayer[k]; }
    if (dispCentroid[k] > peakCentroid) { peakCentroid = dispCentroid[k]; peakCentroidFrame = k; peakCentroidLayer = centroidLayer[k]; }
    if (dispRight[k] > peakRight) { peakRight = dispRight[k]; peakRightFrame = k; }
    if (dAlphaMax[k] > peakDA) { peakDA = dAlphaMax[k]; peakDAFrame = k; peakDALayer = dAlphaLayer[k]; }
    if (ratio > peakRatio) { peakRatio = ratio; peakRatioFrame = k; }
    if (maxZ[k] < minZ) { minZ = maxZ[k]; minZFrame = k; }
    const reasons = [];
    if (dispAnchor[k] > 40) reasons.push('位移>40');
    if (dispCentroid[k] > 40) reasons.push('质心位移>40');
    if (dAlphaMax[k] > 0.12) reasons.push('dAlpha>0.12');
    if (maxZ[k] < 0.5) reasons.push('z2-z6全<0.5');
    const over = reasons.length > 0;
    if (over) { overCount++; overFrames.push({ k, tMs: r.tMs, reasons }); }
    const vals = [
      k, r.tMs.toFixed(2), dispAnchor[k].toFixed(3), mainLayer[k], dispCentroid[k].toFixed(3), centroidLayer[k], dispRight[k].toFixed(3),
      ratio.toFixed(3), dAlphaMax[k].toFixed(4), dAlphaLayer[k],
      ...LAYERS.map(x => (r.layers[x].alpha || 0).toFixed(4)),
      r.diff.mad == null ? '' : r.diff.mad, r.diff.changed == null ? '' : r.diff.changed,
      maxZ[k].toFixed(4), over ? '是' : '否', reasons.join('|')
    ];
    csvLines.push(vals.join(','));
    allRows.push([id, ...vals]);
  });
  fs.writeFileSync(path.join(OUT, 'csv', `${id}.csv`), csvLines.join('\n') + '\n');

  // overlaps
  const hero = HERO[id] || { out: [], in: [] };
  const broad = BROAD[id] || { out: [], in: [] };
  const ovHero01 = overlapMs(rows, hero, 0.01);
  const ovHero10 = overlapMs(rows, hero, 0.10);
  const ovBroad01 = overlapMs(rows, broad, 0.01);
  const ovBroad10 = overlapMs(rows, broad, 0.10);
  const heroUnion = [...new Set([...hero.out, ...hero.in])];
  const aboveLen = (names, th) => intervalsAbove(rows, names, th).reduce((s, [a, b]) => s + (b - a), 0);
  const heroGap10 = Math.max(0, dur - aboveLen(heroUnion, 0.10));
  const heroGap50 = Math.max(0, dur - aboveLen(heroUnion, 0.50));
  const heroGap01 = Math.max(0, dur - aboveLen(heroUnion, 0.01));
  const mads = rows.slice(1).map(r => r.diff.mad).filter(x => x != null);
  const madMed = median(mads);
  let madMax = 0, madMaxFrame = 0;
  rows.forEach((r, k) => { if (r.diff.mad != null && r.diff.mad > madMax) { madMax = r.diff.mad; madMaxFrame = k; } });
  const madSpk = rows.map((r, k) => ({ k, mad: r.diff.mad })).filter(o => o.mad != null && o.mad > Math.max(3 * (madMed || 0), 1.5));
  const maxChanged = Math.max(...rows.slice(1).map(r => r.diff.changed || 0));
  const passDisp = peakDisp <= 40 + 1e-9;
  const passDA = peakDA <= 0.12 + 1e-9;
  const passOv = ovHero10 >= 60 - 1e-6;
  const hardCut = (!passDisp) || minZ < 0.5 || (!passOv);
  const summary = {
    id, label, dur, frames: n,
    peakDisp: +peakDisp.toFixed(3), peakDispFrame, peakDispTMs: rows[peakDispFrame]?.tMs, peakAnchorLayer,
    peakCentroid: +peakCentroid.toFixed(3), peakCentroidFrame, peakCentroidLayer,
    peakRight: +peakRight.toFixed(3), peakRightFrame,
    peakDA: +peakDA.toFixed(4), peakDAFrame, peakDATMs: rows[peakDAFrame]?.tMs, peakDALayer,
    peakRatio: +peakRatio.toFixed(3), peakRatioFrame,
    minZ: +minZ.toFixed(4), minZFrame,
    overCount, overFrames,
    overlapHero01: +ovHero01.toFixed(1), overlapHero10: +ovHero10.toFixed(1),
    overlapBroad01: +ovBroad01.toFixed(1), overlapBroad10: +ovBroad10.toFixed(1),
    heroGap01: +heroGap01.toFixed(1), heroGap10: +heroGap10.toFixed(1), heroGap50: +heroGap50.toFixed(1),
    madMed: madMed == null ? null : +madMed.toFixed(4), madMax: +madMax.toFixed(4), madMaxFrame,
    madSpikes: madSpk.length, maxChanged: +maxChanged.toFixed(4),
    passDisp, passDA, passOv,
    hardCutPos: !passDisp, hardCutBlank: minZ < 0.5 || !passOv, hardCut,
    layerPeakDisp, layerPeakDA, layerPeakRight,
  };
  summaries.push(summary);
  console.log(id.padEnd(6), `dur=${dur}`, `peakAnchor=${summary.peakDisp}(${peakAnchorLayer}@f${peakDispFrame})`,
    `peakCentroid=${summary.peakCentroid}(${peakCentroidLayer}@f${peakCentroidFrame})`, `peakRight=${summary.peakRight}@f${peakRightFrame}`,
    `peakDA=${summary.peakDA}(${peakDALayer}@f${peakDAFrame})`, `ratio=${summary.peakRatio}`,
    `ovHero(0.1)=${summary.overlapHero10}ms(0.01=${summary.overlapHero01})`, `ovBroad(0.1)=${summary.overlapBroad10}ms`,
    `minZ=${summary.minZ}`, `madMax=${summary.madMax}@f${madMaxFrame}`, `over=${overCount}f`, `hardCut=${hardCut}`);
}

// combined CSV
const combHeader = ['transition', ...fs.readFileSync(path.join(OUT, 'csv', `${summaries[0].id}.csv`), 'utf8').split('\n')[0].split(',')];
fs.writeFileSync(path.join(OUT, 'csv', 'all_frames.csv'), [combHeader.join(','), ...allRows.map(r => r.join(','))].join('\n') + '\n');
fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(summaries, null, 2));
console.log('\nWROTE', OUT);
