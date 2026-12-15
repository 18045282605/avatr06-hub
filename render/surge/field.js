/* 驭光 SURGE v6 · 光场：极光背景 / 三角光斑 / 地平线光带 / 光之刻度 / 纵向光流 / 闪电 / 速度线 / 湿地面 / 发丝线 / 量程 / 模式涟漪 / 收尾
 * 母题：一条发丝地平线贯穿整条屏，线上立着一把光之刻度尺；油门与加速度让刻度逐根点亮并化为光流，急加速时冲破量程、打出闪电。
 * 驾驶模式切换时，新模式的色温与刻度高度沿发丝线自右侧模式标向两侧扩散。
 * 左下条是原车画不进去的一处：光场在这里让位；左端车速改为覆盖层（v10），光场与发丝线直达左缘。 */

/* 悬浮物遮挡：发丝线与量程在 [x0,x1] 处断开，两侧各用 fade 像素淡入；k 为断开强度 */
const gapK = (gaps, px) => {
  let k = 1;
  for (const q of gaps) k *= 1 - q[3] * smooth(q[0] - q[2], q[0], px) * (1 - smooth(q[1], q[1] + q[2], px));
  return k;
};

/* ---------- 极光：三道柔光带，低分辨率逐像素算好再放大，天然无接缝 ----------
 * 音乐律动只改这张图的亮度与起伏幅度（两个倍率），不新增图层、不加逐像素计算。 */
const AU_S = 4, AU_W = W / AU_S, AU_H = Math.ceil(H / AU_S);
const AUR = [
  { h: 98, amp: 8, sig: 12, a: 0.55, f1: 0.0029, p1: 0.4, f2: 0.0071, p2: 2.1, cool: [84, 112, 226], warm: [255, 146, 112], hot: [255, 118, 70], ice: [92, 168, 238], teal: [92, 156, 232] },
  { h: 70, amp: 12, sig: 19, a: 0.9, f1: 0.0023, p1: 3.3, f2: 0.0058, p2: 0.9, cool: [50, 126, 214], warm: [255, 176, 104], hot: [255, 138, 72], ice: [66, 172, 232], teal: [70, 190, 215] },
  { h: 40, amp: 7, sig: 27, a: 0.6, f1: 0.0034, p1: 5.2, f2: 0.0083, p2: 3.7, cool: [56, 150, 204], warm: [255, 198, 130], hot: [255, 158, 84], ice: [68, 194, 226], teal: [58, 198, 206] }
];
let auCv = null, auCtx = null, auImg = null;
const auC = new Float64Array(AU_W * 3), auM = new Float64Array(AU_W * 3), auR = new Float64Array(AU_W * 3), auK = new Float64Array(AU_W * 9);
/* 审美返修 2026-12-15（只修「平」，不动版式）：夜间皮把极光与 veil **整档** ×0.83（最低档与 I / B 项一起压），
 * 把远场黑位压回去；律动增益改按局部带权重门控——只抬亮部，远场基底一像素不动。
 * 日间皮的底色是按 BAY / BAR 蒙层 alpha 调过的，整档倍率不动，只跟随结构性改动（律动门控、刻度收拢、闪电倾角与裁剪）。 */
const LEVEL_FIX = SKIN === 'day' ? 1 : 0.83;
const AU_FLOOR = 0.085, VEIL_FLOOR = 0.04, AU_BEAT = 0.07, VEIL_BEAT = 0.05;

function drawAurora(g, t, S, hy) {
  if (!auCv) {
    auCv = document.createElement('canvas'); auCv.width = AU_W; auCv.height = AU_H;
    auCtx = auCv.getContext('2d'); auImg = auCtx.createImageData(AU_W, AU_H);
  }
  const M = S.M, I = clamp(S.I, 0, 1.5), ampK = (0.75 + 0.75 * I) * (1 + 0.05 * S.beat), ray = 0.06 + 0.24 * I + 0.22 * S.B;
  const flow = 26 * t + 250 * S.phi, fr = Math.floor(t * 60);
  for (let px = 0; px < AU_W; px++) {
    const X = (px + 0.5) * AU_S, rayM = modeVal(M, X, 'ray');
    for (let k = 0; k < 3; k++) {
      const R = AUR[k], o = px * 3 + k;
      const wave = 0.6 * Math.sin((X + flow) * R.f1 + R.p1) + 0.4 * Math.sin((X - flow * 0.6) * R.f2 + R.p2);
      auC[o] = hy - R.h * (0.92 + 0.1 * I + 0.22 * S.B) + R.amp * ampK * wave;
      auM[o] = (0.62 + 0.38 * Math.sin((X - flow * 0.35) * 0.0043 + k * 2.1)) * R.a;
      auR[o] = 1 + ray * rayM * (0.6 * Math.sin((X + flow * 1.4) * 0.019 + k * 1.7) + 0.4 * Math.sin((X + flow * 2.1) * 0.043 + k * 4.1));
      /* 颜色随模式色温在 冷 → 暖 → 炽 之间过渡；歌词段染上封面主色，爆表转炽白金 */
      const c = mix(mix(modeCol(M, X, R.cool, R.warm, R.hot, R.ice), R.teal, S.music * 0.62), GOLD, S.B * 0.8);
      auK[o * 3] = c[0]; auK[o * 3 + 1] = c[1]; auK[o * 3 + 2] = c[2];
    }
  }
  const d = auImg.data, base = (AU_FLOOR + 0.1 * Math.min(I, 1.2) + 0.06 * S.B) * SK.au * S.amb * LEVEL_FIX;
  let o = 0;
  for (let py = 0; py < AU_H; py++) {
    const Y = (py + 0.5) * AU_S;
    const win = smooth(STOP - 2, STOP + 30, Y) * (1 - smooth(SBOT - 30, SBOT + 2, Y));
    for (let px = 0; px < AU_W; px++, o += 4) {
      const X = (px + 0.5) * AU_S;
      let wr = 0, wg = 0, wb = 0, ws = 0;
      for (let k = 0; k < 3; k++) {
        const dy = (Y - auC[px * 3 + k]) / AUR[k].sig;
        if (dy > 2.6 || dy < -2.6) continue;
        const w = Math.exp(-dy * dy) * auM[px * 3 + k] * auR[px * 3 + k], q = (px * 3 + k) * 3;
        wr += w * auK[q]; wg += w * auK[q + 1]; wb += w * auK[q + 2]; ws += w;
      }
      if (ws <= 0.0005) { d[o] = d[o + 1] = d[o + 2] = 0; d[o + 3] = 255; continue; }
      let a = ws * base * win * yieldK(X, Y) * zoneR(X);
      a *= 1 + AU_BEAT * S.beat * smooth(0.45, 0.95, ws);          // 律动只作用亮部（带芯），远场基底不抬
      let cr = wr / ws, cg = wg / ws, cb = wb / ws;
      /* 红绿灯倒计时：路口附近的极光染上灯色 */
      const lk = S.lightK * Math.exp(-Math.pow((X - LIGHT_X) / 400, 2)) * 0.5;
      if (lk > 0.003) { cr = lerp(cr, GO[0], lk); cg = lerp(cg, GO[1], lk); cb = lerp(cb, GO[2], lk); a *= 1 + 0.5 * lk; }
      const n = (hash1(px * 12.9898 + py * 78.233 + fr * 0.37) - 0.5) * 1.4;
      d[o] = cr * a + n; d[o + 1] = cg * a + n; d[o + 2] = cb * a + n; d[o + 3] = 255;
    }
  }
  auCtx.putImageData(auImg, 0, 0);
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(auCv, 0, 0, AU_W, AU_H, 0, 0, AU_W * AU_S, AU_H * AU_S);
  g.restore();
}

