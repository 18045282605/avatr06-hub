/* 上半场景：天空 / 城市焦外 / 路灯 / 光廊（全部画进 bg 画布） */
const PAL = { amber: [255, 180, 90], warm: [255, 214, 168], cool: [207, 228, 255], red: [255, 90, 74] };
const P_FAR = 0.18, P_MID = 0.45, P_NEAR = 0.8, P_COR = 1.15;
const CEIL_H = 40, COR_SOFT = 220;
/* 光廊是一条连续的世界带：雨夜街道 → 城市高架的光廊 → 破晓。镜头只前进，不切。 */
const COR = { x0: W + camAt(3.5) * P_COR, x1: W + camAt(9.0) * P_COR };

/* 焦外光斑：边缘略亮的光学圆盘；soft=true 为无边缘的柔光 */
const bokehCache = new Map();
function bokehSprite(col, r, soft) {
  const rr = Math.max(1, Math.round(r * 2) / 2);
  const key = col.join(',') + '|' + rr + '|' + (soft ? 1 : 0);
  if (bokehCache.has(key)) return bokehCache.get(key);
  const R0 = rr * 1.25, size = Math.ceil(R0 * 2) + 2;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d'), c0 = size / 2;
  const g = x.createRadialGradient(c0, c0, 0, c0, c0, R0);
  if (soft) {
    g.addColorStop(0, rgba(col, 1));
    g.addColorStop(0.35, rgba(col, 0.5));
    g.addColorStop(0.7, rgba(col, 0.14));
    g.addColorStop(1, rgba(col, 0));
  } else {
    g.addColorStop(0, rgba(col, 0.8));
    g.addColorStop(0.64, rgba(col, 0.86));
    g.addColorStop(0.8, rgba(col, 1));
    g.addColorStop(0.89, rgba(col, 0.36));
    g.addColorStop(1, rgba(col, 0));
  }
  x.fillStyle = g;
  x.beginPath();
  x.arc(c0, c0, R0, 0, Math.PI * 2);
  x.fill();
  bokehCache.set(key, c);
  return c;
}

/* 光斑被速度拉长：真实运动模糊是胶囊——圆盘沿运动方向扫出，上下保留光斑的软边与亮环 */
let lampCv = null;
function drawLamp(g, col, sx, sy, r, st, alpha) {
  if (alpha <= 0.004) return;
  if (st < r * 0.6) {
    const R = r * 1.25;
    g.globalAlpha = clamp(alpha);
    g.drawImage(bokehSprite(col, r, false), sx - R, sy - R, R * 2, R * 2);
    return;
  }
  const pad = 2, w = Math.ceil(r * 2 + st + pad * 2), h = Math.ceil(r * 2.5 + pad * 2);
  if (!lampCv) { lampCv = document.createElement('canvas'); lampCv.width = 1024; lampCv.height = 96; }
  const c = lampCv.getContext('2d');
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, w, h);
  const cy = h / 2, x0 = pad, x1 = pad + r * 2 + st, y0 = cy - r * 1.25, y1 = cy + r * 1.25;
  const vg = c.createLinearGradient(0, y0, 0, y1);
  for (const [p, a] of [[0, 0], [0.05, 0.22], [0.1, 0.9], [0.16, 0.84], [0.3, 0.76], [0.5, 0.72], [0.7, 0.76], [0.84, 0.84], [0.9, 0.9], [0.95, 0.22], [1, 0]]) vg.addColorStop(p, rgba(col, a));
  c.fillStyle = vg;
  c.beginPath();
  c.roundRect(x0, y0, x1 - x0, y1 - y0, r * 1.25);
  c.fill();
  c.globalCompositeOperation = 'destination-out';
  const ew = r * 0.45 + pad;
  for (const dir of [-1, 1]) {
    const ex = dir < 0 ? x0 : x1, ei = ex - dir * ew;
    const eg = c.createLinearGradient(ex, 0, ei, 0);
    eg.addColorStop(0, 'rgba(0,0,0,0.9)');
    eg.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = eg;
    c.fillRect(Math.min(ex, ei), 0, ew, h);
  }
  c.globalCompositeOperation = 'source-over';
  g.globalAlpha = clamp(alpha);
  g.drawImage(lampCv, 0, 0, w, h, sx - w / 2, sy - h / 2, w, h);
}

