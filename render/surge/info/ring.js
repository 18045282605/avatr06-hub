/* 信息层 · 红绿灯灯环（3× 离屏超采样）
 * A++ v3 定稿（T1/T2/R 统一）：环心 (781,72)、r=20、亮弧 4.0px、暗轨 3.6px、24° 固定缺口、336° 弧域、lineCap=butt；
 *   数字 25/500 语义色（基线 cy+9），标签 20/400（绿灯夜 GO α0.92 / 日 #044438，基线 116 位于环下）。
 *   夜墨实测 [759,50,802,117]（无宽柔光外溢）；日墨 [756,49,802,121]（含轻投影 blur 4.5 / dy 1，右缘裁至 802≤803）。
 * 旧 r=36 / cy=172 全宽布局由 A++ v3 紧凑环取代；未传 profile='d32' 时保留旧几何给兼容自测。
 * D-21：黄灯不出数字、不占位；灯色有效但 remainSec=null 时只出暗轨 + 灯色标签。 */
(function (root) {
  const INFO = (root.INFO = root.INFO || {});
  const C = INFO.CFG || {};
  const RG = C.RING_GFX || { r: 20, w: 3.6, arcW: 4.0, gapDeg: 24, startDeg: -78, sweepDeg: 336, trackAlpha: 0.30, ss: 3, glow: { color: 'rgba(96,226,190,0.80)', blur: 42 } };
  const D32 = (RG.d32) || { r: 20, cy: 72, w: 3.6, arcW: 4.0, numberSize: 25, numberDy: 9, labelBase: 116 };
  const RING = C.RING || { r: 20, cy: 72 };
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
    const compact = o.profile === 'd32';
    const r = o.r || (compact ? D32.r : (RING.r || 20));
    const cy = o.cy != null ? o.cy : (compact ? D32.cy : (RING.cy || 72));
    const cx = o.cx;
    const trackW = compact ? D32.w : RG.w;
    const arcW = compact ? D32.arcW : (RG.arcW || 4.0);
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
    c.lineWidth = trackW;
    c.strokeStyle = day ? (o.trackColor || D.ringTrack || '#5B6F85') : (o.trackColor || `rgba(255,255,255,${o.trackAlpha != null ? o.trackAlpha : RG.trackAlpha})`);
    if (compact && day) {
      /* A++ v3 日间：整环（轨 + 弧）轻投影 feDropShadow #0B1220 α.22 → 日墨 [756,49,802,121] */
      c.shadowColor = 'rgba(11,18,32,0.22)'; c.shadowBlur = 4.5 * SS; c.shadowOffsetY = 1 * SS;
    }
    c.stroke();
    c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0;

    /* 亮弧：剩余比例 × 336°，4.5px + GO 柔光（SS 下 blur 42） */
    const total = o.totalSec > 0 ? o.totalSec : 20;
    const remain = (typeof o.remainSec === 'number' && Number.isFinite(o.remainSec)) ? Math.max(0, o.remainSec) : null;
    if (remain != null) {
      const frac = Math.min(1, remain / total);
      if (frac > 0.0001) {
        c.save();
        c.beginPath();
        c.arc(0, 0, r, a0, a0 + sweep * frac);
        c.lineWidth = arcW;
        c.strokeStyle = color;
        /* A++ v3 紧凑环：夜间不加宽柔光（实测夜墨 [759,50,802,117] 仅 1px 抗锯齿边）；
         * 日间加轻投影（#0B1220 α.22 / blur 4.5 / dy 1 → 实测日墨 [756,49,802,121]）。
         * 旧 r36 路径：语义元素发光配额（SS=3 离屏写 42=14×SS），day 关闭。 */
        const glowCss = /^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/.exec(color);
        if (compact) {
          /* A++ v3 日间投影只由暗轨（整 336° 环）投一次，亮弧不重复投影，避免右侧阴影叠深/外扩 1px */
          c.shadowColor = 'transparent';
          c.shadowBlur = 0;
          c.shadowOffsetY = 0;
        } else {
          c.shadowColor = day ? 'transparent' : (o.glowColor || (glowCss ? `rgba(${glowCss[1]},${glowCss[2]},${glowCss[3]},0.80)` : RG.glow.color));
          c.shadowBlur = day ? 0 : (RG.glow.blur || 42) * (o.glowMul != null ? o.glowMul : 1);
        }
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
      if (compact) {
        INFO.sprites.drawExact(ctx, 'lightD32:' + cycle + ':' + n, cx, o.numBase != null ? o.numBase : cy + D32.numberDy, alpha);
        if ((o.boostNum || 0) > 0.002 && INFO.skin !== 'day') {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          INFO.sprites.drawExact(ctx, 'lightD32:' + cycle + ':' + n, cx, o.numBase != null ? o.numBase : cy + D32.numberDy, alpha * 0.24 * Math.min(1, o.boostNum));
          ctx.restore();
        }
      } else {
        INFO.sprites.drawHL(ctx, 'light:' + n, cx, cy + 14, alpha, o.boostNum || 0);
      }
    }

    /* v7 灯环组只留「绿灯 + 秒数」：「前方路口」标签已删除（环与数字几何不动） */
    if (o.labels === false) return;
    if (compact) {
      const labelBase = o.goBase != null ? o.goBase : D32.labelBase;
      ctx.save();
      if (day) { ctx.shadowColor = 'rgba(11,18,32,0.22)'; ctx.shadowBlur = 5.5; ctx.shadowOffsetY = 1.5; }
      INFO.sprites.drawExact(ctx, 'goLabelD32:' + cycle, cx, labelBase, alpha);
      ctx.restore();
      if ((o.boostLabel || 0) > 0.002 && !day) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        INFO.sprites.drawExact(ctx, 'goLabelD32:' + cycle, cx, labelBase, alpha * 0.24 * Math.min(1, o.boostLabel));
        ctx.restore();
      }
      return;
    }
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