/* ---------- 三角光斑：阿维塔的三角母题，虚化成光学光斑，被车速拉成光丝 ---------- */
const triCache = new Map();
function triSprite(col, r) {
  const key = col.join(',') + '|' + r;
  if (triCache.has(key)) return triCache.get(key);
  const size = Math.ceil(r * 2.4) + 8, c0 = size / 2;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  const tri = rad => {
    x.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + i * 2.0944;
      x[i ? 'lineTo' : 'moveTo'](c0 + rad * Math.cos(a), c0 + rad * Math.sin(a));
    }
    x.closePath();
  };
  x.filter = `blur(${(r * 0.24).toFixed(1)}px)`;
  x.fillStyle = rgba(col, 0.62);
  tri(r); x.fill();
  x.globalCompositeOperation = 'destination-out';
  x.fillStyle = 'rgba(0,0,0,0.3)';       // 中心略空、边缘略亮
  tri(r * 0.58); x.fill();
  x.filter = 'none';
  x.globalCompositeOperation = 'source-over';
  triCache.set(key, c);
  return c;
}

const glints = [];
(function () {
  const r = rng(606);
  let x = 430;                           // 车速块右缘之外起（X>338）
  while (x < 3950) {
    const rad = 6 + 12 * Math.pow(r(), 2), h = rad + 10 + 82 * Math.pow(r(), 1.4);
    if (Math.abs(x - SCX) > 320) {
      glints.push({ x, h, r: rad, a: 0.16 + 0.2 * r(), col: r() < 0.62 ? [255, 206, 160] : [190, 214, 255], ph: r() * 6.283, sp: 0.4 + r() * 0.8 });
    }
    x += 120 + r() * 270;
  }
})();

function drawGlints(g, t, S, hy, infoEnv) {
  const st = S.skyV * 0.012, dim = (1 - 0.3 * brakeDip(t)) * (1 - 0.25 * clamp(S.s)) * (1 + 0.12 * S.beat);
  for (const L of glints) {
    const a = pulseAge(L.x, t, ST.wake, ST.wakeSpeed);
    if (a <= 0) continue;
    const z = zoneR(L.x);
    const k = smooth(0, 0.7, a) * (0.9 + 0.1 * Math.sin(t * L.sp + L.ph)) * dim * z * infoEnv(L.x);
    const al = L.a * k;
    if (al <= 0.004) continue;
    const sp = triSprite(L.col, L.r), size = sp.width, y = hy - L.h;
    const n = clamp(Math.ceil(st * z / (L.r * 0.8)), 1, 7);
    for (let i = 0; i < n; i++) {
      g.globalAlpha = clamp(al * Math.pow(1 - i / n, 1.6));
      g.drawImage(sp, L.x - size / 2, y - size / 2 - st * z * (i / n));
    }
  }
  g.globalAlpha = 1;
}

/* ---------- 背景与地平线光带 ---------- */
const rgb3 = c => `rgb(${c[0]},${c[1]},${c[2]})`;
/* 日间皮的 BAY / BAR 蒙层：纯黑叠 alpha，只覆盖窗口本身，窗外一个像素都不压。
 * 两个窗口 alpha 不同（BAY 要压掉整块抬亮的底色，BAR 只要压掉地面反光），
 * 取「刚好把窗内 max luma 压到 ≤23、ink 归零」的最小值，二分过程见 docs/qa/p1-day-occlusion-fix.md。
 * 边缘两版：feather = 向外 2px 羽化（默认，窗内仍是满 alpha，不改变窗内数值）；hard = 矩形直接盖。 */
