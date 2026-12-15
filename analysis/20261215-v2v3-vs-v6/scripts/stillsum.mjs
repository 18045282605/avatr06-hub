#!/usr/bin/env node
import fs from 'node:fs';
const files = process.argv.slice(2);
for (const f of files) {
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  const name = j.src.split('/').pop().replace('.mp4', '').replace('.png', '');
  console.log(`\n### ${name}`);
  for (const [t, r] of Object.entries(j.results)) {
    if (r.error) { console.log(t, r.error); continue; }
    const label = t.split('/').pop();
    console.log(
      `${label.padEnd(26)} band mean ${String(r.band.mean).padStart(6)} max ${String(r.band.max).padStart(6)} | ` +
      `>24 ${(r.ratios.gt24 * 100).toFixed(1)}% >64 ${(r.ratios.gt64 * 100).toFixed(2)}% >128 ${(r.ratios.gt128 * 100).toFixed(2)}% >200 ${(r.ratios.gt200 * 100).toFixed(3)}% | ` +
      `≤12 ${(r.ratios.le12 * 100).toFixed(1)}% ≤4 ${(r.ratios.le4 * 100).toFixed(1)}% | ` +
      `sat ${r.color.sat} warm ${r.color.warmth} | gx ${r.texture.gradX} gy ${r.texture.gradY}`
    );
    console.log(
      `  zones L ${r.zones.left.mean}/hi${(r.zones.left.hiRatio * 100).toFixed(1)}%  C ${r.zones.center.mean}/hi${(r.zones.center.hiRatio * 100).toFixed(1)}%  R ${r.zones.right.mean}/hi${(r.zones.right.hiRatio * 100).toFixed(1)}%  ` +
      `sky ${r.zones.sky.mean} gnd ${r.zones.ground.mean} hz ${r.zones.horizon.mean} | ` +
      `BAY max ${r.bay.max} ink ${r.bay.ink} | BAR max ${r.bar.max} ink ${r.bar.ink} | top ${r.topBand.max} bot ${r.botBand.max}`
    );
    console.log(
      `  elements >24:${r.elements.gt24.count} >64:${r.elements.gt64.count} >128:${r.elements.gt128.count} | ` +
      `rhythm empty ${r.rhythm.emptyCells}/${r.rhythm.cells} longest ${r.rhythm.longestEmptyRun} (endX ${r.rhythm.longestEmptyRunEndX}) ${r.rhythm.map}`
    );
    console.log(`  top comps >64: ${r.elements.gt64.top.slice(0, 8).join('  ')}`);
  }
}
