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
    MAP: { x: 1249, y: 74, w: 406, h: 135, dx: -447 },
    LANE: { x: 1250, y: 96, w: 404, h: 100, unit: 68, gap: 16, step: 84, arrow: 44, ay: 108, ah: 64 },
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
      trackAlpha: 0.30, arcAlpha: 1.0, cap: 'butt', ss: 3,
      glow: { color: 'rgba(96,226,190,0.80)', blur: 42 },
      number: { size: 42, wght: 500 }
    },

    /* 车道发光层（v6.1 恢复，404×100 @ (x0,122)） */
    LANE_GLOW: {
      w: 404, h: 100, dy: 26, gain: 1.09,
      fill: { w: 84, stops: [[0, 0], [0.5, 0.11], [1, 0.03]], color: '255,244,226' },
      edge: { dx: 42, lw: 2, alpha: 0.90, color: 'rgba(255,244,226,0.90)', glow: 'rgba(255,214,170,0.75)', blur: 9 },
      dash: { dx: 126, lw: 1.5, alpha: 0.56, color: 'rgba(200,220,255,0.56)', pattern: [10, 10] },
      outer: { dx: 196, lw: 1.3, alpha: 0.34, color: 'rgba(200,220,255,0.34)' },
      car: { dx: -11.5, y: 64.5, tri: [[0, -13], [9.5, 9], [0, 4], [-9.5, 9]], glow: 'rgba(255,244,226,0.90)', blur: 12 },
      fadeX: [0, 0.012, 0.988, 1], fadeY: [0, 0.14, 0.78, 0.99]
    },

    /* 车道基线（v13 既有：5 箭头 + 4 虚线，一条不删） */
    LANE_BASE: {
      arrowW: 44, arrowH: 64, arrowY: 108, inset: 12, dashAlpha: 0.12, dashLw: 1,
      unit: 68, step: 84, own: 1.0, other: 0.30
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
      fan: { n: 5, w: 20, gap: 12, base: 208, h: [8, 16, 24, 32, 40], lit: 0.92, dim: 0.24 }
    },

    /* 可见性 / 倍率 */
    ALPHA: {
      lane: { 'T1-cruise': 1.0, T2: 0.72, R: 0.28 },
      card: { 'T1-nav': 1.0, 'T1-cruise': 0, T2: 0.72, R: 0.28 },
      ring: { 'T1-nav': 1.0, 'T1-cruise': 1.0, T2: 0.72, R: 0.28 },
      lyric: { T2: 1.0, R: 0.07, IMM: 1.0 },
      next: { T2: 0.50, R: 0.14 },
      wing: { T1: 1.0, T2: 1.0, R: 0.28, T3: 0.28 },
      mode: { T1: 1.0, T2: 0.76, R: 0.28 },
      time: { big: 1.0, small: 0.76 }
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
      minFade: 140
    },

    /* 文案（接口接管前按规格写死的临时版式） */
    TEXT: {
      avatr: 'AVATR 06',
      greeting: '晚上好 · 雨夜 18°C · 注意湿滑',
      navLabel: '前方 · 右转',
      road: '星澜路',
      goLabel: '绿灯',
      lightLabel: '前方路口',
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