const scrimMasks = new Map();
function scrimMask(w, h, a, pad) {
  const key = `${w}x${h}|${a}|${pad}`;
  if (scrimMasks.has(key)) return scrimMasks.get(key);
  const c = document.createElement('canvas');
  c.width = w + pad * 2; c.height = h + pad * 2;
  const k = c.getContext('2d'), img = k.createImageData(c.width, c.height), d = img.data;
  for (let y = 0; y < c.height; y++) {
    const oy = Math.max(pad - y, y - (pad + h - 1), 0);          // 距窗口外缘的像素数
    for (let x = 0; x < c.width; x++) {
      const ox = Math.max(pad - x, x - (pad + w - 1), 0);
      const f = pad === 0 ? (ox === 0 && oy === 0 ? 1 : 0) : Math.max(0, 1 - Math.max(ox, oy) / pad);
      d[(y * c.width + x) * 4 + 3] = Math.round(255 * a * f);
    }
  }
  k.putImageData(img, 0, 0);
  scrimMasks.set(key, c);
  return c;
}
function drawBayScrim(ctx) {
  if (!BAY_SCRIM) return;
  const pad = BAY_SCRIM.edge === 'feather' ? BAY_SCRIM.feather : 0;
  for (const S of BAY_SCRIM.win) {
    const w = S.x1 - S.x0 + 1, h = S.y1 - S.y0 + 1;
    ctx.drawImage(scrimMask(w, h, S.a, pad), S.x0 - pad, S.y0 - pad);
  }
}
function drawSky(g, t, S, hy) {
  const gr = g.createLinearGradient(0, 0, 0, hy);
  gr.addColorStop(0, rgb3(SK.sky[0]));
  gr.addColorStop(0.55, rgb3(SK.sky[1]));
  gr.addColorStop(1, rgb3(SK.sky[2]));
  g.fillStyle = gr;
  g.fillRect(0, 0, W, hy);
  if (S.amb < 0.999) { g.fillStyle = rgba([0, 0, 0], 1 - S.amb); g.fillRect(0, 0, W, hy); }   // 环境光 ×0.80（夜间皮，全片恒定）
}

const glowCol = (M, px, B) => mix(modeCol(M, px, [130, 160, 230], [255, 178, 104], [255, 150, 80], [120, 196, 240]), GOLD, B * 0.8);
/* 拉丝亮带沿 x 的亮度分布（峰值在舞台中心） */
const STREAK_K = [[0, 0.1], [0.085, 0.16], [0.3, 0.6], [0.5, 1], [0.72, 0.62], [0.88, 0.36], [1, 0.14]];
function streakK(u) {
  for (let i = 1; i < STREAK_K.length; i++) if (u <= STREAK_K[i][0]) { const a = STREAK_K[i - 1], b = STREAK_K[i]; return lerp(a[1], b[1], (u - a[0]) / (b[0] - a[0])); }
  return 0.14;
}