/* ---------- 灯光布局（固定种子；给慢速段的文字让出中心） ---------- */
const excl = (x, p, t0, t1, half) => x > CX - half + camAt(t0) * p && x < CX + half + camAt(t1) * p;
const farLights = [], midLamps = [], nearLamps = [];
(function () {
  const r = rng(20261214);
  let x = -40;
  while (x < 6500) {
    x += r() < 0.3 ? 8 + r() * 22 : 16 + r() * 70;
    const c = r();
    farLights.push({
      x, h: 10 + 132 * Math.pow(r(), 1.9), r: 2.2 + r() * 5.2, a: 0.3 + r() * 0.5,
      col: c < 0.55 ? PAL.amber : c < 0.8 ? PAL.warm : c < 0.95 ? PAL.cool : PAL.red
    });
  }
  x = 120;
  while (x < 9600) {
    if (!excl(x, P_MID, TL.aIn, TL.aOut + 0.4, 430)) {
      midLamps.push({ x, h: 80 + r() * 26, r: 13 + r() * 8, a: 0.86 + r() * 0.14, col: r() < 0.7 ? PAL.amber : PAL.warm });
    }
    x += 360 + r() * 130;
  }
  x = 380;
  while (x < 3400) {
    if (!excl(x, P_NEAR, TL.aIn, TL.aOut + 0.4, 640)) {
      nearLamps.push({ x, h: 62 + r() * 60, r: 30 + r() * 20, a: 0.2 + r() * 0.12, col: r() < 0.6 ? PAL.amber : PAL.warm });
    }
    x += 780 + r() * 620;
  }
})();

const skyline = [];
(function () {
  const r = rng(77);
  let x = -60;
  while (x < 6700) {
    const w = 9 + r() * 30, h = r() < 0.08 ? 18 + r() * 8 : 4 + Math.pow(r(), 1.8) * 14;
    const win = [];
    if (r() < 0.55) for (let i = 0, n = 1 + Math.floor(r() * 3); i < n; i++) win.push({ u: 0.15 + r() * 0.7, v: 0.2 + r() * 0.6 });
    skyline.push({ x, w, h, win });
    x += w + (r() < 0.3 ? 2 + r() * 10 : 0);
  }
})();

const clouds = [
  { x: -260, y: 142, rx: 620, ry: 12 }, { x: 640, y: 126, rx: 520, ry: 13 }, { x: 1480, y: 102, rx: 380, ry: 9 },
  { x: 2330, y: 138, rx: 640, ry: 15 }, { x: 3320, y: 110, rx: 460, ry: 11 }, { x: 4060, y: 148, rx: 700, ry: 14 }
];

/* 光廊：顶棚灯带与灯杆同位交替（p=1.15） */
const strips = [], masts = [];
(function () {
  for (let x = COR.x0 + 260, i = 0; x < COR.x1 - 260; x += 820, i++) {
    strips.push({ x });
    masts.push({ x: x + 410 });
  }
})();

/* 光被地平线上的脉冲唤醒：离中心越远醒得越晚，越高越晚 */
function wakeMul(t, sx, h) {
  const tw = TL.impact + Math.abs(sx - CX) / TL.pulseSpeed + h / 900;
  const s = clamp((t - tw) / 0.55);
  if (s <= 0) return 0.03;
  return 0.03 + 0.97 * (1 - Math.pow(1 - s, 3)) * (1 + 0.28 * Math.sin(s * Math.PI));
}

function softFill(g, x0, x1, soft, y, h, col, a = 1) {
  const len = x1 - x0;
  if (len <= 0 || x1 < 0 || x0 > W) return;
  const s = Math.min(0.5, soft / len);
  const lg = g.createLinearGradient(x0, 0, x1, 0);
  lg.addColorStop(0, rgba(col, 0));
  lg.addColorStop(s, rgba(col, a));
  lg.addColorStop(1 - s, rgba(col, a));
  lg.addColorStop(1, rgba(col, 0));
  g.fillStyle = lg;
  g.fillRect(x0, y, len, h);
}

