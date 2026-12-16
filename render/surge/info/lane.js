/* 信息层 v14 · 车道示意（v13 基线 + v6.1 发光层，只补不删）
 * 基线：5 箭头（推荐 1.0 / 其余 0.30，44×64，底压发丝线 y172）+ 4 条 1px/α0.12 虚线，一条不删。
 * 发光层：404×100 离屏 @ (x0,122)，插在虚线之后、箭头之前；自车车道暖白 3 档渐变（0/0.11/0.03，宽 84）、
 * 推荐车道两侧 2px/α0.90 + shadowBlur9、相邻 1.5px/α0.56 实10空10（x=cx±126）、外缘 1.3px/α0.34（x=cx±196）、
 * 三角自车标中心 (cx−11.5,184) + shadowBlur12、四边渐隐（纵向 0/0.14/0.78/1、横向 0/0.012/0.988/1）。 */
(function (root) {
  const INFO = (root.INFO = root.INFO || {});
  const C = INFO.CFG || {};
  const LG = C.LANE_GLOW || {};
  const CFG_LANE = C.LANE || { x: 1250, y: 96, w: 404, h: 100, unit: 68, step: 84 };
  const BASE = C.LANE_BASE || { arrowW: 44, arrowH: 64, arrowY: 108, inset: 12, unit: 68, step: 84, own: 1.0, other: 0.30 };
  const GAIN = LG.gain || 1;
  function scl(css) {
    if (GAIN === 1) return css;
    const m = String(css).match(/rgba?\(([^)]+)\)/);
    if (!m) return css;
    const p = m[1].split(',').map(s => s.trim());
    if (p.length < 4) return css;
    p[3] = Math.min(1, +p[3] * GAIN).toFixed(3);
    return `rgba(${p[0]},${p[1]},${p[2]},${p[3]})`;
  }
  let glowCv = null;

  function glowCanvas() {
    if (!glowCv) { glowCv = document.createElement('canvas'); glowCv.width = LG.w || 404; glowCv.height = LG.h || 100; }
    return glowCv;
  }

  function arrowPath(ctx, x, y, w, h, dir) {
    /* 44×64 单元内箭头：竖段 + 圆角 + 箭头；dir: straight / left / right */
    const cx = x + w / 2, top = y + 8, bottom = y + h - 8;
    ctx.beginPath();
    if (dir === 'left' || dir === 'right') {
      const s = dir === 'left' ? -1 : 1;
      ctx.moveTo(cx + s * (w / 2 - 4), bottom);
      ctx.lineTo(cx + s * (w / 2 - 4), y + h * 0.45);
      ctx.lineTo(cx + s * 8, y + h * 0.45);
      ctx.lineTo(cx + s * 8, y + 8);
      ctx.moveTo(cx + s * 8, y + 8);
      ctx.lineTo(cx + s * 2, y + 15);
      ctx.moveTo(cx + s * 8, y + 8);
      ctx.lineTo(cx + s * 14, y + 15);
    } else {
      ctx.moveTo(cx, bottom);
      ctx.lineTo(cx, top + 8);
      ctx.moveTo(cx, top);
      ctx.lineTo(cx - 7, top + 10);
      ctx.moveTo(cx, top);
      ctx.lineTo(cx + 7, top + 10);
    }
    ctx.stroke();
  }

  function laneDashes(ctx, g) {
    const a = g.alpha;
    if (!(a > 0.003)) return;
    const x0 = g.x0 != null ? g.x0 : CFG_LANE.x;
    const y = g.y != null ? g.y : CFG_LANE.y;
    const h = CFG_LANE.h, step = BASE.step || 84;
    ctx.save();
    ctx.globalAlpha = Math.min(1, a);
    ctx.strokeStyle = `rgba(255,255,255,${BASE.dashAlpha != null ? BASE.dashAlpha : 0.12})`;
    ctx.lineWidth = BASE.dashLw || 1;
    ctx.setLineDash([10, 10]);
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const bx = x0 + 76 + i * step;
      ctx.moveTo(bx, y + 12);
      ctx.lineTo(bx, y + h - 24);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  function laneArrows(ctx, g) {
    const a = g.alpha;
    if (!(a > 0.003)) return;
    const x0 = g.x0 != null ? g.x0 : CFG_LANE.x;
    const y = g.y != null ? g.y : CFG_LANE.y;
    const lanes = g.lanes && g.lanes.length ? g.lanes : [{ dir: 'straight' }, { dir: 'straight' }, { dir: 'straight', recommended: true }, { dir: 'straight' }, { dir: 'straight' }];
    const n = Math.max(1, Math.min(5, lanes.length));
    const totalW = n * (BASE.step || 84) - ((BASE.step || 84) - (BASE.unit || 68));
    const first = x0 + (CFG_LANE.w || 404) / 2 - totalW / 2;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2;
    for (let i = 0; i < n; i++) {
      const l = lanes[i] || {};
      const own = !!l.recommended;
      const ax = first + i * (BASE.step || 84) + (BASE.inset != null ? BASE.inset : 12);
      const ay = g.y != null ? g.y + 12 : (BASE.arrowY || 108);
      ctx.globalAlpha = Math.min(1, a * (own ? (BASE.own || 1) : (BASE.other || 0.3)));
      ctx.strokeStyle = own ? 'rgba(255,246,232,0.96)' : 'rgba(220,232,255,0.92)';
      if (own) { ctx.shadowColor = 'rgba(255,214,170,0.55)'; ctx.shadowBlur = 8; } else ctx.shadowBlur = 0;
      arrowPath(ctx, ax, ay, BASE.arrowW || 44, BASE.arrowH || 64, l.dir || 'straight');
    }
    ctx.restore();
  }

  /* 发光层：404×100 离屏，x0 为车道槽左缘，y 固定 122（槽 y96 + 26） */
  function drawLaneGlow(ctx, g, alphaMul, glowMul) {
    const am = (alphaMul == null ? 1 : alphaMul) * (glowMul == null ? 1 : glowMul);
    if (!(am > 0.003)) return;
    const x0 = g && g.x0 != null ? g.x0 : CFG_LANE.x;
    const cv = glowCanvas();
    const c = cv.getContext('2d');
    const w = LG.w || 404, h = LG.h || 100;
    const cx = w / 2;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w, h);
    /* 自车车道填充：宽 84，纵向 3 档 */
    const fill = LG.fill || { w: 84, stops: [[0, 0], [0.5, 0.11], [1, 0.03]], color: '255,244,226' };
    const grad = c.createLinearGradient(0, 0, 0, h);
    for (const [p, a] of fill.stops) grad.addColorStop(p, `rgba(${fill.color},${Math.min(1, a * GAIN)})`);
    c.fillStyle = grad;
    c.fillRect(cx - fill.w / 2, 0, fill.w, h);
    /* 推荐车道两侧边界 2px/α0.90 + shadowBlur9（gain 提亮至 Σα≥1500） */
    const edge = LG.edge || { dx: 42, lw: 2, color: 'rgba(255,244,226,0.90)', glow: 'rgba(255,214,170,0.75)', blur: 9 };
    c.strokeStyle = scl(edge.color);
    c.lineWidth = edge.lw;
    c.shadowColor = scl(edge.glow);
    c.shadowBlur = edge.blur;
    c.beginPath();
    c.moveTo(cx - edge.dx, 0); c.lineTo(cx - edge.dx, h);
    c.moveTo(cx + edge.dx, 0); c.lineTo(cx + edge.dx, h);
    c.stroke();
    c.shadowBlur = 0;
    /* 相邻车道分隔：1.5px/α0.56 实 10 空 10 */
    const dash = LG.dash || { dx: 126, lw: 1.5, color: 'rgba(200,220,255,0.56)', pattern: [10, 10] };
    c.strokeStyle = scl(dash.color);
    c.lineWidth = dash.lw;
    c.setLineDash(dash.pattern);
    c.beginPath();
    c.moveTo(cx - dash.dx, 0); c.lineTo(cx - dash.dx, h);
    c.moveTo(cx + dash.dx, 0); c.lineTo(cx + dash.dx, h);
    c.stroke();
    c.setLineDash([]);
    /* 道路外缘：1.3px/α0.34 */
    const outer = LG.outer || { dx: 196, lw: 1.3, color: 'rgba(200,220,255,0.34)' };
    c.strokeStyle = scl(outer.color);
    c.lineWidth = outer.lw;
    c.beginPath();
    c.moveTo(cx - outer.dx, 0); c.lineTo(cx - outer.dx, h);
    c.moveTo(cx + outer.dx, 0); c.lineTo(cx + outer.dx, h);
    c.stroke();
    /* 三角自车标：中心 (cx−11.5, 62)（全局 184），shadowBlur12 */
    const car = LG.car || { dx: -11.5, y: 64.5, tri: [[0, -13], [9.5, 9], [0, 4], [-9.5, 9]], glow: 'rgba(255,244,226,0.90)', blur: 12 };
    c.save();
    c.translate(cx + car.dx, car.y);
    c.fillStyle = '#ffffff';
    c.shadowColor = scl(car.glow);
    c.shadowBlur = car.blur;
    c.beginPath();
    c.moveTo(car.tri[0][0], car.tri[0][1]);
    for (let i = 1; i < car.tri.length; i++) c.lineTo(car.tri[i][0], car.tri[i][1]);
    c.closePath();
    c.fill();
    c.restore();
    /* 四边渐隐：destination-in 两次线性梯度 */
    c.globalCompositeOperation = 'destination-in';
    let gx = c.createLinearGradient(0, 0, w, 0);
    const fx = LG.fadeX || [0, 0.012, 0.988, 1];
    gx.addColorStop(fx[0], 'rgba(0,0,0,0)'); gx.addColorStop(fx[1], 'rgba(0,0,0,1)');
    gx.addColorStop(fx[2], 'rgba(0,0,0,1)'); gx.addColorStop(fx[3], 'rgba(0,0,0,0)');
    c.fillStyle = gx; c.fillRect(0, 0, w, h);
    let gy = c.createLinearGradient(0, 0, 0, h);
    const fy = LG.fadeY || [0, 0.14, 0.78, 1];
    gy.addColorStop(fy[0], 'rgba(0,0,0,0)'); gy.addColorStop(fy[1], 'rgba(0,0,0,1)');
    gy.addColorStop(fy[2], 'rgba(0,0,0,1)'); gy.addColorStop(fy[3], 'rgba(0,0,0,0)');
    c.fillStyle = gy; c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.globalAlpha = Math.min(1, am);
    ctx.drawImage(cv, x0, 122);
    ctx.restore();
  }

  function drawLaneBase(ctx, g) {
    laneDashes(ctx, g);
    laneArrows(ctx, g);
  }

  /* 完整车道：虚线 → 发光层 → 箭头（顺序按 §4.2.2） */
  function drawLane(ctx, g) {
    laneDashes(ctx, g);
    drawLaneGlow(ctx, g, g.alphaMul != null ? g.alphaMul : g.alpha, g.glowMul);
    laneArrows(ctx, g);
  }

  INFO.lane = { drawLane, drawLaneBase, drawLaneGlow, laneDashes, laneArrows };
})(typeof window !== 'undefined' ? window : globalThis);