function drawHorizonGlow(g, t, S, hy, env) {
  const M = S.M, I = clamp(S.I, 0, 1.1), F = flashAt(t);
  const a = (VEIL_FLOOR + 0.11 * I + 0.08 * S.B + 0.1 * F) * S.breath * SK.glow * S.amb * LEVEL_FIX;
  g.save();
  g.globalCompositeOperation = 'lighter';
  /* 全宽薄光带，按让位窗与悬浮物让位横向衰减（分条画，避免接缝） */
  const N = 336, sw = W / N, hh = 30 + 12 * I + 14 * S.B;   // 12px 一条：让位窗的淡入足够细，不留竖向接缝
  /* 条宽恰为整数像素，条与条必须严丝合缝、互不重叠：lighter 下多画半个像素会在每 12px 处叠出一道等高亮缝（整屏读成条形码） */
  for (let i = 0; i < N; i++) {
    const x0 = i * sw, xm = x0 + sw / 2, k = bayX(xm) * zoneR(xm) * lerp(0.45, 1, env(xm)), col = glowCol(M, xm, S.B);
    const lg = g.createLinearGradient(0, hy - hh, 0, hy + hh);
    lg.addColorStop(0, rgba(col, 0));
    lg.addColorStop(0.5, rgba(col, a * k));
    lg.addColorStop(1, rgba(col, 0));
    g.fillStyle = lg;
    g.fillRect(x0, hy - hh, sw, hh * 2);
  }
  /* 变形宽银幕拉丝：贴着地平线的一道细长亮带，强度随油门与加速度；律动只加在这道亮带上 */
  const sa = (0.14 + 0.36 * clamp(S.I, 0, 1.2) + 0.3 * S.B + 0.3 * F) * S.breath * (1 + VEIL_BEAT * S.beat) * SK.glow;
  for (let i = 0; i < N; i++) {
    const xa = i * sw, xm = xa + sw / 2;
    const k = streakK(xm / W) * bayX(xm) * lerp(0.45, 1, env(xm)), col = glowCol(M, xm, S.B);
    for (const [half, kk] of [[9, 0.22], [3, 0.45], [1, 1]]) {
      const lg = g.createLinearGradient(0, hy - half, 0, hy + half);
      lg.addColorStop(0, rgba(col, 0));
      lg.addColorStop(0.5, rgba(col, sa * kk * k));
      lg.addColorStop(1, rgba(col, 0));
      g.fillStyle = lg;
      g.fillRect(xa, hy - half, sw, half * 2);
    }
  }
  /* 舞台中心的椭圆辉光 */
  const col = glowCol(M, SCX, S.B);
  g.translate(SCX, hy);
  g.scale(1, 0.05);
  const rg = g.createRadialGradient(0, 0, 0, 0, 0, 1300);
  rg.addColorStop(0, rgba(col, a * 1.35));
  rg.addColorStop(0.5, rgba(col, a * 0.5));
  rg.addColorStop(1, rgba(col, 0));
  g.fillStyle = rg;
  g.beginPath();
  g.arc(0, 0, 1300, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/* ---------- 光之刻度：线上每 24px 一道，自车速块右缘起铺到右端；
 * 油门与车速一起决定点亮范围，爆表时冲过轨道并抖动；模式前沿扫过时掀起一道波 ---------- */
const RULER = [];
for (let j = -70; j <= 83; j++) RULER.push({ x: SCX + 24 * j, kind: j === 0 ? 3 : j % 10 === 0 ? 2 : j % 5 === 0 ? 1 : 0 });

function drawRuler(g, t, S, hy, dir, ptrK, env) {
  const M = S.M, dip = brakeDip(t), gk = kick(t, ST.gear) + kick(t, ST.park), lw = SK.line;
  const s = Math.min(S.s, 1.25), hs = dir < 0 ? 1 : 0.62;
  const str = clamp(0.9 * S.B + 0.4 * smooth(0.7, 1, S.th));                    // 爆表态：刻度向中心收拢——中心 1/3 拔高，两侧压到一半以下
  const idx = smooth(ST.gear, ST.gear + 0.18, t) * (1 - smooth(ST.park + 0.2, ST.park + 0.9, t));
  const front = S.front, fr = Math.floor(t * 60), colC = modeCol(M, SCX, INK, [255, 238, 212], [255, 214, 170], [214, 236, 255]);
  for (const R of RULER) {
    const x = R.x, dx = Math.abs(x - SCX), e0 = zoneR(x) * (1 - smooth(3960, 4032, x)) * smooth(336, 372, x), ek = e0 * env(x);
    const wk = wakeK(x, t);
    if (wk <= 0) continue;
    const rb = readyBurst(x, t), mk = modeKick(M, x), mr = modeVal(M, x, 'ruler');
    const col0 = modeCol(M, x, COOL, [255, 228, 198], [255, 198, 142], ICE), colLit = mix(mix(colC, MODES[M.b].col, clamp(mk * 1.2)), GOLD, S.B);
    const grow = (1 + 1.1 * s + 0.45 * S.B + 0.5 * S.th) * mr;
    if (R.kind === 3) {
      if (idx <= 0.004) continue;
      const h = 15 * (1 + 0.5 * s) * (1 + 0.5 * gk) * hs;
      g.fillStyle = rgba(colLit, clamp(0.78 * idx * ek * (1 + 0.5 * gk)));
      g.fillRect(x - 0.5 * lw, dir < 0 ? hy - h : hy, lw, h);
      /* 三角标：零位上方的指针（阿维塔母题），主角位有字时让位 */
      const pk = idx * ek * ptrK;
      if (dir < 0 && pk > 0.004) {
        const ty = hy - h - 7 - 3 * S.th - S.B * 3 * hash1(fr * 1.9), tw = 5.5, t2 = 5;
        g.fillStyle = rgba(colLit, clamp(0.82 * pk * (1 + 0.4 * gk)));
        g.beginPath();
        g.moveTo(x - tw, ty - t2); g.lineTo(x + tw, ty - t2); g.lineTo(x, ty);
        g.closePath();
        g.fill();
      }
      continue;
    }
    const ign = smooth(front + 16, front - 16, dx) * idx;                       // 已被点亮
    const lead = Math.exp(-Math.pow((dx - front) / 20, 2)) * idx * smooth(2, 14, front);   // 点亮前沿
    const jit = S.B * (0.6 * hash1(fr * 0.731 + x * 0.017) - 0.2);              // 爆表抖动
    const ramp = smooth(580, 640, dx);                                           // 0 = 中心区（|x−SCX| ≤ 672），1 = 两侧
    const foc = 1 - 0.70 * str * ramp;                                        // 两侧刻度 ×0.42 → ×0.30（爆表态收得更紧）
    const h = [4.5, 8.5, 13][R.kind] * hs * grow * wk * (1 - 0.68 * dip) * (1 + 2.3 * rb + 0.9 * gk + 1.5 * mk) * (1 + 0.32 * ign + 0.75 * lead + jit * foc) * foc;
    const a = [0.3, 0.44, 0.6][R.kind] * ek * (1 - 0.3 * s) * (1 - 0.3 * dip) * (1 + 0.9 * rb + 0.5 * gk + 0.9 * mk) * wk * (1 + 0.55 * ign + 0.9 * lead) * (1 - 0.2 * str * ramp);
    g.fillStyle = rgba(mix(col0, colLit, Math.max(ign, lead, clamp(mk))), clamp(a));
    g.fillRect(x - 0.5 * lw, dir < 0 ? hy - h : hy, lw, h);
  }
}

/* ---------- 纵向光流：刻度化为光流，自地平线向上（天空）/ 向下（地面）迸发 ---------- */
const LAYERS = [
  { id: 1, dx: 24, off: 0, P: 170, k: 1.0, len: 1.5, a: 0.62, wd: 1.4, d0: 0.1, d1: 0.95 },
  { id: 2, dx: 24, off: 12, P: 260, k: 1.0, len: 1.2, a: 0.45, wd: 1.2, d0: 0.0, d1: 0.85 },
  { id: 3, dx: 48, off: 6, P: 150, k: 0.6, len: 0.7, a: 0.3, wd: 1.0, d0: 0.0, d1: 0.9 },
  { id: 4, dx: 96, off: 30, P: 380, k: 1.55, len: 2.0, a: 0.72, wd: 1.8, d0: 0.0, d1: 0.78 },
  { id: 5, dx: 48, off: 18, P: 120, k: 2.3, len: 2.4, a: 0.7, wd: 1.9, d0: 0.0, d1: 1.0, burst: true }
];

function drawFlow(g, t, S, hy, dir, textEnv) {
  const sky = dir < 0, fg = modeGainT(t, 'flow'), vy = (sky ? S.skyV : S.gndV) * fg, phase = sky ? S.skyPhase : S.gndPhase, M = S.M;
  const zoneH = sky ? hy - STOP : SBOT - hy;
  const I = clamp(S.I, 0, 1.2), F = flashAt(t), wdk = SK.line > 1 ? 1.25 : 1;
  const dens = clamp(0.3 * S.s + 0.5 * S.th + 0.45 * S.B, 0, 1.25);
  const strF = clamp(0.9 * S.B + 0.4 * smooth(0.7, 1, S.th));                    // 爆表态：光流向中心收拢，两侧压到低位
  const bright = (0.42 + 0.58 * I) * S.breath * (1 + 0.2 * S.B + 0.3 * F);
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const L of LAYERS) {
    const bk = L.burst ? S.B : 1;
    if (bk <= 0.01) continue;
    const ph = L.k * phase, len0 = Math.max(1.6, L.k * vy * 0.022 * L.len) * (sky ? 1 : 0.8) * (1 + 0.8 * S.B);
    for (let n = Math.ceil((8 - L.off) / L.dx); ; n++) {
      const x = L.off + L.dx * n;
      if (x > W - 8) break;
      const ramp = smooth(580, 640, Math.abs(x - SCX));                          // 0 = 中心区，1 = 两侧
      const side = strF * ramp, zH = zoneH * (1 - 0.85 * side), len = len0 * (1 - 0.6 * side);
      const z = bayX(x) * zoneR(x) * textEnv(x);
      if (z <= 0.01) continue;
      const P = L.P * (0.75 + 0.5 * hash1(n * 1.37 + L.id * 11.1));
      const u = (ph + hash1(n * 2.91 + L.id * 5.7) * P) / P, k = Math.floor(u), d = (u - k) * P;
      if (d > zH + 2) continue;
      const dn = lerp(L.d0, L.d1, clamp(dens * modeVal(M, x, 'dens'))) * (1 - 0.4 * side);
      const vis = clamp((dn * z - hash1(n * 7.13 + k * 3.71 + L.id * 17.3)) / 0.14 + 0.5);
      if (vis <= 0.01) continue;
      const a = L.a * bright * bk * vis * z * smooth(0, 16, d) * (1 - smooth(zH - 30, zH, d)) * (1 - 0.15 * side);
      if (a <= 0.004) continue;
      const base = modeCol(M, x, COOL, WARM, HOT, ICE), headCol = mix(base, GOLD, S.B), tailCol = mix(mix(COOL, base, 0.2), GOLD, S.B * 0.5);
      const y0 = hy + dir * Math.max(0, d - len), y1 = hy + dir * d;
      const lg = g.createLinearGradient(0, y0, 0, y1);
      lg.addColorStop(0, rgba(tailCol, 0));
      lg.addColorStop(1, rgba(headCol, a));
      g.fillStyle = lg;
      g.fillRect(x - L.wd * wdk / 2, Math.min(y0, y1), L.wd * wdk, Math.abs(y1 - y0));
    }
  }
  g.restore();
}

/* ---------- 闪电：固定种子的折线，爆表态下自安全带顶打到地平线，带分叉与二次回击 ---------- */
/* 审美返修 2026-12-15：方向固定成 3 个倾角（相对竖直约 −26° / +7° / +27°），rng 抽样次数不变 → 时间轴与事件包络不动 */
const BOLT_LEANS = [-58, 14, 62];
const BOLTS = [];
(function () {
  const r = rng(1506);
  let t = ST.burst + 0.1;
  while (t < ST.burstOver - 0.2) {
    const b = { t, x: 900 + r() * 2950, dur: 0.26 + 0.24 * r(), pow: 0.7 + 0.3 * r(), main: null, br: [] };
    const seed = rng(Math.floor(r() * 1e9) + 7), lean = BOLT_LEANS[Math.min(BOLT_LEANS.length - 1, Math.floor(seed() * BOLT_LEANS.length))];
    /* 折线：顶点左右交替错开，段中再带一个小折，保留闪电的棱角 */
    const zig = (x0, y0, x1, y1, n, amp) => {
      const pts = [[x0, y0]];
      let side = seed() < 0.5 ? -1 : 1;
      for (let i = 1; i <= n; i++) {
        const f = i / n, k = Math.sin(Math.PI * f), last = i === n;
        const fx = lerp(x0, x1, f), fy = lerp(y0, y1, f);
        const px = last ? fx : fx + side * amp * (0.3 + 0.7 * seed()) * (0.35 + 0.65 * k);
        const py = last ? fy : fy + (seed() - 0.5) * (y1 - y0) / n * 0.45;
        pts.push([lerp(fx, px, 0.5) + (seed() - 0.5) * amp * 0.22, lerp(fy, py, 0.5)], [px, py]);
        side = -side;
      }
      return pts;
    };
    b.main = zig(b.x + lean, STOP + 3, b.x, SHZ - 1, 7, 30);
    for (let n = 0; n < 2; n++) {
      const s = b.main[4 + 2 * Math.floor(seed() * 3) + n * 2], dir = seed() < 0.5 ? -1 : 1, len = 26 + 38 * seed();
      b.br.push(zig(s[0], s[1], s[0] + dir * len, Math.min(SHZ - 4, s[1] + len * (0.5 + 0.5 * seed())), 3, 8));
    }
    BOLTS.push(b);
    t += 0.2 + r() * 0.34;
  }
})();
const boltEnv = (a, dur) => {
  if (a < 0 || a >= dur) return 0;
  const u = a / dur;
  return u < 0.14 ? 1 : u < 0.3 ? 0.3 : u < 0.48 ? 0.85 : u < 0.68 ? 0.22 : 0.5 * (1 - (u - 0.68) / 0.32);
};
function flashAt(t) {
  let f = 0;
  for (const b of BOLTS) f = Math.max(f, boltEnv(t - b.t, b.dur) * b.pow);
  return f;
}
function drawBolts(g, t, hy) {
  for (const b of BOLTS) {
    const e = boltEnv(t - b.t, b.dur) * b.pow;
    if (e <= 0.01) continue;
    g.save();
    g.beginPath();
    g.rect(0, STOP, W, SBOT - STOP);          // 闪电与它的辉光一律裁在内容带内：系统带不留余辉（保住带外最大亮度）
    g.clip();
    g.translate(0, hy - SHZ);
    g.globalCompositeOperation = 'lighter';
    g.lineJoin = 'round';
    g.lineCap = 'round';
    const path = pts => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); };
    for (const [lw, al, core] of [[20, 0.06, 0], [9, 0.2, 0], [4, 0.6, 0], [1.8, 1, 1]]) {
      g.lineWidth = lw;
      g.strokeStyle = rgba(core ? [255, 255, 255] : GOLD, al * e);
      g.shadowColor = rgba(GOLD, 0.95 * e);
      g.shadowBlur = core ? 26 : 0;
      path(b.main); g.stroke();
      if (lw < 8) {
        g.lineWidth = lw * 0.62;
        g.strokeStyle = rgba(core ? [255, 255, 255] : GOLD, al * e * 0.62);
        for (const bp of b.br) { path(bp); g.stroke(); }
      }
    }
    g.shadowBlur = 0;
    /* 闪电照亮半空（只落在内容带内）与落点辉光 */
    const fx = (b.main[0][0] + b.x) / 2;
    const fg = g.createRadialGradient(fx, 100, 0, fx, 100, 900);
    fg.addColorStop(0, rgba(GOLD, 0.1 * e));
    fg.addColorStop(1, rgba(GOLD, 0));
    g.fillStyle = fg;
    g.fillRect(fx - 900, STOP, 1800, SHZ - STOP);
    g.translate(b.x, SHZ - 1);
    g.scale(1, 0.12);
    const rg = g.createRadialGradient(0, 0, 0, 0, 0, 280);
    rg.addColorStop(0, rgba(GOLD, 0.6 * e));
    rg.addColorStop(1, rgba(GOLD, 0));
    g.fillStyle = rg;
    g.beginPath();
    g.arc(0, 0, 280, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
}

/* ---------- 速度线：爆表态下自中心向两侧射出的横向光丝 ---------- */
const STREAKS = [];
(function () {
  const r = rng(1660);
  for (let i = 0; i < 30; i++) {
    const sky = r() < 0.68;
    STREAKS.push({
      y: sky ? STOP + 6 + r() * (SHZ - STOP - 26) : SHZ + 8 + r() * (SBOT - SHZ - 16),
      dir: r() < 0.5 ? -1 : 1, len: 140 + 380 * r(), life: 0.34 + 0.3 * r(), off: r() * 5, a: 0.22 + 0.4 * r(), wd: r() < 0.3 ? 1.8 : 1.1
    });
  }
})();
function drawStreaks(g, t, S) {
  if (S.B <= 0.01) return;
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const K of STREAKS) {
    const u = (t + K.off) / K.life, f = u - Math.floor(u);
    const x0 = SCX + K.dir * (40 + f * 1950), z = bayX(x0) * zoneR(x0);
    const a = K.a * S.B * Math.pow(Math.sin(Math.PI * f), 1.4) * z;
    if (a <= 0.004) continue;
    const x1 = x0 - K.dir * K.len * (0.5 + 0.5 * f);
    const lg = g.createLinearGradient(x0, 0, x1, 0);
    lg.addColorStop(0, rgba(GOLD, a));
    lg.addColorStop(1, rgba(GOLD, 0));
    g.fillStyle = lg;
    g.fillRect(Math.min(x0, x1), K.y - K.wd / 2, Math.abs(x1 - x0), K.wd);
  }
  g.restore();
}

