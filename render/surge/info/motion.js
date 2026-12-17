/* 信息层 v14 · 迁移时序（全部 linear，位移 0；只有卡框/导航组保留既有位移）
 * 输出统一为「元素 → 透明度轨道」，渲染端只读轨道，不再各自写时长。
 * 依据：fs-info-layer §5.1 / §5.2 / §5.2.1；v14 修订后 T0↔T1 / T1→T0 / T2→T0 / T0→T2 / R 进出均为 660ms，
 * 时间大字与小号各自固定在 2016/152 与 404/74，只交换 opacity。 */
(function (root) {
  const INFO = (root.INFO = root.INFO || {});
  const CFG = INFO.CFG || {};
  const M = (CFG.MOTION || { T01: 660, T10: 660, T20: 660, T02: 660, RT0: 660, RT2: 440, NAV_CRUISE: 200, T12: 1500, TIMEX: 360, STALE: 1500, minFade: 140 });

  const clamp01 = u => (u <= 0 ? 0 : u >= 1 ? 1 : u);
  const linear = u => clamp01(u);
  const track = (from, to, start = 0, dur = M.T01) => ({ from, to, start, dur });
  const sample = (tr, ms) => tr.from + (tr.to - tr.from) * linear((ms - tr.start) / Math.max(1, tr.dur));

  /* ---- 逐条迁移表（键名 = 渲染端元素名） ---- */
  const PLANS = {
    /* T0 → T1：导航到达（660） */
    'T0>T1': {
      duration: M.T01,
      tracks: {
        timeBig: track(1, 0, 0, 360),
        avatr: track(1, 0, 0, 140), greeting: track(1, 0, 0, 280),
        navCard: track(0, 1, 120, 380), lane: track(0, 1, 160, 380),
        ring: track(0, 1, 200, 380), map: track(0, 1, 300, 360),
        cabinWing: track(1, 1, 0, 1), modeTag: track(1, 1, 0, 1)
      }
    },
    /* T1 → T0：导航结束（660） */
    'T1>T0': {
      duration: M.T10,
      tracks: {
        navCard: track(1, 0, 0, 300), lane: track(1, 0, 0, 300), map: track(1, 0, 0, 240),
        ring: track(1, 0, 80, 260), timeBig: track(0, 1, 0, 360),
        avatr: track(0, 1, 80, 180), greeting: track(0, 1, 300, 360),
        cabinWing: track(1, 1, 0, 1), modeTag: track(1, 1, 0, 1)
      }
    },
    /* T2 → T0：音乐与导航同时结束（660） */
    'T2>T0': {
      duration: M.T20,
      tracks: {
        lyrics: track(1, 0, 0, 360), nextLyric: track(1.0, 0, 0, 200),
        musicWing: track(1, 0, 0, 240), navCard: track(1.0, 0, 80, 280),
        lane: track(1.0, 0, 80, 280), ring: track(1.0, 0, 80, 280),
        modeTag: track(1.0, 1, 120, 180), timeBig: track(0, 1, 120, 360),
        avatr: track(0, 1, 240, 180), greeting: track(0, 1, 300, 360),
        cabinWing: track(0, 1, 180, 240)
      }
    },
    /* T0 → T2：音乐与导航一起到（660） */
    'T0>T2': {
      duration: M.T02,
      tracks: {
        timeBig: track(1, 0, 0, 360), avatr: track(1, 0, 0, 180), greeting: track(1, 0, 0, 280),
        lyrics: track(0, 1, 120, 360), nextLyric: track(0, 1.0, 160, 300),
        musicWing: track(0, 1, 180, 340), navCard: track(0, 1.0, 280, 380),
        lane: track(0, 1.0, 280, 380), ring: track(0, 1.0, 280, 380),
        modeTag: track(1, 1.0, 300, 180), cabinWing: track(1, 0, 0, 240)
      }
    },
    /* R 从 T0 进（660） */
    'T0>R': {
      duration: M.RT0,
      tracks: {
        timeBig: track(1, 0, 0, 360),
        R: track(0, 1, 160, 160), hint: track(0, 1, 300, 360),
        cabinWing: track(1, 0.28, 0, 200), modeTag: track(1, 0.28, 0, 200)
      }
    },
    /* R 从 T2 进（440） */
    'T2>R': {
      duration: M.RT2,
      tracks: {
        R: track(0, 1, 0, 160), hint: track(0, 1, 80, 360),
        lyrics: track(1, 0.07, 0, 200), nextLyric: track(1.0, 0.14, 0, 200),
        musicWing: track(1, 0.28, 0, 200), navCard: track(1.0, 0.28, 0, 200),
        lane: track(1.0, 0.28, 0, 200), ring: track(1.0, 0.28, 0, 200),
        modeTag: track(1.0, 0.28, 0, 200)
      }
    },
    /* R 出到 T0（660） */
    'R>T0': {
      duration: M.RT0,
      tracks: {
        R: track(1, 0, 0, 280), hint: track(1, 0, 0, 240),
        timeBig: track(0, 1, 240, 420),
        avatr: track(0, 1, 80, 180), greeting: track(0, 1, 300, 360),
        navCard: track(0.28, 0, 200, 400), lane: track(0.28, 0, 200, 400), ring: track(0.28, 0, 200, 400),
        modeTag: track(0.28, 1, 120, 180), cabinWing: track(0.28, 1, 200, 400)
      }
    },
    /* R 出到 T2（660，无时间接力）：R 字退场拉长到 420ms、歌词提前到 160ms 起（交叠 ≥60ms 红线） */
    'R>T2': {
      duration: M.RT0,
      tracks: {
        R: track(1, 0, 0, 420), hint: track(1, 0, 0, 240),
        lyrics: track(0.07, 1, 160, 440), nextLyric: track(0.14, 1.0, 160, 440),
        musicWing: track(0.28, 1, 200, 400), navCard: track(0.28, 1.0, 200, 400),
        lane: track(0.28, 1.0, 200, 400), ring: track(0.28, 1.0, 200, 400),
        modeTag: track(0.28, 1.0, 120, 180)
      }
    },
    /* T1-nav ↔ T1-cruise：200ms 纯 opacity，位移 0 */
    'T1-nav>T1-cruise': {
      duration: M.NAV_CRUISE,
      tracks: { navCard: track(1, 0, 0, 200), map: track(1, 0, 0, 200), lane: track(0, 1, 60, 140), ring: track(1, 1, 0, 1) }
    },
    'T1-cruise>T1-nav': {
      duration: M.NAV_CRUISE,
      tracks: { lane: track(1, 0, 0, 160), navCard: track(0, 1, 60, 140), map: track(0, 1, 60, 140), ring: track(1, 1, 0, 1) }
    },
    /* T1 ↔ T2：1500ms（卡框 1292px，峰值 39.26px/帧） */
    'T1>T2': {
      duration: M.T12,
      tracks: {
        navCard: track(1, 1.0, 0, 1500), ring: track(1, 1.0, 0, 380), map: track(1, 0, 0, 160),
        lane: track(1, 1.0, 0, 380), modeTag: track(1, 1.0, 0, 180),
        /* 右翼交叠：musicWing 360–700ms 淡入，cabinWing 220–460ms 淡出 → 交叠 100ms（≥60ms） */
        lyrics: track(0, 1, 600, 360), nextLyric: track(0, 1.0, 640, 300),
        musicWing: track(0, 1, 360, 340), cabinWing: track(1, 0, 220, 240)
      }
    },
    'T2>T1': {
      duration: M.T12,
      tracks: {
        /* 舞台让位：歌词先 200ms 退到 0；导航卡框随后继续 1500ms 迁移进入舞台 */
        lyrics: track(1, 0, 0, 200), nextLyric: track(1.0, 0, 0, 200), musicWing: track(1, 0, 0, 240),
        cabinWing: track(0, 1, 180, 240), navCard: track(1.0, 1, 0, 1500), ring: track(1.0, 1, 0, 380),
        lane: track(1.0, 1, 0, 380), modeTag: track(1.0, 1, 120, 180),
        map: track(0, 1, 1180, 240)
      }
    },
    /* 执行窗口 / 充电：按 §5.2 的统一口径，只做透明度 */
    '*>T3': { duration: 280, tracks: { infoDim: track(1, 0.28, 0, 140), max: track(0, 1, 60, 140) } },
    'T3>*': { duration: 360, tracks: { max: track(1, 0, 0, 160), infoDim: track(0.28, 1, 80, 280) } },
    '*>CHG': { duration: 600, tracks: { infoDim: track(1, 0, 0, 300), baseLight: track(1, 0.35, 0, 600) } },
    'CHG>*': { duration: 780, tracks: { baseLight: track(0.35, 1, 0, 480), infoDim: track(0, 1, 200, 520) } }
  };

  function plan(from, to) {
    return PLANS[from + '>' + to] || PLANS['*>' + to] || PLANS[from + '>*'] || { duration: M.T01, tracks: {} };
  }

  /* 逐帧采样：返回每个元素的透明度 + 单层最大 Δα（60fps 口径） */
  function evaluate(from, to, ms) {
    const P = plan(from, to);
    const alpha = {};
    let peak = 0;
    for (const k of Object.keys(P.tracks)) {
      const tr = P.tracks[k];
      alpha[k] = sample(tr, ms);
      const step = Math.abs(tr.to - tr.from) / Math.max(1, tr.dur / (1000 / 60));
      if (step > peak) peak = step;
    }
    return { alpha, duration: P.duration, peakDelta: +peak.toFixed(4), tracks: P.tracks };
  }

  /* 主交接交叠窗：两枚文字在 α≥0.10 上都可测的持续时间（ms） */
  function overlap(from, to, a = 'lyrics', b = 'timeBig', floor = 0.10) {
    const P = plan(from, to);
    if (!P.tracks[a] || !P.tracks[b]) return 0;
    let n = 0;
    for (let ms = 0; ms <= P.duration; ms += 1000 / 60) {
      if (sample(P.tracks[a], ms) >= floor && sample(P.tracks[b], ms) >= floor) n += 1000 / 60;
    }
    return Math.round(n);
  }

  /* 10.2 时间缩放时钟：运行态降级（slowmo）时以同一倍率拉伸所有轨道；正常/离线成片 scale=1 不变。
   * 输入为真实经过毫秒，返回送进轨道采样的等效毫秒；duration 仍是基础时长，真实时长 = duration / scale。 */
  function timeScale() {
    const rt = INFO.runtime;
    return rt && typeof rt.timeScale === 'function' ? rt.timeScale() : 1;
  }
  function clock(realMs) {
    const ms = Number.isFinite(realMs) ? realMs : 0;
    return { realMs: ms, ms: ms * timeScale(), scale: timeScale() };
  }

  INFO.motion = { M, linear, track, sample, plan, evaluate, overlap, PLANS, timeScale, clock };
})(typeof window !== 'undefined' ? window : globalThis);
