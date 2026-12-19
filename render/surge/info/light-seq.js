/* 信息层 · 红绿灯三态演示序列（green → amber → red → green）
 * 仅演示用：复用 ring.js 既有 A++ v3 紧凑环几何（环心 781,72 / r20 / 3.6px 轨 / 4.0px 亮弧 / 24° 缺口 / 336° 弧），不新画形态。
 * 真实车信号仍无独立通道（未接）；本模块只供演示与样张，不接入、不伪造实车数据。
 *
 * 时间轴（4.00s @60fps = 240 帧）：
 *   0.00–0.80 绿稳态 / 0.80–1.10 绿→黄 / 1.10–1.80 黄稳态 / 1.80–2.10 黄→红 /
 *   2.10–2.80 红稳态 / 2.80–3.10 红→绿 / 3.10–4.00 绿稳态
 * 交叉淡变 300ms（18 帧 @60fps，≥140ms）：线性，逐帧 Δα = 1/18 = 0.0556（5.56% / 14.17/255）≤ 40。
 * 三态共用 remainSec=4 / totalSec=9（弧长一致，只做颜色/透明度交叉淡变）；黄灯 remainSec 非空但 D-21 不出数字。 */
(function (root) {
  const INFO = (root.INFO = root.INFO || {});
  const FPS = 60;
  const DURATION = 4.0;
  const CROSSFADE_MS = 300;
  const REMAIN = 4;
  const TOTAL = 9;
  const COLORS = {
    green: { key: 'green', css: 'rgb(96,226,190)' },
    amber: { key: 'amber', css: 'rgb(232,180,90)' },
    red: { key: 'red', css: 'rgb(224,106,94)' }
  };
  const PHASES = [
    { start: 0.0, end: 0.8, type: 'steady', key: 'green' },
    { start: 0.8, end: 1.1, type: 'mix', from: 'green', to: 'amber' },
    { start: 1.1, end: 1.8, type: 'steady', key: 'amber' },
    { start: 1.8, end: 2.1, type: 'mix', from: 'amber', to: 'red' },
    { start: 2.1, end: 2.8, type: 'steady', key: 'red' },
    { start: 2.8, end: 3.1, type: 'mix', from: 'red', to: 'green' },
    { start: 3.1, end: 4.0, type: 'steady', key: 'green' }
  ];

  function layer(key, alpha) {
    const c = COLORS[key];
    return {
      key,
      colorKey: c.key,
      colorCss: c.css,
      remainSec: REMAIN,
      totalSec: TOTAL,
      showNumber: key !== 'amber', // D-21：三色中仅黄灯不出数字
      alpha
    };
  }

  function alphaMap(t) {
    const tt = Math.max(0, Math.min(DURATION, t));
    let ph = PHASES[PHASES.length - 1];
    for (const p of PHASES) {
      if (tt >= p.start && tt < p.end) { ph = p; break; }
      if (tt === DURATION && p === PHASES[PHASES.length - 1]) ph = p;
    }
    const out = { green: 0, amber: 0, red: 0 };
    if (ph.type === 'steady') out[ph.key] = 1;
    else {
      const w = Math.max(0, Math.min(1, (tt - ph.start) / (ph.end - ph.start)));
      out[ph.from] = 1 - w;
      out[ph.to] = w;
    }
    return out;
  }

  function at(t) {
    const a = alphaMap(t);
    const layers = [];
    for (const key of ['green', 'amber', 'red']) {
      if (a[key] > 0.003) layers.push(layer(key, a[key]));
    }
    if (!layers.length) layers.push(layer('green', 1));
    const tt = Math.max(0, Math.min(DURATION, t));
    let phase = PHASES[PHASES.length - 1];
    for (const p of PHASES) {
      if (tt >= p.start && tt < p.end) { phase = p; break; }
      if (tt === DURATION && p === PHASES[PHASES.length - 1]) phase = p;
    }
    const labels = { green: '绿灯', amber: '黄灯', red: '红灯' };
    return {
      t: tt,
      phase,
      layers,
      alpha: a,
      label: phase.type === 'steady' ? labels[phase.key] : (labels[phase.from] + '→' + labels[phase.to])
    };
  }

  function selfTest() {
    const frames = Math.round(DURATION * FPS);
    let maxDelta = 0;
    let prev = alphaMap(0);
    const transitions = [];
    for (let f = 1; f < frames; f++) {
      const cur = alphaMap(f / FPS);
      let d = 0;
      for (const k of ['green', 'amber', 'red']) d = Math.max(d, Math.abs(cur[k] - prev[k]));
      if (d > maxDelta) maxDelta = d;
      if (d > 1e-9) transitions.push({ f, t: +(f / FPS).toFixed(4), deltaAlpha: +d.toFixed(6) });
      prev = cur;
    }
    const a = at(1.45);
    return {
      durationSec: DURATION,
      fps: FPS,
      frames,
      crossfadeMs: CROSSFADE_MS,
      crossfadeFrames: Math.round(CROSSFADE_MS * FPS / 1000),
      maxDeltaAlpha: +maxDelta.toFixed(6),
      maxDeltaAlphaPercent: +(maxDelta * 100).toFixed(3),
      maxDeltaAlpha255: +(maxDelta * 255).toFixed(2),
      deltaAlphaUnder40: maxDelta <= 40,
      amberSample: {
        t: 1.45,
        key: a.layers[0].key,
        remainSec: a.layers[0].remainSec,
        showNumber: a.layers[0].showNumber,
        alpha: a.alpha
      },
      steps: [
        { key: 'green', t: 0.4, frame: 24 },
        { key: 'amber', t: 1.45, frame: 87 },
        { key: 'red', t: 2.45, frame: 147 },
        { key: 'green', t: 3.55, frame: 213 }
      ]
    };
  }

  INFO.lightSeq = {
    FPS, DURATION, CROSSFADE_MS, REMAIN, TOTAL, COLORS, PHASES,
    at, alphaMap, selfTest
  };
})(typeof window !== 'undefined' ? window : globalThis);