/* ---------- 湿地面：上半场景上下翻转后逐行错位（涟漪），到系统带前淡尽 ---------- */
function drawGround(m, bg, tx, t, S, hy) {
  const GH = SBOT - hy, wet = 1 - 0.3 * clamp(S.s);
  const base = m.createLinearGradient(0, hy, 0, H);
  base.addColorStop(0, rgb3(SK.gnd[0]));
  base.addColorStop(0.45, rgb3(SK.gnd[1]));
  base.addColorStop(1, rgb3(SK.gnd[2]));
  m.fillStyle = base;
  m.fillRect(0, hy, W, H - hy);
  if (S.amb < 0.999) { m.fillStyle = rgba([0, 0, 0], 1 - S.amb); m.fillRect(0, hy, W, H - hy); }   // 环境光 ×0.80（夜间皮，全片恒定）
  const wave = i => (1.2 + 9 * (i / GH)) * (Math.sin(i * 0.62 + t * 2.3) * 0.6 + Math.sin(i * 0.21 - t * 1.4 + 1.7) * 0.4) * (0.3 + 0.7 * wet);
  m.save();
  m.imageSmoothingEnabled = true;
  for (let i = 0; i < GH; i++) {
    const f = i / GH, ys = hy - 1 - i * 1.1;
    if (ys < 0) break;
    m.globalAlpha = wet * 0.62 * Math.pow(1 - f, 1.35);
    m.drawImage(bg, 0, ys, W, 1, wave(i), hy + i, W, 1);
  }
  for (let i = 0; i < GH; i++) {
    const f = i / GH, ys = hy - 1 - i * 1.45;
    if (ys < 0) break;
    m.globalAlpha = wet * 0.24 * Math.pow(1 - f, 1.2);
    m.drawImage(tx, 0, ys, W, 2, wave(i) * 0.3, hy + i, W, 1);
  }
  m.restore();
}