/* ---------- 天空 ---------- */
function drawSky(g, t, S) {
  const d = S.dawn;
  const stops = [
    [0, [3, 5, 10], [14, 22, 48]], [0.42, [6, 11, 22], [31, 44, 88]], [0.74, [10, 17, 32], [98, 74, 120]],
    [0.9, [16, 24, 42], [233, 143, 114]], [1, [20, 28, 48], [255, 197, 144]]
  ];
  const gr = g.createLinearGradient(0, 0, 0, HZ);
  for (const [p, n, w] of stops) gr.addColorStop(p, rgba(mix(n, w, d)));
  g.fillStyle = gr;
  g.fillRect(0, 0, W, HZ);
  if (d < 1) {
    const hz = g.createLinearGradient(0, HZ - 76, 0, HZ);
    hz.addColorStop(0, 'rgba(255,170,90,0)');
    hz.addColorStop(1, `rgba(255,170,90,${(0.09 * (1 - d)).toFixed(4)})`);
    g.fillStyle = hz;
    g.fillRect(0, HZ - 76, W, 76);
  }
  if (d > 0) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.translate(SUNX, HZ);
    g.scale(1, 0.5);
    const sg = g.createRadialGradient(0, 0, 0, 0, 0, 780);
    sg.addColorStop(0, `rgba(255,214,160,${(0.95 * d).toFixed(4)})`);
    sg.addColorStop(0.12, `rgba(255,176,120,${(0.6 * d).toFixed(4)})`);
    sg.addColorStop(0.45, `rgba(240,120,100,${(0.2 * d).toFixed(4)})`);
    sg.addColorStop(1, 'rgba(240,120,100,0)');
    g.fillStyle = sg;
    g.beginPath();
    g.arc(0, 0, 780, 0, Math.PI * 2);
    g.fill();
    g.restore();
    const disc = g.createRadialGradient(SUNX, HZ + 4, 0, SUNX, HZ + 4, 30);
    disc.addColorStop(0, `rgba(255,244,222,${(0.98 * d).toFixed(4)})`);
    disc.addColorStop(0.62, `rgba(255,226,186,${(0.9 * d).toFixed(4)})`);
    disc.addColorStop(1, 'rgba(255,200,150,0)');
    g.fillStyle = disc;
    g.beginPath();
    g.arc(SUNX, HZ + 4, 30, 0, Math.PI * 2);
    g.fill();
  }
}

