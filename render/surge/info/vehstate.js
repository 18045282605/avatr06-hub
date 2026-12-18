/* 双屏共享契约 · VehState v2 → InfoSignalV1 适配器（2026-12-18）
 *
 * 契约唯一源：docs/vehstate-linkage-contract-v2.md（与 avatr06-surge 同文字）。
 * 唯一允许读取原始快照的模块；纯函数、无副作用、不写存储。
 * 时钟域：仅 "elapsedRealtime" 可对齐；未知域或未校准 → 换算时间戳全 null。
 * 缺数铁律：ever=false / stale=true / 缺失 / link!=ok / ageMs>1500 → 车况字段整组不下发。
 * 开关：switches / switchesPreview 为“当前生效值”，不随 link 丢失，适配层强制 lyrics=false→immersive=false。 */
(function (root) {
  const INFO = (root.INFO = root.INFO || {});
  const CFG = INFO.CFG || {};
  const RT = CFG.RUNTIME || {};
  const SW_CFG = RT.switches || {};
  const SWITCH_KEYS = Array.isArray(SW_CFG.keys) && SW_CFG.keys.length
    ? SW_CFG.keys.slice()
    : ['nav', 'cruise', 'lyrics', 'immersive', 'music-wing', 'voice', 'mode-tag'];
  const SWITCH_DEFAULTS = Object.assign(
    { nav: true, cruise: true, lyrics: true, immersive: false, 'music-wing': true, voice: true, 'mode-tag': true },
    isObj(SW_CFG.defaults) ? SW_CFG.defaults : {}
  );
  const MODE_TEXT = { 1: '运动', 2: '舒适', 3: '节能', 4: '智能', 5: '自定义' };
  const CLOCK_DOMAIN = 'elapsedRealtime';
  const SCHEMA = 2;
  const STALE_MS = (CFG.MOTION && CFG.MOTION.STALE) || 1500;
  const TIRE_KEYS = ['fl', 'fr', 'rl', 'rr'];
  const DOOR_MAP = { fl: 'row1Left', fr: 'row1Right', bl: 'row2Left', br: 'row2Right', trunk: 'trunk', frunk: 'frunk' };

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function num(v, d) { return typeof v === 'number' && Number.isFinite(v) ? v : d; }
  function isFiniteNum(v) { return typeof v === 'number' && Number.isFinite(v); }
  function isWrapped(x) { return isObj(x) && ('v' in x || 'ever' in x || 'stale' in x || 'ts' in x); }

  function parse(input) {
    let o = input;
    if (typeof input === 'string') {
      try { o = JSON.parse(input); } catch (e) { return null; }
    }
    if (!isObj(o)) return null;
    if (o.v !== 1 && o.v !== 2) return null;
    return o;
  }

  /* 标量遥测读取：v2 生产侧必须包裹；裸值仅作 v1 / 测试夹具兼容。返回 {v,ts,stale,ever}。 */
  function field(snap, key) {
    const missing = { v: null, ts: 0, stale: true, ever: false };
    if (!isObj(snap)) return missing;
    const x = snap[key];
    if (isWrapped(x)) {
      return {
        v: x.v === undefined ? null : x.v,
        ts: isFiniteNum(x.ts) ? x.ts : 0,
        stale: x.stale !== false,
        ever: x.ever === true
      };
    }
    if (x === undefined || x === null) return missing;
    return { v: x, ts: 0, stale: false, ever: true };
  }
  function good(f, linkOk) {
    return !!f && linkOk === true && f.ever === true && f.stale === false && f.v !== null && f.v !== undefined;
  }
  function groupValid(g, linkOk, v2) {
    if (!isObj(g) || !linkOk) return false;
    if (g.ever === false || g.stale === true) return false;
    if (v2 && (g.ever !== true || g.stale !== false)) return false;
    return true;
  }
  function tsRaw(snap, key) {
    if (!isObj(snap)) return null;
    const x = snap[key];
    let v = null;
    if (isWrapped(x)) {
      if (x.ever !== true || x.stale !== false) return null;
      v = x.v;
    } else v = x;
    return isFiniteNum(v) && v > 0 ? v : null;
  }
  function monoOf(snap) {
    const x = snap && snap.monoMs;
    if (isWrapped(x)) {
      if (x.ever !== true || x.stale !== false) return 0;
      return isFiniteNum(x.v) && x.v > 0 ? x.v : 0;
    }
    return isFiniteNum(x) && x > 0 ? x : 0;
  }
  function domainOf(snap) {
    const d = snap && snap.clockDomain;
    return typeof d === 'string' && d.trim() ? d.trim() : CLOCK_DOMAIN;
  }

  function alignClock(snap, opts) {
    const o = opts || {};
    const domain = domainOf(snap);
    const mono = monoOf(snap);
    const domainOk = domain === CLOCK_DOMAIN;
    let calibrated = false, offsetMs = 0;
    if (domainOk) {
      if (o.sameClockDomain === true) { calibrated = true; offsetMs = 0; }
      else if (typeof o.hostDomain === 'string' && o.hostDomain === domain) { calibrated = true; offsetMs = 0; }
      else if (isFiniteNum(o.rxLocalMs) && mono > 0) { calibrated = true; offsetMs = o.rxLocalMs - mono; }
    }
    return { domain, offsetMs, calibrated, aligned: calibrated, monoMs: mono };
  }
  function toLocal(ts, sync) {
    if (!sync || !sync.calibrated) return null;
    if (!isFiniteNum(ts) || ts <= 0) return null;
    const out = ts + (sync.offsetMs || 0);
    return Number.isFinite(out) ? out : null;
  }

  function switchesOfSnap(snap) {
    const out = Object.assign({}, SWITCH_DEFAULTS);
    if (isObj(snap)) {
      const apply = src => {
        if (!isObj(src)) return;
        for (const k of SWITCH_KEYS) if (typeof src[k] === 'boolean') out[k] = src[k];
      };
      apply(snap.switches);
      if (snap.switchesPreviewActive === true && isObj(snap.switchesPreview)) apply(snap.switchesPreview);
    }
    if (out.lyrics === false) out.immersive = false;
    return out;
  }

  /* 严格校验：类型/范围不合法 → 丢弃（不钳 0）。 */
  function validGear(v) { return typeof v === 'string' && /^[PRND]$/.test(v); }
  function validSpeed(v) { return isFiniteNum(v) && v >= 0 && v <= 400; }
  function validSoc(v) { return isFiniteNum(v) && v >= 0 && v <= 100; }
  function validDriveMode(v) { return isFiniteNum(v) && Number.isInteger(v) && v >= 1 && v <= 5; }
  function validKpa(v) { return isFiniteNum(v) && v >= 0 && v <= 1000; }
  function validTemp(v) { return isFiniteNum(v) && v >= -100 && v <= 100; }
  function validFan(v) { return isFiniteNum(v) && Number.isInteger(v) && v >= 0 && v <= 5; }

  /* VehState 快照 → 合并进 InfoSignalV1；不修改 base；非法快照原样返回 base。 */
  function toSignal(base, input, opts) {
    const snap = parse(input);
    if (!snap) return base;
    const o = opts || {};
    const v2 = snap.v === 2;
    const sync = alignClock(snap, o);
    const mono = sync.monoMs;
    const nowMono = isFiniteNum(o.nowMono) ? o.nowMono : null;

    /* ageMs 仅在 aligned && monoMs>0 && nowMono 有限时输出，否则省略（不默认 0） */
    let ageMs = null;
    if (sync.calibrated && mono > 0 && nowMono != null) {
      const monoLocal = mono + (sync.offsetMs || 0);
      ageMs = Math.max(0, nowMono - monoLocal);
    }
    const linkOk = v2 ? snap.link === 'ok' : (snap.link == null || snap.link === 'ok');
    const fresh = linkOk && (ageMs == null || ageMs <= STALE_MS);

    const baseObj = isObj(base) ? base : {};
    const raw = Object.assign({}, baseObj);
    /* A1：先清 base 的车况派生键，缺数/坏组删除而非继承 */
    for (const k of [
      'gear', 'speedKmh', 'speed', 'ready', 'readyInd', 'charging', 'soc', 'driveMode', 'mode',
      'doors', 'door', 'tires', 'tirePressure', 'tiresKPa', 'tirePressureWarn', 'tireWarn',
      'hvac', 'cabin', 'vehicleLight', 'timestamps', 'ageMs', 'switches', 'switchesPreviewActive',
      'vehState', 'vehStateSync'
    ]) delete raw[k];

    /* 开关：不随 link/stale 丢失，始终按配置生效 */
    raw.switches = switchesOfSnap(snap);
    raw.switchesPreviewActive = snap.switchesPreviewActive === true;

    /* 非车况 cabin 字段保留（weather/range/aqi/outdoorC）；车况派生项稍后按快照覆盖 */
    const baseCabin = isObj(baseObj.cabin) ? baseObj.cabin : null;
    const cabinOut = {};
    if (baseCabin) {
      for (const k of ['weather', 'range', 'aqi', 'outdoorC', 'tempMin', 'tempMax', 'aqiText', 'aqiLabel']) {
        if (baseCabin[k] !== undefined) cabinOut[k] = baseCabin[k];
      }
    }

    if (fresh) {
      const gear = field(snap, 'gear');
      if (good(gear, linkOk) && validGear(gear.v)) raw.gear = gear.v;

      const speed = field(snap, 'speedKmh');
      if (good(speed, linkOk) && validSpeed(speed.v)) raw.speedKmh = speed.v;

      const ready = field(snap, 'readyInd');
      if (good(ready, linkOk) && typeof ready.v === 'boolean') raw.ready = ready.v;

      const charging = field(snap, 'charging');
      if (good(charging, linkOk) && typeof charging.v === 'boolean') raw.charging = charging.v;

      const soc = field(snap, 'soc');
      if (good(soc, linkOk) && validSoc(soc.v)) raw.soc = soc.v;

      const dm = field(snap, 'driveMode');
      if (good(dm, linkOk) && validDriveMode(dm.v)) raw.driveMode = dm.v;
      raw.mode = raw.driveMode != null && MODE_TEXT[raw.driveMode] ? MODE_TEXT[raw.driveMode] : '舒适';

      /* 车门 / 尾门 → row1Left…trunk/frunk */
      if (groupValid(snap.doors, linkOk, v2)) {
        const g = snap.doors, m = {};
        for (const k of Object.keys(DOOR_MAP)) if (typeof g[k] === 'boolean') m[DOOR_MAP[k]] = g[k];
        if (Object.keys(m).length) {
          raw.doors = m;
          if (typeof m.row1Left === 'boolean') raw.door = { row1Left: m.row1Left };
        }
      }

      /* 胎压：tiresKPa.* → raw.tires（kPa）；warn 支持布尔或四键对象 */
      if (groupValid(snap.tiresKPa, linkOk, v2)) {
        const g = snap.tiresKPa, t = {};
        for (const k of TIRE_KEYS) if (validKpa(g[k])) t[k] = g[k];
        if (Object.keys(t).length) raw.tires = t;
        if (typeof g.warn === 'boolean') raw.tirePressureWarn = g.warn;
        else if (isObj(g.warn)) {
          const wm = {};
          let any = false;
          for (const k of TIRE_KEYS) if (typeof g.warn[k] === 'boolean') { wm[k] = g.warn[k]; any = true; }
          if (any) raw.tirePressureWarn = wm;
        }
      }

      /* HVAC：恒输出权威对象；同时覆盖/清除 cabin 车况派生项 */
      if (groupValid(snap.hvac, linkOk, v2)) {
        const g = snap.hvac;
        const fanOk = validFan(g.fan);
        const acOk = typeof g.ac === 'boolean';
        raw.hvac = { fanKnown: fanOk, fanLevel: fanOk ? g.fan : null, acOn: acOk ? g.ac : null };
        if (validTemp(g.tempL)) cabinOut.acTemp = g.tempL;
        if (validTemp(g.ambient)) cabinOut.outdoorC = g.ambient;
        if (fanOk) cabinOut.fanLevel = g.fan;
        if (acOk) cabinOut.acOn = g.ac;
      } else {
        raw.hvac = { fanKnown: false, fanLevel: null, acOn: null };
      }
      if (Object.keys(cabinOut).length) raw.cabin = cabinOut;

      /* 车灯（与红绿灯 raw.light 隔离） */
      if (groupValid(snap.light, linkOk, v2)) {
        const g = snap.light;
        const out = { low: null, high: null, mode: null };
        let any = false;
        if (typeof g.low === 'boolean') { out.low = g.low; any = true; }
        if (typeof g.high === 'boolean') { out.high = g.high; any = true; }
        if (g.mode === 0 || g.mode === 1 || g.mode === 3) { out.mode = g.mode; any = true; }
        if (any) raw.vehicleLight = out;
      }

      /* 导航形态（可选）；删除 snap.nav 透传 */
      if (typeof snap.navGuideState === 'string' && /^(navigating|cruise|idle)$/.test(snap.navGuideState)) {
        raw.guideState = snap.navGuideState;
      }
    } else if (Object.keys(cabinOut).length) {
      /* 非新鲜快照：车况派生项不下发，非车况 cabin 字段保留 */
      raw.cabin = cabinOut;
    }

    /* 共享时间戳：仅 fresh && aligned 才换算；否则全 null + aligned:false */
    const aligned = fresh && sync.calibrated;
    if (aligned) {
      raw.timestamps = {
        navStartMono: toLocal(tsRaw(snap, 'navStartMono'), sync),
        chargingChangedAt: toLocal(tsRaw(snap, 'chargingChangedAt'), sync),
        wakeEpoch: toLocal(tsRaw(snap, 'wakeEpoch'), sync),
        monoMs: mono > 0 ? mono + (sync.offsetMs || 0) : null,
        clockDomain: sync.domain,
        aligned: true,
        offsetMs: sync.offsetMs || 0
      };
    } else {
      raw.timestamps = {
        navStartMono: null, chargingChangedAt: null, wakeEpoch: null, monoMs: null,
        clockDomain: sync.domain, aligned: false, offsetMs: 0
      };
    }
    if (ageMs != null) raw.ageMs = ageMs;
    raw.vehState = snap; // 仅调试；signal.js 禁止读取
    return raw;
  }

  INFO.VehState = {
    SCHEMA, CLOCK_DOMAIN, SWITCH_KEYS, SWITCH_DEFAULTS,
    parse, field, good, alignClock, toLocal, switchesOfSnap, toSignal
  };
})(typeof window !== 'undefined' ? window : globalThis);
