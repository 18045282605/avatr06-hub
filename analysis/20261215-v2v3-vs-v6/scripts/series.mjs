#!/usr/bin/env node
import fs from 'node:fs';
const [file, stepArg] = process.argv.slice(2);
const j = JSON.parse(fs.readFileSync(file, 'utf8'));
const step = Number(stepArg || 5);
console.log(`# ${j.label} ${j.source.split('/').pop()}  每 ${step} 帧（fps=${j.fps}）`);
console.log('t     fmean  bmean  ink%   hi%   glare% peak%  black% dark%  sat    warm   gx     gy    sky   gnd   hz    occ%  clus longestEmpty');
j.frames.forEach((f, i) => {
  if (i % step) return;
  const b = f.band;
  console.log([
    f.t.toFixed(1).padStart(5), String(f.frame.mean).padStart(6), String(b.mean).padStart(6),
    (b.inkRatio * 100).toFixed(1).padStart(5), (b.hiRatio * 100).toFixed(2).padStart(5),
    (b.glareRatio * 100).toFixed(2).padStart(5), (b.peakRatio * 100).toFixed(3).padStart(6),
    (b.blackRatio * 100).toFixed(1).padStart(6), (b.darkRatio * 100).toFixed(1).padStart(5),
    b.sat.toFixed(3).padStart(6), b.warmth.toFixed(1).padStart(6),
    b.gradX.toFixed(2).padStart(6), b.gradY.toFixed(2).padStart(6),
    b.skyMean.toFixed(1).padStart(5), b.gndMean.toFixed(1).padStart(5), b.horizonMean.toFixed(1).padStart(5),
    (b.colOcc * 100).toFixed(1).padStart(5), String(b.clusters).padStart(4), String(b.longestEmpty).padStart(6)
  ].join(' '));
});
