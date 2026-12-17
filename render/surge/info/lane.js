/* 信息层 v15 · 车道示意（v13 基线 + v6.1 发光层 + 动态条数 / 转向箭头 / 集合交叉淡化）
 * 基线：箭头（推荐 1.0 / 其余 0.30，38×64，底压发丝线 y172）+ 内部边界 1px/α0.12 虚线。
 * v15 三项：
 *   ① 箭头按 dir 画：straight 直行 / left 左转 / right 右转（竖段折向转向侧，箭头尖指向转向侧）；
 *   ② 条数跟信号走（几条画几条）：自车（推荐）车道恒对齐 cx，其余按 (i−rec)×step 排布；
 *      视窗 = 槽宽内能完整放下的车道（|i−rec| ≤ 2），超出视窗的车道与边界不画；
 *   ③ 集合切换走 sine ease-in-out 交叉淡化（g.lanesPrev + g.mix 0→1，由 resolveLanes 计算），位移 0、无硬切。
 * 发光层：404×100 离屏 @ (x0,122)，插在虚线之后、箭头之前；自车车道暖白 3 档渐变（0/0.11/0.03，宽 72）、
 * 自车车道两侧 2px/α0.90 + shadowBlur9（不变量，恒在 cx±36）、相邻分隔 1.5px/α0.56 实10空10、
 * 道路外缘 1.3px/α0.34（自道路边界内收 12px）、三角自车标中心 (cx−11.5,184) + shadowBlur12、
 * 四边渐隐（纵向 0/0.14/0.78/0.99、横向 0/0.012/0.988/1）。
 * v16 再收窄：步进 64（×8/9）、自车半宽 32；5 车道（rec=2）时边线 ±32、分隔 ±96、外缘 ±148、
 * 箭头中心 cx+{−128,−64,0,64,128}、箭头宽 34 / 高 64，相邻箭头净空 64−34=30px（无重叠）。 */