/* ---------- 发丝地平线：自左缘起（v10 取消 BAY 后 HAIR_X0=0），开场自中心展开，刹车时外段收暗，READY 脉冲，行驶时是量程；悬浮物处断开、身后收暗 ---------- */
function drawPulse(m, hy, col, pt, speed, life, power, x0 = SCX) {
  if (pt <= 0 || pt > life) return;
  const rL = Math.max(0, x0 - HAIR_X0), rR = Math.max(0, W - x0), fade = Math.pow(1 - pt / life, 0.8) * power;
  if (fade <= 0.004) return;
  for (const dir of [-1, 1]) {
    const reach = Math.min(dir < 0 ? rL : rR, speed * pt);
    if (reach <= 1) continue;
    const g2 = m.createLinearGradient(x0, 0, x0 + dir * reach, 0);
    g2.addColorStop(0, rgba(col, 0));
    g2.addColorStop(0.75, rgba(col, 0.5 * fade));
    g2.addColorStop(1, rgba(col, fade));
    m.fillStyle = g2;
    m.fillRect(dir < 0 ? x0 - reach : x0, hy - 0.5, reach, 2);
    m.save();
    m.shadowColor = rgba(col, 0.9 * fade);
    m.shadowBlur = 18;
    m.fillStyle = rgba(col, fade);
    m.fillRect(x0 + dir * reach - 3, hy - 1, 6, 3);
    m.restore();
  }
}

