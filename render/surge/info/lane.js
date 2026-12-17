/* 信息层 v15 · 车道示意（v13 基线 + v6.1 发光层 + 动态条数 / 转向箭头 / 集合交叉淡化）
 * 基线：箭头（推荐 1.0 / 其余 0.30，38×64，底压发丝线 y172）+ 内部边界 1px/α0.12 虚线。
 * v15 三项：
 *   ① 箭头按 dir 画：straight 直行 / left 左转 / right 右转（竖段折向转向侧，箭头尖指向转向侧）；
 *   ② 条数跟信号走（几条画几条）：自车（推荐）车道恒对齐 cx，其余按 (i−rec)×step 排布；
 *      视窗 = 槽宽内能完整放下的车道（|i−rec| ≤ 2），超出视窗的车道与边界不画；
 *   ③ 集合切换走 sine ease-in-out 交叉淡化（g.lanesPrev + g.mix 0→1，由 resolveLanes 计算），位移 0、无硬切。
 * 发光层：404×100 离屏 @ (x0,122)，插在虚线之后、箭头之前；自车车道暖白 3 档渐变（0/0.11/0.03，宽 72）、
 * 自车车道两侧 2px/α0.90 + shadowBlur9（不变量，恒在 cx±36）、相邻分隔 1.5px/α0.56 实10空10、
 * 道路外缘 1.3px/α0.34（自道路边界内收 12px）、（v18 删除三角自车标）、
 * 四边渐隐（纵向 0/0.14/0.78/0.99、横向 0/0.012/0.988/1）。
 * v16 再收窄：步进 64（×8/9）、自车半宽 32；5 车道（rec=2）时边线 ±32、分隔 ±96、外缘 ±148、
 * 箭头中心 cx+{−128,−64,0,64,128}、箭头宽 34 / 高 64，相邻箭头净空 64−34=30px（无重叠）。 */
