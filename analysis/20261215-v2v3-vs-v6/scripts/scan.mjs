#!/usr/bin/env node
/* 全帧扫描：BAY / BAR / 上下系统带的 ink 与最大 luma，并定位最亮像素坐标。
 * 用法：node scan.mjs <video> [fps]
 */
import { spawn } from 'node:child_process';
const W = 4032, H = 284;
const INK = 24;
const src = process.argv[2];
const fps = Number(process.argv[3] || 60);
const R = {
  BAY: { x0: 0, y0: 60, x1: 300, y1: 200 },
  BAR: { x0: 40, y0: 218, x1: 404, y1: 236 },
  TOP: { x0: 0, y0: 0, x1: W - 1, y1: 47 },
  BOT: { x0: 0, y0: 237, x1: W - 1, y1: H - 1 }
};
const acc = {};
for (const k of Object.keys(R)) acc[k] = { framesWithInk: 0, maxInk: 0, maxLuma: 0, at: null, inkAt: null, first: null, last: null, samples: [] };
const p = spawn('ffmpeg', ['-v', 'error', '-i', src, '-vf', `${process.argv[4] ? process.argv[4] + ',' : ''}fps=${fps},scale=in_color_matrix=bt709:in_range=tv:out_range=full,format=rgb24`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { stdio: ['ignore', 'pipe', 'inherit'] });
const fb = W * H * 3;
let carry = Buffer.alloc(0), idx = 0;
for await (const chunk of p.stdout) {
  carry = carry.length ? Buffer.concat([carry, chunk]) : chunk;
  while (carry.length >= fb) {
    const f = carry.subarray(0, fb); carry = carry.subarray(fb);
    const t = idx / fps;
    for (const [k, r] of Object.entries(R)) {
      let ink = 0, mx = 0, mxAt = null;
      for (let y = r.y0; y <= r.y1; y++) {
        const row = y * W;
        for (let x = r.x0; x <= r.x1; x++) {
          const i = (row + x) * 3;
          const l = 0.2126 * f[i] + 0.7152 * f[i + 1] + 0.0722 * f[i + 2];
          if (l > mx) { mx = l; mxAt = [x, y]; }
          if (l > INK) ink++;
        }
      }
      const a = acc[k];
      if (ink > 0) { a.framesWithInk++; if (a.first === null) a.first = +t.toFixed(3); a.last = +t.toFixed(3); if (a.samples.length < 12) a.samples.push({ t: +t.toFixed(3), ink, max: +mx.toFixed(2), at: mxAt }); }
      if (ink > a.maxInk) { a.maxInk = ink; a.inkAt = { t: +t.toFixed(3), ink, max: +mx.toFixed(2), at: mxAt }; }
      if (mx > a.maxLuma) { a.maxLuma = +mx.toFixed(2); a.at = { t: +t.toFixed(3), at: mxAt }; }
    }
    idx++;
  }
}
console.log(JSON.stringify({ src, fps, frames: idx, inkThreshold: INK, regions: acc }, null, 1));
