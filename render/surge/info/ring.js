/* 信息层 v14 · 红绿灯灯环（3× 离屏超采样）
 * 几何：r=36、亮弧 4.5px、暗轨 3.6px、12 点固定缺口 24°（−102°…−78°）、只在 336° 内绘制、lineCap=butt。
 * v14 恢复 v6.1 柔光：shadowColor GO 0.80、最终画幅 shadowBlur 14 —— SS=3 离屏上下文必须写 42（§7 第 41 条）。
 * 数字按实测墨框几何居中；灯色有效但 remainSec=null 时只出 0.30 暗轨 + 灯色标签，不出数字 / 剩余弧。 */
(function (root) {
  const INFO = (root.INFO = root.INFO || {});
  const C = INFO.CFG || {};
  const RG = C.RING_GFX || { r: 36, w: 3.6, arcW: 4.5, gapDeg: 24, startDeg: -78, sweepDeg: 336, trackAlpha: 0.30, ss: 3, glow: { color: 'rgba(96,226,190,0.80)', blur: 42 } };
  const RING = C.RING || { r: 36, cy: 172 };
  const D = C.DAY || {};
  const SS = RG.ss || 3;
  const RAD = Math.PI / 180;
  const canvases = new Map();

  function offscreen(w, h) {
    const key = w + 'x' + h;
    let cv = canvases.get(key);
    if (!cv) { cv = document.createElement('canvas'); cv.width = w; cv.height = h; canvases.set(key, cv); }
    return cv;
  }

  /* opts: { cx, cy, r, remainSec, totalSec, colorCss, showNumber, glowMul, profile, labels } */
  function draw(ctx, opts, alpha) {
    if (!(alpha > 0.003)) return;
    const o = opts || {};
    const r = o.r || RING.r || 36;
    const cy = o.cy || RING.cy || 172;
    const cx = o.cx;
    const size = RG.span || 128; /* v15 D2c：92/124 → 128，避免轴向柔光被画幅裁切 */
    const half = size / 2;
    const cv = offscreen(size * SS, size * SS);
    const c = cv.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, cv.width, cv.height);
    c.setTransform(SS, 0, 0, SS, 0, 0);
    c.translate(half, half);
    c.lineCap = RG.cap || 'butt';

    const day = INFO.skin === 'day';
    const cycle = o.colorKey || 'green';
    const color = day
      ? (cycle === 'red' ? (D.red || '#A32626') : cycle === 'amber' ? (D.amber || '#8A5A00') : (D.go || '#0A6F5C'))
      : (o.colorCss || 'rgb(96,226,190)');
    const a0 = (RG.startDeg) * RAD, sweep = (RG.sweepDeg) * RAD;
    /* 暗轨：336° 以内，白 / 灯色 α0.30；日间为深灰蓝实色轨 #5B6F85 */
    c.beginPath();
    c.arc(0, 0, r, a0, a0 + sweep);
    c.lineWidth = RG.w;
    c.strokeStyle = day ? (o.trackColor || D.ringTrack || '#5B6F85') : (o.trackColor || `rgba(255,255,255,${o.trackAlpha != null ? o.trackAlpha : RG.trackAlpha})`);
    c.stroke();

    /* 亮弧：剩余比例 × 336°，4.5px + GO 柔光（SS 下 blur 42） */
    const total = o.totalSec > 0 ? o.totalSec : 20;
    const remain = (typeof o.remainSec === 'number' && Number.isFinite(o.remainSec)) ? Math.max(0, o.remainSec) : null;
    if (remain != null) {
      const frac = Math.min(1, remain / total);
      if (frac > 0.0001) {
        c.save();
        c.beginPath();
        c.arc(0, 0, r, a0, a0 + sweep * frac);
        c.lineWidth = RG.arcW || 4.5;
        c.strokeStyle = color;
        /* 语义元素发光配额：灯环亮弧 4.5px + GO 柔光；SS=3 离屏上下文写 42（=14×SS，v16 §2.6② 原值）
         * 日间皮 D-22 / §11.1：day 关闭 shadowBlur */
        const glowCss = /^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/.exec(color);
        c.shadowColor = day ? 'transparent' : (o.glowColor || (glowCss ? `rgba(${glowCss[1]},${glowCss[2]},${glowCss[3]},0.80)` : RG.glow.color));
        c.shadowBlur = day ? 0 : (RG.glow.blur || 42) * (o.glowMul != null ? o.glowMul : 1);
        c.stroke();
        c.restore();
      }
    }

    ctx.save();
    ctx.globalAlpha = alpha;
    const dst = size;
    ctx.drawImage(cv, cx - half, cy - half, dst, dst);
    ctx.restore();

    /* 数字：Saira 42 / 500，墨框几何居中（基线由墨框反算，画在 cy+14）
     * D-21：三色中仅黄灯不出数字（无论 remainSec 是否有值都不绘制、不占位） */
    if (remain != null && cycle !== 'amber' && o.showNumber !== false) {
      const n = Math.max(1, Math.min(9, Math.ceil(remain)));
      INFO.sprites.drawHL(ctx, 'light:' + n, cx, cy + 14, alpha, o.boostNum || 0);
    }

    /* v7 灯环组只留「绿灯 + 秒数」：「前方路口」标签已删除（环与数字几何不动） */
    if (o.labels === false) return;
    const labelKey = 'goLabel:' + cycle;
    if (o.profile === 'film') {
      const sp = INFO.sprites.get(labelKey);
      if (sp) INFO.sprites.drawHL(ctx, labelKey, cx + r + 20 + sp.visW / 2, cy - 12, alpha, o.boostLabel || 0);
    } else {
      INFO.sprites.drawHL(ctx, labelKey, cx, o.goBase != null ? o.goBase : 130, alpha, o.boostLabel || 0);
    }
  }

  /* 仅供自测：在透明画布上量缺口与环宽 */
  function geometry(opts, alpha) {
    const cv = document.createElement('canvas');
    cv.width = (C.W || 4032); cv.height = (C.H || 284);
    const c = cv.getContext('2d');
    draw(c, opts, alpha == null ? 1 : alpha);
    return cv;
  }

  INFO.ring = { draw, geometry, SS };
})(typeof window !== 'undefined' ? window : globalThis);