(function (root) {
  const INFO = (root.INFO = root.INFO || {});
  const C = INFO.CFG || {};
  const D = C.DAY || {};
  const LG = C.LANE_GLOW || {};
  const CFG_LANE = C.LANE || { x: 1250, y: 96, w: 404, h: 100, unit: 52, gap: 12, step: 64 };
  const BASE = C.LANE_BASE || { arrowW: 34, arrowH: 64, arrowY: 108, dashAlpha: 0.12, dashLw: 1, step: 64, own: 1.0, other: 0.24, outerDim: 0.80, turn: { armY: 14, apex: 16, wing: 7, wingDy: 6, round: 10 } };
  const FLOW = C.LANE_FLOW || { speed: 48, spacing: 21, span: 42, count: 2, bottomTip: 144, straight: { w: 18, h: 20, headW: 18, headH: 9, stemW: 7, radius: 2.5 }, turn: { w: 24, h: 20, headW: 16, headH: 8, stemW: 6.5, bend: 4, radius: 2.5 }, tailAlpha: 0.18, headAlpha: 1.0, alpha: 1.0 };
  const smooth01 = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  const GAIN = LG.gain || 1;
  const DEFAULT5 = [
    { dir: 'straight' }, { dir: 'straight' }, { dir: 'straight', recommended: true }, { dir: 'straight' }, { dir: 'straight' }
  ];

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

  /* 车道集合 → { n, rec, src }；rec = 自车（推荐）车道下标，信号未标 recommended 时取中间并补上 */
  function laneSetOf(lanes) {
    let src = lanes && lanes.length ? lanes : DEFAULT5;
    const n = src.length;
    let rec = -1;
    for (let i = 0; i < n; i++) if (src[i] && src[i].recommended) { rec = i; break; }
    if (rec < 0) {
      rec = Math.floor(n / 2);
      src = src.map((l, i) => (i === rec ? Object.assign({}, l, { recommended: true }) : l));
    }
    return { n, rec, src };
  }

  /* v9 车道距离压缩：近处步进大（自车两侧 ±68）、远处步进小（+46/档 → ±114），不用等比。
   * 自车车道中心恒对齐 cx；自车半宽 = NEAR/2 = 34（与边缘实线 34 对齐）。 */
  const NEAR_STEP = 68, FAR_STEP = 46;
  function laneOffset(k) {
    const a = Math.abs(k);
    if (!a) return 0;
    const s = k < 0 ? -1 : 1;
    return s * (a === 1 ? NEAR_STEP : NEAR_STEP + (a - 1) * FAR_STEP);
  }

  /* 车道槽几何（页面坐标）：cx = 自车车道中心；maxOff = 视窗内可完整放下的最大车道偏移（5 车道视窗仍取 2） */
  function laneGeom(g) {
    const x0 = g && g.x0 != null ? g.x0 : CFG_LANE.x;
    const w = CFG_LANE.w || 404;
    const step = NEAR_STEP;
    const half = w / 2;
    return { x0, w, step, half, cx: x0 + half, maxOff: 2 };
  }

  /* 车道集合 → 边界线相对 cx 的偏移；forGlow 时去掉与自车边线重合的内部边界 */
  function laneLines(set, G, forGlow) {
    const half = G.half;
    const ownHalf = (LG.edge && LG.edge.dx != null) ? LG.edge.dx : NEAR_STEP / 2;
    const inset = (LG.outer && LG.outer.inset != null) ? LG.outer.inset : 12;
    const within = dx => Math.abs(dx) + 0.5 <= half;
    const dash = [], outer = [];
    for (let i = 0; i < set.n - 1; i++) {
      const a = laneOffset(i - set.rec), b = laneOffset(i + 1 - set.rec);
      const dx = (a + b) / 2;
      if (!within(dx)) continue;
      if (forGlow && Math.abs(Math.abs(dx) - ownHalf) < 1e-6) continue;
      dash.push(dx);
    }
    const ol = laneOffset(-set.rec) - FAR_STEP / 2 + inset;
    const or = laneOffset(set.n - 1 - set.rec) + FAR_STEP / 2 - inset;
    if (Math.abs(ol) >= ownHalf && within(ol)) outer.push(ol);
    if (Math.abs(or) >= ownHalf && within(or)) outer.push(or);
    return { dash, outer };
  }

  /* 交叉淡化集合列表：[{ lanes, alpha }]；无 prev 或 mix≥1 时只有当前集合 */
  function mixSets(g) {
    const cur = g && g.lanes && g.lanes.length ? g.lanes : DEFAULT5;
    const mix = g && g.mix != null ? Math.min(1, Math.max(0, g.mix)) : 1;
    const prev = g && g.lanesPrev && g.lanesPrev.length ? g.lanesPrev : null;
    if (prev && mix < 1) return [{ lanes: prev, alpha: 1 - mix }, { lanes: cur, alpha: mix }];
    return [{ lanes: cur, alpha: 1 }];
  }

  /* v17 车道数切换（5↔3 等不同条数）：连续几何收拢/展开，不再两组整体交叉淡化。
   * geometry 用 g.mix（sine ease），透明度交叠用 g.progress（原始线性，保证单层 Δα≤0.12）。 */
  function clamp01v(x) { return Math.min(1, Math.max(0, x)); }
  function countMorph(g) {
    const cur = laneSetOf(g && g.lanes && g.lanes.length ? g.lanes : DEFAULT5);
    const prev = g && g.lanesPrev && g.lanesPrev.length ? laneSetOf(g.lanesPrev) : null;
    const mix = clamp01v(g && g.mix != null ? g.mix : 1);
    const theP = g && g.progress != null ? clamp01v(g.progress) : mix;
    if (!prev || mix >= 1 || prev.n === cur.n) return null;
    return { prev, cur, mix, p: theP };
  }
  /* 单侧（左 side=-1 / 右 side=+1）边界线 morph：内→外排序；外缘 solid 与外层 dash 一对一。
   * 多条的一侧：多余线向新外缘收拢并按线性 progress 淡出/淡入，分离前就归零，避免双线重叠。 */
  function sideMorphLines(prev, cur, G, side, mix, p) {
    const list = set => {
      const L = laneLines(set, G, true);
      const arr = [];
      for (const dx of L.dash) if (Math.sign(dx) === side) arr.push({ abs: Math.abs(dx), kind: 'dash' });
      for (const dx of L.outer) if (Math.sign(dx) === side) arr.push({ abs: Math.abs(dx), kind: 'outer' });
      arr.sort((a, b) => a.abs - b.abs);
      return arr;
    };
    const A = list(prev), B = list(cur), out = [];
    if (A.length === B.length) {
      for (let i = 0; i < A.length; i++) out.push({ kind: B[i].kind, dx: side * (A[i].abs + (B[i].abs - A[i].abs) * mix), alpha: 1 });
    } else if (A.length > B.length) {
      const extra = A.length - B.length;
      for (let i = 0; i < B.length; i++) {
        const a = A[i + extra], b = B[i];
        out.push({ kind: b.kind, dx: side * (a.abs + (b.abs - a.abs) * mix), alpha: 1 });
      }
      const target = B.length ? B[B.length - 1].abs : A[0].abs;
      const al = 1 - clamp01v(p / 0.40);        // 168ms 线性淡出，Δα≤0.099
      if (al > 0.002) for (let i = 0; i < extra; i++) {
        const a = A[i];
        out.push({ kind: a.kind, dx: side * (a.abs + (target - a.abs) * mix), alpha: al });
      }
    } else {
      const extra = B.length - A.length;
      for (let i = 0; i < A.length; i++) {
        const a = A[i], b = B[i + extra];
        out.push({ kind: b.kind, dx: side * (a.abs + (b.abs - a.abs) * mix), alpha: 1 });
      }
      const start = A.length ? A[0].abs : B[0].abs;
      const al = clamp01v((p - 0.48) / 0.40);   // 168ms 线性淡入，Δα≤0.099
      if (al > 0.002) for (let i = 0; i < extra; i++) {
        const b = B[i];
        out.push({ kind: b.kind, dx: side * (start + (b.abs - start) * mix), alpha: al });
      }
    }
    return out;
  }
  function morphLinesAll(prev, cur, G, mix, p) {
    return [...sideMorphLines(prev, cur, G, -1, mix, p), ...sideMorphLines(prev, cur, G, 1, mix, p)];
  }

  function arrowPath(ctx, x, y, w, h, dir) {
    /* 44×64 参考单元内箭头，横向偏移按 w/44 缩放；dir: straight / left / right */
    const k = w / 44;
    const cx = x + w / 2, top = y + 8, bottom = y + h - 8;
    ctx.beginPath();
    if (dir === 'left' || dir === 'right') {
      /* 转向：竖段到 armY 折向转向侧，折角用圆弧过渡（半径约 10，与微地图路线 r10 同语言）；
       * 箭头尖仍在 apex、两翼回到 wing，整体包围盒不变 */
      const s = dir === 'left' ? -1 : 1;
      const T = BASE.turn || { armY: 14, apex: 16, wing: 7, wingDy: 6, round: 10 };
      const yT = y + T.armY, ax = cx + s * T.apex * k, wx = cx + s * T.wing * k;
      const rMax = Math.min(T.round != null ? T.round : 10, Math.abs(ax - cx) - 0.5, bottom - yT - 1);
      ctx.moveTo(cx, bottom);
      if (rMax > 0.5) {
        ctx.lineTo(cx, yT + rMax);
        ctx.arcTo(cx, yT, ax, yT, rMax);
        ctx.lineTo(ax, yT);
      } else {
        ctx.lineTo(cx, yT);
        ctx.lineTo(ax, yT);
      }
      ctx.moveTo(wx, yT - T.wingDy);
      ctx.lineTo(ax, yT);
      ctx.lineTo(wx, yT + T.wingDy);
    } else {
      ctx.moveTo(cx, bottom);
      ctx.lineTo(cx, top + 8);
      ctx.moveTo(cx - 7 * k, top + 10);
      ctx.lineTo(cx, top);
      ctx.lineTo(cx + 7 * k, top + 10);
    }
    ctx.stroke();
  }

  function laneDashes(ctx, g) {
    const a = g.alpha;
    if (!(a > 0.003)) return;
    const G = laneGeom(g);
    const y = g.y != null ? g.y : CFG_LANE.y;
    const h = CFG_LANE.h;
    ctx.save();
    ctx.strokeStyle = INFO.skin === 'day' ? (D.laneDash || '#4A6078') : `rgba(255,255,255,${BASE.dashAlpha != null ? BASE.dashAlpha : 0.12})`;
    ctx.lineWidth = BASE.dashLw || 1;
    ctx.setLineDash([10, 10]);
    const ownHalf = (LG.edge && LG.edge.dx != null) ? LG.edge.dx : G.step / 2;
    const m = countMorph(g);
    if (m) {
      for (const ln of morphLinesAll(m.prev, m.cur, G, m.mix, m.p)) {
        if (ln.kind !== 'dash' || !(ln.alpha > 0.002)) continue;
        ctx.globalAlpha = Math.min(1, a * ln.alpha);
        ctx.beginPath();
        const bx = G.cx + ln.dx;
        ctx.moveTo(bx, y + 12);
        ctx.lineTo(bx, y + h - 24);
        ctx.stroke();
      }
    } else for (const s of mixSets(g)) {
      if (!(s.alpha > 0.003)) continue;
      ctx.globalAlpha = Math.min(1, a * s.alpha);
      ctx.beginPath();
      for (const dx of laneLines(laneSetOf(s.lanes), G, false).dash) {
        /* 自车边线由发光层 2px 实线负责；基线虚线不重复画在 cx±ownHalf，避免把实线啃成节段 */
        if (Math.abs(Math.abs(dx) - ownHalf) < 1e-6) continue;
        const bx = G.cx + dx;
        ctx.moveTo(bx, y + 12);
        ctx.lineTo(bx, y + h - 24);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  /* 自车推荐车道：实心短宽箭头 + 前向流动（v17 重做）
   * 形状与流动一体：同一枚实心箭头沿车道方向推进，尾端淡出（tailAlpha）→ 前端渐显（headAlpha），
   * 2 枚同形箭头按 spacing=21 连续接力（模 spacing 无缝）；左/右转时箭头本体按转向弯折成对应实心形状。
   * 无发光（shadowBlur=0）；REDUCED_MOTION 时相位=0 冻结。 */
  function solidArrowStyle(ctx, x0, y0, x1, y1) {
    const gr = ctx.createLinearGradient(x0, y0, x1, y1);
    const ta = FLOW.tailAlpha != null ? FLOW.tailAlpha : 0.18;
    const ha = FLOW.headAlpha != null ? FLOW.headAlpha : 1.0;
    const rgb = INFO.skin === 'day' ? '31,51,72' : '255,246,232';
    gr.addColorStop(0, `rgba(${rgb},${ta})`);
    gr.addColorStop(1, `rgba(${rgb},${ha})`);
    return gr;
  }

  function drawSolidStraight(ctx, cx, tipY, style) {
    const S = FLOW.straight || { w: 18, h: 20, headW: 18, headH: 9, stemW: 7, radius: 2.5 };
    const hw = (S.headW || 18) / 2, sw = (S.stemW || 7) / 2, hh = S.headH || 9, h = S.h || 20, r = S.radius || 2.5;
    ctx.save();
    ctx.fillStyle = style; ctx.strokeStyle = style;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.lineWidth = r;
    ctx.shadowColor = 'rgba(0,0,0,0)'; ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.moveTo(cx, tipY);
    ctx.lineTo(cx + hw, tipY + hh);
    ctx.lineTo(cx + sw, tipY + hh);
    ctx.lineTo(cx + sw, tipY + h);
    ctx.lineTo(cx - sw, tipY + h);
    ctx.lineTo(cx - sw, tipY + hh);
    ctx.lineTo(cx - hw, tipY + hh);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();                               // 同色描边 r 做圆角收边
    ctx.restore();
  }

  function drawSolidTurn(ctx, cx, tipY, dir, style) {
    const T = FLOW.turn || { w: 24, h: 20, headW: 16, headH: 8, stemW: 6.5, bend: 4, radius: 2.5 };
    const halfW = (T.w || 24) / 2, h = T.h || 20, sw = T.stemW || 6.5;
    const headW = T.headW || 16, headH = T.headH || 8, r = T.radius || 2.5;
    const centerY = tipY + headW / 2 + 0.5;
    const tipX = cx + dir * halfW;
    const baseX = tipX - dir * headH;
    const tailX = cx - dir * (halfW - sw / 2);
    const tailBottom = tipY + h;
    const br = Math.max(1, Math.min(T.bend || 4, Math.abs(tailX - baseX), h / 2));
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = style; ctx.fillStyle = style;
    ctx.shadowColor = 'rgba(0,0,0,0)'; ctx.shadowBlur = 0;
    /* 粗实心弯折杆（竖段→圆角→横段，圆头） */
    ctx.lineWidth = sw;
    ctx.beginPath();
    ctx.moveTo(tailX, tailBottom);
    ctx.lineTo(tailX, centerY + br);
    ctx.quadraticCurveTo(tailX, centerY, tailX + dir * br, centerY);
    ctx.lineTo(baseX, centerY);
    ctx.stroke();
    /* 实心三角箭头（圆角收边） */
    ctx.lineWidth = r;
    ctx.beginPath();
    ctx.moveTo(tipX, centerY);
    ctx.lineTo(baseX, centerY - headW / 2);
    ctx.lineTo(baseX, centerY + headW / 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawOwnFlow(ctx, cx, alphaBase, tSec, reduced, dir) {
    const speed = FLOW.speed != null ? FLOW.speed : 48;
    const spacing = FLOW.spacing || 21, span = FLOW.span || 42;
    const count = FLOW.count || 2, bottomTip = FLOW.bottomTip != null ? FLOW.bottomTip : 144;
    const phase = reduced ? 0 : ((((tSec || 0) * speed) % spacing) + spacing) % spacing;
    const d = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
    for (let i = 0; i < count; i++) {
      const tipY = bottomTip - ((((phase + i * spacing) % span) + span) % span);
      const u = (bottomTip - tipY) / span;
      const env = smooth01(0.02, 0.34, u) * (1 - smooth01(0.72, 1.0, u));
      if (env <= 0.002) continue;
      ctx.save();
      ctx.globalAlpha = Math.min(1, alphaBase * (FLOW.alpha != null ? FLOW.alpha : 1) * env);
      let style;
      if (d === 0) {
        style = solidArrowStyle(ctx, cx, tipY + (FLOW.straight.h || 20), cx, tipY);
        drawSolidStraight(ctx, cx, tipY, style);
      } else {
        const T = FLOW.turn || {};
        const halfW = (T.w || 24) / 2, h = T.h || 20, sw = T.stemW || 6.5, headW = T.headW || 16, headH = T.headH || 8;
        const centerY = tipY + headW / 2 + 0.5;
        const tipX = cx + d * halfW;
        const tailX = cx - d * (halfW - sw / 2);
        style = solidArrowStyle(ctx, tailX, tipY + h, tipX, centerY);
        drawSolidTurn(ctx, cx, tipY, d, style);
      }
      ctx.restore();
    }
  }

  /* 车道数切换时的箭头 morph：中心推荐车道流动连续相位不变；外侧左右箭头随车道连续收拢/展开；
   * 多余/新增的内侧直行箭头按线性 progress 淡出/淡入（168ms，Δα≤0.099），不瞬移、不重启流动。 */
  function drawMorphLaneArrows(ctx, G, g, m) {
    const a = g.alpha;
    if (!(a > 0.003)) return;
    const aw = BASE.arrowW || 38, ah = BASE.arrowH || 64;
    const ay = g.y != null ? g.y + 12 : (BASE.arrowY || 108);
    const p = m.p;
    const drawStatic = (dx, dir, alpha) => {
      if (!(alpha > 0.003)) return;
      ctx.save();
      ctx.globalAlpha = Math.min(1, a * alpha);
      ctx.strokeStyle = INFO.skin === 'day' ? (D.laneDash || '#4A6078') : 'rgba(220,232,255,0.92)';
      ctx.shadowColor = 'rgba(31,51,72,0)'; ctx.shadowBlur = 0;
      arrowPath(ctx, G.cx + dx - aw / 2, ay, aw, ah, dir || 'straight');
      ctx.restore();
    };
    const recCur = m.cur.src[m.cur.rec] || {};
    /* 自车推荐车道：恒在 cx，流动相位直接取全局 t（过渡中不重启/不闪烁） */
    drawOwnFlow(ctx, G.cx, Math.min(1, a * (BASE.own || 1)), g.t, !!g.reducedMotion, recCur.dir || 'straight');
    /* 外侧左右箭头：旧外侧位置 → 新外侧位置，随车道连续移动 */
    for (const side of [-1, 1]) {
      const iP = side < 0 ? 0 : m.prev.n - 1;
      const iC = side < 0 ? 0 : m.cur.n - 1;
      const offP = laneOffset(iP - m.prev.rec), offC = laneOffset(iC - m.cur.rec);
      const lP = m.prev.src[iP] || {}, lC = m.cur.src[iC] || {};
      drawStatic(offP + (offC - offP) * m.mix, lC.dir || lP.dir || (side < 0 ? 'left' : 'right'), 1);
    }
    const extras = set => set.src.map((l, i) => ({ l, i, k: i - set.rec }))
      .filter(o => o.k !== 0 && o.i !== 0 && o.i !== set.n - 1);
    if (m.prev.n > m.cur.n) {
      const al = 1 - clamp01v(p / 0.40);          // 168ms 线性淡出
      if (al > 0.003) for (const o of extras(m.prev)) drawStatic(laneOffset(o.k), o.l.dir || 'straight', al);
    } else {
      const al = clamp01v((p - 0.48) / 0.40);     // 168ms 线性淡入
      if (al > 0.003) for (const o of extras(m.cur)) drawStatic(laneOffset(o.k), o.l.dir || 'straight', al);
    }
  }

  function laneArrows(ctx, g) {
    const a = g.alpha;
    if (!(a > 0.003)) return;
    const G = laneGeom(g);
    const aw = BASE.arrowW || 38, ah = BASE.arrowH || 64;
    const ay = g.y != null ? g.y + 12 : (BASE.arrowY || 108);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2;
    const m = countMorph(g);
    if (m) { drawMorphLaneArrows(ctx, G, g, m); ctx.restore(); return; }
    for (const s of mixSets(g)) {
      if (!(s.alpha > 0.003)) continue;
      const set = laneSetOf(s.lanes);
      for (let i = 0; i < set.n; i++) {
        const k = i - set.rec;
        if (Math.abs(k) > G.maxOff) continue;
        const l = set.src[i] || {};
        const own = !!l.recommended;
        if (own) {
          /* 推荐车道：前向流动串，不静画、不发光；其它车道保持静态箭头 */
          drawOwnFlow(ctx, G.cx, Math.min(1, a * s.alpha * (BASE.own || 1)), g.t, !!g.reducedMotion, l.dir || 'straight');
          continue;
        }
        const ax = G.cx + laneOffset(k) - aw / 2;
        /* 非推荐箭头 0.24；最外侧 |k|=2 再乘 outerDim 做空气透视；不发光 */
        const air = Math.abs(k) >= 2 ? (BASE.outerDim != null ? BASE.outerDim : 0.80) : 1;
        ctx.globalAlpha = Math.min(1, a * s.alpha * ((BASE.other || 0.24) * air));
        ctx.strokeStyle = INFO.skin === 'day' ? (D.laneDash || '#4A6078') : 'rgba(220,232,255,0.92)';
        ctx.shadowColor = 'rgba(31,51,72,0)'; ctx.shadowBlur = 0;
        arrowPath(ctx, ax, ay, aw, ah, l.dir || 'straight');
      }
    }
    ctx.restore();
  }

  /* 发光层：404×100 离屏，x0 为车道槽左缘，y 固定 122（槽 y96 + 26） */
  function drawLaneGlow(ctx, g, alphaMul, glowMul) {
    const am = (alphaMul == null ? 1 : alphaMul) * (glowMul == null ? 1 : glowMul);
    if (!(am > 0.003)) return;
    g = g || {};
    const x0 = g.x0 != null ? g.x0 : CFG_LANE.x;
    const cv = glowCanvas();
    const c = cv.getContext('2d');
    const w = LG.w || 404, h = LG.h || 100;
    const cx = w / 2;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w, h);
    const day = INFO.skin === 'day';
    /* 自车车道填充：宽 72，纵向 3 档；日间改低饱和冷墨浅填 */
    const fill = LG.fill || { w: 72, stops: [[0, 0], [0.5, 0.11], [1, 0.03]], color: '255,244,226' };
    const grad = c.createLinearGradient(0, 0, 0, h);
    if (day) {
      for (const [p, a] of [[0, 0.045], [0.5, 0.055], [1, 0.020]]) grad.addColorStop(p, `rgba(31,51,72,${a})`);
    } else {
      for (const [p, a] of fill.stops) grad.addColorStop(p, `rgba(${fill.color},${Math.min(1, a * GAIN)})`);
    }
    c.fillStyle = grad;
    c.fillRect(cx - fill.w / 2, 0, fill.w, h);
    /* 自车车道两侧边界 2px/α0.90 + shadowBlur9（不变量：自车车道恒在 cx） */
    const edge = LG.edge || { dx: 36, lw: 2, color: 'rgba(255,244,226,0.90)', glow: 'rgba(255,214,170,0.75)', blur: 9 };
    c.strokeStyle = day ? (D.laneEdge || '#1F3348') : scl(edge.color);
    c.lineWidth = edge.lw;
    c.shadowBlur = 0;   // 信息层不发光
    c.beginPath();
    c.moveTo(cx - edge.dx, 0); c.lineTo(cx - edge.dx, h);
    c.moveTo(cx + edge.dx, 0); c.lineTo(cx + edge.dx, h);
    c.stroke();
    c.shadowBlur = 0;
    /* 相邻分隔 1.5px/α0.56 实 10 空 10、道路外缘 1.3px/α0.34：位置按车道集合推导，可两组交叉淡化 */
    const dash = LG.dash || { lw: 1.5, color: 'rgba(200,220,255,0.56)', pattern: [10, 10] };
    const outer = LG.outer || { inset: 12, lw: 1.3, color: 'rgba(200,220,255,0.34)' };
    const dashColor = day ? (D.laneDash || '#4A6078') : scl(dash.color);
    const outerColor = day ? (D.laneOuter || '#5B6F85') : scl(outer.color);
    const G = { step: NEAR_STEP, half: w / 2, cx };
    const m = countMorph(g);
    if (m) {
      const lines = morphLinesAll(m.prev, m.cur, G, m.mix, m.p);
      c.strokeStyle = dashColor; c.lineWidth = dash.lw; c.setLineDash(dash.pattern);
      for (const ln of lines) {
        if (ln.kind !== 'dash' || !(ln.alpha > 0.002)) continue;
        c.globalAlpha = ln.alpha;
        c.beginPath(); c.moveTo(cx + ln.dx, 0); c.lineTo(cx + ln.dx, h); c.stroke();
      }
      c.setLineDash([]);
      c.strokeStyle = outerColor; c.lineWidth = outer.lw;
      for (const ln of lines) {
        if (ln.kind !== 'outer' || !(ln.alpha > 0.002)) continue;
        c.globalAlpha = ln.alpha;
        c.beginPath(); c.moveTo(cx + ln.dx, 0); c.lineTo(cx + ln.dx, h); c.stroke();
      }
      c.globalAlpha = 1;
    } else for (const s of mixSets(g)) {
      if (!(s.alpha > 0.003)) continue;
      const L = laneLines(laneSetOf(s.lanes), G, true);
      c.globalAlpha = s.alpha;
      c.strokeStyle = dashColor;
      c.lineWidth = dash.lw;
      c.setLineDash(dash.pattern);
      c.beginPath();
      for (const dx of L.dash) { c.moveTo(cx + dx, 0); c.lineTo(cx + dx, h); }
      c.stroke();
      c.setLineDash([]);
      c.strokeStyle = outerColor;
      c.lineWidth = outer.lw;
      c.beginPath();
      for (const dx of L.outer) { c.moveTo(cx + dx, 0); c.lineTo(cx + dx, h); }
      c.stroke();
    }
    c.globalAlpha = 1;
    /* 三角自车标：中心 (cx−11.5, 62)（全局 184），shadowBlur12 */
    const car = LG.car || { dx: -11.5, y: 64.5, tri: [[0, -13], [9.5, 9], [0, 4], [-9.5, 9]], glow: 'rgba(255,244,226,0.90)', blur: 12 };
    c.save();
    c.translate(cx + car.dx, car.y);
    c.fillStyle = day ? (D.laneCar || '#14202E') : '#ffffff';
    c.shadowBlur = 0;   // 信息层不发光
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

  INFO.lane = { drawLane, drawLaneBase, drawLaneGlow, laneDashes, laneArrows, laneSetOf, laneLines, laneGeom, laneOffset, mixSets, FLOW };
})(typeof window !== 'undefined' ? window : globalThis);