(function (root) {
  const INFO = (root.INFO = root.INFO || {});
  const C = INFO.CFG || {};
  const LG = C.LANE_GLOW || {};
  const CFG_LANE = C.LANE || { x: 1250, y: 96, w: 404, h: 100, unit: 52, gap: 12, step: 64 };
  const BASE = C.LANE_BASE || { arrowW: 34, arrowH: 64, arrowY: 108, dashAlpha: 0.12, dashLw: 1, step: 64, own: 1.0, other: 0.24, outerDim: 0.80, turn: { armY: 14, apex: 16, wing: 7, wingDy: 6, round: 10 } };
  const FLOW = C.LANE_FLOW || { speed: 48, count: 1, path: { top: 100, bottom: 172, bendY: 130, samples: 64 }, baselineY: 172, glyph: 'A', shape: 'cursor', grid: 40, activeTail: 0.76, activeHead: 0.88, peakAlpha: 0.92, dimAlpha: 0.40, turnFadeMs: 180, straight: { shape: 'cursor', grid: 40, w: 28, h: 40, width: 28, height: 32, apex: [20, 4], baseL: [6, 36], baseR: [34, 36], notch: [20, 29], radiusTop: 2, radiusBottom: 3, radiusNotch: 2 }, turn: { shape: 'cursor', grid: 40, w: 28, h: 40, width: 28, height: 32, apex: [20, 4], baseL: [6, 36], baseR: [34, 36], notch: [20, 29], radiusTop: 2, radiusBottom: 3, radiusNotch: 2 }, variants: {}, trail: { len: 28, alpha: 0.42, baseW: 6.5, tipW: 1.2, slices: 16, fadePow: 1.35, cursorBaseW: 3.6 }, envelope: { fade: 8 }, phaseOffset: 0.45, color: [255, 255, 255], alpha: 0.68, staticAlpha: 0.68, loading: { base: 0.76, peak: 0.88, boost: 0.04, cap: 0.92, cycleMs: 1200, band: 0.30, fade: 0.12 } };
  function glyphCfg(F) {
    const G = F || FLOW;
    const key = G.glyph && G.variants && G.variants[G.glyph] ? G.glyph : 'A';
    const V = (G.variants && G.variants[key]) || {};
    const baseS = G.straight || { shape: 'cursor', grid: 40, w: 28, h: 40, width: 28, height: 32, apex: [20, 4], baseL: [6, 36], baseR: [34, 36], notch: [20, 29], radiusTop: 2, radiusBottom: 3, radiusNotch: 2 };
    const baseT = G.turn || { shape: 'cursor', grid: 40, w: 28, h: 40, width: 28, height: 32, apex: [20, 4], baseL: [6, 36], baseR: [34, 36], notch: [20, 29], radiusTop: 2, radiusBottom: 3, radiusNotch: 2 };
    const shape = V.shape || G.shape || 'cursor';
    const render = V.render || (shape === 'cursor' ? (V.outline ? 'outline' : 'slit') : 'fill');
    const num = (a, b, d) => a != null ? a : (b != null ? b : d);
    return {
      key, name: V.name || key, outline: !!V.outline, lineWidth: num(V.lineWidth, null, 1.5), shape, render,
      edgeAlpha: num(V.edgeAlpha, G.edgeAlpha, 0.50),
      slitW: num(V.slitW, G.slitW, 1),
      slitTopY: num(V.slitTopY, G.slitTopY, 14),
      slitCapR: num(V.slitCapR, G.slitCapR, 0.5),
      outlineWidth: num(V.outlineWidth, G.outlineWidth, 1),
      fillAlpha: num(V.fillAlpha, G.fillAlpha, 0.40),
      activeTail: num(V.activeTail, G.activeTail, 0.76),
      activeHead: num(V.activeHead, G.activeHead, 0.88),
      peakAlpha: num(V.peakAlpha, G.peakAlpha, 0.92),
      dimAlpha: num(V.dimAlpha, G.dimAlpha, 0.40),
      loadBoost: num(V.loadBoost, G.loading && G.loading.boost, 0.04),
      outlineTail: num(V.outlineTail, G.outlineTail, 0.72),
      outlineHead: num(V.outlineHead, G.outlineHead, 0.84),
      outlinePeak: num(V.outlinePeak, G.outlinePeak, 0.86),
      outlineBoost: num(V.outlineBoost, G.outlineBoost, 0.06),
      baselineY: num(G.baselineY, null, 172),
      straight: Object.assign({}, baseS, V.straight || {}),
      turn: Object.assign({}, baseT, V.turn || {})
    };
  }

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
    ctx.strokeStyle = `rgba(255,255,255,${BASE.dashAlpha != null ? BASE.dashAlpha : 0.12})`;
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

  /* 自车推荐车道：单枚实心箭头沿路径流动 + 渐隐渐细拖尾（v18 重做）
   * 路径按弧长参数化：直行沿中线；左/右转沿本车道内二次贝塞尔弯道（起点竖直切线、终点水平切线，
   * P0/P2 由箭头宽度派生）。路径与弧长采样表按（cx,dir）缓存，查表二分 O(logN)；
   * 单枚箭头（count=1）；速度 48px/s = 0.8px/帧（弧长归一，转弯不加速）；
   * 无发光 shadowBlur=0；REDUCED_MOTION 时相位冻结在中间可见位置。 */
  const pathCache = new Map();
  function lanePath(cx, dir, F) {
    const P = F.path || { top: 98, bottom: 170, bendY: 130, samples: 64 };
    const d = dir === 'left' ? 'left' : dir === 'right' ? 'right' : 'straight';
    const GC = glyphCfg(F);
    const T = d === 'straight' ? GC.straight : GC.turn;
    const top = P.top != null ? P.top : 98, bot = P.bottom != null ? P.bottom : 170;
    const bendY = P.bendY != null ? P.bendY : 130;
    const samples = P.samples != null ? P.samples : 64;
    const key = `${GC.key}|${d}|${cx.toFixed(2)}|${top}|${bot}|${bendY}|${samples}|${T.w != null ? T.w : ''}|${T.stemW != null ? T.stemW : ''}|${T.headH != null ? T.headH : ''}|${T.h != null ? T.h : ''}`;
    const hit = pathCache.get(key);
    if (hit) return hit;
    let path;
    if (GC.shape === 'cursor') {
      const yBase = GC.baselineY != null ? GC.baselineY : 172;
      const yTop = Math.min(top, yBase - 40);
      path = { type: 'line', x: cx, y0: yBase, y1: yTop, len: Math.max(1e-6, yBase - yTop), dir: d };
    } else if (GC.shape === 'wedge') {
      if (d === 'straight') {
        path = { type: 'line', x: cx, y0: bot, y1: top, len: Math.max(1e-6, bot - top), dir: d };
      } else {
        const s = d === 'left' ? -1 : 1;
        const p0 = { x: cx - s * 6, y: bot }, c = { x: cx - s * 6, y: bendY }, p2 = { x: cx + s * 12, y: bendY };
        const N = Math.max(8, samples | 0);
        const tab = new Float64Array((N + 1) * 3);
        let L = 0, px = p0.x, py = p0.y;
        tab[1] = px; tab[2] = py;
        for (let i = 1; i <= N; i++) {
          const u = i / N, v = 1 - u;
          const qx = v * v * p0.x + 2 * v * u * c.x + u * u * p2.x;
          const qy = v * v * p0.y + 2 * v * u * c.y + u * u * p2.y;
          L += Math.hypot(qx - px, qy - py);
          px = qx; py = qy;
          tab[i * 3] = L; tab[i * 3 + 1] = qx; tab[i * 3 + 2] = qy;
        }
        path = { type: 'bezier', p0, c, p2, N, tab, len: L, dir: d };
      }
    } else if (d === 'left' || d === 'right') {
      const s = d === 'left' ? -1 : 1;
      const halfW = (T.w || 31) / 2, sw = T.stemW || 4.2, headH = T.headH || 9;
      const stemX = cx - s * (halfW - sw / 2);
      const xBase = cx + s * (halfW - headH);   // 箭头底心路径端点；箭尖沿切线再伸出 headH → cx+s*halfW
      const p0 = { x: stemX, y: bot }, c = { x: stemX, y: bendY }, p2 = { x: xBase, y: bendY };
      const N = Math.max(8, samples | 0);
      const tab = new Float64Array((N + 1) * 3); // [cumLen, x, y]
      let L = 0, px = p0.x, py = p0.y;
      tab[1] = px; tab[2] = py;
      for (let i = 1; i <= N; i++) {
        const u = i / N, v = 1 - u;
        const qx = v * v * p0.x + 2 * v * u * c.x + u * u * p2.x;
        const qy = v * v * p0.y + 2 * v * u * c.y + u * u * p2.y;
        L += Math.hypot(qx - px, qy - py);
        px = qx; py = qy;
        tab[i * 3] = L; tab[i * 3 + 1] = qx; tab[i * 3 + 2] = qy;
      }
      path = { type: 'bezier', p0, c, p2, N, tab, len: L, dir: d };
    } else {
      const headH = T.headH || 15;
      const y1 = top + headH;
      path = { type: 'line', x: cx, y0: bot, y1, len: Math.max(1e-6, bot - y1), dir: d };
    }
    if (pathCache.size >= 128) pathCache.delete(pathCache.keys().next().value);
    pathCache.set(key, path);
    return path;
  }

  function pathAt(path, s) {
    const L = path.len;
    const ss = Math.min(L, Math.max(0, s));
    if (path.type === 'bezier') {
      const N = path.N, tab = path.tab;
      let lo = 0, hi = N;
      while (lo + 1 < hi) { const mid = (lo + hi) >> 1; if (tab[mid * 3] < ss) lo = mid; else hi = mid; }
      const c0 = tab[lo * 3], c1 = tab[hi * 3], span = c1 - c0 || 1;
      const u = (lo + (ss - c0) / span) / N, v = 1 - u;
      const p0 = path.p0, c = path.c, p2 = path.p2;
      const x = v * v * p0.x + 2 * v * u * c.x + u * u * p2.x;
      const y = v * v * p0.y + 2 * v * u * c.y + u * u * p2.y;
      const dx = 2 * (1 - u) * (c.x - p0.x) + 2 * u * (p2.x - c.x);
      const dy = 2 * (1 - u) * (c.y - p0.y) + 2 * u * (p2.y - c.y);
      const m = Math.hypot(dx, dy) || 1;
      return { x, y, tx: dx / m, ty: dy / m };
    }
    return { x: path.x, y: path.y0 + (path.y1 - path.y0) * (ss / L), tx: 0, ty: -1 };
  }

  /* 圆角多边形：每顶点沿相邻边各退 r 后二次贝塞尔过渡（纯矢量、单次 fill，无描边叠 α） */
  function traceRoundedPoly(ctx, pts, r) {
    const n = pts.length;
    if (n < 3) return;
    let started = false;
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
      const e1x = p0[0] - p1[0], e1y = p0[1] - p1[1], l1 = Math.hypot(e1x, e1y) || 1;
      const e2x = p2[0] - p1[0], e2y = p2[1] - p1[1], l2 = Math.hypot(e2x, e2y) || 1;
      const d1 = Math.min(r, l1 * 0.45), d2 = Math.min(r, l2 * 0.45);
      const ax = p1[0] + e1x / l1 * d1, ay = p1[1] + e1y / l1 * d1;
      const bx = p1[0] + e2x / l2 * d2, by = p1[1] + e2y / l2 * d2;
      if (!started) { ctx.moveTo(ax, ay); started = true; } else ctx.lineTo(ax, ay);
      ctx.quadraticCurveTo(p1[0], p1[1], bx, by);
    }
    ctx.closePath();
  }

  /* 以 headBase 为锚构造箭头多边形：
   * 杆从 tailS 沿路径弯折到 baseS；杆宽从 tailW 渐变到 stemW（C 版流线收尾，A/B 等宽）；
   * 箭头三角底心在 baseS、底边垂直该点切线、尖端沿切线伸出 headH（非旋转贴图；弯道处杆弯折、头保持挺直）。 */
  function arrowOutline(path, tailS, baseS, dir) {
    const GC = glyphCfg(FLOW);
    const T = (dir === 'left' || dir === 'right') ? GC.turn : GC.straight;
    const sw = T.stemW || 13;
    const tailW = T.tailW != null ? T.tailW : sw;
    const headW = T.headW || T.w || 40;
    const headH = T.headH || 15;
    const left = [], right = [];
    const n = 12;
    for (let i = 0; i <= n; i++) {
      const f = i / n;
      const s = tailS + (baseS - tailS) * f;
      const q = pathAt(path, s), nx = -q.ty, ny = q.tx;
      const half = Math.max(0.5, tailW + (sw - tailW) * f) / 2;
      left.push([q.x + nx * half, q.y + ny * half]);
      right.push([q.x - nx * half, q.y - ny * half]);
    }
    const pb = pathAt(path, baseS), nx = -pb.ty, ny = pb.tx;
    const bl = [pb.x + nx * headW / 2, pb.y + ny * headW / 2];
    const br = [pb.x - nx * headW / 2, pb.y - ny * headW / 2];
    const tip = [pb.x + pb.tx * headH, pb.y + pb.ty * headH];
    left.push(bl);
    left.push(tip);
    right.push(br);
    return left.concat(right.reverse());
  }

  /* 楔形箭头宽度轮廓：底宽 baseW → 顶宽 tipW；shoulder 变体在底部 shoulderH 内先展开到 shoulderW 再收窄 */
  function wedgeProfile(T, dist, Lc) {
    const tipW = T.tipW != null ? T.tipW : 5;
    const baseW = T.baseW != null ? T.baseW : 28;
    if (T.shoulderW != null) {
      const sw = T.shoulderW, sh = Math.max(0.5, T.shoulderH != null ? T.shoulderH : 7);
      if (dist < sh) return baseW + (sw - baseW) * (dist / sh);
      return sw + (tipW - sw) * clamp01v((dist - sh) / Math.max(0.001, Lc - sh));
    }
    return baseW + (tipW - baseW) * clamp01v(dist / Math.max(0.001, Lc));
  }

  /* 楔形箭头多边形：沿中心线由底向顶连续收窄，顶端 tipW 圆头（半径 tipW/2）；非宽头细杆 */
  function wedgeOutline(path, tailS, L, T) {
    const tipW = T.tipW != null ? T.tipW : 5;
    const r = tipW / 2;
    const Lc = Math.max(1, L - r);
    const N = 16;
    const side = [], back = [];
    let lastQ = null;
    for (let i = 0; i <= N; i++) {
      const dist = Lc * i / N;
      const s = Math.min(path.len, tailS + dist);
      const q = pathAt(path, s);
      const nx = -q.ty, ny = q.tx;
      const half = Math.max(r, wedgeProfile(T, dist, Lc)) / 2;
      side.push([q.x + nx * half, q.y + ny * half]);
      back.push([q.x - nx * half, q.y - ny * half]);
      lastQ = q;
    }
    const arc = [], M = 8;
    for (let j = 1; j < M; j++) {
      const th = Math.PI * j / M;
      arc.push([
        lastQ.x + (-lastQ.ty) * Math.cos(th) * r + lastQ.tx * Math.sin(th) * r,
        lastQ.y + lastQ.tx * Math.cos(th) * r + lastQ.ty * Math.sin(th) * r
      ]);
    }
    const tipP = { x: lastQ.x + lastQ.tx * r, y: lastQ.y + lastQ.ty * r };
    const pts = side.concat(arc, back.reverse());
    const t0 = pathAt(path, tailS);
    const baseW = T.shoulderW != null ? Math.max(T.baseW || 26, T.shoulderW) : (T.baseW || 28);
    const nx0 = -t0.ty, ny0 = t0.tx;
    return {
      poly: pts, tailP: { x: t0.x, y: t0.y }, tipP,
      gradFrom: { x: t0.x - nx0 * baseW * 0.5, y: t0.y - ny0 * baseW * 0.5 },
      gradTo: { x: t0.x + nx0 * baseW * 0.5, y: t0.y + ny0 * baseW * 0.5 },
      radius: T.radius != null ? T.radius : 1.2
    };
  }

  /* 楔形填色：主体 α coreA（0.68），两侧边缘略淡到 edgeA（0.5），无描边线 */
  function wedgeStyle(ctx, G, col, coreA, edgeA) {
    const gr = ctx.createLinearGradient(G.gradFrom.x, G.gradFrom.y, G.gradTo.x, G.gradTo.y);
    const c = Math.max(0, Math.min(1, coreA));
    const e = Math.max(0, Math.min(c, edgeA != null ? edgeA : c * 0.735));
    gr.addColorStop(0, rgbaCss(col, e));
    gr.addColorStop(0.18, rgbaCss(col, c));
    gr.addColorStop(0.82, rgbaCss(col, c));
    gr.addColorStop(1, rgbaCss(col, e));
    return gr;
  }

  /* 每个顶点的圆角（真实圆弧采样，逆/顺时针自适应；凹角同样适用） */
  function roundCornerPoints(p0, p1, p2, r, segs) {
    const l1 = Math.hypot(p0.x - p1.x, p0.y - p1.y), l2 = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    if (!(r > 0) || l1 < 1e-6 || l2 < 1e-6) return [[p1.x, p1.y]];
    const v1x = (p0.x - p1.x) / l1, v1y = (p0.y - p1.y) / l1;
    const v2x = (p2.x - p1.x) / l2, v2y = (p2.y - p1.y) / l2;
    const cos = Math.max(-1, Math.min(1, v1x * v2x + v1y * v2y));
    const phi = Math.acos(cos);
    if (phi < 1e-3 || Math.abs(Math.PI - phi) < 1e-3) return [[p1.x, p1.y]];
    let d = r / Math.tan(phi / 2);
    const maxD = 0.45 * Math.min(l1, l2);
    if (d > maxD) d = maxD;
    const rEff = d * Math.tan(phi / 2);
    const ax = p1.x + v1x * d, ay = p1.y + v1y * d;
    const bx = p1.x + v2x * d, by = p1.y + v2y * d;
    const ex = v1x + v2x, ey = v1y + v2y, el = Math.hypot(ex, ey) || 1;
    const distC = rEff / Math.max(1e-6, Math.sin(phi / 2));
    const ccx = p1.x + (ex / el) * distC, ccy = p1.y + (ey / el) * distC;
    const a0 = Math.atan2(ay - ccy, ax - ccx), a1 = Math.atan2(by - ccy, bx - ccx);
    let diff = a1 - a0;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const ang = a0 + diff * i / segs;
      pts.push([ccx + Math.cos(ang) * rEff, ccy + Math.sin(ang) * rEff]);
    }
    return pts;
  }

  /* 一体式导航光标：40×40 设计网格（顶点 apex / 底角 baseR,baseL / 底边内凹 notch），
   * 顶角 r=2、底角 r=3、内凹 r=2 圆弧；mapPt 负责网格→画布（直行平移 / 转向原地朝向）。 */
  function buildCursor(GC, T, mapPt) {
    const rTop = T.radiusTop != null ? T.radiusTop : 2;
    const rBot = T.radiusBottom != null ? T.radiusBottom : 3;
    const rNotch = T.radiusNotch != null ? T.radiusNotch : 2;
    let corners;
    if (GC.render === 'slit') {
      const slitW = GC.slitW != null ? GC.slitW : 1;
      const nx = T.notch[0], ny = T.notch[1], brx = T.baseR[0], bry = T.baseR[1], blx = T.baseL[0], bly = T.baseL[1];
      const xL = nx, xR = nx + slitW;
      const tR = slitW / Math.max(1e-6, brx - nx), yR = ny + tR * (bry - ny);
      const topY = GC.slitTopY != null ? GC.slitTopY : 14;
      const capR = GC.slitCapR != null ? GC.slitCapR : 0.5;
      /* 负形缝两端均按 0.5px 收口（上端圆头 + 下端与内凹衔接处圆角），避免断头 */
      corners = [
        { x: T.apex[0], y: T.apex[1], r: rTop },
        { x: brx, y: bry, r: rBot },
        { x: xR, y: yR, r: capR },
        { x: xR, y: topY, r: capR },
        { x: xL, y: topY, r: capR },
        { x: xL, y: ny, r: capR },
        { x: blx, y: bly, r: rBot }
      ];
    } else {
      corners = [
        { x: T.apex[0], y: T.apex[1], r: rTop },
        { x: T.baseR[0], y: T.baseR[1], r: rBot },
        { x: T.notch[0], y: T.notch[1], r: rNotch },
        { x: T.baseL[0], y: T.baseL[1], r: rBot }
      ];
    }
    const local = [];
    for (let i = 0; i < corners.length; i++) {
      const p0 = corners[(i - 1 + corners.length) % corners.length];
      const p1 = corners[i], p2 = corners[(i + 1) % corners.length];
      local.push(...roundCornerPoints(p0, p1, p2, p1.r, 8));
    }
    const poly = local.map(p => mapPt(p[0], p[1]));
    const g = T.grid != null ? T.grid : 40;
    const midX = g / 2;
    const baseY = T.baseL && T.baseL[1] != null ? T.baseL[1] : 36;
    const tp = mapPt(midX, baseY), hp = mapPt(midX, 4);
    return {
      poly, raw: true,
      tailP: { x: tp[0], y: tp[1] }, tipP: { x: hp[0], y: hp[1] },
      tailAlpha: T.tailAlpha != null ? T.tailAlpha : 0.76,
      headAlpha: T.headAlpha != null ? T.headAlpha : 0.88
    };
  }

  const TURN_CY = 158;
  function cursorStraightGlyph(cx, tailS, F) {
    const GC = glyphCfg(F), T = GC.straight;
    const path = lanePath(cx, 'straight', F);
    const g = T.grid != null ? T.grid : 40;
    const baseLocalY = T.baseL && T.baseL[1] != null ? T.baseL[1] : 36;
    return buildCursor(GC, T, (gx, gy) => {
      const s = tailS + (baseLocalY - gy);
      const q = pathAt(path, s);
      return [q.x + (gx - g / 2), q.y];
    });
  }

  function cursorTurnGlyph(cx, dir, F) {
    const GC = glyphCfg(F), T = GC.turn;
    const g = T.grid != null ? T.grid : 40;
    const half = g / 2;
    return buildCursor(GC, T, (gx, gy) => {
      const dx = gx - half, dy = gy - half;
      if (dir === 'left') return [cx + dy, TURN_CY - dx];
      return [cx - dy, TURN_CY + dx];
    });
  }

  /* 光标渐变：沿尾→头 tailA→headA；loading 激活时叠加移动亮带 boost（amp），封顶 capA */
  function cursorGradient(ctx, G, col, scale, tailA, headA, capA, boost, amp) {
    const gr = ctx.createLinearGradient(G.tailP.x, G.tailP.y, G.tipP.x, G.tipP.y);
    const t = Math.max(0, Math.min(1, tailA * scale));
    const h = Math.max(0, Math.min(1, headA * scale));
    if (!boost) {
      gr.addColorStop(0, rgbaCss(col, t));
      gr.addColorStop(1, rgbaCss(col, h));
      return gr;
    }
    const N = 24, band = boost.band || 0.30, p = boost.p, env = boost.env;
    const cap = Math.min(1, (capA != null ? capA : 1) * scale);
    const ampS = (amp != null ? amp : 0.04) * scale;
    for (let i = 0; i <= N; i++) {
      const f = i / N;
      const base = t + (h - t) * f;
      const dd = Math.abs(f - p) / band;
      const bump = dd < 1 ? Math.pow(1 - dd, 1.35) : 0;
      gr.addColorStop(f, rgbaCss(col, Math.min(cap, base + ampS * bump * env)));
    }
    return gr;
  }

  function traceCursorPath(ctx, G) {
    ctx.beginPath();
    if (G.raw && G.poly && G.poly.length >= 3) {
      ctx.moveTo(G.poly[0][0], G.poly[0][1]);
      for (let i = 1; i < G.poly.length; i++) ctx.lineTo(G.poly[i][0], G.poly[i][1]);
      ctx.closePath();
    } else {
      traceRoundedPoly(ctx, G.poly, G.radius != null ? G.radius : 1.5);
    }
  }

  /* 光标绘制（带亮起过渡 level∈[0,1]，160–200ms 线性淡入淡出）：
   * - A(slit)：level 0 → 40 档 α0.40；level 1 → 尾0.76→头0.88 渐变，loading 亮带 +0.04 封顶0.92；
   *   中间 level 线性插值（dim→active），保证逐帧 Δα≤0.12。
   * - B(outline)：1px 发丝线内描边（clip 内收不向外扩）+ 低填充 40 档；level 0 → 描边 α0.40 无填充；
   *   level 1 → 描边尾0.72→头0.84（叠低填充合成≤0.92）；中间按 level 线性插值。 */
  function drawCursorGlyph(ctx, G, GC, col, scale, level, boost, F) {
    if (!(scale > 0.002)) return;
    const lv = Math.max(0, Math.min(1, level == null ? 0 : level));
    const dimA = GC.dimAlpha != null ? GC.dimAlpha : 0.40;
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.shadowColor = 'rgba(0,0,0,0)'; ctx.shadowBlur = 0;
    if (GC.render === 'outline') {
      const lw = Math.max(0.5, GC.outlineWidth != null ? GC.outlineWidth : 1);
      const fillA = Math.min(1, (GC.fillAlpha != null ? GC.fillAlpha : 0.40) * scale * lv);
      if (fillA > 0.001) {
        traceCursorPath(ctx, G);
        ctx.fillStyle = rgbaCss(col, fillA);
        ctx.fill();
      }
      ctx.save();
      traceCursorPath(ctx, G);
      ctx.clip();
      const oTail = GC.outlineTail != null ? GC.outlineTail : 0.72;
      const oHead = GC.outlineHead != null ? GC.outlineHead : 0.84;
      const oPeak = GC.outlinePeak != null ? GC.outlinePeak : 0.86;
      const grad = cursorGradient(ctx, G, col, scale,
        dimA + (oTail - dimA) * lv,
        dimA + (oHead - dimA) * lv,
        dimA + (oPeak - dimA) * lv,
        boost, (GC.outlineBoost != null ? GC.outlineBoost : 0.06) * lv);
      ctx.strokeStyle = grad;
      ctx.lineWidth = lw * 2;
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    } else {
      traceCursorPath(ctx, G);
      if (lv <= 0.001 && !boost) {
        ctx.fillStyle = rgbaCss(col, Math.min(1, dimA * scale));
      } else {
        const aTail = GC.activeTail != null ? GC.activeTail : 0.76;
        const aHead = GC.activeHead != null ? GC.activeHead : 0.88;
        const aPeak = GC.peakAlpha != null ? GC.peakAlpha : 0.92;
        ctx.fillStyle = cursorGradient(ctx, G, col, scale,
          dimA + (aTail - dimA) * lv,
          dimA + (aHead - dimA) * lv,
          dimA + (aPeak - dimA) * lv,
          boost, (GC.loadBoost != null ? GC.loadBoost : 0.04) * lv);
      }
      ctx.fill();
    }
    ctx.restore();
  }

  /* 拖尾：同路径实体尾迹，长度 trail.len；近箭头端 baseW/αmax → 远端 tipW/0，切片填充避免接缝 */
  function drawTrail(ctx, path, tailS, baseA, env, ov) {
    const TR = FLOW.trail || { len: 28, alpha: 0.42, baseW: 6.5, tipW: 1.2, slices: 16, fadePow: 1.35 };
    const L = Math.min((ov && ov.len != null) ? ov.len : (TR.len != null ? TR.len : 28), Math.max(0, tailS));
    if (!(L > 0.5 && baseA > 0.002 && env > 0.002)) return;
    const slices = TR.slices || 16;
    const baseW = (ov && ov.baseW != null) ? ov.baseW : (TR.baseW != null ? TR.baseW : 6.5);
    const tipW = TR.tipW != null ? TR.tipW : 1.2;
    const maxA = TR.alpha != null ? TR.alpha : 0.42;
    const col = FLOW.color || [255, 246, 232];
    ctx.save();
    ctx.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`;
    for (let i = 0; i < slices; i++) {
      const a0 = L * i / slices, a1 = L * (i + 1) / slices;
      const s0 = Math.max(0, tailS - L + a0);
      const s1 = Math.min(path.len, tailS - L + a1 + 0.03);
      if (s1 <= s0 + 1e-4) continue;
      const f0 = a0 / L, f1 = a1 / L;
      const w0 = tipW + (baseW - tipW) * f0, w1 = tipW + (baseW - tipW) * f1;
      const p0 = pathAt(path, s0), p1 = pathAt(path, s1);
      const n0x = -p0.ty, n0y = p0.tx, n1x = -p1.ty, n1y = p1.tx;
      const fm = (f0 + f1) / 2;
      const fadePow = TR.fadePow != null ? TR.fadePow : 1;
      ctx.globalAlpha = Math.min(1, baseA * env * maxA * Math.pow(fm, fadePow));
      ctx.beginPath();
      ctx.moveTo(p0.x + n0x * w0 / 2, p0.y + n0y * w0 / 2);
      ctx.lineTo(p1.x + n1x * w1 / 2, p1.y + n1y * w1 / 2);
      ctx.lineTo(p1.x - n1x * w1 / 2, p1.y - n1y * w1 / 2);
      ctx.lineTo(p0.x - n0x * w0 / 2, p0.y - n0y * w0 / 2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function rgbaCss(col, alpha) {
    const c = col || [255, 246, 232];
    return `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, alpha)).toFixed(4)})`;
  }

  function drawGlyphPoly(ctx, G, style, F) {
    const GC = glyphCfg(F || FLOW);
    ctx.beginPath();
    if (G.raw && G.poly && G.poly.length >= 3) {
      ctx.moveTo(G.poly[0][0], G.poly[0][1]);
      for (let i = 1; i < G.poly.length; i++) ctx.lineTo(G.poly[i][0], G.poly[i][1]);
      ctx.closePath();
    } else {
      traceRoundedPoly(ctx, G.poly, G.radius != null ? G.radius : 1.5);
    }
    if (GC.outline) {
      ctx.strokeStyle = style;
      ctx.lineWidth = GC.lineWidth || 1.5;
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.stroke();
    } else {
      ctx.fillStyle = style;
      ctx.fill();
    }
  }

  function gradientGlyphStyle(ctx, G, col, alphaAt) {
    const gr = ctx.createLinearGradient(G.tailP.x, G.tailP.y, G.tipP.x, G.tipP.y);
    const N = 24;
    for (let i = 0; i <= N; i++) {
      const f = i / N;
      gr.addColorStop(f, rgbaCss(col, alphaAt(f)));
    }
    return gr;
  }

  function drawOwnFlow(ctx, cx, alphaBase, tSec, reduced, dir) {
    const F = FLOW;
    const GC = glyphCfg(F);
    const T = GC.straight || { h: 40, radius: 1.2 };
    const speed = F.speed != null ? F.speed : 48;
    const d = dir === 'left' ? 'left' : dir === 'right' ? 'right' : 'straight';
    const path = lanePath(cx, d, F);
    const A = T.h || 40;
    const isCursor = GC.shape === 'cursor';
    const isWedge = GC.shape === 'wedge';
    let shaftLen = 0, travel;
    if (isCursor || isWedge) {
      travel = Math.max(1, path.len - A);
    } else {
      const headH = T.headH || 10;
      shaftLen = Math.max(1, A - headH);
      travel = Math.max(1, path.len - shaftLen);
    }
    const fade = Math.max(0.001, Math.min(travel * 0.45, (F.envelope && F.envelope.fade != null) ? F.envelope.fade : 8));
    const phase = reduced ? travel * 0.5 : (((((tSec || 0) * speed) + travel * (F.phaseOffset != null ? F.phaseOffset : 0.45)) % travel) + travel) % travel;
    const env = Math.min(1, Math.max(0, phase / fade)) * Math.min(1, Math.max(0, (travel - phase) / fade));
    if (!(env > 0.002)) return;
    const alphaCfg = F.alpha != null ? F.alpha : 0.68;
    const baseA = Math.min(1, alphaBase * alphaCfg);
    if (!(baseA > 0.002)) return;
    const tailS = phase;
    let attachS = tailS, trailOv = null;
    if (isCursor) {
      const gyNotch = T.notch && T.notch[1] != null ? T.notch[1] : 29;
      const baseLocalY = T.baseL && T.baseL[1] != null ? T.baseL[1] : 36;
      attachS = Math.min(path.len, tailS + (baseLocalY - gyNotch) - 1.2);
      trailOv = { baseW: (F.trail && F.trail.cursorBaseW != null) ? F.trail.cursorBaseW : 3.6 };
    }
    drawTrail(ctx, path, attachS, baseA, env, trailOv);
    const col = F.color || [255, 255, 255];
    if (isCursor) {
      const G = cursorStraightGlyph(cx, tailS, F);
      drawCursorGlyph(ctx, G, GC, col, Math.min(1, alphaBase * env), 1, null, F);
      return;
    }
    let G;
    if (isWedge) {
      G = wedgeOutline(path, tailS, A, T);
    } else {
      G = { poly: arrowOutline(path, tailS, tailS + shaftLen, 'straight'), radius: T.radius != null ? T.radius : 1.5 };
    }
    const coreA = Math.min(1, baseA * env);
    const edgeA = coreA * ((F.edgeAlpha != null ? F.edgeAlpha : 0.50) / Math.max(0.001, alphaCfg));
    const style = isWedge ? wedgeStyle(ctx, G, col, coreA, edgeA) : rgbaCss(col, coreA);
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.shadowColor = 'rgba(0,0,0,0)'; ctx.shadowBlur = 0;
    drawGlyphPoly(ctx, G, style, F);
    ctx.restore();
  }

  function turnActive(ts, dir) {
    if (!ts) return false;
    return dir === 'left' ? !!ts.left : dir === 'right' ? !!ts.right : false;
  }

  /* 转向灯亮起/熄灭过渡：180ms 线性淡入淡出（160–200ms），逐帧 Δα≤0.12。
   * 顺序播放（60fps）时按时间步进；时间回退或跳变 >0.5s（随机取帧/切镜）时直接对齐目标，避免残留。 */
  const TURN_FADE = { lastT: null, left: 0, right: 0 };
  function turnFadeLevels(ts, tSec, F) {
    const fadeSec = Math.max(0.001, ((F && F.turnFadeMs != null ? F.turnFadeMs : 180)) / 1000);
    const t = Number.isFinite(tSec) ? tSec : 0;
    const tl = !!(ts && ts.left), tr = !!(ts && ts.right);
    if (TURN_FADE.lastT == null || t < TURN_FADE.lastT - 1e-4 || t - TURN_FADE.lastT > 0.5) {
      TURN_FADE.left = tl ? 1 : 0;
      TURN_FADE.right = tr ? 1 : 0;
    } else {
      const dt = Math.max(0, t - TURN_FADE.lastT);
      const step = dt / fadeSec;
      TURN_FADE.left += Math.max(-step, Math.min(step, (tl ? 1 : 0) - TURN_FADE.left));
      TURN_FADE.right += Math.max(-step, Math.min(step, (tr ? 1 : 0) - TURN_FADE.right));
    }
    TURN_FADE.lastT = t;
    return { left: TURN_FADE.left, right: TURN_FADE.right };
  }
  function turnLevel(levels, dir) {
    if (!levels) return 0;
    return dir === 'left' ? (levels.left || 0) : dir === 'right' ? (levels.right || 0) : 0;
  }

  const glyphCache = new Map();
  /* 转向箭头静态字形：钉在转向车道内（不随 t 位移），取 turn 弯道后段构造弯折箭头，尖端指向转向侧 */
  function turnGlyph(cx, dir, F) {
    const GC = glyphCfg(F);
    const T = GC.turn || { h: 40, radius: 1.2 };
    const key = `T|${GC.key}|${cx.toFixed(2)}|${dir}|${GC.render}|${GC.slitW}|${GC.slitTopY}|${GC.outlineWidth}|${T.shape}|${T.w}|${T.h}|${T.width}|${T.height}|${JSON.stringify(T.apex)}|${JSON.stringify(T.baseL)}|${JSON.stringify(T.baseR)}|${JSON.stringify(T.notch)}`;
    const hit = glyphCache.get(key);
    if (hit) return hit;
    let out;
    if (GC.shape === 'cursor') {
      out = cursorTurnGlyph(cx, dir, F);
    } else {
      const path = lanePath(cx, dir, F);
      if (GC.shape === 'wedge') {
        const L = T.h || 40;
        const tailS = Math.max(0, path.len - L);
        const W = wedgeOutline(path, tailS, L, T);
        out = { poly: W.poly, tailP: W.tailP, tipP: W.tipP, gradFrom: W.gradFrom, gradTo: W.gradTo, radius: W.radius };
      } else {
        const A = T.h || 40, headH = T.headH || 10;
        const shaftLen = Math.max(1, A - headH);
        const baseS = path.len;
        const tailS = Math.max(0, baseS - shaftLen);
        const poly = arrowOutline(path, tailS, baseS, dir);
        const tailP = pathAt(path, tailS);
        const bp = pathAt(path, baseS);
        const tipP = { x: bp.x + bp.tx * headH, y: bp.y + bp.ty * headH };
        out = { poly, tailP, tipP, radius: T.radius != null ? T.radius : 1.5 };
      }
    }
    if (glyphCache.size >= 128) glyphCache.delete(glyphCache.keys().next().value);
    glyphCache.set(key, out);
    return out;
  }

  const straightCache = new Map();
  /* 静态直行字形：居中钉在车道内（常驻静态箭头） */
  function straightGlyph(cx, F) {
    const GC = glyphCfg(F);
    const T = GC.straight || { h: 40, radius: 1.2 };
    const key = `S|${GC.key}|${cx.toFixed(2)}|${GC.render}|${GC.slitW}|${GC.slitTopY}|${GC.outlineWidth}|${T.shape}|${T.w}|${T.h}|${T.width}|${T.height}|${JSON.stringify(T.apex)}|${JSON.stringify(T.baseL)}|${JSON.stringify(T.baseR)}|${JSON.stringify(T.notch)}`;
    const hit = straightCache.get(key);
    if (hit) return hit;
    const path = lanePath(cx, 'straight', F);
    let out;
    if (GC.shape === 'cursor') {
      out = cursorStraightGlyph(cx, 0, F);
    } else if (GC.shape === 'wedge') {
      const L = T.h || 40;
      const tailS = Math.max(0, (path.len - L) / 2);
      const W = wedgeOutline(path, tailS, L, T);
      out = { poly: W.poly, tailP: W.tailP, tipP: W.tipP, gradFrom: W.gradFrom, gradTo: W.gradTo, radius: W.radius };
    } else {
      const A = T.h || 40, headH = T.headH || 10;
      const shaftLen = Math.max(1, A - headH);
      const tailS = Math.max(0, (path.len - shaftLen) / 2);
      const baseS = Math.min(path.len, tailS + shaftLen);
      const poly = arrowOutline(path, tailS, baseS, 'straight');
      const tailP = pathAt(path, tailS);
      const bp = pathAt(path, baseS);
      const tipP = { x: bp.x + bp.tx * headH, y: bp.y + bp.ty * headH };
      out = { poly, tailP, tipP, radius: T.radius != null ? T.radius : 1.5 };
    }
    if (straightCache.size >= 128) straightCache.delete(straightCache.keys().next().value);
    straightCache.set(key, out);
    return out;
  }

  function drawStaticStraight(ctx, cx, alphaBase, F) {
    const GC = glyphCfg(F);
    const G = straightGlyph(cx, F);
    const scale = Math.min(1, alphaBase != null ? alphaBase : 1);
    if (!(scale > 0.002)) return;
    const staticA = F.staticAlpha != null ? F.staticAlpha : 0.68;
    const col = F.color || [255, 255, 255];
    if (GC.shape === 'cursor') {
      drawCursorGlyph(ctx, G, GC, col, scale, 0, null, F);
      return;
    }
    const coreA = Math.min(1, scale * staticA);
    const edgeA = coreA * ((F.edgeAlpha != null ? F.edgeAlpha : 0.50) / Math.max(0.001, staticA));
    const style = GC.shape === 'wedge' ? wedgeStyle(ctx, G, col, coreA, edgeA) : rgbaCss(col, coreA);
    ctx.save();
    ctx.globalAlpha = 1;
    drawGlyphPoly(ctx, G, style, F);
    ctx.restore();
  }

  /* 转向车道 loading：沿光标尾→头扫光；光标填色保持 0.58→0.78 竖向渐变，亮带叠加 +0.10（封顶 1）；
   * 推荐/高亮转向道始终激活，其余由对应转向灯激活。REDUCED 冻结相位 0.5。 */
  function drawTurnLoading(ctx, cx, dir, tSec, reduced, alphaBase, active, F) {
    const G = turnGlyph(cx, dir, F);
    const GC = glyphCfg(F || FLOW);
    const Ld = F.loading || { base: 0.76, peak: 0.88, boost: 0.04, cap: 0.92, cycleMs: 1200, band: 0.30, fade: 0.12 };
    const scale = Math.min(1, alphaBase != null ? alphaBase : 1);
    if (!(scale > 0.002)) return;
    const col = F.color || [255, 255, 255];
    if (GC.shape === 'cursor') {
      const lvl = Math.max(0, Math.min(1, typeof active === 'number' ? active : (active ? 1 : 0)));
      let boost = null;
      if (lvl > 0.002) {
        const cycle = (Ld.cycleMs || 1200) / 1000;
        const p = reduced ? 0.5 : ((((tSec || 0) / cycle) % 1) + 1) % 1;
        const fade = Ld.fade != null ? Ld.fade : 0.12;
        const env = Math.max(0, Math.min(1, p / fade, (1 - p) / fade));
        boost = { p, env, band: Ld.band != null ? Ld.band : 0.30 };
      }
      drawCursorGlyph(ctx, G, GC, col, scale, lvl, boost, F);
      return;
    }
    const staticA = F.staticAlpha != null ? F.staticAlpha : 0.68;
    let style;
    if (active) {
      const base = Ld.base != null ? Ld.base : 0.68;
      const peak = Ld.peak != null ? Ld.peak : 0.75;
      const cycle = (Ld.cycleMs || 1200) / 1000;
      const p = reduced ? 0.5 : ((((tSec || 0) / cycle) % 1) + 1) % 1;
      const fade = Ld.fade != null ? Ld.fade : 0.12;
      const env = Math.max(0, Math.min(1, p / fade, (1 - p) / fade));
      const band = Ld.band != null ? Ld.band : 0.30;
      style = gradientGlyphStyle(ctx, G, col, f => {
        const d = Math.abs(f - p) / band;
        const bump = d < 1 ? Math.pow(1 - d, 1.35) : 0;
        return Math.min(1, scale * (base + (peak - base) * bump * env));
      });
    } else {
      const coreA = Math.min(1, scale * staticA);
      if (GC.shape === 'wedge') {
        const edgeA = coreA * ((F.edgeAlpha != null ? F.edgeAlpha : 0.50) / Math.max(0.001, staticA));
        style = wedgeStyle(ctx, G, col, coreA, edgeA);
      } else {
        style = rgbaCss(col, coreA);
      }
    }
    ctx.save();
    ctx.globalAlpha = 1;
    drawGlyphPoly(ctx, G, style, F);
    ctx.restore();
  }

  function drawLaneArrowDispatch(ctx, laneCx, dir, tSec, reduced, alphaBase, turnSignal) {
    if (dir === 'left' || dir === 'right') {
      /* 推荐/高亮车道上的转向箭头始终 loading；直行主箭头走直线平移 */
      drawTurnLoading(ctx, laneCx, dir, tSec, reduced, alphaBase, true, FLOW);
    } else {
      drawOwnFlow(ctx, laneCx, alphaBase, tSec, reduced, 'straight');
    }
  }

  /* 3.1 推荐车道「举手」：新推荐箭头 4px 抬起 + 下方 1px 基线亮到 76 档（瞬态，回基线后守 D-23 y=172） */
  function drawLaneRaise(ctx, G, g) {
    const lg = g && g.laneGesture;
    if (!lg || !(lg.baseline > 0.002)) return;
    const y = (FLOW.baselineY != null ? FLOW.baselineY : 172);
    const a = Math.max(0, Math.min(1, (lg.baselineAlpha != null ? lg.baselineAlpha : 0.76) * lg.baseline));
    if (!(a > 0.002)) return;
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
    ctx.fillStyle = `rgba(255,246,234,${a.toFixed(4)})`;
    ctx.fillRect(G.cx - 14, y, 28, 1);
    ctx.restore();
  }

  /* 车道数切换时的箭头 morph：中心推荐车道箭头恒落在高亮车道；外侧箭头随车道连续收拢/展开；
   * 所有车道箭头常驻（静态 0.64），仅推荐/信号激活车道动。 */
  function drawMorphLaneArrows(ctx, G, g, m, tArg, tsLevels) {
    const a = g.alpha;
    const tSec = g.t != null ? g.t : (tArg != null ? tArg : 0);
    const reduced = !!g.reducedMotion;
    if (!(a > 0.003)) return;
    const p = m.p;
    const drawStatic = (dx, dir, alpha) => {
      if (!(alpha > 0.003)) return;
      const laneCx = G.cx + dx;
      const d = dir || 'straight';
      if (d === 'left' || d === 'right') {
        drawTurnLoading(ctx, laneCx, d, tSec, reduced, Math.min(1, a * alpha), turnLevel(tsLevels, d), FLOW);
      } else {
        drawStaticStraight(ctx, laneCx, Math.min(1, a * alpha), FLOW);
      }
    };
    const recCur = m.cur.src[m.cur.rec] || {};
    drawLaneArrowDispatch(ctx, G.cx, recCur.dir || 'straight', tSec, reduced, Math.min(1, a * (BASE.own || 1)), tsLevels);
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
      const al = 1 - clamp01v(p / 0.40);
      if (al > 0.003) for (const o of extras(m.prev)) drawStatic(laneOffset(o.k), o.l.dir || 'straight', al);
    } else {
      const al = clamp01v((p - 0.48) / 0.40);
      if (al > 0.003) for (const o of extras(m.cur)) drawStatic(laneOffset(o.k), o.l.dir || 'straight', al);
    }
  }

  function laneArrows(ctx, g, tArg) {
    const a = g.alpha;
    const tSec = g.t != null ? g.t : (tArg != null ? tArg : 0);
    const reduced = !!g.reducedMotion;
    const turnSignal = g.turnSignal || null;
    if (!(a > 0.003)) return;
    const tsLevels = turnFadeLevels(turnSignal, tSec, FLOW);
    const G = laneGeom(g);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2;
    const m = countMorph(g);
    if (m) { drawMorphLaneArrows(ctx, G, g, m, tSec, tsLevels); drawLaneRaise(ctx, G, g); ctx.restore(); return; }
    /* 同条数集合切换（含推荐/高亮车道方向变化）：推荐道箭头只画 1 枚并随高亮道转移；
     * 其余车道保持常驻静态箭头（转向前仅信号激活时 loading）。 */
    const curSet = laneSetOf(g.lanes);
    const swapOn = !!(g.lanesPrev && g.lanesPrev.length && g.mix != null && g.mix < 1);
    const prevSet = swapOn ? laneSetOf(g.lanesPrev) : null;
    const lg = g.laneGesture && g.laneGesture.active ? g.laneGesture : null;
    if (prevSet && prevSet.n === curSet.n) {
      const ownCur = curSet.src[curSet.rec] || {};
      const ownAlpha = Math.min(1, a * (BASE.own || 1));
      const lift = lg ? -((lg.liftPx || 4) * (lg.raise || 0)) : 0;
      if (lg && Math.abs(lift) > 0.001) {
        ctx.save();
        ctx.translate(0, lift);
        drawLaneArrowDispatch(ctx, G.cx, ownCur.dir || 'straight', tSec, reduced, ownAlpha, turnSignal);
        ctx.restore();
      } else {
        drawLaneArrowDispatch(ctx, G.cx, ownCur.dir || 'straight', tSec, reduced, ownAlpha, turnSignal);
      }
      const mixN = Math.min(1, Math.max(0, g.mix));
      const drawOther = (set, alpha) => {
        if (!(alpha > 0.003)) return;
        for (let i = 0; i < set.n; i++) {
          const k = i - set.rec;
          if (Math.abs(k) > G.maxOff) continue;
          const l = set.src[i] || {};
          if (l.recommended) continue;
          let aa = alpha;
          if (lg && lg.fromRec != null && i === lg.fromRec) aa *= (lg.oldDimFactor != null ? lg.oldDimFactor : 1);
          const laneCx = G.cx + laneOffset(k);
          const dir = l.dir || 'straight';
          if (dir === 'left' || dir === 'right') {
            drawTurnLoading(ctx, laneCx, dir, tSec, reduced, Math.min(1, a * aa), turnLevel(tsLevels, dir), FLOW);
          } else {
            drawStaticStraight(ctx, laneCx, Math.min(1, a * aa), FLOW);
          }
        }
      };
      drawOther(prevSet, 1 - mixN);
      drawOther(curSet, mixN);
      drawLaneRaise(ctx, G, g);
      ctx.restore();
      return;
    }
    for (const s of mixSets(g)) {
      if (!(s.alpha > 0.003)) continue;
      const set = laneSetOf(s.lanes);
      for (let i = 0; i < set.n; i++) {
        const k = i - set.rec;
        if (Math.abs(k) > G.maxOff) continue;
        const l = set.src[i] || {};
        const own = !!l.recommended;
        const laneCx = G.cx + laneOffset(k);
        const dir = l.dir || 'straight';
        if (own) {
          const ownAlpha = Math.min(1, a * s.alpha * (BASE.own || 1));
          const lift = lg ? -((lg.liftPx || 4) * (lg.raise || 0)) : 0;
          if (lg && Math.abs(lift) > 0.001) {
            ctx.save(); ctx.translate(0, lift);
            drawLaneArrowDispatch(ctx, G.cx, dir, tSec, reduced, ownAlpha, turnSignal);
            ctx.restore();
          } else {
            drawLaneArrowDispatch(ctx, G.cx, dir, tSec, reduced, ownAlpha, turnSignal);
          }
          continue;
        }
        let aa = s.alpha;
        if (lg && lg.fromRec != null && i === lg.fromRec) aa *= (lg.oldDimFactor != null ? lg.oldDimFactor : 1);
        if (dir === 'left' || dir === 'right') {
          drawTurnLoading(ctx, laneCx, dir, tSec, reduced, Math.min(1, a * aa), turnLevel(tsLevels, dir), FLOW);
        } else {
          drawStaticStraight(ctx, laneCx, Math.min(1, a * aa), FLOW);
        }
      }
    }
    drawLaneRaise(ctx, G, g);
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
    /* 自车车道填充：宽 72，纵向 3 档 */
    const fill = LG.fill || { w: 72, stops: [[0, 0], [0.5, 0.11], [1, 0.03]], color: '255,244,226' };
    const grad = c.createLinearGradient(0, 0, 0, h);
    for (const [p, a] of fill.stops) grad.addColorStop(p, `rgba(${fill.color},${Math.min(1, a * GAIN)})`);
    c.fillStyle = grad;
    c.fillRect(cx - fill.w / 2, 0, fill.w, h);
    /* 自车车道两侧边界 2px/α0.90 + shadowBlur9（不变量：自车车道恒在 cx） */
    const edge = LG.edge || { dx: 36, lw: 2, color: 'rgba(255,244,226,0.90)', glow: 'rgba(255,214,170,0.75)', blur: 9 };
    c.strokeStyle = scl(edge.color);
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
    const G = { step: NEAR_STEP, half: w / 2, cx };
    const m = countMorph(g);
    if (m) {
      const lines = morphLinesAll(m.prev, m.cur, G, m.mix, m.p);
      c.strokeStyle = scl(dash.color); c.lineWidth = dash.lw; c.setLineDash(dash.pattern);
      for (const ln of lines) {
        if (ln.kind !== 'dash' || !(ln.alpha > 0.002)) continue;
        c.globalAlpha = ln.alpha;
        c.beginPath(); c.moveTo(cx + ln.dx, 0); c.lineTo(cx + ln.dx, h); c.stroke();
      }
      c.setLineDash([]);
      c.strokeStyle = scl(outer.color); c.lineWidth = outer.lw;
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
      c.strokeStyle = scl(dash.color);
      c.lineWidth = dash.lw;
      c.setLineDash(dash.pattern);
      c.beginPath();
      for (const dx of L.dash) { c.moveTo(cx + dx, 0); c.lineTo(cx + dx, h); }
      c.stroke();
      c.setLineDash([]);
      c.strokeStyle = scl(outer.color);
      c.lineWidth = outer.lw;
      c.beginPath();
      for (const dx of L.outer) { c.moveTo(cx + dx, 0); c.lineTo(cx + dx, h); }
      c.stroke();
    }
    c.globalAlpha = 1;
    /* v18：删除三角自车标（不留残影/占位）；推荐车道仅保留单枚流动箭头 + 拖尾 */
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

  function drawLaneBase(ctx, g, t) {
    laneDashes(ctx, g);
    laneArrows(ctx, g, t);
  }

  /* 完整车道：虚线 → 发光层 → 箭头（顺序按 §4.2.2） */
  function drawLane(ctx, g, t) {
    laneDashes(ctx, g);
    drawLaneGlow(ctx, g, g.alphaMul != null ? g.alphaMul : g.alpha, g.glowMul);
    laneArrows(ctx, g, t);
  }

  INFO.lane = { drawLane, drawLaneBase, drawLaneGlow, laneDashes, laneArrows, laneSetOf, laneLines, laneGeom, laneOffset, mixSets, lanePath, pathAt, FLOW };
})(typeof window !== 'undefined' ? window : globalThis);
