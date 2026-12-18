/* 信息层运行态 · 灵感 P0 四条（2026-12-17）
 * 1.2 余风散场：P 档 + 主驾门开（无门信号时只用挂 P）+ 空调关或风量 0 → 风量柱逐档回落（140ms/档）
 *     后整簇 240ms 线性淡出；风量 key 不刷新时用 AC 关直接整簇 240ms 淡出；拿不到风量档只淡出。
 * 6.1 变化格提亮：仅值变化的格 200ms 升到 100 档 → 保持 800ms → 200ms 落回 76 档；天况图标描边 180ms 重绘。
 * 8.2 L2 回神：走 motion.js 的 T3>* 轨道（0.28→应有倍率 280ms 线性，起 80ms；位移 0，不重播入场）。
 * 10.1 降级阶梯：applyToDrawMs p95>14ms 持续 2s 或连续掉帧≥3 → L1 冻背景光场/粒子漂移 → L2 冻风量/电平循环；
 *     文字永不冻结、不改坐标/透明度；恢复带滞回（p95≤12ms 持续 3s 逐级回退）。
 * 状态只由显式 observe/recordFrame 驱动，离线成片默认 level=0、无变化格，输出与基线逐像素一致。 */
(function (root) {
  const INFO = (root.INFO = root.INFO || {});
  const C = INFO.CFG || {};
  const R = C.RUNTIME || {};
  const AB = R.afterbreeze || { stepMs: 140, fadeMs: 240, fanMax: 5 };
  const WP = R.weatherPulse || { riseMs: 200, holdMs: 800, fallMs: 200, iconMs: 180 };
  const DG = R.degrade || {
    frameBudgetMs: 14, p95WindowMs: 2000, overBudgetHoldMs: 2000,
    dropStreakTrigger: 3, recoverP95Ms: 12, recoverHoldMs: 3000
  };
  const LR = R.laneRaise || { liftPx: 4, upMs: 180, backMs: 180, baselineAlpha: 0.76, oldDim: 0.30, baseStatic: 0.40 };
  const TA = R.turnArrow || { outMs: 150, inMs: 200 };
  const LP = R.lamp || { fadeMs: 600, maxAlpha: 0.12, maxSpread: 20, modeConflictDeg: 90, modeConflictWeight: 0.35 };
  const AL = R.alert || { holdMs: 4000, fadeMs: 140, dim: 0.28, tireLowKpa: 220, tireSpreadKpa: 40, socLowPct: 20 };
  const SL = R.slowmo || { fpsLow: 45, fpsLowHoldMs: 500, overBudgetMs: 33, overStreak: 3, recoverFps: 50, recoverHoldMs: 2000, timeScale: 0.5 };
  /* 2026-12-18 实车联动配置 */
  const RS = Object.assign({ dim: 0.28, fadeMs: 200, speedEps: 0.5, suppressGear: ['R'] }, R.rest || {});
  const LS = Object.assign({ lowKmh: 3, highKmh: 8, holdMs: 1000 }, R.lowSpeed || {});
  const WK = Object.assign({ wing: { start: 0, dur: 280 }, mode: { start: 360, dur: 260 }, time: { start: 720, dur: 280 }, cancelFadeMs: 200 }, R.wake || {});
  const SF = Object.assign({ maxKmh: 120, minGain: 0.25, maxGain: 1.0, staticKmh: 0.5, fallbackFadeMs: 300 }, R.speedField || {});
  const SWITCH_FADE_MS = R.switchFadeMs != null ? R.switchFadeMs : 140;
  const SYNC_CFG = Object.assign({ clockDomain: 'elapsedRealtime', durations: { nav: 660, charging: 600, wake: 1000 } }, R.sync || {});
  const SYNC_DUR = Object.assign({ nav: 660, charging: 600, wake: 1000 }, (R.sync && R.sync.durations) || {});
  const SWITCH_LAYERS = {
    nav: ['navCard', 'map', 'ring', 'lane'],
    cruise: ['navCard', 'map', 'ring', 'lane'],
    lyrics: ['lyrics', 'nextLyric'],
    immersive: ['modeTag', 'navCard', 'map', 'lane', 'ring', 'lyrics', 'nextLyric', 'musicWing', 'cabinWing', 'voice'],
    'music-wing': ['musicWing'],
    voice: ['voice'],
    'mode-tag': ['modeTag']
  };

  const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
  const MAX_LOGS = 48;
  function bezierMain(u) {
    u = clamp01(u);
    const y = t => 3 * (1 - t) * t * t + t * t * t;
    const x = t => 3 * 0.4 * Math.pow(1 - t, 2) * t + 3 * 0.2 * (1 - t) * t * t + t * t * t;
    let lo = 0, hi = 1, tt = u;
    for (let i = 0; i < 18; i++) { const xx = x(tt); if (xx < u) lo = tt; else hi = tt; tt = (lo + hi) / 2; }
    return y(tt);
  }

  /* ---------- 1.2 余风散场状态 ---------- */
  const vehicle = {
    trigger: false, active: false, startMs: 0, startLevel: null, lastFanLevel: null,
    lastFanKnown: false, lastDoorKnown: false, lastAcOff: false,
    enterActive: false, enterMs: 140, enterFrom: null, enterFromCluster: 1, stepOffset: 0,
    reset: null
  };
  function idleMixForLevel(level) {
    const bars = AB.fanMax || 5;
    const lv = Math.max(0, Math.min(bars, Math.round(Number(level) || 0)));
    const mix = new Array(bars).fill(0);
    for (let i = 0; i < bars; i++) mix[i] = i < lv ? 1 : 0;
    return mix;
  }
  function displayIdleLevel(frame) {
    const cabin = frame && frame.data && frame.data.cabin && typeof frame.data.cabin === 'object' ? frame.data.cabin : null;
    const raw = cabin ? Number(cabin.fanLevel) : NaN;
    return Math.max(1, Math.min(5, Math.round(raw || 3)));
  }
  function sameMix(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 1e-9) return false;
    return true;
  }

  /* ---------- 6.1 变化格提亮状态 ---------- */
  const cells = { last: Object.create(null), changedAt: Object.create(null), iconChangedAt: null };

  /* ---------- 10.1 降级阶梯状态 ---------- */
  const perf = {
    level: 0, bgFreezeT: null, loopFreezeT: null,
    overSince: null, okSince: null, dropStreak: 0, samples: [], p95: 0, lastT: null,
    logs: [], lastReason: null, lastChangeAt: null
  };

  /* ---------- 灵感 P1 五条运行态状态 ---------- */
  const p1 = {
    lane: { len: null, rec: null, dir: null, changedAt: null, fromRec: null, toRec: null, fromDir: null, toDir: null },
    turn: { last: null, changedAt: null, from: null, to: null, navOn: false },
    lamp: { has: false, lastKey: null, fromRGB: { r: 230, g: 230, b: 230 }, toRGB: { r: 230, g: 230, b: 230 }, fromAlpha: 0, toAlpha: 0, changedAt: null },
    alert: { active: false, cond: null, key: null, lastKey: null, startMs: 0 },
    slow: { active: false, since: null, lowSince: null, overStreak: 0, okSince: null, lastFps: null, lastFrameMs: null, reason: null }
  };

  /* ---------- 实车联动运行态（驻车静息 / 低速降噪 / 上电唤醒 / 车速光场 / 共享时间戳） ---------- */
  const rest = { active: false, changedAt: null, fromK: 1, toK: 1 };
  const lowSpeed = { speed: null, lowSince: null, frozen: false, freezeClock: null, freezeAccumMs: 0 };
  const wake = {
    phase: 'idle', active: false, startAt: null, epoch: 0, cond: false, prevLocalCond: false,
    cancelAt: null, cancelFrom: { wing: 0, mode: 0, time: 0 }, shared: false, done: false
  };
  const field = {
    present: false, base: null, fadingOut: false,
    fromK: 0, toK: 0, fromGain: 1, toGain: 1, changedAt: null,
    fieldTime: 0, lastClock: null
  };
  const syncInfo = { navStartMono: null, chargingChangedAt: null, wakeEpoch: null };
  const swFade = { prev: null, lastAlpha: {}, trans: {}, prevForm: null };
  let lastClock = 0;

  function log(msg) {
    perf.logs.push(msg);
    if (perf.logs.length > MAX_LOGS) perf.logs.shift();
  }

  function resetVehicle() {
    vehicle.trigger = false; vehicle.active = false; vehicle.startMs = 0; vehicle.startLevel = null;
    vehicle.lastFanLevel = null; vehicle.lastFanKnown = false; vehicle.lastDoorKnown = false; vehicle.lastAcOff = false;
    vehicle.enterActive = false; vehicle.enterMs = AB.enterMs != null ? AB.enterMs : 140;
    vehicle.enterFrom = null; vehicle.enterFromCluster = 1; vehicle.stepOffset = 0;
    vehicle.reset = null;
  }
  function resetCells() {
    cells.last = Object.create(null); cells.changedAt = Object.create(null); cells.iconChangedAt = null;
  }
  function resetPerf() {
    perf.level = 0; perf.bgFreezeT = null; perf.loopFreezeT = null;
    perf.overSince = null; perf.okSince = null; perf.dropStreak = 0; perf.samples = [];
    perf.p95 = 0; perf.lastT = null; perf.logs = []; perf.lastReason = null; perf.lastChangeAt = null;
  }
  function resetP1() {
    p1.lane = { len: null, rec: null, dir: null, changedAt: null, fromRec: null, toRec: null, fromDir: null, toDir: null };
    p1.turn = { last: null, changedAt: null, from: null, to: null, navOn: false };
    p1.lamp = { has: false, lastKey: null, fromRGB: { r: 230, g: 230, b: 230 }, toRGB: { r: 230, g: 230, b: 230 }, fromAlpha: 0, toAlpha: 0, changedAt: null };
    p1.alert = { active: false, cond: null, key: null, lastKey: null, startMs: 0 };
    p1.slow = { active: false, since: null, lowSince: null, overStreak: 0, okSince: null, lastFps: null, lastFrameMs: null, reason: null };
  }
  function resetLinkage() {
    rest.active = false; rest.changedAt = null; rest.fromK = 1; rest.toK = 1;
    lowSpeed.speed = null; lowSpeed.lowSince = null; lowSpeed.frozen = false; lowSpeed.freezeClock = null; lowSpeed.freezeAccumMs = 0;
    wake.phase = 'idle'; wake.active = false; wake.startAt = null; wake.epoch = 0; wake.cond = false; wake.prevLocalCond = false;
    wake.cancelAt = null; wake.cancelFrom = { wing: 0, mode: 0, time: 0 }; wake.shared = false; wake.done = false;
    field.present = false; field.base = null; field.fadingOut = false;
    field.fromK = 0; field.toK = 0; field.fromGain = 1; field.toGain = 1; field.changedAt = null;
    field.fieldTime = 0; field.lastClock = null;
    syncInfo.navStartMono = null; syncInfo.chargingChangedAt = null; syncInfo.wakeEpoch = null;
    swFade.prev = null; swFade.lastAlpha = {}; swFade.trans = {}; swFade.prevForm = null;
    lastClock = 0;
  }
  function reset() {
    resetVehicle(); resetCells(); resetPerf(); resetP1(); resetLinkage();
  }

  function hvacOfFrame(frame) {
    if (frame && frame.data && frame.data.hvac) return frame.data.hvac;
    // 未经 signal.js 归一化的原始帧兜底（仅取显式字段）
    const raw = frame || {};
    const cabin = raw.cabin && typeof raw.cabin === 'object' ? raw.cabin : null;
    const hvac = raw.hvac && typeof raw.hvac === 'object' ? raw.hvac : null;
    const pick = (...vals) => { for (const v of vals) if (typeof v === 'boolean') return v; return null; };
    const fanRaw = [cabin && cabin.fanLevel, hvac && hvac.fanLevel, raw.fanLevel].find(v => typeof v === 'number' && isFinite(v));
    const fanKnown = !(hvac && hvac.fanKnown === false) && fanRaw !== undefined;
    return {
      fanKnown,
      fanLevel: fanKnown ? Math.max(0, Math.min(5, Math.round(fanRaw))) : null,
      acOn: pick(cabin && cabin.acOn, cabin && cabin.ac, hvac && hvac.acOn, hvac && hvac.ac, raw.hvacAc, raw.acOn)
    };
  }

  function doorOfFrame(frame) {
    if (frame && frame.data && frame.data.door) return frame.data.door;
    const raw = frame || {};
    const v = raw.door;
    if (v === true) return { known: true, open: true };
    if (v === false) return { known: true, open: false };
    if (typeof v === 'string') {
      const s = v.trim().toLowerCase();
      if (s === 'open' || s === 'opened' || s === '1' || s === 'true') return { known: true, open: true };
      if (s === 'closed' || s === 'close' || s === '0' || s === 'false') return { known: true, open: false };
    }
    if (v && typeof v === 'object') {
      for (const k of ['row1Left', 'driver', 'driverDoorOpen', 'open', 'left']) {
        if (typeof v[k] === 'boolean') return { known: true, open: v[k] };
      }
    }
    if (typeof raw.doorRow1Left === 'boolean') return { known: true, open: raw.doorRow1Left };
    if (typeof raw.driverDoorOpen === 'boolean') return { known: true, open: raw.driverDoorOpen };
    if (raw.doors && typeof raw.doors.row1Left === 'boolean') return { known: true, open: raw.doors.row1Left };
    return { known: false, open: false };
  }

  function cellsOfFrame(frame) {
    if (frame && frame.data && frame.data.cabinCells) return frame.data.cabinCells;
    if (INFO.signal && typeof INFO.signal.cabinCells === 'function') {
      return INFO.signal.cabinCells(frame && frame.data ? frame.data.cabin : null);
    }
    return {};
  }

  /* ---------- 灵感 P1 辅助：低饱和雾色 / 色相 / 灯色插值 ---------- */
  function lowSatTint(c) {
    const r = Number(c && c.r) || 0, g = Number(c && c.g) || 0, b = Number(c && c.b) || 0;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (d < 1e-6 || mx < 1) return { r: 230, g: 230, b: 230 };
    let h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
    const V = 240;
    const spread = Math.min(LP.maxSpread != null ? LP.maxSpread : 20, 20);
    const S = Math.min(d / mx, 0.30, spread / V);
    const C = V * S, Hp = h / 60, X = C * (1 - Math.abs((Hp % 2) - 1)), m = V - C;
    let rp = 0, gp = 0, bp = 0;
    if (Hp < 1) { rp = C; gp = X; }
    else if (Hp < 2) { rp = X; gp = C; }
    else if (Hp < 3) { gp = C; bp = X; }
    else if (Hp < 4) { gp = X; bp = C; }
    else if (Hp < 5) { rp = X; bp = C; }
    else { rp = C; bp = X; }
    return { r: Math.round(rp + m), g: Math.round(gp + m), b: Math.round(bp + m) };
  }
  function hueOf(c) {
    if (!c) return null;
    const r = Number(Array.isArray(c) ? c[0] : c.r) || 0;
    const g = Number(Array.isArray(c) ? c[1] : c.g) || 0;
    const b = Number(Array.isArray(c) ? c[2] : c.b) || 0;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (d < 1e-6) return null;
    let h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return (h * 60 + 360) % 360;
  }
  function lampAt(clockMs) {
    const L = p1.lamp;
    if (!L.has) return null;
    const clock = Number.isFinite(clockMs) ? clockMs : 0;
    const u = L.changedAt != null ? clamp01((clock - L.changedAt) / (LP.fadeMs || 600)) : 1;
    return {
      r: Math.round(L.fromRGB.r + (L.toRGB.r - L.fromRGB.r) * u),
      g: Math.round(L.fromRGB.g + (L.toRGB.g - L.fromRGB.g) * u),
      b: Math.round(L.fromRGB.b + (L.toRGB.b - L.fromRGB.b) * u),
      alphaRaw: L.fromAlpha + (L.toAlpha - L.fromAlpha) * u,
      u
    };
  }
  /* opts.modeRgb：当前背景模式色（模式色优先；色相冲突 >90° 时氛围灯权重降到 35%） */
  function lampFog(clockMs, opts) {
    const cur = lampAt(clockMs);
    if (!cur || cur.alphaRaw <= 0.0005) return null;
    let alpha = (LP.maxAlpha != null ? LP.maxAlpha : 0.12) * cur.alphaRaw;
    if (opts && opts.modeRgb) {
      const mh = hueOf(opts.modeRgb), lh = hueOf(cur);
      if (mh != null && lh != null) {
        let dh = Math.abs(mh - lh); if (dh > 180) dh = 360 - dh;
        if (dh > (LP.modeConflictDeg != null ? LP.modeConflictDeg : 90)) alpha *= (LP.modeConflictWeight != null ? LP.modeConflictWeight : 0.35);
      }
    }
    if (alpha <= 0.0005) return null;
    return {
      r: cur.r, g: cur.g, b: cur.b, alpha, alphaRaw: cur.alphaRaw,
      spread: Math.max(cur.r, cur.g, cur.b) - Math.min(cur.r, cur.g, cur.b)
    };
  }
  function laneGesture(clockMs) {
    if (p1.lane.changedAt == null) return null;
    const clock = Number.isFinite(clockMs) ? clockMs : 0;
    const age = Math.max(0, clock - p1.lane.changedAt);
    const up = LR.upMs || 180, back = LR.backMs || 180;
    if (age > up + back) return null;
    let raise, dimMix, baseline;
    if (age <= up) {
      const lin = age / up;
      raise = bezierMain(lin); dimMix = lin; baseline = lin;   // 位移走主缓动；单层 α 线性（Δα≤0.12）
    } else {
      const u = clamp01((age - up) / back);
      raise = 1 - u; dimMix = 1 - u; baseline = 1 - u;
    }
    const baseStatic = LR.baseStatic != null ? LR.baseStatic : 0.40;
    const oldDim = LR.oldDim != null ? LR.oldDim : 0.30;
    return {
      active: true, age, raise, baseline,
      baselineAlpha: LR.baselineAlpha != null ? LR.baselineAlpha : 0.76,
      oldDimFactor: 1 - (1 - oldDim / baseStatic) * dimMix,
      fromRec: p1.lane.fromRec, toRec: p1.lane.toRec,
      fromDir: p1.lane.fromDir, toDir: p1.lane.toDir,
      liftPx: LR.liftPx != null ? LR.liftPx : 4
    };
  }
  function turnAnim(clockMs) {
    if (p1.turn.changedAt == null) return null;
    const clock = Number.isFinite(clockMs) ? clockMs : 0;
    const age = Math.max(0, clock - p1.turn.changedAt);
    const outMs = TA.outMs || 150, inMs = TA.inMs || 200;
    if (age > Math.max(outMs, inMs)) return null;
    return { from: p1.turn.from, to: p1.turn.to, age, out: clamp01(age / outMs), inn: clamp01(age / inMs) };
  }
  function alertState(clockMs) {
    if (!p1.alert.active || !p1.alert.cond) return null;
    const clock = Number.isFinite(clockMs) ? clockMs : 0;
    const age = clock - p1.alert.startMs;
    const hold = AL.holdMs != null ? AL.holdMs : 4000;
    const fade = AL.fadeMs != null ? AL.fadeMs : 140;
    if (age < 0) return null;
    if (age >= hold + fade) { p1.alert.active = false; return null; }
    let env = 1;
    if (age < fade) env = age / fade;
    else if (age > hold) env = clamp01(1 - (age - hold) / fade);
    const dim = AL.dim != null ? AL.dim : 0.28;
    return { cond: p1.alert.cond, env, elapsed: age, holdMs: hold, fadeMs: fade, dimK: 1 - (1 - dim) * env };
  }
  function slowActivate(reason, tMs) {
    if (p1.slow.active) return;
    p1.slow.active = true; p1.slow.since = tMs; p1.slow.okSince = null; p1.slow.reason = reason;
    log(`slowmo on (${reason})`);
  }
  function timeScale() { return p1.slow.active ? (SL.timeScale != null ? SL.timeScale : 0.5) : 1; }
  function getSlowState() {
    return {
      active: p1.slow.active, scale: timeScale(), since: p1.slow.since, reason: p1.slow.reason,
      lowSince: p1.slow.lowSince, overStreak: p1.slow.overStreak, okSince: p1.slow.okSince,
      lastFps: p1.slow.lastFps, lastFrameMs: p1.slow.lastFrameMs
    };
  }

  /* 每帧观察：先更新 1.2 车辆触发，再更新 6.1 格值变化（首次观察只建立基线，不误触发） */
  function observe(frame, clockMs) {
    const clock = Number.isFinite(clockMs) ? clockMs : 0;
    /* A11：隐藏 / 错误帧不推进联动 */
    if (!frame || frame.valid !== true) return;
    if (frame.visibility && frame.visibility.master === false) return;
    lastClock = clock;

    /* ---- 1.2 余风散场（实车：gear=P + 主驾门开；无 HVAC 走 5→1→240ms 降级版） ---- */
    const data = (frame && frame.data) || {};
    const gear = typeof data.gear === 'string' ? data.gear : null;
    const door = doorOfFrame(frame);
    const hvac = hvacOfFrame(frame);
    const cabin = data.cabin && typeof data.cabin === 'object' ? data.cabin : null;
    let fanLevel = hvac.fanLevel;
    if (fanLevel == null && cabin && typeof cabin.fanLevel === 'number' && isFinite(cabin.fanLevel)) {
      fanLevel = Math.max(0, Math.min(5, Math.round(cabin.fanLevel)));
    }
    if (fanLevel != null && fanLevel > 0) vehicle.lastFanLevel = fanLevel;
    const fanZero = fanLevel === 0;
    const acOff = hvac.acOn === false;
    const doorOk = door.known ? door.open : true;          // 无门信号时只用挂 P（沿用 P0 降级兼容）
    const trig = gear === 'P' && doorOk;                   // 实车口径：P 档 + 主驾门开即触发，不再依赖 AC/风量信号
    const hvacAbsent = hvac.acOn == null && !hvac.fanKnown; // 实车无 HVAC 信号：按降级版从 5 档回落
    if (trig && !vehicle.trigger) {
      let startLevel = null;
      if (fanLevel != null && fanLevel >= 1) startLevel = fanLevel;
      else if (vehicle.lastFanLevel != null && vehicle.lastFanLevel >= 1) startLevel = vehicle.lastFanLevel;
      else if (hvacAbsent) startLevel = AB.fallbackStartLevel != null ? AB.fallbackStartLevel : 5;
      /* 入触发包络：从当前显示档位（或复位中快照）140ms 升到目标档位；若已在目标档位则不延时 */
      const curReset = vehicle.reset ? cabinWing(frame, clock) : null;
      const fromLevel = displayIdleLevel(frame);
      const fromMix = curReset && Array.isArray(curReset.barMix) ? curReset.barMix.slice() : idleMixForLevel(fromLevel);
      const fromCluster = curReset && typeof curReset.clusterAlpha === 'number' ? curReset.clusterAlpha : 1;
      const targetMix = startLevel != null ? idleMixForLevel(startLevel) : null;
      const needsEnter = !!(targetMix && !sameMix(fromMix, targetMix));
      vehicle.reset = null;
      vehicle.trigger = true; vehicle.active = true;
      vehicle.startMs = clock; vehicle.startLevel = startLevel;
      vehicle.enterActive = needsEnter;
      vehicle.enterMs = AB.enterMs != null ? AB.enterMs : 140;
      vehicle.enterFrom = needsEnter ? fromMix : null;
      vehicle.enterFromCluster = fromCluster;
      vehicle.stepOffset = needsEnter ? vehicle.enterMs : 0;
      log(`afterbreeze start fan=${startLevel != null ? startLevel : 'unknown'}${hvacAbsent ? ' no-hvac' : ''}${acOff ? ' ac=off' : ''}${fanZero ? ' fan=0' : ''}${door.known ? '' : ' no-door'}`);
    } else if (trig && vehicle.trigger) {
      // 持续触发：保持动画；若时钟回退（重绘/跳转）不前进
    } else if (!trig && vehicle.trigger) {
      /* 复位交叉淡出：保留当前 barMix / clusterAlpha 快照，180ms 淡回 idle 档位，不直接清状态 */
      const cur = cabinWing(frame, clock);
      const toLevel = displayIdleLevel(frame);
      const fromMix = Array.isArray(cur.barMix) ? cur.barMix.slice()
        : idleMixForLevel(cur.fanLevel != null ? cur.fanLevel : toLevel);
      vehicle.reset = {
        startAt: clock, ms: AB.resetMs != null ? AB.resetMs : 180,
        fromMix, fromCluster: typeof cur.clusterAlpha === 'number' ? cur.clusterAlpha : 1, toLevel
      };
      vehicle.trigger = false; vehicle.active = false; vehicle.startMs = 0; vehicle.startLevel = null;
      vehicle.enterActive = false; vehicle.enterFrom = null; vehicle.enterFromCluster = 1; vehicle.stepOffset = 0;
      log('afterbreeze reset');
    }
    vehicle.lastDoorKnown = door.known;
    vehicle.lastAcOff = acOff;

    /* ---- 8.1 告示牌条件先更新（静息合成需读取当前告示牌态） ---- */
    const cond = data.alert && typeof data.alert === 'object' ? data.alert : null;
    const ck = cond ? `${cond.key || 'alert'}:${cond.sourceKey || ''}` : null;
    if (ck && ck !== p1.alert.lastKey) {
      p1.alert.active = true; p1.alert.cond = cond; p1.alert.key = ck; p1.alert.startMs = clock;
      log(`alert on ${ck}`);
    }
    p1.alert.lastKey = ck;

    /* ---- 实车联动：车速 / READY / 共享时间戳 ---- */
    const speedRaw = data.speed;
    const speedVal = typeof speedRaw === 'number' && Number.isFinite(speedRaw) && speedRaw >= 0 ? speedRaw : null;
    const readyVal = typeof data.ready === 'boolean' ? data.ready : null;

    /* ---- 6 车速光场：增益 300ms 包络 + 独立 fieldTime；无 speed 回基线 300ms ---- */
    fieldUpdate(clock, speedVal);

    /* ---- 2 驻车/等灯静息：((P && speed<=0.5) || ready=false) && gear!=R；200ms 1↔0.28 ---- */
    restUpdate(clock, gear, speedVal, readyVal);

    /* ---- 3 低速动效降噪：speed<3 持续 1s 冻结；>8 恢复；3–8 滞回；缺 speed 保持冻结/清 pending ---- */
    lowSpeedUpdate(clock, speedVal);

    /* ---- 8 共享时间戳 + 5 上电唤醒状态机 ---- */
    wakeUpdate(clock, data, readyVal, door);

    /* ---- 3.1 推荐车道变化 ---- */
    const lanes = Array.isArray(data.lanes) ? data.lanes : null;
    if (lanes && lanes.length) {
      const rec = lanes.findIndex(l => l && l.recommended === true);
      const dir = rec >= 0 && lanes[rec] ? (lanes[rec].dir || 'straight') : null;
      if (rec >= 0) {
        if (p1.lane.len === lanes.length && p1.lane.rec != null && rec !== p1.lane.rec) {
          p1.lane.changedAt = clock;
          p1.lane.fromRec = p1.lane.rec; p1.lane.toRec = rec;
          p1.lane.fromDir = p1.lane.dir; p1.lane.toDir = dir;
          log(`lane recommended ${p1.lane.fromRec}→${rec}`);
        }
        p1.lane.len = lanes.length; p1.lane.rec = rec; p1.lane.dir = dir;
      } else {
        p1.lane.len = lanes.length; p1.lane.rec = null; p1.lane.dir = null;
      }
    } else {
      p1.lane.len = null; p1.lane.rec = null; p1.lane.dir = null;
    }

    /* ---- 3.2 转向箭头类型变化 ---- */
    const navD = data.nav && typeof data.nav === 'object' ? data.nav : null;
    let turn = null;
    if (navD && navD.turn != null && data.showTurn !== false) {
      const v = navD.turn;
      const s = (v && typeof v === 'object') ? (v.type || v.dir || v.turn || '') : v;
      const ts = String(s || '').trim().toLowerCase();
      if (ts === 'left' || ts === 'left_turn' || ts === 'turn_left') turn = 'left';
      else if (ts === 'right' || ts === 'right_turn' || ts === 'turn_right') turn = 'right';
      else if (ts === 'straight') turn = 'straight';
    }
    if (turn === 'left' || turn === 'right') {
      if ((p1.turn.last === 'left' || p1.turn.last === 'right') && turn !== p1.turn.last) {
        p1.turn.changedAt = clock; p1.turn.from = p1.turn.last; p1.turn.to = turn;
        log(`turn arrow ${p1.turn.from}→${turn}`);
      }
      p1.turn.last = turn; p1.turn.navOn = true;
    } else {
      p1.turn.last = null; p1.turn.navOn = false;
    }

    /* ---- 4.1 氛围灯颜色变化 ---- */
    const lc = data.lampColor && typeof data.lampColor === 'object' && Number.isFinite(data.lampColor.r) ? data.lampColor : null;
    const lkey = lc ? lc.key : null;
    const toRGB = lc ? lowSatTint(lc) : { r: 230, g: 230, b: 230 };
    const toAlpha = lc ? 1 : 0;
    if (!p1.lamp.has) {
      p1.lamp.has = true; p1.lamp.lastKey = lkey;
      p1.lamp.fromRGB = Object.assign({}, toRGB); p1.lamp.toRGB = Object.assign({}, toRGB);
      p1.lamp.fromAlpha = toAlpha; p1.lamp.toAlpha = toAlpha; p1.lamp.changedAt = null;
    } else if (lkey !== p1.lamp.lastKey) {
      const cur = lampAt(clock);
      p1.lamp.fromRGB = cur ? { r: cur.r, g: cur.g, b: cur.b } : { r: 230, g: 230, b: 230 };
      p1.lamp.fromAlpha = cur ? cur.alphaRaw : 0;
      p1.lamp.toRGB = Object.assign({}, toRGB); p1.lamp.toAlpha = toAlpha;
      p1.lamp.changedAt = clock; p1.lamp.lastKey = lkey;
      log(`lamp ${lkey || 'off'}`);
    }

    /* ---- 6.1 ---- */
    const nowCells = cellsOfFrame(frame);
    for (const key of Object.keys(nowCells)) {
      const val = nowCells[key];
      if (val == null || val === '') continue;
      if (!(key in cells.last)) { cells.last[key] = val; continue; }
      if (cells.last[key] !== val) {
        cells.last[key] = val;
        cells.changedAt[key] = clock;
        if (key === 'weather') cells.iconChangedAt = clock;
        log(`cell change ${key} → ${val}`);
      }
    }

    /* ---- 7 预演/开关切换：形态内可见性 140ms α 包络 ---- */
    switchFadeUpdate(clock, frame);
  }

  function cabinWing(frame, clockMs) {
    const clock = Number.isFinite(clockMs) ? clockMs : 0;
    const hvac = hvacOfFrame(frame);
    const data = (frame && frame.data) || {};
    const cabin = data.cabin && typeof data.cabin === 'object' ? data.cabin : null;
    let fallbackLevel = hvac.fanLevel;
    if (fallbackLevel == null && cabin && typeof cabin.fanLevel === 'number' && isFinite(cabin.fanLevel)) {
      fallbackLevel = Math.max(0, Math.min(5, Math.round(cabin.fanLevel)));
    }
    if (!vehicle.active) {
      if (vehicle.reset) {
        const R = vehicle.reset;
        const elapsed = Math.max(0, clock - R.startAt);
        const ms = R.ms != null ? R.ms : 180;
        const u = clamp01(elapsed / Math.max(1, ms));
        if (u >= 1) {
          vehicle.reset = null;
          return { active: false, clusterAlpha: 1, fanLevel: fallbackLevel, startLevel: null, barMix: null, elapsedMs: 0 };
        }
        const bars = AB.fanMax || 5;
        const target = idleMixForLevel(R.toLevel != null ? R.toLevel : displayIdleLevel(frame));
        const mix = new Array(bars).fill(0);
        for (let i = 0; i < bars; i++) {
          const from = R.fromMix && typeof R.fromMix[i] === 'number' ? R.fromMix[i] : 0;
          mix[i] = from + ((target[i] || 0) - from) * u;
        }
        const fromC = typeof R.fromCluster === 'number' ? R.fromCluster : 1;
        const clusterAlpha = fromC + (1 - fromC) * u;
        return { active: true, resetting: true, clusterAlpha, fanLevel: R.toLevel != null ? R.toLevel : (fallbackLevel != null ? fallbackLevel : 3), startLevel: null, barMix: mix, elapsedMs: elapsed };
      }
      return { active: false, clusterAlpha: 1, fanLevel: fallbackLevel, startLevel: null, barMix: null, elapsedMs: 0 };
    }
    const elapsed = Math.max(0, clock - vehicle.startMs);
    const stepMs = AB.stepMs || 140, fadeMs = AB.fadeMs || 240;
    const startLevel = vehicle.startLevel;
    if (startLevel == null) {
      /* 拿不到风量档 / 风量 key 不刷新：只整簇淡出，不走阶梯 */
      const clusterAlpha = clamp01(1 - elapsed / fadeMs);
      const lvl = vehicle.lastFanLevel != null ? vehicle.lastFanLevel : (fallbackLevel != null ? fallbackLevel : 3);
      return { active: true, clusterAlpha, fanLevel: lvl, startLevel: null, barMix: null, elapsedMs: elapsed, fadeStart: 0, fadeEnd: fadeMs };
    }
    const bars = AB.fanMax || 5;
    const enterMs = vehicle.enterMs != null ? vehicle.enterMs : (AB.enterMs != null ? AB.enterMs : 140);
    if (vehicle.enterActive && elapsed < enterMs) {
      const u = clamp01(elapsed / Math.max(1, enterMs));
      const target = idleMixForLevel(startLevel);
      const mix = new Array(bars).fill(0);
      for (let i = 0; i < bars; i++) {
        const from = vehicle.enterFrom && typeof vehicle.enterFrom[i] === 'number' ? vehicle.enterFrom[i] : 0;
        mix[i] = from + ((target[i] || 0) - from) * u;
      }
      const fromC = typeof vehicle.enterFromCluster === 'number' ? vehicle.enterFromCluster : 1;
      const clusterAlpha = fromC + (1 - fromC) * u;
      const steps = Math.max(0, startLevel - 1);
      const stepTotal = steps * stepMs;
      const offset = vehicle.stepOffset || enterMs;
      return {
        active: true, clusterAlpha, fanLevel: startLevel, startLevel, barMix: mix, elapsedMs: elapsed,
        stepTotal, fadeStart: offset + stepTotal, fadeEnd: offset + stepTotal + fadeMs
      };
    }
    const offset = vehicle.stepOffset || 0;
    const e2 = Math.max(0, elapsed - offset);
    const steps = Math.max(0, startLevel - 1);
    const stepTotal = steps * stepMs;
    const mix = new Array(bars).fill(0);
    for (let i = 0; i < bars; i++) {
      if (i === 0) mix[i] = startLevel >= 1 ? 1 : 0;
      else if (i < startLevel) {
        const offStart = (startLevel - 1 - i) * stepMs;
        mix[i] = 1 - clamp01((e2 - offStart) / stepMs);
      } else mix[i] = 0;
    }
    const clusterAlpha = e2 <= stepTotal ? 1 : clamp01(1 - (e2 - stepTotal) / fadeMs);
    return {
      active: true, clusterAlpha, fanLevel: startLevel, startLevel, barMix: mix, elapsedMs: elapsed,
      stepTotal, fadeStart: offset + stepTotal, fadeEnd: offset + stepTotal + fadeMs
    };
  }

  function cellHighlight(cell, clockMs) {
    if (!cell || !(cell in cells.changedAt)) return 0;
    const age = (Number.isFinite(clockMs) ? clockMs : 0) - cells.changedAt[cell];
    if (age <= 0) return 0;
    const rise = WP.riseMs || 200, hold = WP.holdMs || 800, fall = WP.fallMs || 200;
    if (age < rise) return age / rise;
    if (age < rise + hold) return 1;
    if (age < rise + hold + fall) return 1 - (age - rise - hold) / fall;
    return 0;
  }
  function iconHighlight(clockMs) {
    if (cells.iconChangedAt == null) return 0;
    const age = (Number.isFinite(clockMs) ? clockMs : 0) - cells.iconChangedAt;
    const dur = WP.iconMs || 180;
    if (age <= 0 || age >= dur) return 0;
    return Math.sin(Math.PI * age / dur);
  }

  /* ---------- 10.1 降级阶梯 ---------- */
  function percentile95(arr) {
    if (!arr.length) return 0;
    const s = arr.slice().sort((a, b) => a - b);
    const idx = Math.min(s.length - 1, Math.max(0, Math.ceil(0.95 * s.length) - 1));
    return s[idx];
  }
  function escalate(reason, sceneT, tMs) {
    if (perf.level >= 2) { perf.lastReason = reason; return false; }
    perf.level += 1;
    if (perf.level === 1) {
      perf.bgFreezeT = Number.isFinite(sceneT) ? sceneT : (Number.isFinite(tMs) ? tMs / 1000 : 0);
    }
    if (perf.level === 2) {
      perf.loopFreezeT = Number.isFinite(sceneT) ? sceneT : (Number.isFinite(tMs) ? tMs / 1000 : 0);
    }
    perf.lastReason = reason; perf.lastChangeAt = tMs;
    log(`degrade → L${perf.level} (${reason})`);
    return true;
  }
  function recoverStep(tMs) {
    if (perf.level <= 0) return false;
    perf.level -= 1;
    if (perf.level < 2) perf.loopFreezeT = null;
    if (perf.level < 1) perf.bgFreezeT = null;
    perf.lastChangeAt = tMs;
    log(`degrade → L${perf.level} (recover)`);
    return true;
  }
  /* sample: { tMs, applyToDrawMs, dropped, sceneT } */
  function recordFrame(sample) {
    const s = sample || {};
    const tMs = Number.isFinite(s.tMs) ? s.tMs : (perf.lastT != null ? perf.lastT + 1000 / 60 : 0);
    const applyMs = Number.isFinite(s.applyToDrawMs) ? s.applyToDrawMs : 0;
    const sceneT = Number.isFinite(s.sceneT) ? s.sceneT : tMs / 1000;
    const dropped = s.dropped === true || (typeof s.dropped === 'number' && s.dropped > 0);
    perf.lastT = tMs;
    if (dropped || perf.dropStreak > 0) perf.dropStreak = dropped ? perf.dropStreak + 1 : 0;
    perf.samples.push({ t: tMs, ms: applyMs });
    const keepFrom = tMs - (DG.p95WindowMs || 2000) * 2;
    while (perf.samples.length && perf.samples[0].t < keepFrom) perf.samples.shift();
    const win = perf.samples.filter(x => x.t >= tMs - (DG.p95WindowMs || 2000));
    const p95 = percentile95(win.map(x => x.ms));
    perf.p95 = +p95.toFixed(3);

    let reason = null;
    if (perf.dropStreak >= (DG.dropStreakTrigger || 3)) {
      reason = 'drops';
      perf.dropStreak = 0;
    }
    if (p95 > (DG.frameBudgetMs || 14)) {
      if (perf.overSince == null) perf.overSince = tMs;
      if (tMs - perf.overSince >= (DG.overBudgetHoldMs || 2000)) {
        if (!reason) reason = 'p95';
        perf.overSince = tMs;
      }
    } else {
      perf.overSince = null;
    }
    if (reason) escalate(reason, sceneT, tMs);

    /* 恢复：p95 回到 ≤12ms 且无掉帧，持续 3s 逐级回退 */
    if (perf.level > 0) {
      if (p95 <= (DG.recoverP95Ms || 12) && !dropped) {
        if (perf.okSince == null) perf.okSince = tMs;
        if (tMs - perf.okSince >= (DG.recoverHoldMs || 3000)) {
          recoverStep(tMs);
          perf.okSince = tMs;
        }
      } else perf.okSince = null;
    } else perf.okSince = null;

    /* ---- 10.2 掉到 30fps：时间缩放（与 10.1 独立；缺 fps/frameMs 不参与） ---- */
    const fps = (typeof s.fps === 'number' && Number.isFinite(s.fps)) ? s.fps : null;
    const frameMs = (typeof s.frameMs === 'number' && Number.isFinite(s.frameMs)) ? s.frameMs : null;
    const hasOver = s.overBudget !== undefined || frameMs != null;
    const over = s.overBudget === true || (frameMs != null && frameMs > (SL.overBudgetMs != null ? SL.overBudgetMs : 33));
    if (fps != null) {
      p1.slow.lastFps = fps;
      if (fps < (SL.fpsLow != null ? SL.fpsLow : 45)) {
        if (p1.slow.lowSince == null) p1.slow.lowSince = tMs;
        if (tMs - p1.slow.lowSince >= (SL.fpsLowHoldMs != null ? SL.fpsLowHoldMs : 500)) slowActivate('fps', tMs);
      } else {
        p1.slow.lowSince = null;
      }
    }
    if (hasOver) {
      if (frameMs != null) p1.slow.lastFrameMs = frameMs;
      p1.slow.overStreak = over ? p1.slow.overStreak + 1 : 0;
      if (over && p1.slow.overStreak >= (SL.overStreak != null ? SL.overStreak : 3)) {
        slowActivate('over', tMs);
        p1.slow.overStreak = 0;
      }
    }
    if (p1.slow.active) {
      const okFps = fps != null ? fps >= (SL.recoverFps != null ? SL.recoverFps : 50) : null;
      const okOver = hasOver ? !over : null;
      if (okFps !== false && okOver !== false && (okFps !== null || okOver !== null)) {
        if (p1.slow.okSince == null) p1.slow.okSince = tMs;
        if (tMs - p1.slow.okSince >= (SL.recoverHoldMs != null ? SL.recoverHoldMs : 2000)) {
          p1.slow.active = false; p1.slow.since = null; p1.slow.okSince = null; p1.slow.reason = null;
          log('slowmo off');
        }
      } else p1.slow.okSince = null;
    }

    return getPerfState();
  }

  /* ---------- 2026-12-18 实车联动辅助 ---------- */
  function speedField(speed) {
    if (typeof speed !== 'number' || !Number.isFinite(speed) || speed < 0) return null;
    const v = speed;
    const maxK = SF.maxKmh != null ? SF.maxKmh : 120;
    const minG = SF.minGain != null ? SF.minGain : 0.25;
    const maxG = SF.maxGain != null ? SF.maxGain : 1.0;
    const staticKmh = SF.staticKmh != null ? SF.staticKmh : 0.5;
    const k = clamp01(v / Math.max(1, maxK));
    return { speed: v, k, static: v <= staticKmh, gain: minG + (maxG - minG) * k };
  }

  /* ---- 2 静息：200ms 1↔0.28；告示牌期间直接以 0.28 起步，合成取 min ---- */
  function restUpdate(clock, gear, speedVal, readyVal) {
    const suppress = Array.isArray(RS.suppressGear) ? RS.suppressGear : ['R'];
    const gearSuppressed = gear != null && suppress.indexOf(gear) >= 0;
    const speedOk = speedVal != null && speedVal <= (RS.speedEps != null ? RS.speedEps : 0.5);
    const cond = !gearSuppressed && ((gear === 'P' && speedOk) || readyVal === false);
    if (cond === rest.active) return;
    const dim = RS.dim != null ? RS.dim : 0.28;
    const cur = restState(clock);
    const curK = cur ? cur.dimK : 1;
    const targetK = cond ? dim : 1;
    const alertNow = alertState(clock);
    const startK = (cond && alertNow && alertNow.dimK <= dim + 1e-6) ? dim : curK;
    rest.active = cond;
    rest.changedAt = clock;
    rest.fromK = startK;
    rest.toK = targetK;
    log(cond ? 'rest on' : 'rest off');
  }
  function restState(clockMs) {
    if (rest.changedAt == null) return null;
    const clock = Number.isFinite(clockMs) ? clockMs : 0;
    const fade = RS.fadeMs != null ? RS.fadeMs : 200;
    const u = clamp01((clock - rest.changedAt) / Math.max(1, fade));
    const k = rest.fromK + (rest.toK - rest.fromK) * u;
    if (!rest.active && u >= 1) return null;
    return { active: rest.active, dimK: k, u };
  }

  /* ---- 3 低速降噪：累计 freezeAccumMs 保证解冻相位连续 ---- */
  function lowSpeedUpdate(clock, speedVal) {
    const lowKmh = LS.lowKmh != null ? LS.lowKmh : 3;
    const highKmh = LS.highKmh != null ? LS.highKmh : 8;
    const holdMs = LS.holdMs != null ? LS.holdMs : 1000;
    if (speedVal != null) {
      lowSpeed.speed = speedVal;
      if (speedVal < lowKmh) {
        if (lowSpeed.lowSince == null) lowSpeed.lowSince = clock;
        if (!lowSpeed.frozen && clock - lowSpeed.lowSince >= holdMs) {
          lowSpeed.frozen = true;
          lowSpeed.freezeClock = clock;
          log('low-speed freeze');
        }
      } else if (speedVal > highKmh) {
        if (lowSpeed.frozen) {
          const fc = lowSpeed.freezeClock != null ? lowSpeed.freezeClock : clock;
          lowSpeed.freezeAccumMs += Math.max(0, clock - fc);
          log('low-speed resume');
        }
        lowSpeed.lowSince = null;
        lowSpeed.frozen = false;
        lowSpeed.freezeClock = null;
      }
      /* 3–8 滞回：保持当前 frozen / pending 状态 */
    } else {
      lowSpeed.speed = null;
      lowSpeed.lowSince = null; // pending 清 lowSince；已冻结保持
    }
  }
  function freezeOffsetMs(clock) {
    const cur = lowSpeed.frozen && lowSpeed.freezeClock != null ? Math.max(0, clock - lowSpeed.freezeClock) : 0;
    return lowSpeed.freezeAccumMs + cur;
  }

  /* ---- 6 车速光场：增益/运动 300ms 包络 + 独立 fieldTime ---- */
  function fieldOutput(clockMs) {
    if (!field.present || !field.base) return null;
    const clock = Number.isFinite(clockMs) ? clockMs : (field.lastClock != null ? field.lastClock : 0);
    const dur = SF.fallbackFadeMs != null ? SF.fallbackFadeMs : 300;
    if (field.fadingOut && field.changedAt != null && clock - field.changedAt >= dur) return null;
    const u = field.changedAt == null ? 1 : clamp01((clock - field.changedAt) / Math.max(1, dur));
    const k = field.fromK + (field.toK - field.fromK) * u;
    const gain = field.fromGain + (field.toGain - field.fromGain) * u;
    const staticNow = u >= 1 ? field.base.static === true : false;
    return {
      speed: field.fadingOut ? null : field.base.speed,
      k, static: staticNow, gain,
      fieldTime: field.fieldTime, fadingOut: field.fadingOut, u
    };
  }
  function fieldUpdate(clock, speedVal) {
    if (field.lastClock != null) {
      const dt = Math.max(0, clock - field.lastClock);
      if (field.present && !lowSpeed.frozen && perf.level < 1) field.fieldTime += dt / 1000;
    }
    field.lastClock = clock;
    const cur = fieldOutput(clock);
    if (speedVal != null) {
      const sf = speedField(speedVal);
      if (!sf) return;
      if (!field.present) {
        field.present = true; field.base = sf; field.fadingOut = false;
        field.fromK = 0; field.fromGain = 1.0;
        field.toK = sf.k; field.toGain = sf.gain; field.changedAt = clock;
      } else if (field.fadingOut) {
        field.fadingOut = false; field.base = sf;
        field.fromK = cur ? cur.k : 0; field.fromGain = cur ? cur.gain : 1.0;
        field.toK = sf.k; field.toGain = sf.gain; field.changedAt = clock;
      } else if (sf.k !== field.base.k || sf.gain !== field.base.gain || sf.static !== field.base.static) {
        field.fromK = cur ? cur.k : field.base.k;
        field.fromGain = cur ? cur.gain : field.base.gain;
        field.base = sf;
        field.toK = sf.k; field.toGain = sf.gain; field.changedAt = clock;
      } else {
        field.base = sf;
      }
    } else {
      if (field.present && !field.fadingOut) {
        field.fadingOut = true;
        field.fromK = cur ? cur.k : 0; field.fromGain = cur ? cur.gain : 1.0;
        field.toK = 0; field.toGain = 1.0; field.changedAt = clock;
      }
      if (field.present && field.fadingOut) {
        const dur = SF.fallbackFadeMs != null ? SF.fallbackFadeMs : 300;
        if (field.changedAt != null && clock - field.changedAt >= dur) {
          field.present = false; field.base = null; field.fadingOut = false; field.changedAt = null;
        }
      }
    }
  }
  function getFieldState(clockMs) {
    const clock = Number.isFinite(clockMs) ? clockMs : (field.lastClock != null ? field.lastClock : 0);
    return fieldOutput(clock);
  }

  /* ---- 5 唤醒状态机：idle→running→done→idle；取消 200ms 线性回 1 ---- */
  function wakePreFadeMs() { return WK.preFadeMs != null ? WK.preFadeMs : 160; }
  function wakeRawAlpha(layer, age) {
    const pre = wakePreFadeMs();
    if (age < pre) return 1 - clamp01(age / Math.max(1, pre));
    const a = age - pre;
    const cfg = WK[layer] || { start: 0, dur: 240 };
    return clamp01((a - (cfg.start || 0)) / Math.max(1, cfg.dur || 240));
  }
  function wakeAlphaCurrent(clock) {
    if (wake.phase === 'running' || wake.phase === 'done') {
      if (wake.startAt == null) return { wing: 1, mode: 1, time: 1 };
      const age = Math.max(0, clock - wake.startAt);
      return { wing: wakeRawAlpha('wing', age), mode: wakeRawAlpha('mode', age), time: wakeRawAlpha('time', age) };
    }
    if (wake.phase === 'cancelling') {
      const fade = WK.cancelFadeMs != null ? WK.cancelFadeMs : 200;
      const u = wake.cancelAt == null ? 1 : clamp01((clock - wake.cancelAt) / Math.max(1, fade));
      const f = wake.cancelFrom || { wing: 0, mode: 0, time: 0 };
      return {
        wing: f.wing + (1 - f.wing) * u,
        mode: f.mode + (1 - f.mode) * u,
        time: f.time + (1 - f.time) * u
      };
    }
    return { wing: 1, mode: 1, time: 1 };
  }
  function startWake(startAt, clock, shared) {
    wake.phase = 'running';
    wake.active = true;
    wake.startAt = startAt;
    wake.epoch++;
    wake.cancelAt = null;
    wake.cancelFrom = { wing: 0, mode: 0, time: 0 };
    wake.shared = !!shared;
    wake.done = false;
    log(shared ? 'wake via shared epoch' : 'wake start');
  }
  function beginWakeCancel(clock) {
    const cur = wakeAlphaCurrent(clock);
    wake.phase = 'cancelling';
    wake.active = false;
    wake.cancelAt = clock;
    wake.cancelFrom = { wing: cur.wing, mode: cur.mode, time: cur.time };
    log('wake cancel');
  }
  function wakeUpdate(clock, data, readyVal, door) {
    const ts = data.timestamps && typeof data.timestamps === 'object' ? data.timestamps : null;
    const aligned = !!(ts && ts.aligned === true);
    if (aligned) {
      const navTs = ts.navStartMono;
      syncInfo.navStartMono = (typeof navTs === 'number' && Number.isFinite(navTs) && navTs > 0) ? navTs : null;
      const chgTs = ts.chargingChangedAt;
      syncInfo.chargingChangedAt = (typeof chgTs === 'number' && Number.isFinite(chgTs) && chgTs > 0) ? chgTs : null;
      const we = ts.wakeEpoch;
      if (typeof we === 'number' && Number.isFinite(we) && we > 0) {
        if (we !== syncInfo.wakeEpoch) {
          syncInfo.wakeEpoch = we;
          startWake(we, clock, true);
        }
      } else {
        syncInfo.wakeEpoch = null;
      }
    } else {
      syncInfo.navStartMono = null;
      syncInfo.chargingChangedAt = null;
      syncInfo.wakeEpoch = null;
    }

    const sharedActive = aligned && syncInfo.wakeEpoch != null && syncInfo.wakeEpoch > 0;
    const doorClosed = door.known && !door.open;
    const localCond = readyVal === true && doorClosed;
    const wakeCond = sharedActive ? (readyVal !== false) : localCond;
    wake.cond = wakeCond;

    /* 完成/取消终点 */
    if (wake.phase === 'running' && wake.startAt != null && clock - wake.startAt >= wakePreFadeMs() + 1000) {
      wake.phase = 'done'; wake.active = false; wake.done = true;
    }
    if (wake.phase === 'cancelling' && wake.cancelAt != null) {
      const fade = WK.cancelFadeMs != null ? WK.cancelFadeMs : 200;
      if (clock - wake.cancelAt >= fade) {
        wake.phase = 'idle'; wake.active = false; wake.cancelAt = null;
        wake.startAt = null; wake.done = false; wake.cancelFrom = { wing: 0, mode: 0, time: 0 };
        wake.prevLocalCond = false;
      }
    }

    /* 本地上升沿触发（无共享 epoch 时）；首帧满足条件也按上升沿处理 */
    if (!sharedActive && localCond && !wake.prevLocalCond && wake.phase === 'idle') {
      startWake(clock, clock, false);
    }

    /* 条件解除：running → cancelling；done → idle；shared 门开不取消、ready=false 取消 */
    if (wake.phase === 'running') {
      if (!wakeCond) beginWakeCancel(clock);
    } else if (wake.phase === 'done') {
      if (!wakeCond) {
        wake.phase = 'idle'; wake.active = false; wake.startAt = null; wake.done = false; wake.shared = false;
      }
    }
    wake.prevLocalCond = localCond;
  }
  function wakeAlphaAt(layer, clockMs) {
    const clock = Number.isFinite(clockMs) ? clockMs : 0;
    const a = wakeAlphaCurrent(clock);
    return layer === 'wing' ? a.wing : layer === 'mode' ? a.mode : layer === 'time' ? a.time : 1;
  }
  function wakeState(clockMs) {
    const clock = Number.isFinite(clockMs) ? clockMs : 0;
    if (wake.phase === 'idle') return null;
    if (wake.phase === 'cancelling') {
      const fade = WK.cancelFadeMs != null ? WK.cancelFadeMs : 200;
      const u = wake.cancelAt == null ? 1 : clamp01((clock - wake.cancelAt) / Math.max(1, fade));
      return {
        active: false, phase: 'cancelling',
        age: wake.startAt != null ? Math.max(0, clock - wake.startAt) : 0,
        startAt: wake.startAt, epoch: wake.epoch, alpha: wakeAlphaCurrent(clock), u
      };
    }
    const age = wake.startAt != null ? Math.max(0, clock - wake.startAt) : 0;
    if (wake.phase === 'running' && age >= wakePreFadeMs() + 1000) {
      wake.phase = 'done'; wake.active = false; wake.done = true;
    }
    return {
      active: wake.phase === 'running', phase: wake.phase,
      age, startAt: wake.startAt, epoch: wake.epoch, alpha: wakeAlphaCurrent(clock)
    };
  }

  /* ---- 7 开关淡变：形态内可见性变化 140ms α 包络 ---- */
  function switchFadeUpdate(clock, frame) {
    const sw = frame && frame.data && frame.data.switches;
    const alpha = (frame && frame.alpha) || {};
    const form = frame && frame.form ? frame.form : null;
    if (!sw || typeof sw !== 'object') {
      swFade.prev = null;
      swFade.lastAlpha = Object.assign({}, alpha);
      swFade.prevForm = form;
      return;
    }
    if (!swFade.prev) {
      swFade.prev = Object.assign({}, sw);
      swFade.lastAlpha = Object.assign({}, alpha);
      swFade.prevForm = form;
      return;
    }
    const changed = [];
    for (const k of Object.keys(sw)) if (typeof sw[k] === 'boolean' && swFade.prev[k] !== sw[k]) changed.push(k);
    if (changed.length) {
      const layers = {};
      for (const k of changed) for (const l of (SWITCH_LAYERS[k] || [])) layers[l] = true;
      for (const l of Object.keys(layers)) {
        const from = typeof swFade.lastAlpha[l] === 'number' ? swFade.lastAlpha[l] : (typeof alpha[l] === 'number' ? alpha[l] : 0);
        const to = typeof alpha[l] === 'number' ? alpha[l] : 0;
        swFade.trans[l] = { from, to, start: clock };
      }
      if (changed.indexOf('immersive') >= 0) {
        const fromImm = swFade.prevForm === 'IMM' ? 1 : 0;
        const toImm = form === 'IMM' ? 1 : 0;
        swFade.trans.ambient = { from: fromImm, to: toImm, start: clock };
      }
    }
    const amb = swFade.trans.ambient;
    if (amb && clock - amb.start >= (SWITCH_FADE_MS > 0 ? SWITCH_FADE_MS : 140) && ((form === 'IMM') !== (amb.to >= 0.5))) {
      delete swFade.trans.ambient;
    }
    swFade.prev = Object.assign({}, sw);
    swFade.lastAlpha = Object.assign({}, alpha);
    swFade.prevForm = form;
  }
  function switchAlpha(layer, clockMs) {
    const tr = swFade.trans[layer];
    if (!tr) return null;
    const clock = Number.isFinite(clockMs) ? clockMs : lastClock;
    const dur = SWITCH_FADE_MS > 0 ? SWITCH_FADE_MS : 140;
    const u = clamp01((clock - tr.start) / dur);
    if (layer === 'ambient') return tr.from + (tr.to - tr.from) * u;
    if (u >= 1) { delete swFade.trans[layer]; return null; }
    return tr.from + (tr.to - tr.from) * u;
  }

  function laneTime(t, clockMs) {
    const clock = Number.isFinite(clockMs) ? clockMs : Math.round(t * 1000);
    return t - freezeOffsetMs(clock) / 1000;
  }
  function syncState(clockMs) {
    const clock = Number.isFinite(clockMs) ? clockMs : 0;
    const since = ts => (typeof ts === 'number' && Number.isFinite(ts) && ts > 0) ? Math.max(0, clock - ts) : null;
    return {
      navStartMono: syncInfo.navStartMono,
      chargingChangedAt: syncInfo.chargingChangedAt,
      wakeEpoch: syncInfo.wakeEpoch,
      navElapsed: since(syncInfo.navStartMono),
      chargingElapsed: since(syncInfo.chargingChangedAt),
      wakeElapsed: since(syncInfo.wakeEpoch)
    };
  }
  function syncProgress(kind, clockMs, durationMs) {
    const st = syncState(clockMs);
    const el = kind === 'nav' ? st.navElapsed : kind === 'charging' ? st.chargingElapsed : kind === 'wake' ? st.wakeElapsed : null;
    if (el == null) return null;
    const def = SYNC_DUR[kind] != null ? SYNC_DUR[kind] : 1;
    const dur = (typeof durationMs === 'number' && Number.isFinite(durationMs) && durationMs > 0) ? durationMs : def;
    return clamp01(el / Math.max(1, dur));
  }

  function backgroundTime(t, clockMs) {
    if (perf.level >= 1 && perf.bgFreezeT != null) return perf.bgFreezeT;
    const clock = Number.isFinite(clockMs) ? clockMs : Math.round(t * 1000);
    return t - freezeOffsetMs(clock) / 1000;
  }
  function loopTime(t) {
    return perf.level >= 2 && perf.loopFreezeT != null ? perf.loopFreezeT : t;
  }
  function frozenBackground() { return perf.level >= 1; }
  function frozenLoops() { return perf.level >= 2; }
  function getPerfState() {
    return {
      level: perf.level, bgFrozen: perf.level >= 1, loopsFrozen: perf.level >= 2,
      bgFreezeT: perf.bgFreezeT, loopFreezeT: perf.loopFreezeT,
      p95: perf.p95, dropStreak: perf.dropStreak,
      overSince: perf.overSince, okSince: perf.okSince,
      reason: perf.lastReason, changedAt: perf.lastChangeAt,
      logs: perf.logs.slice()
    };
  }

  INFO.runtime = {
    observe, reset,
    cabinWing, cellHighlight, iconHighlight,
    recordFrame, backgroundTime, loopTime, frozenBackground, frozenLoops,
    getPerfState,
    laneGesture, turnAnim, lampFog, alertState, timeScale, getSlowState,
    speedField, restState, wakeState, wakeAlphaAt, laneTime, syncState, syncProgress,
    switchAlpha, switchFade: switchAlpha, getFieldState,
    getState() {
      return {
        vehicle: {
          trigger: vehicle.trigger, active: vehicle.active, startMs: vehicle.startMs,
          startLevel: vehicle.startLevel, lastFanLevel: vehicle.lastFanLevel
        },
        cells: { last: Object.assign({}, cells.last), changedAt: Object.assign({}, cells.changedAt), iconChangedAt: cells.iconChangedAt },
        perf: getPerfState(),
        p1: {
          lane: Object.assign({}, p1.lane),
          turn: Object.assign({}, p1.turn),
          lamp: { key: p1.lamp.lastKey, changedAt: p1.lamp.changedAt, toAlpha: p1.lamp.toAlpha },
          alert: { active: p1.alert.active, key: p1.alert.key, startMs: p1.alert.startMs, lastKey: p1.alert.lastKey },
          slow: getSlowState()
        },
        linkage: {
          rest: { active: rest.active, changedAt: rest.changedAt, fromK: rest.fromK, toK: rest.toK },
          lowSpeed: Object.assign({}, lowSpeed),
          wake: {
            active: wake.active, phase: wake.phase, startAt: wake.startAt, epoch: wake.epoch,
            cond: wake.cond, done: wake.done, shared: wake.shared, cancelAt: wake.cancelAt
          },
          field: getFieldState(lastClock),
          sync: syncState(lastClock),
          switchFade: { active: Object.keys(swFade.trans), prev: swFade.prev ? Object.assign({}, swFade.prev) : null }
        }
      };
    },
    CFG: { afterbreeze: AB, weatherPulse: WP, degrade: DG, laneRaise: LR, turnArrow: TA, lamp: LP, alert: AL, slowmo: SL, rest: RS, lowSpeed: LS, wake: WK, speedField: SF, sync: SYNC_CFG, switches: R.switches }
  };
})(typeof window !== 'undefined' ? window : globalThis);
