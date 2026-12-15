#!/usr/bin/env node
import fs from 'node:fs';
const files = process.argv.slice(2);
const keys = ['mean', 'inkRatio', 'hiRatio', 'glareRatio', 'peakRatio', 'blackRatio', 'darkRatio', 'sat', 'warmth', 'gradX', 'gradY', 'skyMean', 'gndMean', 'horizonMean', 'colOcc', 'clusters', 'longestEmpty'];
const r3 = v => +v.toFixed(3);
for (const f of files) {
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  const fr = j.frames;
  const agg = {};
  for (const k of keys) {
    const arr = fr.map(x => x.band[k]);
    const sorted = [...arr].sort((a, b) => a - b);
    agg[k] = {
      mean: r3(arr.reduce((a, b) => a + b, 0) / arr.length),
      p50: r3(sorted[Math.floor(sorted.length * 0.5)]),
      p95: r3(sorted[Math.floor(sorted.length * 0.95)]),
      max: r3(sorted[sorted.length - 1])
    };
  }
  const bayMax = Math.max(...fr.map(x => x.bay.max)), bayInk = Math.max(...fr.map(x => x.bay.ink));
  const barMax = Math.max(...fr.map(x => x.bar.max)), barInk = Math.max(...fr.map(x => x.bar.ink));
  const topMax = Math.max(...fr.map(x => x.topBand.max)), botMax = Math.max(...fr.map(x => x.botBand.max));
  const frameMean = fr.map(x => x.frame.mean);
  console.log(`\n=== ${j.label} (${j.source.split('/').pop()}) frames=${fr.length} ===`);
  console.log('frame.mean luma: min', Math.min(...frameMean), 'max', Math.max(...frameMean), 'avg', r3(frameMean.reduce((a, b) => a + b, 0) / frameMean.length));
  for (const k of keys) console.log(`  ${k.padEnd(12)} mean ${String(agg[k].mean).padEnd(8)} p50 ${String(agg[k].p50).padEnd(8)} p95 ${String(agg[k].p95).padEnd(8)} max ${agg[k].max}`);
  console.log(`  BAY  max luma ${bayMax}  max ink px ${bayInk}`);
  console.log(`  BAR  max luma ${barMax}  max ink px ${barInk}`);
  console.log(`  系统带 top max ${topMax} / bottom max ${botMax}`);
}
