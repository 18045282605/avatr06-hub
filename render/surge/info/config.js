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
    /* A++ v3 定稿（b8a5904 / 46e3ff8）：红绿灯落在「可见 SR 右上角」（原生 SR 可见内容右缘 x=803）
     * 唯一来源：环心 cxT1/cxT2=781、cy=72（预览/影片全路径取 cxT1；T1/T2/R 统一，不随模式/页面变化）；
     * 夜墨 [759,50,802,117]，右缘 802 ≤ 803；旧左簇环位已删除 */
    RING: { r: 20, gap: 24, cy: 72, cxT1: 781, cxT2: 781 },
    /* 驾驶模式标接缝锚点（实车图 IMG_1803）：右对齐接缝 x=1042；大标基线 y=172（参考 bbox 约 [900,141,1048,214]），
     * 微标基线 y=71（T2/T3/R 及影片 T2/T1-nav 用，避开接缝导航距离 y111–151）；环心仍 RING.cxT1=781，不随模式标移动 */
    MODE_TAG: { seamX: 1042, yBig: 172, yMicro: 71, enDy: 32 },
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
      r: 20, w: 3.6, arcW: 4.0, gapDeg: 24, startDeg: -78, sweepDeg: 336,
      trackAlpha: 0.30, arcAlpha: 1.0, cap: 'butt', ss: 3, span: 128, labelDx: -132,
      glow: { color: 'rgba(96,226,190,0.80)', blur: 42 },
      number: { size: 25, wght: 500 },
      /* A++ v3 紧凑环（同 D-32 几何参数）：r20 / 数字 25/500 / 标签 20/400 环下基线参数 115 → 夜墨 [759,50,802,117] */
      d32: { r: 20, cy: 72, w: 3.6, arcW: 4.0, numberSize: 25, numberDy: 9, labelBase: 115 }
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
      /* 外沿：α/color alpha 0.50；lw 1.3→1.5 + RGB 等比压暗保持峰值亮度，且 tx 峰值 α 过 96（B5 舞台可解析、四模式 ΔH≤3°） */
      outer: { inset: 12, lw: 1.5, alpha: 0.50, color: 'rgba(174,196,227,0.50)' },
      car: { dx: -11.5, y: 64.5, tri: [[0, -13], [9.5, 9], [0, 4], [-9.5, 9]], glow: 'rgba(255,244,226,0)', blur: 0 },
      fadeX: [0, 0.012, 0.988, 1], fadeY: [0, 0.14, 0.78, 0.99]
    },

    /* 车道基线（v13 既有：箭头 + 内部边界虚线；v15 起条数跟信号走，自车车道恒对齐 cx）
     * turn：转向箭头几何（44×64 参考单元，横向偏移按 arrowW/44 缩放；armY=折点、apex=箭头尖、wing=翼尖回退、wingDy=翼半高） */
    LANE_BASE: {
      arrowW: 34, arrowH: 64, arrowY: 108, dashAlpha: 0.12, dashLw: 1,
      step: 64, own: 1.0, other: 0.24, outerDim: 0.80,
      turn: { armY: 14, apex: 16, wing: 7, wingDy: 6, round: 10 }
    },

    /* 自车推荐车道：实心箭头前向流动（v17 重做：形状与流动一体；仅推荐车道，其它车道静态；无发光）
     * 一枚实心短宽箭头沿车道方向朝远处（y 减小）推进，尾端淡出、前端渐显，同形箭头连续接力。
     * speed=48 px/s = 0.8 px/帧 @60fps（≤1 px/帧，远低于 40px 红线）；spacing=21、span=42、count=2、
     * tip 范围 y102–144、尾底最大 y164（均在车道槽 96–196 内）。直行 / 左转 / 右转各自弯折成三种实心形状。
     * REDUCED_MOTION 时相位冻结为 0。全部尺寸集中在本配置，可调。 */
    LANE_FLOW: {
      speed: 48, spacing: 21, span: 42, count: 2, bottomTip: 144,
      straight: { w: 18, h: 20, headW: 18, headH: 9, stemW: 7, radius: 2.5 },
      turn: { w: 24, h: 20, headW: 16, headH: 8, stemW: 6.5, bend: 4, radius: 2.5 },
      tailAlpha: 0.18, headAlpha: 1.0, alpha: 1.0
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

    /* 运行态（灵感 P0）：余风散场 / 变化格提亮 / 降级阶梯；不改冻结值与离线成片 */
    RUNTIME: {
      afterbreeze: { stepMs: 140, fadeMs: 240, fanMax: 5, fallbackStartLevel: 5 },
      /* 实车联动（2026-12-18）：驻车/等灯静息 · 低速降噪 · 上电唤醒 · 车速光场 · 双屏时钟域 */
      rest: { dim: 0.28, fadeMs: 200, speedEps: 0.5 },
      lowSpeed: { lowKmh: 3, highKmh: 8, holdMs: 1000 },
      wake: { wing: { start: 0, dur: 280 }, mode: { start: 360, dur: 260 }, time: { start: 720, dur: 280 }, releaseMs: 240 },
      speedField: { maxKmh: 120, minGain: 0.25, maxGain: 1.0 },
      sync: { clockDomain: 'elapsedRealtime' },
      weatherPulse: { riseMs: 200, holdMs: 800, fallMs: 200, iconMs: 180 },
      degrade: {
        frameBudgetMs: 14, p95WindowMs: 2000, overBudgetHoldMs: 2000,
        dropStreakTrigger: 3, recoverP95Ms: 12, recoverHoldMs: 3000
      },
      /* 灵感 P1 五条运行态（3.1 / 3.2 / 4.1 / 8.1 / 10.2）；默认全静默，不改离线成片 */
      laneRaise: { liftPx: 4, upMs: 180, backMs: 180, baselineAlpha: 0.76, oldDim: 0.30, baseStatic: 0.40 },
      turnArrow: { outMs: 150, inMs: 200 },
      lamp: { fadeMs: 600, maxAlpha: 0.12, maxSpread: 20, modeConflictDeg: 90, modeConflictWeight: 0.35 },
      alert: {
        holdMs: 4000, fadeMs: 140, dim: 0.28,
        tireLowKpa: 220, tireSpreadKpa: 40, socLowPct: 20
      },
      slowmo: {
        fpsLow: 45, fpsLowHoldMs: 500, overBudgetMs: 33, overStreak: 3,
        recoverFps: 50, recoverHoldMs: 2000, timeScale: 0.5
      }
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
      navLabel: '前方 · 右转',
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
    FONT: { 16: 16, 20: 20, 25: 25, 28: 28, 30: 30, 34: 34, 36: 36, 42: 42, 66: 66, 88: 88, 96: 96, 100: 100, R: 60 },

    /* 日间皮 D-22（2026-12-17 定稿）：A 版大气弥散底 + 正极性深墨调色板 */
    DAY: {
      bgPlate: 'surge/day-bg-A.png',
      hair: '#070C14',
      inkPrimary: '#0B1220',
      inkMain: '#181613',
      inkSecondary: '#1E1C18',
      inkDeco: '#5B6F85',
      laneEdge: '#1F3348',
      laneDash: '#4A6078',
      laneOuter: '#5B6F85',
      laneCar: '#14202E',
      go: '#0A6F5C',
      goLabel: '#044438',
      amber: '#8A5A00',
      red: '#A32626',
      ringTrack: '#5B6F85'
    }
  };

  INFO.CFG = CFG;
  /* 便于按 INFO_* 习惯读取：INFO.W / INFO.BAND / ... */
  for (const k of Object.keys(CFG)) if (!(k in INFO)) INFO[k] = CFG[k];
})(typeof window !== 'undefined' ? window : globalThis);
