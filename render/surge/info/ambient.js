/* 信息层 v15 · 沉浸式氛围层（候选 C）
 * z1 内子层：地轨光晕带 + 轻暗晕软垫 + 32 枚漂移粒子；仅 immersive=on 且未被 R/CHG/L3 顶掉时存在。
 * 氛围区锁定 x∈[1216,2816] × y∈[48,236)，区外逐像素 Δ=0；合成顺序：底板 → 软垫 → 亮度层（α_bright）→ 96 号歌词。
 * 不新增可读文字 / 占位 / 图标；不用 filter / backdrop-filter / box-shadow。 */
(function (root) {
  const INFO = (root.INFO = root.INFO || {});
  const C = INFO.CFG || {};
  const A = C.IMM_ATMO || {
    zone: [1216, 2816],
    glow: {
      cx: 2016, cy: 202, rx: 680, ry: 34,
      outer: [196, 218, 255], inner: [255, 243, 228],
      stopsOuter: [[0, 0.78], [0.42, 0.42], [0.78, 0.12], [1, 0]],
      stopsInner: [[0, 0.66], [0.60, 0.22], [1, 0]], innerK: 0.52
    },
    scrim: { cx: 2016, cy: 128, rx: 580, ry: 46, maxAlpha: 0.10, stops: [[0, 1.0], [0.55, 0.58], [1, 0]] },
    particles: {
      n: 32, seed: 20261216, x: [1264, 2768], y: [172, 220], r: [1.5, 3.7],
      trail: [8, 21], b: [0.66, 1.0], ax: [8, 16], tx: [26, 44], ay: 2.0, ty: [9, 16]
    },
    lowBandHz: [20, 120], tau: 0.30, gate: 0.05,
    M: [0.58, 1.0], peakAlpha: 0.18, troughAlpha: 0.1044,
    scrimMod: [0.80, 0.20],
    fadeIn: { start: 120, dur: 360 }, fadeOut: { start: 0, dur: 240 },
    fallbackE: 0.85, reduceMotionE: 0.85
  };
  const W = (C.W || 4032), H = (C.H || 284);
  const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
  const TAU = Math.PI * 2;
  const ZONE = A.zone || [1216, 2816];

  function lcg(seed) {
    let s = seed >>> 0;
    return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }

  /* 固定种子 20261216：每枚依次取 x0 / y0 / r / b / trail / ax / Tx / φx / Ty / φy（共 10 次） */
  const PARTICLES = (() => {
    const P = A.particles || {}, n = P.n || 32, rnd = lcg(P.seed || 20261216);
    const xr = P.x || [1264, 2768], yr = P.y || [172, 220], rr = P.r || [1.5, 3.7];
    const br = P.b || [0.66, 1.0], tr = P.trail || [8, 21], axr = P.ax || [8, 16];
    const txr = P.tx || [26, 44], tyr = P.ty || [9, 16];
    const out = [];
    for (let i = 0; i < n; i++) {
      const x0 = xr[0] + rnd() * (xr[1] - xr[0]);
      const y0 = yr[0] + rnd() * (yr[1] - yr[0]);
      const r = rr[0] + rnd() * (rr[1] - rr[0]);
      const b = br[0] + rnd() * (br[1] - br[0]);
      const trail = tr[0] + rnd() * (tr[1] - tr[0]);
      const ax = axr[0] + rnd() * (axr[1] - axr[0]);
      const Tx = txr[0] + rnd() * (txr[1] - txr[0]);
      const phiX = rnd() * TAU;
      const Ty = tyr[0] + rnd() * (tyr[1] - tyr[0]);
      const phiY = rnd() * TAU;
      out.push({ x0, y0, r, b, trail, ax, Tx, phiX, Ty, phiY, ay: P.ay != null ? P.ay : 2.0 });
    }
    return out;
  })();

  let brightCv = null;
  function brightCanvas() {
    if (!brightCv) { brightCv = document.createElement('canvas'); brightCv.width = W; brightCv.height = H; }
    return brightCv;
  }

  function ellipseGradient(c, cx, cy, rx, ry, stops, rgb, alphaMul) {
    c.save();
    c.translate(cx, cy);
    c.scale(1, ry / rx);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
    const am = alphaMul == null ? 1 : alphaMul;
    for (const [p, a] of stops) g.addColorStop(p, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${(a * am).toFixed(4)})`);
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, rx, 0, TAU);
    c.fill();
    c.restore();
  }

  /* 低频映射：E_raw ∈ [0,1]，阈值 <0.05 归 0，一阶低通 τ=0.30s，M=0.58+0.42·E_low */
  function lowFreqStep(eRaw, eLowPrev, dt) {
    const gate = A.gate != null ? A.gate : 0.05;
    const raw = clamp01(Number(eRaw) || 0);
    const gated = raw < gate ? 0 : raw;
    const prev = clamp01(Number(eLowPrev) || 0);
    const k = 1 - Math.exp(-Math.max(0, dt || 0) / (A.tau || 0.30));
    const eLow = prev + (gated - prev) * k;
    const m0 = (A.M && A.M[0]) || 0.58, m1 = (A.M && A.M[1]) || 1.0;
    const M = m0 + (m1 - m0) * eLow;
    return { eRaw: raw, gated, eLow, M };
  }

  /* fade：进入 120ms 起线性升到 1（360ms 至 480ms）；退出 0–240ms 线性降到 0 */
  function fadeInAt(ms) {
    const fi = A.fadeIn || { start: 120, dur: 360 };
    return clamp01((ms - fi.start) / fi.dur);
  }
  function fadeOutAt(ms) {
    const fo = A.fadeOut || { start: 0, dur: 240 };
    return clamp01(1 - (ms - fo.start) / fo.dur);
  }

  function drawGlow(c) {
    const G = A.glow || {};
    ellipseGradient(c, G.cx, G.cy, G.rx, G.ry, G.stopsOuter, G.outer, 1);
    const k = G.innerK != null ? G.innerK : 0.52;
    ellipseGradient(c, G.cx, G.cy, G.rx * k, G.ry * k, G.stopsInner, G.inner, 1);
  }

  function drawParticles(c, t, frozen) {
    for (const p of PARTICLES) {
      let x = p.x0, y = p.y0;
      if (!frozen) {
        x = p.x0 + p.ax * Math.sin(TAU * t / p.Tx + p.phiX);
        y = p.y0 + p.ay * Math.sin(TAU * t / p.Ty + p.phiY);
      }
      /* 拖尾：x−trail → x 线性渐变椭圆，0 → 0.40·b */
      const gx0 = x - p.trail, gx1 = x;
      const lg = c.createLinearGradient(gx0, 0, gx1, 0);
      lg.addColorStop(0, 'rgba(226,238,255,0)');
      lg.addColorStop(1, `rgba(226,238,255,${(0.40 * p.b).toFixed(4)})`);
      c.fillStyle = lg;
      c.beginPath();
      c.ellipse(x - p.trail / 2, y, p.trail / 2, p.r, 0, 0, TAU);
      c.fill();
      /* 核心：半径 2.4r 径向渐变 */
      const R = 2.4 * p.r;
      const rg = c.createRadialGradient(x, y, 0, x, y, R);
      rg.addColorStop(0, `rgba(246,249,255,${(0.95 * p.b).toFixed(4)})`);
      rg.addColorStop(0.35, `rgba(220,234,255,${(0.46 * p.b).toFixed(4)})`);
      rg.addColorStop(1, 'rgba(200,220,255,0)');
      c.fillStyle = rg;
      c.beginPath();
      c.arc(x, y, R, 0, TAU);
      c.fill();
    }
  }

  /* opts: { fade, eLow, reducedMotion, frozen }；返回实际使用的 α 供自测读取 */
  function draw(ctx, t, opts) {
    opts = opts || {};
    const fade = opts.fade != null ? clamp01(opts.fade) : 1;
    if (!(fade > 0.0001)) return { fade: 0, M: 0, aBright: 0, aScrim: 0, k: 1 };
    const reduced = !!opts.reducedMotion;
    const eLow = opts.eLow != null ? clamp01(opts.eLow) : (reduced ? (A.reduceMotionE != null ? A.reduceMotionE : 0.85) : (A.fallbackE != null ? A.fallbackE : 0.85));
    const m0 = (A.M && A.M[0]) || 0.58, m1 = (A.M && A.M[1]) || 1.0;
    const M = m0 + (m1 - m0) * eLow;
    const peak = A.peakAlpha != null ? A.peakAlpha : 0.18;
    const sm = A.scrimMod || [0.80, 0.20];
    const aBright = peak * fade * M;
    const aScrim = 0.10 * fade * (sm[0] + sm[1] * M);
    const frozen = opts.frozen != null ? !!opts.frozen : reduced;
    const S = A.scrim || {};

    ctx.save();
    ctx.beginPath();
    ctx.rect(ZONE[0], 48, ZONE[1] - ZONE[0], 236 - 48);
    ctx.clip();
    ctx.globalCompositeOperation = 'source-over';
    /* 轻暗晕软垫：纯黑 source-over */
    ellipseGradient(ctx, S.cx, S.cy, S.rx, S.ry, S.stops, [0, 0, 0], aScrim);
    /* 亮度层离屏：先光晕带、后粒子，再整体 α_bright 叠入 */
    const cv = brightCanvas();
    const c = cv.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, W, H);
    c.save();
    c.beginPath();
    c.rect(ZONE[0], 48, ZONE[1] - ZONE[0], 236 - 48);
    c.clip();
    drawGlow(c);
    drawParticles(c, t || 0, frozen);
    c.restore();
    ctx.save();
    ctx.globalAlpha = Math.min(1, aBright);
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(cv, 0, 0);
    ctx.restore();
    ctx.restore();
    return { fade, eLow, M, aBright, aScrim, k: 1 - aScrim };
  }

  INFO.ambient = {
    draw, lowFreqStep, fadeInAt, fadeOutAt,
    particles: PARTICLES, ATMO: A
  };
})(typeof window !== 'undefined' ? window : globalThis);