function drawClouds(g, t, S) {
  const d = S.dawn;
  if (d <= 0) return;
  for (const c of clouds) {
    const x = c.x - S.cam * 0.05;
    if (x + c.rx < 0 || x - c.rx > W) continue;
    g.save();
    g.translate(x, c.y);
    g.scale(1, c.ry / c.rx);
    const cg = g.createRadialGradient(0, c.rx * 0.42, 0, 0, 0, c.rx);
    cg.addColorStop(0, `rgba(255,190,144,${(0.5 * d).toFixed(4)})`);
    cg.addColorStop(0.5, `rgba(214,124,124,${(0.24 * d).toFixed(4)})`);
    cg.addColorStop(1, 'rgba(120,90,130,0)');
    g.fillStyle = cg;
    g.beginPath();
    g.arc(0, 0, c.rx, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
}

function drawSkyline(g, t, S) {
  const d = S.dawn, off = S.cam * P_FAR;
  g.fillStyle = rgba(mix([4, 6, 11], [70, 60, 92], d));
  for (const b of skyline) {
    const x = b.x - off;
    if (x + b.w < 0 || x > W) continue;
    g.fillRect(x, HZ - b.h, b.w + 0.5, b.h);
  }
  if (d > 0) {
    /* 晨雾：楼脚化进雾里，天际线不再是一排硬色块 */
    const mz = g.createLinearGradient(0, HZ - 28, 0, HZ);
    mz.addColorStop(0, 'rgba(255,196,152,0)');
    mz.addColorStop(1, `rgba(255,196,152,${(0.56 * d).toFixed(4)})`);
    g.fillStyle = mz;
    g.fillRect(0, HZ - 28, W, 28);
  }
  if (d < 1) {
    g.fillStyle = `rgba(255,196,128,${(0.6 * (1 - d)).toFixed(4)})`;
    for (const b of skyline) {
      const x = b.x - off;
      if (x + b.w < 0 || x > W || b.h < 9) continue;
      for (const w of b.win) g.fillRect(x + w.u * b.w, HZ - w.v * b.h, 1.6, 1.6);
    }
  }
}

function drawLights(g, t, S) {
  const dim = lerp(1, 0.12, S.dawn), farDim = dim * (1 - 0.3 * S.cor);
  for (const L of farLights) {
    const sx = L.x - S.cam * P_FAR;
    if (sx < -20 || sx > W + 20) continue;
    const R = L.r * 1.25;
    g.globalAlpha = clamp(L.a * wakeMul(t, sx, L.h) * farDim);
    g.drawImage(bokehSprite(L.col, L.r, false), sx - R, HZ - L.h - R, R * 2, R * 2);
  }
  const midDim = (1 - smooth(9.2, 10.2, t)) * (1 - 0.4 * S.cor);
  for (const L of midLamps) {
    const sx = L.x - S.cam * P_MID;
    if (sx < -160 || sx > W + 160) continue;
    const m = wakeMul(t, sx, L.h) * midDim;
    if (m <= 0.04) continue;
    const st = S.v * P_MID * 0.09, Rh = L.r * 1.25 * 3.2;
    g.globalAlpha = clamp(0.2 * m);
    g.drawImage(bokehSprite(L.col, L.r * 3.2, true), sx - Rh - st * 0.6, HZ - L.h - Rh, Rh * 2 + st * 1.2, Rh * 2);
    drawLamp(g, L.col, sx, HZ - L.h, L.r, st, L.a * m);
  }
  const nearFade = 1 - smooth(4.0, 5.6, t);
  if (nearFade > 0) {
    for (const L of nearLamps) {
      const sx = L.x - S.cam * P_NEAR;
      if (sx < -220 || sx > W + 220) continue;
      const st = S.v * P_NEAR * 0.09, R = L.r * 1.25;
      g.globalAlpha = clamp(L.a * wakeMul(t, sx, L.h) * nearFade);
      g.drawImage(bokehSprite(L.col, L.r, true), sx - R - st / 2, HZ - L.h - R, R * 2 + st, R * 2);
    }
  }
  g.globalAlpha = 1;
}

/* ---------- 光廊：顶棚 + 灯带 + 灯杆 ---------- */
function drawCanopy(g, t, S) {
  const x0 = COR.x0 - S.cam * P_COR, x1 = COR.x1 - S.cam * P_COR;
  if (x1 + COR_SOFT < 0 || x0 - COR_SOFT > W) return;
  const cov = x => smooth(x0 - COR_SOFT, x0 + COR_SOFT, x) * (1 - smooth(x1 - COR_SOFT, x1 + COR_SOFT, x));
  softFill(g, x0 - COR_SOFT, x1 + COR_SOFT, COR_SOFT, 0, CEIL_H, [2, 3, 6], 0.95);
  softFill(g, x0 - COR_SOFT, x1 + COR_SOFT, COR_SOFT, CEIL_H - 1, 1, PAL.cool, 0.22);
  for (const s of strips) {
    const sx = s.x - S.cam * P_COR, L = 300 + S.v * P_COR * 0.1;
    if (sx + L < -60 || sx - L > W + 60) continue;
    const c = cov(sx);
    if (c <= 0) continue;
    /* 灯带在墙面上的柔光：椭圆渐变，没有硬边 */
    g.save();
    g.translate(sx, CEIL_H);
    g.scale(1, 100 / (L / 2 + 60));
    const wg = g.createRadialGradient(0, 0, 0, 0, 0, L / 2 + 60);
    wg.addColorStop(0, `rgba(214,230,255,${(0.1 * c).toFixed(4)})`);
    wg.addColorStop(0.6, `rgba(214,230,255,${(0.04 * c).toFixed(4)})`);
    wg.addColorStop(1, 'rgba(214,230,255,0)');
    g.fillStyle = wg;
    g.beginPath();
    g.arc(0, 0, L / 2 + 60, 0, Math.PI * 2);
    g.fill();
    g.restore();
    g.save();
    g.globalAlpha = c;
    g.shadowColor = 'rgba(190,216,255,0.85)';
    g.shadowBlur = 22;
    g.fillStyle = 'rgba(236,244,255,0.97)';
    g.beginPath();
    g.roundRect(sx - L / 2, 19, L, 5, 2.5);
    g.fill();
    g.restore();
  }
  for (const s of masts) {
    const sx = s.x - S.cam * P_COR, bw = 3 + S.v * P_COR * 0.022, gw = bw * 2.6;
    if (sx + gw < 0 || sx - gw > W) continue;
    const c = cov(sx);
    if (c <= 0) continue;
    const gg = g.createLinearGradient(sx - gw / 2, 0, sx + gw / 2, 0);
    gg.addColorStop(0, 'rgba(190,216,255,0)');
    gg.addColorStop(0.5, `rgba(190,216,255,${(0.11 * c).toFixed(4)})`);
    gg.addColorStop(1, 'rgba(190,216,255,0)');
    g.fillStyle = gg;
    g.fillRect(sx - gw / 2, CEIL_H, gw, HZ - CEIL_H);
    const lg = g.createLinearGradient(sx - bw / 2, 0, sx + bw / 2, 0);
    lg.addColorStop(0, 'rgba(214,232,255,0)');
    lg.addColorStop(0.5, `rgba(234,243,255,${(0.72 * c).toFixed(4)})`);
    lg.addColorStop(1, 'rgba(214,232,255,0)');
    g.fillStyle = lg;
    g.fillRect(sx - bw / 2, CEIL_H, bw, HZ - CEIL_H);
  }
}

function drawWorld(g, t, S) {
  drawSky(g, t, S);
  drawClouds(g, t, S);
  drawSkyline(g, t, S);
  drawLights(g, t, S);
  drawCanopy(g, t, S);
}
