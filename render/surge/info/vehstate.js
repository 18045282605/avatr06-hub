/* 双屏共享契约 · VehState v2 → InfoSignalV1 适配器（2026-12-18）
 *
 * 契约唯一源：docs/vehstate-linkage-contract-v2.md（与 avatr06-surge 同文字）。
 * 时钟域：所有 *Mono / wakeEpoch / chargingChangedAt / monoMs 均为 elapsedRealtime（Android 全进程同一单调时钟）；
 *        浏览器预览用 alignClock() 的 rxLocalMs 校准偏移，or 传 sameClockDomain:true 直接同域。
 * 缺数铁律：字段 ever=false / stale=true / link!=ok 一律不下发，由信号层按缺数降级。
 * 开关预演：snapshot.switches 为“当前生效值”（含设置页预演值）；本适配层只读，不落盘。 */
(function (root) {
  const INFO = (root.INFO = root.INFO || {});
  const SWITCH_KEYS = ['nav', 'cruise', 'lyrics', 'immersive', 'music-wing', 'voice', 'mode-tag'];
  const SWITCH_DEFAULTS = { nav: true, cruise: true, lyrics: true, immersive: false, 'music-wing': true, voice: true, 'mode-tag': true };
  const MODE_TEXT = { 1: '运动', 2: '舒适', 3: '节能', 4: '智能', 5: '自定义' };
  const CLOCK_DOMAIN = 'elapsedRealtime';
  const SCHEMA = 2;

  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

  function parse(input) {
    let o = input;
    if (typeof input === 'string') {
      try { o = JSON.parse(input); } catch (e) { return null; }
    }
    if (!isObj(o)) return null;
    const v = num(o.v, 0);
    if (v !== 1 && v !== 2) return null;
    return o;
  }

  /* 读取标量/布尔字段：兼容 v1/v2 包裹对象与直接值 */
  function field(snap, key) {
    const x = snap && snap[key];
    if (isObj(x) && ('v' in x || 'ever' in x || 'stale' in x)) {
      return { v: x.v === undefined ? null : x.v, ts: num(x.ts, 0), stale: x.stale !== false, ever: x.ever === true };
    }
    if (x === undefined || x === null) return { v: null, ts: 0, stale: true, ever: false };
    return { v: x, ts: 0, stale: false, ever: true };
  }
  function good(f, linkOk) {
    return !!f && linkOk && f.ever !== false && f.stale !== true && f.v !== null && f.v !== undefined;
  }
  function groupGood(g, keys, linkOk) {
    if (!isObj(g) || !linkOk) return null;
    if (g.ever === false || g.stale === true) return null;
    const out = {};
    let any = false;
    for (const k of keys) {
      const v = g[k];
      if (v !== null && v !== undefined) { out[k] = v; any = true; }
    }
    return any ? out : null;
  }

  function alignClock(snap, opts) {
    const o = opts || {};
    const domain = (snap && snap.clockDomain) || CLOCK_DOMAIN;
    const mono = num(snap && snap.monoMs, 0);
    if (o.sameClockDomain || (o.hostDomain && o.hostDomain === domain)) {
      return { domain, offsetMs: 0, calibrated: true, monoMs: mono };
    }
    if (typeof o.rxLocalMs === 'number' && Number.isFinite(o.rxLocalMs) && mono > 0) {
      return { domain, offsetMs: o.rxLocalMs - mono, calibrated: true, monoMs: mono };
    }
    return { domain, offsetMs: 0, calibrated: false, monoMs: mono };
  }
  function toLocal(ts, sync) {
    const n = num(ts, 0);
    if (n <= 0) return null;
    return n + ((sync && sync.offsetMs) || 0);
  }

  function switchesOfSnap(snap) {
    const out = Object.assign({}, SWITCH_DEFAULTS);
    let src = snap && (snap.switchesPreviewActive && isObj(snap.switchesPreview) ? snap.switchesPreview : snap.switches);
    /* v1 兼容：architect 的 VehState v1 把 7 开关放在 linkSettings（camelCase：musicWing / modeTag） */
    if (!isObj(src) && snap && isObj(snap.linkSettings)) {
      const ls = snap.linkSettings;
      src = {
        nav: ls.nav, cruise: ls.cruise, lyrics: ls.lyrics, immersive: ls.immersive,
        'music-wing': ls.musicWing, voice: ls.voice, 'mode-tag': ls.modeTag
      };
    }
    if (isObj(src)) for (const k of SWITCH_KEYS) if (typeof src[k] === 'boolean') out[k] = src[k];
    return out;
  }

  /* VehState 快照 → 合并进 InfoSignalV1；不修改 base。 */
  /* VehState 拥有的字段：每次适配先清掉 base 旧值，缺数/ link down 不得保留 D/33 等陈旧车辆值 */
  const VEHICLE_KEYS = [
    'gear', 'speedKmh', 'speed', 'ready', 'readyInd', 'charging', 'soc',
    'driveMode', 'doors', 'door', 'tires', 'tiresKPa', 'tirePressureWarn',
    'hvac', 'vehicleLight', 'timestamps', 'switches', 'switchesPreviewActive'
  ];
  const CABIN_VEHICLE_KEYS = ['fanLevel', 'acTemp', 'acOn', 'outdoorC'];

  function toSignal(base, input, opts) {
    const snap = parse(input);
    const raw = Object.assign({}, base || {});
    if (!snap) return raw;
    const o = opts || {};
    const linkOk = snap.link == null || snap.link === 'ok';
    const sync = alignClock(snap, o);
    for (const k of VEHICLE_KEYS) delete raw[k];
    if (isObj(raw.cabin)) {
      raw.cabin = Object.assign({}, raw.cabin);
      for (const k of CABIN_VEHICLE_KEYS) delete raw.cabin[k];
    }

    // 基础字段
    const gear = field(snap, 'gear');
    if (good(gear, linkOk) && typeof gear.v === 'string' && /^[PRND]$/.test(gear.v)) raw.gear = gear.v;
    const speed = field(snap, 'speedKmh');
    if (good(speed, linkOk)) raw.speedKmh = speed.v;
    const ready = field(snap, 'readyInd');
    if (good(ready, linkOk) && typeof ready.v === 'boolean') raw.ready = ready.v;
    const charging = field(snap, 'charging');
    if (good(charging, linkOk) && typeof charging.v === 'boolean') raw.charging = charging.v;
    const soc = field(snap, 'soc');
    if (good(soc, linkOk)) raw.soc = soc.v;
    const mode = field(snap, 'driveMode');
    if (good(mode, linkOk)) raw.driveMode = mode.v;
    if (raw.mode == null && good(mode, linkOk) && MODE_TEXT[mode.v]) raw.mode = MODE_TEXT[mode.v];

    // 车门 / 尾门：VehState doors.* → InfoSignalV1 可读键
    const doors = groupGood(snap.doors, ['fl', 'fr', 'bl', 'br', 'trunk', 'frunk'], linkOk);
    if (doors) {
      const m = {};
      if (typeof doors.fl === 'boolean') m.row1Left = doors.fl;
      if (typeof doors.fr === 'boolean') m.row1Right = doors.fr;
      if (typeof doors.bl === 'boolean') m.row2Left = doors.bl;
      if (typeof doors.br === 'boolean') m.row2Right = doors.br;
      if (typeof doors.trunk === 'boolean') m.trunk = doors.trunk;
      if (typeof doors.frunk === 'boolean') m.frunk = doors.frunk;
      raw.doors = m;
      if (typeof m.row1Left === 'boolean') raw.door = { row1Left: m.row1Left };
    }
    // 胎压：tiresKPa.* → raw.tires（kPa，供 signal.js 阈值/差值判断）
    const tires = groupGood(snap.tiresKPa, ['fl', 'fr', 'rl', 'rr'], linkOk);
    if (tires) {
      raw.tires = Object.assign({}, tires);
      // 未来若带 warn 位，一并透传
      if (isObj(snap.tiresKPa.warn)) raw.tirePressureWarn = Object.assign({}, snap.tiresKPa.warn);
    }

    // 空调 / 座舱：VehState hvac.* → hvac/cabin
    const hv = groupGood(snap.hvac, ['tempL', 'tempR', 'fan', 'auto', 'ac', 'ambient'], linkOk);
    if (hv) {
      const hobj = {};
      if (typeof hv.fan === 'number') { hobj.fanLevel = hv.fan; hobj.fanKnown = true; }
      else hobj.fanKnown = false;
      if (typeof hv.ac === 'boolean') hobj.acOn = hv.ac;
      else if (typeof hv.auto === 'boolean') hobj.acOn = null;
      raw.hvac = hobj;
      const c = Object.assign({}, isObj(raw.cabin) ? raw.cabin : {});
      if (typeof hv.tempL === 'number') c.acTemp = hv.tempL;
      if (typeof hv.ambient === 'number') c.outdoorC = hv.ambient;
      if (typeof hv.fan === 'number') c.fanLevel = hv.fan;
      if (typeof hobj.acOn === 'boolean') c.acOn = hobj.acOn;
      raw.cabin = c;
    }

    // 车灯（不是红绿灯 light，不覆盖 info 层灯环）
    const light = snap.light && isObj(snap.light) ? snap.light : null;
    if (light && light.ever !== false && light.stale !== true && linkOk) {
      raw.vehicleLight = { low: light.low == null ? null : !!light.low, high: light.high == null ? null : !!light.high, mode: light.mode == null ? null : light.mode };
    }

    // 导航（若 VehState 带导航状态，透传给 signal 归一化）
    if (typeof snap.navGuideState === 'string' && /^(navigating|cruise|idle)$/.test(snap.navGuideState)) raw.guideState = snap.navGuideState;
    if (isObj(snap.nav)) raw.nav = Object.assign({}, isObj(raw.nav) ? raw.nav : {}, snap.nav);

    // 开关：settings 预演走同一份 switches（已是生效值），不落盘
    raw.switches = switchesOfSnap(snap);
    raw.switchesPreviewActive = snap.switchesPreviewActive === true;

    // 共享时间戳（已换算到本端单调时钟域）
    const ts = {
      navStartMono: toLocal(snap.navStartMono, sync),
      chargingChangedAt: toLocal(snap.chargingChangedAt, sync),
      wakeEpoch: toLocal(snap.wakeEpoch, sync),
      monoMs: toLocal(snap.monoMs, sync),
      clockDomain: sync.domain,
      aligned: sync.calibrated,
      offsetMs: sync.offsetMs
    };
    raw.timestamps = ts;
    if (sync.calibrated && num(snap.monoMs, 0) > 0 && typeof o.nowMono === 'number') {
      raw.ageMs = Math.max(0, o.nowMono - toLocal(snap.monoMs, sync));
    } else if (sync.calibrated && num(snap.monoMs, 0) > 0 && typeof o.rxLocalMs === 'number') {
      raw.ageMs = Math.max(0, o.rxLocalMs - toLocal(snap.monoMs, sync));
    }
    raw.vehStateSync = sync;
    // v1 linkSettings 原样透传（调试/兼容），开关已在 switches 合并
    if (isObj(snap.linkSettings)) raw.linkSettings = snap.linkSettings;
    // 保留原始快照供告示牌/调试直读（不含敏感信息）
    raw.vehState = snap;
    return raw;
  }

  INFO.VehState = {
    SCHEMA, CLOCK_DOMAIN, SWITCH_KEYS, SWITCH_DEFAULTS,
    parse, field, good, alignClock, toLocal, switchesOfSnap, toSignal
  };
})(typeof window !== 'undefined' ? window : globalThis);
