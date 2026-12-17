/* 远端屏信息层 v14 · 配置常量唯一源
 * 对齐 content/entries/remote-screen/fs-info-layer.md §2.5 / §4.2.2 / §4.2.4 / §5.1。
 * 所有数值只在这里写一次；其它 info 模块一律读 INFO.CFG，不再各自写死。
 * 冻结值：4032×284 / 60fps / 34.20s / 2052 帧 / 发丝线 y172 / 主角位 x2016 / BAR 未动。 */
(function (root) {
  const INFO = (root.INFO = root.INFO || {});

  const CFG = {
    /* 画布与内容带 */
    W: 4032, H: 284, FPS: 60,
    BAND: { top: 48, bottom: 236, h: 188 },
    LINE: 172, HERO: 2016,
    SAFE_TEXT: { l: 0, r: 3944 },
    SAFE_GFX: { r: 4008 },
    SPEED_ZONE: { x0: 57, x1: 243, y0: 87, y1: 184 },
    BAR: { x0: 40, x1: 404, y0: 218 },
    RAIL: { micro: 74, main: 152, ground: 220, ride: 172 },

    /* 落位框 */
    CARD: { w: 640, h: 152, y: 72, center: 1696, driver: 404 },
    NAV_TEXT: { distT1: 60, distT2: 60, unitT1: 20, unitT2: 20 },
    HAIRLINE: { x0: 336, x1: 3944, y: 172, lw: 1, rgba: 'rgba(255,255,255,0.12)', shadowBlur: 0 },
    COVER: { lyricAlphaMul: 0.72 },
    MAP: { x: 1249, y: 74, w: 406, h: 135, dx: -447 },
    LANE: { x: 1250, y: 96, w: 404, h: 100, unit: 52, gap: 12, step: 64, arrow: 34, ay: 108, ah: 64 },
    LANE_T2: { x: 1190, y: 96, w: 404, h: 100 },
    RING: { r: 36, gap: 24, cy: 172, cxT1: 1153, cxT2: 1104 },
    BADGE: { x: 404, w: 200, cx: 504 },
    MUSIC: { l: 3120, r: 3868, y0: 56, y1: 232, cover: 148, rows: { a: 116, b: 148, track: 182, c: 210 } },
    ZONE: { drive: [404, 1654], stage: [1616, 2416], play: [3120, 3868] },
    EDGE: 88,

    /* 微地图（406×135，3× 超采样） */
    MAP_GFX: {
      ss: 3,
      tiers: { minor: [1.0, 0.09], secondary: [1.4, 0.16], main: [2.0, 0.28] },
      laneDash: { lw: 1.0, dash: 5, gap: 5, alpha: 0.22 },
      crosswalk: { n: 3, ys: [55.5, 58.5, 61.5], x0: 94.5, x1: 114.5, lw: 1.2, alpha: 0.30, stop: [64.5, 0.34] },
      route: { start: [104.5, 122], corner: [104.5, 44.5], radius: 10, end: [384.5, 44.5], bed: [6.0, 0.10], core: [3.0, 0.92] },
      dest: { ring: [5.0, 1.6, 0.92], dot: [1.8, 0.96], halo: [14, 0.16] },
      startDot: [3.0, 0.82],
      inkBox: [1255, 80, 1649, 202]
    },

    /* 灯环（3× 离屏；shadowBlur 写 42 = 14 × SS） */
    RING_GFX: {
      r: 36, w: 3.6, arcW: 4.5, gapDeg: 24, startDeg: -78, sweepDeg: 336,
      trackAlpha: 0.30, arcAlpha: 1.0, cap: 'butt', ss: 3, span: 128, labelDx: -132,
      glow: { color: 'rgba(96,226,190,0.80)', red: 'rgba(224,106,94,0.80)', amber: 'rgba(232,180,90,0.80)', blur: 42 },
      number: { size: 36, wght: 500 }
    },

    /* 车道发光层（v6.1 恢复，404×100 @ (x0,122)）
     * v16：步进 72→64（×8/9）、自车车道半宽 36→32（fill 72→64，随步进等比收窄）；
     *      5 车道 rec=2 时分隔虚线落在 ±96、外缘实线落在 ±148（±2.5×64 道路边界内收 12）；
     *      edge.dx 是自车车道半宽（不变量，恒在 cx 两侧），outer.inset 是外缘线自道路边界的内收量 */
    LANE_GLOW: {
      w: 404, h: 100, dy: 26, gain: 1.09,
      fill: { w: 68, stops: [[0, 0], [0.5, 0.11], [1, 0.03]], color: '255,244,226' },
      edge: { dx: 34, lw: 2, alpha: 1.0, color: 'rgba(255,244,226,1)', glow: 'rgba(255,214,170,0)', blur: 0 },
      dash: { lw: 1.5, alpha: 0.56, color: 'rgba(200,220,255,0.56)', pattern: [10, 10] },
      outer: { inset: 12, lw: 1.3, alpha: 0.34, color: 'rgba(200,220,255,0.34)' },
      fadeX: [0, 0.012, 0.988, 1], fadeY: [0, 0.14, 0.78, 0.99]
    },

    /* 车道基线（v13 既有：箭头 + 内部边界虚线；v15 起条数跟信号走，自车车道恒对齐 cx）
     * turn：转向箭头几何（44×64 参考单元，横向偏移按 arrowW/44 缩放；armY=折点、apex=箭头尖、wing=翼尖回退、wingDy=翼半高） */
    LANE_BASE: {
      arrowW: 34, arrowH: 64, arrowY: 108, dashAlpha: 0.12, dashLw: 1,
      step: 64, own: 1.0, other: 0.24, outerDim: 0.80,
      turn: { armY: 14, apex: 16, wing: 7, wingDy: 6, round: 10 }
    },

    /* 自车推荐车道：单枚实心箭头沿路径流动 + 渐隐渐细拖尾（v18 重做）
     * - 只保留 1 枚推荐箭头（count=1），无三角自车标；沿车道中心路径按弧长推进：
     *   直行沿中线；左/右转沿本车道内二次贝塞尔弯道（起点竖直切线、终点水平切线，P0/P2 由宽度派生），
     *   路径几何与弧长采样表按（cx,dir）缓存、二分查表；箭头自身随路径弯折（非旋转贴图）。
     * - 细长箭头（v20 按用户第三次澄清）：长度 26→40px（要求 38–42）；头宽不增（直行 headW=24 / 转向 headW=21），
     *   杆身拉长（直行 shaft≈28 / 转向≈29.5）；圆角内收后实测全帧最大半宽 ≤22px < 车道半宽 34px（不顶满）；
     *   y 范围 98–170，不越出车道槽 96–196、不压发丝线 y172（留 2px 边）。
     * - 半透明：直行/转向箭头整体 opacity 0.60–0.75（alpha=0.68；转向 loading 基底 0.60 → 扫光峰 0.75）。
     * - 直行：沿车道中线纯直线平移；左/右转：箭头钉在转向车道内，不沿弯道移动，改为沿箭头形状 loading 扫光循环。
     * - 转向灯联动：左/右信号激活时对应转向车道箭头 loading 启动；信号关闭则静止。
     * - speed=48 px/s = 0.8 px/帧 @60fps（沿路径弧长归一，转弯不加速；≤1px/帧）；
     * - trail：同路径实体尾迹，长度 28px（车道高 100 的 28% ≈ 1/4–1/3），近箭头端宽 6.5px/α0.42，
     *   远端收细到 1.2px/α0，弱于箭头（箭头 α1.0）；envelope fade=10px 线性两端归零，单帧 Δα≤0.10。
     * - REDUCED_MOTION 时相位冻结在中间可见位置。 */
    LANE_FLOW: {
      speed: 48, count: 1,
      path: { top: 98, bottom: 170, bendY: 130, samples: 64 },
      straight: { w: 24, h: 40, headW: 24, headH: 12, stemW: 9, radius: 3 },
      turn: { w: 31, h: 40, headW: 21, headH: 10.5, stemW: 8.5, bend: 14, radius: 3 },
      trail: { len: 28, alpha: 0.42, baseW: 6.5, tipW: 1.2, slices: 16, fadePow: 1.35 },
      envelope: { fade: 8 },
      phaseOffset: 0.45,
      color: [255, 246, 232],
      alpha: 0.68,
      loading: { base: 0.60, peak: 0.75, cycleMs: 1200, band: 0.30, fade: 0.12 }
    },

    /* v15 沉浸式氛围层（仅 immersive=on；z1 子层，不新增 z 层；候选 C 转正） */
    IMM_ATMO: {
      zone: [1216, 2816],
      glow: {
        cx: 2016, cy: 202, rx: 680, ry: 34,
        outer: [196, 218, 255], inner: [255, 243, 228],
        stopsOuter: [[0, 0.78], [0.42, 0.42], [0.78, 0.12], [1, 0]],
        stopsInner: [[0, 0.66], [0.60, 0.22], [1, 0]], innerK: 0.52
      },
      scrim: { cx: 2016, cy: 128, rx: 580, ry: 46, maxAlpha: 0.10, k: [0.87, 0.93], stops: [[0, 1.0], [0.55, 0.58], [1, 0]] },
      particles: {
        n: 32, seed: 20261216, x: [1264, 2768], y: [172, 220], r: [1.5, 3.7],
        trail: [8, 21], b: [0.66, 1.0], ax: [8, 16], tx: [26, 44], ay: 2.0, ty: [9, 16]
      },
      lowBandHz: [20, 120], tau: 0.30, gate: 0.05,
      M: [0.58, 1.0], peakAlpha: 0.18, troughAlpha: 0.1044,
      scrimMod: [0.80, 0.20],
      fadeIn: { start: 120, dur: 360 }, fadeOut: { start: 0, dur: 240 },
      fallbackE: 0.85, reduceMotionE: 0.85
    },

    /* 转向箭头（88×88 @ 1720,77；T2 428,77） */
    ARROW: {
      w: 88, h: 88, xT1: 1720, yT1: 77, xT2: 428, yT2: 77, lw: 2, ss: 3,
      path: { vx: 17, y0: 81, y1: 40, r: 14, x1: 60, head: [[58, 10], [80, 26], [58, 42]] }
    },

    /* 座舱翼 */
    CABIN: {
      l: 3120, r: 3868, y0: 56, y1: 232, wx: 3680, acx: 3720, acy0: 60, acy1: 208,
      rows: { a: 116, b: 148, track: 182, c: 210 },
      icon: { x: 3120, y: 86, s: 36, lw: 2 },
      fan: {
        n: 5, x0: 3720, pitch: 32, w: 20, bottom: 208, h: [8, 16, 24, 32, 40], r: [4, 8, 10, 10, 10],
        gradTop: [255, 236, 210], gradBot: [255, 244, 226], gradTopA: 1.0, gradBotA: 0.68,
        lit: 1.0, dim: 0.18, glowColor: '255,214,170', glowAlpha: 0, glowBlur: 0,
        T: { 1: 3.6, 2: 3.0, 3: 2.4, 4: 1.8, 5: 1.2 },
        Aa: { 1: 0.05, 2: 0.08, 3: 0.11, 4: 0.15, 5: 0.19 },
        As: { 1: 0.00, 2: 0.02, 3: 0.04, 4: 0.07, 5: 0.10 }, phaseStep: 0.35
      }
    },

    /* 音乐侧翼 11 根律动胶囊（v15：pitch=17.5 是柱中心步进，不是净间距） */
    LEVEL: {
      n: 11, x0: 3497, pitch: 17.5, w: 8, bottom: 232, hMin: 8, hMax: 22, r: 4,
      period: 1.8, phaseStep: 0.56, gradTop: [255, 246, 232], gradBot: [255, 224, 190],
      gradTopA: 1.0, gradBotA: 0.50, glowColor: '255,224,180', glowAlpha: 0, glowBlur: 0
    },

    /* 可见性 / 倍率 */
    ALPHA: {
      lane: { 'T1-cruise': 1.0, T2: 1.0, R: 0.28 },
      card: { 'T1-nav': 1.0, 'T1-cruise': 0, T2: 1.0, R: 0.28 },
      ring: { 'T1-nav': 1.0, 'T1-cruise': 1.0, T2: 1.0, R: 0.28 },
      lyric: { T2: 1.0, IMM: 1.0 },
      next: { T2: 1.0 },
      wing: { T1: 1.0, T2: 1.0, R: 0.28, T3: 0.28 },
      mode: { T1: 1.0, T2: 1.0, R: 0.28 },
      time: { big: 1.0, small: 1.0 }
    },

    /* 时间（v14 修订：原地交叉淡变，位移 0） */
    TIME: {
      big: { cx: 2016, base: 152, size: 100, text: '21:47' },
      small: { x: 404, base: 74, size: 20, text: '21:47' },
      xfade: 360
    },

    /* 时序（ms，全部线性） */
    MOTION: {
      T01: 660, T10: 660, T20: 660, T02: 660, RT0: 660, RT2: 440,
      NAV_CRUISE: 200, T12: 1500, TIMEX: 360, STALE: 1500,
      minFade: 140,
      /* 车道集合切换（路口变了）：v17 连续几何收拢/展开（非交叉淡化）。
       * duration=420ms，easing='sine'（0.5−0.5cos(πu)）；位移几何取 sine，透明度交叠取原始线性 progress。 */
      LANE_SWAP: { duration: 420, easing: 'sine' }
    },

    /* 文案（接口接管前按规格写死的临时版式） */
    TEXT: {
      avatr: 'AVATR 06',
      greeting: '晚上好 · 雨夜 18°C · 注意湿滑',
      goLabel: '绿灯',
      modeZh: '舒适', modeEn: 'COMFORT', modeMicro: '舒适',
      title: '夜航 · 雾屿', artist: '林屿', timecode: '1:42 / 3:28',
      lyric: '把夜色折成一条河', nextLyric: '你把雾留在窗上',
      rHint: '缓行，不争这一刻',
      weather: '小雨', range: '今日 11°–24°', outdoor: '室外 18°C',
      metrics: '体感 17° · 湿度 72% · 东北风 2 级', aqi: 'AQI 42 · 优',
      acTemp: '22°', acFan: '风量 3', voice: '在听…', max: 'MAX'
    },

    /* 字号档（§7 第 5 条白名单 + R 档位字 60 例外） */
    FONT: { 16: 16, 20: 20, 25: 25, 28: 28, 30: 30, 34: 34, 36: 36, 42: 42, 66: 66, 88: 88, 96: 96, 100: 100, R: 60 }
  };

  INFO.CFG = CFG;
  /* 便于按 INFO_* 习惯读取：INFO.W / INFO.BAND / ... */
  for (const k of Object.keys(CFG)) if (!(k in INFO)) INFO[k] = CFG[k];
})(typeof window !== 'undefined' ? window : globalThis);