function drawHairline(m, t, S, hy, G) {
  const pt = t - ST.wake;
  if (pt <= 0) return;
  const M = S.M, dip = brakeDip(t), gk = kick(t, ST.gear) + kick(t, ST.park);
  const base = 0.27 * (1 - 0.35 * dip) * (1 + 0.5 * smooth(ST.ready, ST.ready + 0.1, t) * (1 - smooth(ST.gear - 0.3, ST.gear + 0.2, t))) * (1 + 0.3 * clamp(S.s) + 0.35 * clamp(S.I)) * (1 + 0.45 * gk + 0.5 * S.B);
  const outer = base * (1 - 0.8 * dip);
  const reach = pt * ST.wakeSpeed, kx = smooth(SCX * 0.55, SCX + 500, reach), SL = 4, lw = SK.line;
  for (let i = Math.ceil(HAIR_X0 / SL); i < W / SL; i++) {
    const px = i * SL + SL / 2, dx = px - SCX;
    if (Math.abs(dx) > reach) continue;
    let a;
    if (dx < 0) {
      const u = -dx / SCX;
      a = u < 0.03 ? outer * 0.45 * u / 0.03 : u < 0.26 ? lerp(outer * 0.45, outer, (u - 0.03) / 0.23) : u < 0.36 ? lerp(outer, base, (u - 0.26) / 0.1) : base;
    } else {
      const u = dx / (W - SCX);
      a = u < 0.8 ? base : u < 0.95 ? lerp(base, outer * 0.7, (u - 0.8) / 0.15) : outer * 0.7 * (1 - (u - 0.95) / 0.05);
    }
    a = lerp(0.3, a, kx) * gapK(G.gaps, px) * lerp(0.5, 1, G.env(px)) * smooth(HAIR_X0, HAIR_X0 + 26, px);
    if (a <= 0.004) continue;
    m.fillStyle = rgba(mix(modeCol(M, px, INK, [255, 232, 204], [255, 206, 160], [214, 236, 255]), GOLD, S.B), clamp(a));
    m.fillRect(i * SL, hy - (lw - 1) / 2, SL, lw);
  }
  drawPulse(m, hy, INK, pt, ST.wakeSpeed, 1.3, 1);
  drawPulse(m, hy, mix(INK, [255, 240, 220], 0.4), t - ST.ready, 3000, 1.1, 0.9);
  /* 闪电落点：涟漪沿发丝线向两侧跑 */
  for (const b of BOLTS) drawPulse(m, hy, GOLD, t - b.t, 2400, 0.6, 0.85 * b.pow, b.x);
  /* 红绿灯倒计时：每秒一次，涟漪从路口位置沿发丝线扩散 */
  if (S.lightK > 0.01) drawPulse(m, hy, GO, S.lightTick, 900, 0.7, 0.55 * S.lightK, LIGHT_X);
  /* 驾驶模式切换：脉冲自模式标沿发丝线向两侧跑，带出新模式的颜色 */
  for (const s of MODE_SW) drawPulse(m, hy, MODES[s.to].col, t - s.t, MODE_WAVE, 1.0, 0.95, MODE_X);
}

/* 量程：挂档后出现轨道，油门与车速决定充能长度；爆表时充能越过轨道端帽，端帽迸出火花；悬浮物处断开 */
function drawGauge(m, t, S, hy, G) {
  const track = smooth(ST.gear, ST.gear + 0.3, t) * (1 - smooth(ST.park, ST.park + 0.5, t));
  if (track <= 0.004) return;
  const M = S.M, col = mix(modeCol(M, SCX, INK, [255, 232, 204], [255, 206, 160], [214, 236, 255]), GOLD, S.B);
  const over = smooth(0.98, 1.06, S.g), fr = Math.floor(t * 60), SL = 6, lw = SK.line, th = Math.min(4, 3 * lw);
  for (let px = SCX - 520; px < SCX + 520; px += SL) {
    const gk = gapK(G.gaps, px + SL / 2);
    if (gk > 0.01) { m.fillStyle = rgba(col, 0.16 * track * gk); m.fillRect(px, hy - (lw - 1) / 2, SL, lw); }
  }
  for (const dir of [-1, 1]) {
    const px = SCX + dir * 520, e = G.env(px);
    m.fillStyle = rgba(col, (0.3 + 0.6 * over) * track * e);
    m.fillRect(px - 0.5 * lw, hy - 4 - 3 * over, lw, 8 + 6 * over);
    if (over > 0.01) {
      m.save();
      m.strokeStyle = rgba(GOLD, 0.8 * over * track);
      m.lineWidth = 1;
      m.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i - 2) * 0.5 + (hash1(fr * 1.3 + i * 7.7 + dir) - 0.5) * 0.3, len = (5 + 12 * hash1(fr * 2.9 + i * 3.1 + dir * 5)) * over;
        const sx = px + dir * 3, ex = px + dir * (3 + len * Math.cos(a)), ey = hy - 5 - len * Math.sin(Math.abs(a)) * (i % 2 ? 1 : 0.6);
        m.moveTo(sx, hy - 5);
        m.lineTo(ex, ey);
      }
      m.stroke();
      m.restore();
    }
  }
  if (S.g > 0.002) {
    const hl = 520 * S.g, gh = 13 + 13 * S.B;
    m.save();
    m.globalCompositeOperation = 'lighter';
    for (let px = SCX - hl; px < SCX + hl; px += SL) {
      const gk = gapK(G.gaps, px + SL / 2);
      if (gk <= 0.01) continue;
      const lg = m.createLinearGradient(0, hy - gh, 0, hy + gh);
      lg.addColorStop(0, rgba(col, 0));
      lg.addColorStop(0.5, rgba(col, (0.22 + 0.16 * S.B) * track * gk));
      lg.addColorStop(1, rgba(col, 0));
      m.fillStyle = lg;
      m.fillRect(px, hy - gh, Math.min(SL, SCX + hl - px), gh * 2);
    }
    m.restore();
    for (let px = SCX - hl; px < SCX + hl; px += SL) {
      const gk = gapK(G.gaps, px + SL / 2);
      if (gk <= 0.01) continue;
      m.fillStyle = rgba(col, 0.92 * track * gk);
      m.fillRect(px, hy - th / 2, Math.min(SL, SCX + hl - px), th);
    }
    m.save();
    m.shadowColor = rgba(col, 0.95);
    m.shadowBlur = 16 + 18 * S.B;
    m.fillStyle = rgba(col, 0.92 * track);
    for (const dir of [-1, 1]) {
      const gk = gapK(G.gaps, SCX + dir * hl);
      if (gk <= 0.01) continue;
      m.globalAlpha = gk;
      m.beginPath();
      m.arc(SCX + dir * hl, hy + 0.5, 3.2 + 1.6 * S.B, 0, Math.PI * 2);
      m.fill();
    }
    m.restore();
  }
}

