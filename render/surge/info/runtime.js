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
  const RS = R.rest || { dim: 0.28, fadeMs: 200, speedEps: 0.5 };
  const LS = R.lowSpeed || { lowKmh: 3, highKmh: 8, holdMs: 1000 };
  const WK = R.wake || { wing: { start: 0, dur: 280 }, mode: { start: 360, dur: 260 }, time: { start: 720, dur: 280 }, releaseMs: 240 };
  const SF = R.speedField || { maxKmh: 120, minGain: 0.25, maxGain: 1.0 };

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
    lastFanKnown: false, lastDoorKnown: false, lastAcOff: false
  };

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
    alert: { active: false, cond: null, key: null, lastKey: null, startMs: 0, exiting: false, exitAt: null, exitFromEnv: null },
    slow: { active: false, since: null, lowSince: null, overStreak: 0, okSince: null, lastFps: null, lastFrameMs: null, reason: null }
  };

  /* ---------- 实车联动运行态（驻车静息 / 低速降噪 / 上电唤醒 / 车速光场 / 共享时间戳） ---------- */
  const rest = { active: false, changedAt: null };
  const lowSpeed = { speed: null, lowSince: null, frozen: false, freezeClock: null, heldMs: 0 };
  const wake = { active: false, startAt: null, epoch: 0, cond: false, releasing: false, releaseAt: null, releaseFrom: null, layerStart: null };
  const field = { last: null };
  const syncInfo = { navStartMono: null, chargingChangedAt: null, wakeEpoch: null, unalignedLogged: null };
  let lastClock = 0;

  function log(msg) {
    perf.logs.push(msg);
    if (perf.logs.length > MAX_LOGS) perf.logs.shift();
  }

  function resetVehicle() {
    vehicle.trigger = false; vehicle.active = false; vehicle.startMs = 0; vehicle.startLevel = null;
    vehicle.lastFanLevel = null; vehicle.lastFanKnown = false; vehicle.lastDoorKnown = false; vehicle.lastAcOff = false;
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
    p1.alert = { active: false, cond: null, key: null, lastKey: null, startMs: 0, exiting: false, exitAt: null, exitFromEnv: null };
    p1.slow = { active: false, since: null, lowSince: null, overStreak: 0, okSince: null, lastFps: null, lastFrameMs: null, reason: null };
  }
  function resetLinkage() {
    rest.active = false; rest.changedAt = null;
    lowSpeed.speed = null; lowSpeed.lowSince = null; lowSpeed.frozen = false; lowSpeed.freezeClock = null; lowSpeed.heldMs = 0;
    wake.active = false; wake.startAt = null; wake.epoch = 0; wake.cond = false;
    wake.releasing = false; wake.releaseAt = null; wake.releaseFrom = null; wake.layerStart = null;
    field.last = null;
    syncInfo.navStartMono = null; syncInfo.chargingChangedAt = null; syncInfo.wakeEpoch = null; syncInfo.unalignedLogged = null;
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
  function clearAlert(keepLastKey) {
    const lk = keepLastKey ? p1.alert.lastKey : null;
    p1.alert.active = false; p1.alert.cond = null; p1.alert.key = null; p1.alert.startMs = 0;
    p1.alert.exiting = false; p1.alert.exitAt = null; p1.alert.exitFromEnv = null;
    p1.alert.lastKey = lk;
  }
  function alertState(clockMs) {
    if (!p1.alert.active || !p1.alert.cond) return null;
    const clock = Number.isFinite(clockMs) ? clockMs : 0;
    const hold = AL.holdMs != null ? AL.holdMs : 4000;
    const fade = AL.fadeMs != null ? AL.fadeMs : 140;
    const dim = AL.dim != null ? AL.dim : 0.28;
    /* 条件清除：复用既有 140ms 线性淡出（不新写曲线），从清除瞬间 env 线性降到 0 */
    if (p1.alert.exiting) {
      const u = clamp01((clock - (p1.alert.exitAt != null ? p1.alert.exitAt : clock)) / Math.max(1, fade));
      if (u >= 1) { clearAlert(false); return null; }
      const from = p1.alert.exitFromEnv != null ? p1.alert.exitFromEnv : 0;
      const env = clamp01(from * (1 - u));
      return { cond: p1.alert.cond, env, elapsed: Math.max(0, clock - p1.alert.startMs), holdMs: hold, fadeMs: fade, dimK: 1 - (1 - dim) * env, exiting: true };
    }
    const age = clock - p1.alert.startMs;
    if (age < 0) return null;
    if (age >= hold + fade) { clearAlert(true); return null; }
    let env = 1;
    if (age < fade) env = age / fade;
    else if (age > hold) env = clamp01(1 - (age - hold) / fade);
    return { cond: p1.alert.cond, env, elapsed: age, holdMs: hold, fadeMs: fade, dimK: 1 - (1 - dim) * env, exiting: false };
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
      vehicle.trigger = true; vehicle.active = true;
      vehicle.startMs = clock; vehicle.startLevel = startLevel;
      log(`afterbreeze start fan=${startLevel != null ? startLevel : 'unknown'}${hvacAbsent ? ' no-hvac' : ''}${acOff ? ' ac=off' : ''}${fanZero ? ' fan=0' : ''}${door.known ? '' : ' no-door'}`);
    } else if (trig && vehicle.trigger) {
      // 持续触发：保持动画；若时钟回退（重绘/跳转）不前进
    } else if (!trig && vehicle.trigger) {
      resetVehicle();
      log('afterbreeze reset');
    }
    vehicle.lastDoorKnown = door.known;
    vehicle.lastAcOff = acOff;

    /* ---- 实车联动：车速 / READY / 共享时间戳 ---- */
    const speedRaw = data.speed != null ? data.speed : (frame && (frame.speedKmh != null ? frame.speedKmh : frame.speed));
    const speedVal = typeof speedRaw === 'number' && Number.isFinite(speedRaw) ? Math.max(0, speedRaw) : null;
    const readyVal = typeof data.ready === 'boolean' ? data.ready : (frame && typeof frame.ready === 'boolean' ? frame.ready : null);
    field.last = speedVal != null ? speedField(speedVal) : null;

    /* ---- 2 驻车/等灯静息：P 且 0 速，或 READY=false → 副体 0.28 保留 ---- */
    const restCond = (gear === 'P' && speedVal != null && speedVal <= (RS.speedEps != null ? RS.speedEps : 0.5)) || readyVal === false;
    if (restCond && !rest.active) {
      rest.active = true; rest.changedAt = clock;
      log('rest on');
    } else if (!restCond && rest.active) {
      rest.active = false; rest.changedAt = clock;
      log('rest off');
    }

    /* ---- 3 低速动效降噪：speed<3 持续 1s 冻结车道/光场；>8 恢复 ---- */
    if (speedVal != null) {
      lowSpeed.speed = speedVal;
      if (speedVal < (LS.lowKmh != null ? LS.lowKmh : 3)) {
        if (lowSpeed.lowSince == null) lowSpeed.lowSince = clock;
        if (!lowSpeed.frozen && clock - lowSpeed.lowSince >= (LS.holdMs != null ? LS.holdMs : 1000)) {
          lowSpeed.frozen = true; lowSpeed.freezeClock = clock;
          log('low-speed freeze');
        }
      } else if (speedVal > (LS.highKmh != null ? LS.highKmh : 8)) {
        if (lowSpeed.frozen) {
          // 恢复连续：把本次冻结时长累加进相位偏移，避免 laneTime/backgroundTime 一帧跳回实时相位
          if (lowSpeed.freezeClock != null) lowSpeed.heldMs += Math.max(0, clock - lowSpeed.freezeClock);
          log('low-speed resume');
        }
        lowSpeed.lowSince = null; lowSpeed.frozen = false; lowSpeed.freezeClock = null;
      }
    } else {
      /* speed 缺失：必须退出冻结态，否则 offset 随 clock 持续增长；先结算冻结时长保持相位连续 */
      if (lowSpeed.frozen) {
        if (lowSpeed.freezeClock != null) lowSpeed.heldMs += Math.max(0, clock - lowSpeed.freezeClock);
        log('low-speed resume (speed missing)');
      }
      lowSpeed.speed = null; lowSpeed.lowSince = null; lowSpeed.frozen = false; lowSpeed.freezeClock = null;
    }

    /* ---- 5 上电唤醒（单屏版）：READY + 主驾门关 → 右翼→模式标→时间 ---- */
    const ts = data.timestamps && typeof data.timestamps === 'object' ? data.timestamps : null;
    const frameStale = !!(frame && frame.stale === true);
    if (frameStale) {
      /* stale 帧：共享时间戳旧值一律不再驱动编排 */
      syncInfo.navStartMono = null; syncInfo.chargingChangedAt = null; syncInfo.wakeEpoch = null;
    }
    /* 共享时间戳必须已对齐到本端时钟域（aligned=true）；未校准（如浏览器直收远端 mono）绝不能用，
     * 否则 age 为负会导致 wake 永久不可见 —— 退回本地门/READY 边沿并只打一次日志。 */
    const alignedTs = ts && ts.aligned === true ? ts : null;
    if (alignedTs) {
      syncInfo.unalignedLogged = null;
      if (alignedTs.navStartMono != null && alignedTs.navStartMono > 0) syncInfo.navStartMono = alignedTs.navStartMono;
      if (alignedTs.chargingChangedAt != null && alignedTs.chargingChangedAt > 0) syncInfo.chargingChangedAt = alignedTs.chargingChangedAt;
      if (alignedTs.wakeEpoch != null && alignedTs.wakeEpoch > 0 && alignedTs.wakeEpoch !== syncInfo.wakeEpoch) {
        syncInfo.wakeEpoch = alignedTs.wakeEpoch;
        wake.active = true; wake.startAt = alignedTs.wakeEpoch; wake.epoch++;
        wake.releasing = false; wake.releaseAt = null; wake.releaseFrom = null; wake.layerStart = null;
        log('wake via shared epoch');
      }
    } else if (ts) {
      /* aligned=false（或缺失）：忽略共享时间戳，清空已接管的共享值，走本地边沿 */
      syncInfo.navStartMono = null; syncInfo.chargingChangedAt = null; syncInfo.wakeEpoch = null;
      if (!syncInfo.unalignedLogged) {
        syncInfo.unalignedLogged = true;
        log(`shared timestamps ignored (aligned=false wakeEpoch=${ts.wakeEpoch || 0}); fallback local edge`);
      }
    }
    const doorClosed = door.known && !door.open;
    const wakeCond = readyVal === true && doorClosed;
    if (wakeCond) {
      if (!wake.active) {
        wake.active = true; wake.startAt = clock; wake.layerStart = null; wake.epoch++;
        wake.releasing = false; wake.releaseAt = null; wake.releaseFrom = null;
        log('wake start');
      } else if (wake.releasing) {
        /* releasing 中途重新满足条件：按当前各层 α 反算 startAt 续接斜坡，不从 0 重启（避免闪帧） */
        const cur = {
          wing: wakeAlphaAt('wing', clock),
          mode: wakeAlphaAt('mode', clock),
          time: wakeAlphaAt('time', clock)
        };
        const starts = {};
        for (const layer of ['wing', 'mode', 'time']) {
          const cfg = WK[layer] || { start: 0, dur: 240 };
          const dur = Math.max(1, cfg.dur || 240);
          starts[layer] = clock - (cfg.start || 0) - cur[layer] * dur;
        }
        wake.layerStart = starts;
        wake.startAt = Math.min(starts.wing, starts.mode, starts.time);
        wake.releasing = false; wake.releaseAt = null; wake.releaseFrom = null; wake.epoch++;
        log('wake resume');
      }
    } else if (wake.active && (frameStale || readyVal === false || (door.known && door.open))) {
      /* 条件中途破坏：不得瞬回 α=1，进入 release 从当前各层 α 渐回 1 */
      if (!wake.releasing) {
        const from = {
          wing: wakeRampAlpha('wing', clock),
          mode: wakeRampAlpha('mode', clock),
          time: wakeRampAlpha('time', clock)
        };
        wake.releasing = true; wake.releaseAt = clock; wake.releaseFrom = from;
        log('wake release');
      }
    }
    wake.cond = wakeCond;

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

    /* ---- 8.1 车况短句告示牌 ---- */
    const cond = data.alert && typeof data.alert === 'object' ? data.alert : null;
    const ck = cond ? `${cond.key || 'alert'}:${cond.sourceKey || ''}` : null;
    const alertFade = AL.fadeMs != null ? AL.fadeMs : 140;
    if (!ck) {
      if (p1.alert.active) {
        if (p1.alert.exiting) {
          const u = clamp01((clock - (p1.alert.exitAt != null ? p1.alert.exitAt : clock)) / Math.max(1, alertFade));
          if (u >= 1) { clearAlert(false); log('alert clear'); }
        } else {
          /* 条件消失（如关门）：进入既有 140ms 淡出做退出过渡，不单帧硬切 */
          const cur = alertState(clock);
          if (p1.alert.active) {
            p1.alert.exiting = true;
            p1.alert.exitAt = clock;
            p1.alert.exitFromEnv = cur ? cur.env : 0;
            log(`alert exit ${p1.alert.key || ''}`);
          }
        }
      } else if (p1.alert.lastKey || p1.alert.cond || p1.alert.key) {
        clearAlert(false);
      }
    } else if (ck !== p1.alert.lastKey) {
      p1.alert.active = true; p1.alert.cond = cond; p1.alert.key = ck; p1.alert.startMs = clock; p1.alert.lastKey = ck;
      p1.alert.exiting = false; p1.alert.exitAt = null; p1.alert.exitFromEnv = null;
      log(`alert on ${ck}`);
    } else if (p1.alert.exiting) {
      /* 淡出中途条件恢复：按当前 env 续接 140ms 线性上升，避免从 0 重启 */
      const cur = alertState(clock);
      const env = cur ? cur.env : 0;
      p1.alert.exiting = false; p1.alert.exitAt = null; p1.alert.exitFromEnv = null;
      p1.alert.startMs = clock - env * alertFade;
      log(`alert resume ${ck}`);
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
    const steps = Math.max(0, startLevel - 1);
    const stepTotal = steps * stepMs;
    const mix = new Array(bars).fill(0);
    for (let i = 0; i < bars; i++) {
      if (i === 0) mix[i] = startLevel >= 1 ? 1 : 0;
      else if (i < startLevel) {
        const offStart = (startLevel - 1 - i) * stepMs;
        mix[i] = 1 - clamp01((elapsed - offStart) / stepMs);
      } else mix[i] = 0;
    }
    const clusterAlpha = elapsed <= stepTotal ? 1 : clamp01(1 - (elapsed - stepTotal) / fadeMs);
    return {
      active: true, clusterAlpha, fanLevel: startLevel, startLevel, barMix: mix, elapsedMs: elapsed,
      stepTotal, fadeStart: stepTotal, fadeEnd: stepTotal + fadeMs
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
    if (typeof speed !== 'number' || !Number.isFinite(speed)) return null;
    const v = Math.max(0, speed);
    const maxK = SF.maxKmh != null ? SF.maxKmh : 120;
    const minG = SF.minGain != null ? SF.minGain : 0.25;
    const maxG = SF.maxGain != null ? SF.maxGain : 1.0;
    const k = clamp01(v / Math.max(1, maxK));
    return { speed: v, k, static: v <= 0.01, gain: minG + (maxG - minG) * k };
  }
  function restState(clockMs) {
    if (rest.changedAt == null) return null;
    const clock = Number.isFinite(clockMs) ? clockMs : 0;
    const dim = RS.dim != null ? RS.dim : 0.28;
    const fade = RS.fadeMs != null ? RS.fadeMs : 200;
    const u = clamp01((clock - rest.changedAt) / Math.max(1, fade));
    if (rest.active) return { active: true, dimK: 1 - (1 - dim) * u, u };
    if (u < 1) return { active: false, dimK: dim + (1 - dim) * u, u };
    return null;
  }
  function wakeRampAlpha(layer, clockMs) {
    const start = wake.layerStart && wake.layerStart[layer] != null ? wake.layerStart[layer] : wake.startAt;
    if (!wake.active || start == null) return 1;
    const cfg = WK[layer] || { start: 0, dur: 240 };
    const clock = Number.isFinite(clockMs) ? clockMs : 0;
    const age = clock - start;
    if (age < 0) return 0;
    return clamp01((age - (cfg.start || 0)) / Math.max(1, cfg.dur || 240));
  }
  function wakeAlphaAt(layer, clockMs) {
    if (!wake.active) return 1;
    const clock = Number.isFinite(clockMs) ? clockMs : 0;
    if (wake.releasing) {
      const relMs = WK.releaseMs != null ? WK.releaseMs : 240;
      const u = clamp01((clock - (wake.releaseAt != null ? wake.releaseAt : clock)) / Math.max(1, relMs));
      const from = wake.releaseFrom && typeof wake.releaseFrom[layer] === 'number' ? wake.releaseFrom[layer] : 1;
      return from + (1 - from) * u;
    }
    return wakeRampAlpha(layer, clock);
  }
  function wakeState(clockMs) {
    if (!wake.active) return null;
    const clock = Number.isFinite(clockMs) ? clockMs : 0;
    if (wake.releasing) {
      const relMs = WK.releaseMs != null ? WK.releaseMs : 240;
      const elapsed = Math.max(0, clock - (wake.releaseAt != null ? wake.releaseAt : clock));
      if (elapsed >= relMs) {
        wake.active = false; wake.releasing = false; wake.startAt = null;
        wake.releaseAt = null; wake.releaseFrom = null; wake.layerStart = null;
        return null;
      }
      const age = wake.startAt != null ? Math.max(0, clock - wake.startAt) : elapsed;
      return {
        active: true, releasing: true, age, startAt: wake.startAt, epoch: wake.epoch,
        layerStart: wake.layerStart ? Object.assign({}, wake.layerStart) : null,
        alpha: { wing: wakeAlphaAt('wing', clock), mode: wakeAlphaAt('mode', clock), time: wakeAlphaAt('time', clock) }
      };
    }
    if (wake.startAt == null) return null;
    const age = Math.max(0, clock - wake.startAt);
    return {
      active: true, releasing: false, age, startAt: wake.startAt, epoch: wake.epoch,
      layerStart: wake.layerStart ? Object.assign({}, wake.layerStart) : null,
      alpha: { wing: wakeAlphaAt('wing', clock), mode: wakeAlphaAt('mode', clock), time: wakeAlphaAt('time', clock) }
    };
  }
  function lowSpeedOffsetMs(clockMs, t) {
    const clock = Number.isFinite(clockMs) ? clockMs : Math.round((t || 0) * 1000);
    let off = lowSpeed.heldMs || 0;
    if (lowSpeed.frozen && lowSpeed.freezeClock != null) off += Math.max(0, clock - lowSpeed.freezeClock);
    return off;
  }
  function laneTime(t, clockMs) {
    if (!lowSpeed.frozen && !(lowSpeed.heldMs > 0)) return t;
    return t - lowSpeedOffsetMs(clockMs, t) / 1000;
  }
  function syncState(clockMs) {
    const clock = Number.isFinite(clockMs) ? clockMs : 0;
    const since = ts => (ts != null && ts > 0) ? Math.max(0, clock - ts) : null;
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
    return clamp01(el / Math.max(1, durationMs || 1));
  }

  function backgroundTime(t, clockMs) {
    if (perf.level >= 1 && perf.bgFreezeT != null) return perf.bgFreezeT;
    if (lowSpeed.frozen || (lowSpeed.heldMs > 0)) return t - lowSpeedOffsetMs(clockMs, t) / 1000;
    return t;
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
    getFieldState() { return field.last ? Object.assign({}, field.last) : null; },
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
          alert: { active: p1.alert.active, cond: p1.alert.cond, key: p1.alert.key, startMs: p1.alert.startMs, lastKey: p1.alert.lastKey, exiting: p1.alert.exiting, exitAt: p1.alert.exitAt, exitFromEnv: p1.alert.exitFromEnv },
          slow: getSlowState()
        },
        linkage: {
          rest: { active: rest.active, changedAt: rest.changedAt },
          lowSpeed: Object.assign({}, lowSpeed),
          wake: { active: wake.active, startAt: wake.startAt, epoch: wake.epoch, cond: wake.cond, releasing: wake.releasing, releaseAt: wake.releaseAt, layerStart: wake.layerStart ? Object.assign({}, wake.layerStart) : null },
          field: field.last ? Object.assign({}, field.last) : null,
          sync: syncState(lastClock)
        }
      };
    },
    CFG: { afterbreeze: AB, weatherPulse: WP, degrade: DG, laneRaise: LR, turnArrow: TA, lamp: LP, alert: AL, slowmo: SL, rest: RS, lowSpeed: LS, wake: WK, speedField: SF }
  };
})(typeof window !== 'undefined' ? window : globalThis);
