/* 信息层 v14 · 导航绘制（微地图 / 转向箭头 / 导航卡 / 灯环标签位）
 * 微地图：406×135 @ 1249,74，SS=3；三级路网 1.0/0.09 · 1.4/0.16 · 2.0/0.28；主干道虚线 5/5；圆角 r10 路线 6/0.10 + 3/0.92；墨框 1255–1649×80–202。
 * 转向箭头：88×88 @ 1720,77（T2 428,77），线宽 2、圆头圆角、SS=3；墨框 1736–1801×85–158，与 y170–173 中心刻度、y172 发丝线重叠 0px。
 * 导航卡：640×152 落位框，无壳；卡内四件（箭头 / 距离 / 前方·右转 / 路名）任何必填缺失则整组不出。 */
(function (root) {
  const INFO = (root.INFO = root.INFO || {});
  const C = INFO.CFG || {};
  const D = C.DAY || {};
  const MG = C.MAP_GFX || {};
  const MAP = C.MAP || { x: 1249, y: 74, w: 406, h: 135 };
  const AR = C.ARROW || { w: 88, h: 88, xT1: 1720, yT1: 77, xT2: 428, yT2: 77, lw: 2, ss: 3 };
  const SS = MG.ss || 3;

  const ROADS = {
    main: [
      [[0, 44.5], [406, 44.5]], [[0, 96.5], [406, 96.5]],
      [[104.5, 0], [104.5, 135]], [[270.5, 0], [270.5, 135]]
    ],
    secondary: [
      [[0, 70.5], [406, 70.5]], [[180.5, 0], [180.5, 135]]
    ],
    minor: [
      [[0, 20.5], [406, 20.5]], [[0, 118.5], [406, 118.5]],
      [[40.5, 0], [40.5, 135]], [[340.5, 0], [340.5, 135]]
    ]
  };

  let mapCv = null, arrowCv = null, arrowBoostCv = null;

  function mapCanvas() {
    if (!mapCv) { mapCv = document.createElement('canvas'); mapCv.width = MAP.w * SS; mapCv.height = MAP.h * SS; }
    return mapCv;
  }
  function arrowCanvas() {
    if (!arrowCv) { arrowCv = document.createElement('canvas'); arrowCv.width = AR.w * (AR.ss || 3); arrowCv.height = AR.h * (AR.ss || 3); }
    return arrowCv;
  }
  function arrowBoostCanvas() {
    if (!arrowBoostCv) { arrowBoostCv = document.createElement('canvas'); arrowBoostCv.width = AR.w * (AR.ss || 3); arrowBoostCv.height = AR.h * (AR.ss || 3); }
    return arrowBoostCv;
  }

  function drawNetwork(c) {
    const day = INFO.skin === 'day';
    const tier = MG.tiers || { minor: [1.0, 0.09], secondary: [1.4, 0.16], main: [2.0, 0.28] };
    c.lineCap = 'butt';
    c.lineJoin = 'round';
    for (const name of ['minor', 'secondary', 'main']) {
      const [lw, a] = tier[name];
      c.strokeStyle = day ? `rgba(31,51,72,${Math.min(0.72, a * 1.6)})` : `rgba(200,220,255,${a})`;
      c.lineWidth = lw;
      c.beginPath();
      for (const seg of ROADS[name]) { c.moveTo(seg[0][0], seg[0][1]); c.lineTo(seg[1][0], seg[1][1]); }
      c.stroke();
    }
    /* 主干道中心虚线：1.0 / α0.22 / 实 5 空 5（只画在四条主干道上） */
    const ld = MG.laneDash || { lw: 1, dash: 5, gap: 5, alpha: 0.22 };
    c.setLineDash([ld.dash, ld.gap]);
    c.lineWidth = ld.lw;
    c.strokeStyle = day ? `rgba(31,51,72,${Math.min(0.76, ld.alpha * 1.7)})` : `rgba(220,235,255,${ld.alpha})`;
    c.beginPath();
    c.moveTo(0, 44.5); c.lineTo(406, 44.5);
    c.moveTo(0, 96.5); c.lineTo(406, 96.5);
    c.moveTo(104.5, 0); c.lineTo(104.5, 135);
    c.moveTo(270.5, 0); c.lineTo(270.5, 135);
    c.stroke();
    c.setLineDash([]);
    /* 右转路口：3 条斑马线 + 停止线 */
    const cw = MG.crosswalk || { n: 3, ys: [55.5, 58.5, 61.5], x0: 94.5, x1: 114.5, lw: 1.2, alpha: 0.30, stop: [64.5, 0.34] };
    c.lineWidth = cw.lw;
    c.strokeStyle = day ? `rgba(31,51,72,${Math.min(0.8, cw.alpha * 1.9)})` : `rgba(255,255,255,${cw.alpha})`;
    c.beginPath();
    for (const y of cw.ys) { c.moveTo(cw.x0, y); c.lineTo(cw.x1, y); }
    c.stroke();
    c.strokeStyle = day ? `rgba(31,51,72,${Math.min(0.9, cw.stop[1] * 1.9)})` : `rgba(255,255,255,${cw.stop[1]})`;
    c.beginPath(); c.moveTo(cw.x0, cw.stop[0]); c.lineTo(cw.x1, cw.stop[0]); c.stroke();
  }

  function drawRoute(c) {
    const day = INFO.skin === 'day';
    const R = MG.route || { start: [104.5, 122], corner: [104.5, 44.5], radius: 10, end: [384.5, 44.5], bed: [6.0, 0.10], core: [3.0, 0.92] };
    const [sx, sy] = R.start, [cx0, cy0] = R.corner, [ex, ey] = R.end, rad = R.radius;
    const path = () => {
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(cx0, cy0 + rad);
      c.arc(cx0 + rad, cy0 + rad, rad, Math.PI, Math.PI * 1.5);
      c.lineTo(ex, ey);
    };
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.strokeStyle = day ? `rgba(31,51,72,${Math.min(0.9, R.bed[1] * 2.2)})` : `rgba(255,244,226,${R.bed[1]})`;
    c.lineWidth = R.bed[0];
    path(); c.stroke();
    c.strokeStyle = day ? (D.laneEdge || '#1F3348') : `rgba(255,244,226,${R.core[1]})`;
    c.lineWidth = R.core[0];
    c.shadowBlur = 0;   // 信息层不发光
    path(); c.stroke();
    /* 起点 / 终点 */
    const sd = MG.startDot || [3.0, 0.82];
    c.fillStyle = day ? (D.inkPrimary || '#0B1220') : `rgba(255,255,255,${sd[1]})`;
    c.beginPath(); c.arc(sx, sy, sd[0], 0, Math.PI * 2); c.fill();
    const DT = MG.dest || { halo: [14, 0.16], ring: [5.0, 1.6, 0.92], dot: [1.8, 0.96] };
    const hg = c.createRadialGradient(ex, ey, 0, ex, ey, DT.halo[0]);
    hg.addColorStop(0, day ? `rgba(31,51,72,${Math.min(0.5, DT.halo[1] * 2.2)})` : `rgba(255,236,206,${DT.halo[1]})`);
    hg.addColorStop(1, day ? 'rgba(31,51,72,0)' : 'rgba(255,236,206,0)');
    c.fillStyle = hg;
    c.beginPath(); c.arc(ex, ey, DT.halo[0], 0, Math.PI * 2); c.fill();
    c.strokeStyle = day ? (D.laneEdge || '#1F3348') : `rgba(255,255,255,${DT.ring[2]})`;
    c.lineWidth = DT.ring[1];
    c.beginPath(); c.arc(ex, ey, DT.ring[0], 0, Math.PI * 2); c.stroke();
    c.fillStyle = day ? (D.inkPrimary || '#0B1220') : `rgba(255,255,255,${DT.dot[1]})`;
    c.beginPath(); c.arc(ex, ey, DT.dot[0], 0, Math.PI * 2); c.fill();
  }

  /* 微地图：o = {x, y, w, h, alpha}；alpha 为整体倍率 */
  function drawMiniMap(ctx, o, alpha) {
    if (!(alpha > 0.003)) return;
    const x0 = o && o.x != null ? o.x : MAP.x;
    const y0 = o && o.y != null ? o.y : MAP.y;
    const w = (o && o.w) || MAP.w, h = (o && o.h) || MAP.h;
    const cv = mapCanvas();
    const c = cv.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, cv.width, cv.height);
    c.setTransform(SS, 0, 0, SS, 0, 0);
    drawNetwork(c);
    drawRoute(c);
    /* 四边渐隐：左右各约 6px、上下约 7px，墨框落在 1255–1649 × 80–202 */
    c.globalCompositeOperation = 'destination-in';
    let g = c.createLinearGradient(0, 0, MAP.w, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.015, 'rgba(0,0,0,1)');
    g.addColorStop(0.985, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, MAP.w, MAP.h);
    g = c.createLinearGradient(0, 0, 0, MAP.h);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.045, 'rgba(0,0,0,1)');
    g.addColorStop(0.955, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, MAP.w, MAP.h);
    c.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(cv, x0, y0, w, h);
    ctx.restore();
  }

  /* 转向箭头：o = {x, y, w, h, nudge}，x/y 为盒左上角 */
  function drawTurnArrow(ctx, o, alpha, nudge, boost) {
    if (!(alpha > 0.003)) return;
    const w = (o && o.w) || AR.w, h = (o && o.h) || AR.h;
    const x0 = (o && o.x != null) ? o.x : AR.xT1;
    const y0 = (o && o.y != null) ? o.y : AR.yT1;
    const s3 = AR.ss || 3;
    const cv = arrowCanvas();
    const c = cv.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, cv.width, cv.height);
    c.setTransform((w / AR.w) * s3, 0, 0, (h / AR.h) * s3, 0, 0);
    const P = AR.path || { vx: 17, y0: 81, y1: 40, r: 14, x1: 60, head: [[58, 10], [80, 26], [58, 42]] };
    c.strokeStyle = INFO.skin === 'day' ? (D.inkPrimary || '#0B1220') : '#f6f8ff';
    c.lineWidth = AR.lw || 2;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.shadowBlur = 0;   // 信息层不发光
    c.beginPath();
    c.moveTo(P.vx, P.y0);
    c.lineTo(P.vx, P.y1);
    c.arc(P.vx + P.r, P.y1, P.r, Math.PI, Math.PI * 1.5);
    c.lineTo(P.x1, P.y1 - P.r);
    c.stroke();
    c.beginPath();
    c.moveTo(P.head[0][0], P.head[0][1]);
    c.lineTo(P.head[1][0], P.head[1][1]);
    c.lineTo(P.head[2][0], P.head[2][1]);
    c.stroke();
    c.shadowBlur = 0;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const b = Math.max(0, Math.min(1, boost || 0));
    if (b > 0.002 && alpha < 0.999) {
      /* 路口/转向值变化按需提亮 + 淡变：先在离屏把底字形与 add 光叠好，再整体乘 alpha。
       * 避免「先分别乘 alpha 再 lighter」在满 α 处顶到 1 造成淡变曲线前平后陡（单帧 Δα 超 0.12）；
       * 满 α 静止帧仍走原路径，画面与改前逐像素一致。 */
      const bc = arrowBoostCanvas();
      const bx = bc.getContext('2d');
      bx.setTransform(1, 0, 0, 1, 0, 0);
      bx.globalCompositeOperation = 'source-over';
      bx.globalAlpha = 1;
      bx.clearRect(0, 0, bc.width, bc.height);
      bx.drawImage(cv, 0, 0);
      bx.globalCompositeOperation = 'lighter';
      bx.globalAlpha = 0.144 * b;
      bx.drawImage(cv, 0, 0);
      bx.globalCompositeOperation = 'source-over';
      bx.globalAlpha = 1;
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.drawImage(bc, x0 + (nudge || 0), y0, w, h);
    } else {
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.drawImage(cv, x0 + (nudge || 0), y0, w, h);
      if (b > 0.002) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(1, alpha * 0.144 * b);
        ctx.drawImage(cv, x0 + (nudge || 0), y0, w, h);
      }
    }
    ctx.restore();
  }

  /* 导航卡：箭头 + 距离 + 「前方 · 右转」微标签（§4.2.1 左 1836 / 基线 100 / 20 号 / α0.76）；
   * 路名仍按 v7 删除，左侧空位留白。
   * g = {alpha, cardX, compactMix, data:{turn,distanceM}}
   * compactMix：0 = T1-nav（距离 88 / 单位 30），1 = T2 驾驶位（距离 60 / 单位 20）；
   * 中间值用于 T1↔T2 既有 1500ms 迁移内两档右对齐交叉淡变（右缘固定，无位移/缩放）。 */
  function drawNavCard(ctx, g) {
    const a = g.alpha;
    if (!(a > 0.003)) return;
    const cardX = g.cardX != null ? g.cardX : 1696;
    const mix = Math.max(0, Math.min(1, g.compactMix != null ? g.compactMix : 0));
    const distRight = cardX + 616;
    const showTurn = g.showTurn !== false;
    const ax = g.arrowX != null ? g.arrowX : cardX + 24;
    const oldLabelX = cardX + 140;
    const newLabelX = Math.max(oldLabelX, ax + AR.w + 20);
    /* 有转向箭头时标签让开箭头墨框（+20px）；无箭头（巡航）保持原位。
     * 影片边界交接可用 g.navFx 指定旧/新标签与箭头的分相淡变（不改变静态锚点） */
    const fx = g.navFx || null;
    const useNewAnchor = fx ? (fx.newAnchor === true || showTurn) : showTurn;
    const labelX = useNewAnchor ? newLabelX : oldLabelX;
    const d = g.data || {};
    const dist = Math.max(0, Math.round(Number(d.distanceM || 0)));
    const hlD = g.hlDist || 0;
    const drawScale = (key, unitKey, w) => {
      if (!(w > 0.003)) return;
      const sp = INFO.sprites.get(key), unit = INFO.sprites.get(unitKey);
      const total = (sp ? sp.visW : 0) + 8 + (unit ? unit.visW : 0);
      const left = distRight - total;
      if (sp) INFO.sprites.drawHL(ctx, key, left + sp.visW / 2, 152, a * w, hlD);
      if (unit) INFO.sprites.drawHL(ctx, unitKey, left + (sp ? sp.visW : 0) + 8 + unit.visW / 2, 152, a * w, hlD);
    };
    drawScale('dist:' + dist, 'unit', 1 - mix);
    drawScale('distT2:' + dist, 'unitT2', mix);
    /* 巡航没有转向指令：showTurn=false 时不画转弯箭头；若距离也缺则上层 navCard α=0 整卡不出 */
    const arrowK = fx && fx.arrow != null ? Math.max(0, Math.min(1, fx.arrow)) : (showTurn ? 1 : 0);
    if (arrowK > 0.0005) {
      drawTurnArrow(ctx, { x: ax, y: AR.yT1, w: AR.w, h: AR.h }, a * arrowK, 0, g.hlTurn || 0);
    }
    const nl = INFO.sprites.get('navLabel');
    if (nl) {
      const labelK = fx && fx.label != null ? Math.max(0, Math.min(1, fx.label)) : 1;
      if (labelK > 0.0005) INFO.sprites.draw(ctx, 'navLabel', labelX + nl.visW / 2, 100, 0.93 * a * labelK);
      if (fx && fx.oldLabel > 0.0005) INFO.sprites.draw(ctx, 'navLabel', oldLabelX + nl.visW / 2, 100, 0.93 * a * Math.min(1, fx.oldLabel));
    }
  }

  INFO.nav = { drawMiniMap, drawTurnArrow, drawNavCard, ROADS, SS };
})(typeof window !== 'undefined' ? window : globalThis);