/* READY：一圈自中心扩散的光涟漪（横向沿发丝线，纵向向上向下） */
function drawReadyRing(m, t, S, hy) {
  const age = t - ST.ready;
  if (age <= 0 || age > 1.4) return;
  const u = age / 1.4, rx = Math.min(SCX + 300, 2900 * age), ry = 108 * easeOut(clamp(age / 1.0));
  const a0 = 0.09 * Math.pow(1 - u, 1.5), hh = 9 + 20 * u, N = 160, sw = W / N, c = [214, 232, 255];
  m.save();
  m.globalCompositeOperation = 'lighter';
  for (let i = 0; i < N; i++) {
    const x0 = i * sw, q = (x0 + sw / 2 - SCX) / rx;
    if (Math.abs(q) >= 1) continue;
    const k = 1 - q * q, dy = ry * Math.sqrt(k), a = a0 * k * k * bayX(x0 + sw / 2);
    for (const dir of [-1, 1]) {
      const yc = hy + dir * dy;
      const lg = m.createLinearGradient(0, yc - hh, 0, yc + hh);
      lg.addColorStop(0, rgba(c, 0));
      lg.addColorStop(0.5, rgba(c, a));
      lg.addColorStop(1, rgba(c, 0));
      m.fillStyle = lg;
      m.fillRect(x0, yc - hh, sw + 0.5, hh * 2);
    }
  }
  m.restore();
}

/* 驾驶模式切换：以模式标为圆心，沿水面（地平线平面）扩散的两圈涟漪 */
function drawModeRipple(m, t, S, hy) {
  const age = S.M.age;
  if (age > 90 || age > 1.5) return;
  const col = MODES[S.M.b].col;
  m.save();
  m.beginPath();
  m.rect(HAIR_X0, STOP, W - HAIR_X0, SBOT - STOP);
  m.clip();
  m.globalCompositeOperation = 'lighter';
  for (const [d, k] of [[0, 1], [0.16, 0.55]]) {
    const a = age - d;
    if (a <= 0 || a > 1.2) continue;
    const u = a / 1.2, rx = 36 + 980 * easeOut(u), al = 0.5 * k * Math.pow(1 - u, 1.5);
    m.strokeStyle = rgba(col, al);
    m.lineWidth = 1.4;
    m.beginPath();
    m.ellipse(MODE_X, hy, rx, rx * 0.085, 0, 0, Math.PI * 2);
    m.stroke();
  }
  m.restore();
}

/* 光晕：只让亮部溢出，暗部不抬 */
let bloomCv = null;
function bloom(m, S) {
  const s = 14;
  if (!bloomCv) { bloomCv = document.createElement('canvas'); bloomCv.width = Math.ceil(W / s); bloomCv.height = Math.ceil(H / s); }
  const b = bloomCv.getContext('2d');
  b.globalCompositeOperation = 'source-over';
  b.imageSmoothingEnabled = true;
  b.imageSmoothingQuality = 'high';
  b.clearRect(0, 0, bloomCv.width, bloomCv.height);
  b.drawImage(document.getElementById('cv'), 0, 0, W, H, 0, 0, bloomCv.width, bloomCv.height);
  b.globalCompositeOperation = 'multiply';
  b.drawImage(bloomCv, 0, 0);
  b.globalCompositeOperation = 'source-over';
  m.save();
  m.globalCompositeOperation = 'screen';
  m.globalAlpha = 0.55 * (1 - 0.3 * S.B) * SK.bloom;
  m.imageSmoothingEnabled = true;
  m.imageSmoothingQuality = 'high';
  m.drawImage(bloomCv, 0, 0, bloomCv.width, bloomCv.height, 0, 0, W, H);
  m.restore();
}

let noiseCv = null;
function finish(m, t, S, frame) {
  const vg = m.createLinearGradient(0, 0, W, 0), vk = SK.vig;
  vg.addColorStop(0, `rgba(0,0,0,${(0.42 * vk).toFixed(3)})`);
  vg.addColorStop(0.1, `rgba(0,0,0,${(0.2 * vk).toFixed(3)})`);
  vg.addColorStop(0.26, 'rgba(0,0,0,0)');
  vg.addColorStop(0.74, 'rgba(0,0,0,0)');
  vg.addColorStop(0.9, `rgba(0,0,0,${(0.14 * vk).toFixed(3)})`);
  vg.addColorStop(1, `rgba(0,0,0,${(0.3 * vk).toFixed(3)})`);
  m.fillStyle = vg;
  m.fillRect(0, 0, W, H);
  const tv = m.createLinearGradient(0, 0, 0, H);
  tv.addColorStop(0, `rgba(0,0,0,${(0.5 * vk).toFixed(3)})`);
  tv.addColorStop(0.17, `rgba(0,0,0,${(0.16 * vk).toFixed(3)})`);
  tv.addColorStop(0.3, 'rgba(0,0,0,0)');
  tv.addColorStop(0.8, 'rgba(0,0,0,0)');
  tv.addColorStop(0.86, `rgba(0,0,0,${(0.3 * vk).toFixed(3)})`);
  tv.addColorStop(1, `rgba(0,0,0,${(0.6 * vk).toFixed(3)})`);
  m.fillStyle = tv;
  m.fillRect(0, 0, W, H);
  if (!noiseCv) {
    noiseCv = document.createElement('canvas');
    noiseCv.width = noiseCv.height = 256;
    const n = noiseCv.getContext('2d'), id = n.createImageData(256, 256), r = rng(555);
    for (let i = 0; i < 65536; i++) {
      const v = 128 + (r() - 0.5) * 110;
      id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v;
      id.data[i * 4 + 3] = 255;
    }
    n.putImageData(id, 0, 0);
  }
  const ox = Math.floor(hash1(frame * 1.37) * 256), oy = Math.floor(hash1(frame * 2.11 + 5) * 256);
  m.save();
  m.globalCompositeOperation = 'overlay';
  m.globalAlpha = SK.grain;
  m.translate(-ox, -oy);
  m.fillStyle = m.createPattern(noiseCv, 'repeat');
  m.fillRect(ox, oy, W, H);
  m.restore();
  if (S.fade > 0.001) {
    m.fillStyle = `rgba(0,0,0,${clamp(S.fade).toFixed(4)})`;
    m.fillRect(0, 0, W, H);
  }
}
