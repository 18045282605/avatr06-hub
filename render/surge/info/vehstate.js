/* 双屏共享契约 · VehState v2 → InfoSignalV1 适配器（2026-12-18）
 *
 * 契约唯一源：docs/vehstate-linkage-contract-v2.md（与 avatr06-surge 同文字）。
 * 时钟域：所有 *Mono / wakeEpoch / chargingChangedAt / monoMs 均为 elapsedRealtime（Android 全进程同一单调时钟）；
 *        浏览器预览由宿主桥首帧锁存 offset = rxLocalMs - monoMs（后续包不重算，重载/重置才清），
 *        同域宿主传 sameClockDomain:true 或 hostDomain 与 clockDomain 一致时 offset=0。
 *        对齐门控：aligned 需同时满足已锁存 + clockDomain 受支持；aligned=false 时共享时间戳置 null。
 * 缺数铁律：字段 ever=false / stale=true / link!=ok 一律不下发，由信号层按缺数降级；
 *        分组支持 fields:{成员:{stale,ever,ts}} 逐字段判定，单成员缺失/失效不丢整组。
 * 新鲜度：monoMs 只是快照构建时刻（心跳复用旧值），不得用于判新鲜；ageMs 由宿主 lastRxLocalMs/nowLocal 计算。
 * 开关预演：snapshot.switches 为“当前生效值”（含设置页预演值）；本适配层只读，不落盘。 */
(function (root) {
  const INFO = (root.INFO = root.INFO || {});
  const SWITCH_KEYS = ['nav', 'cruise', 'lyrics', 'immersive', 'music-wing', 'voice', 'mode-tag'];
  const SWITCH_DEFAULTS = { nav: true, cruise: true, lyrics: true, immersive: false, 'music-wing': true, voice: true, 'mode-tag': true };
  const MODE_TEXT = { 1: '运动', 2: '舒适', 3: '节能', 4: '智能', 5: '自定义' };
  const CLOCK_DOMAIN = 'elapsedRealtime';
  const SUPPORTED_DOMAINS = [CLOCK_DOMAIN];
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

  /* ---------- 分组字段级缺数判定（v2 fields 元数据） ---------- */
  function unwrap(v) {
    if (isObj(v) && ('v' in v || 'stale' in v || 'ever' in v)) return v.v;
    return v;
  }
  function memberMeta(g, key) {
    if (!isObj(g)) return null;
    if (isObj(g.fields) && isObj(g.fields[key])) return g.fields[key];
    if (isObj(g[key]) && ('stale' in g[key] || 'ever' in g[key])) return g[key];
    return null;
  }
  /* 新 fields 元数据存在时以逐字段为准（不因组 stale/ever 丢整组）；旧快照无 fields 时退回组级判定 */
  function fieldGood(g, key, linkOk) {
    if (!isObj(g) || linkOk === false) return false;
    const raw = g[key];
    const val = unwrap(raw);
    if (val === null || val === undefined) return false;
    const meta = memberMeta(g, key);
    if (meta) {
      if (meta.ever === false || meta.stale === true) return false;
      if ('v' in meta && meta.v === null) return false;
    } else if (!isObj(g.fields)) {
      if (g.ever === false || g.stale === true) return false;
    }
    if (isObj(raw) && (raw.ever === false || raw.stale === true)) return false;
    return true;
  }
  function fieldVal(g, key, linkOk) {
    if (!fieldGood(g, key, linkOk)) return null;
    return unwrap(g[key]);
  }
  function groupGood(g, keys, linkOk) {
    if (!isObj(g) || !linkOk) return null;
    const hasFields = isObj(g.fields);
    if (!hasFields && (g.ever === false || g.stale === true)) return null;
    const out = {};
    let any = false;
    for (const k of keys) {
      if (fieldGood(g, k, linkOk)) {
        out[k] = fieldVal(g, k, linkOk);
        any = true;
      }
    }
    return any ? out : null;
  }

  /* ---------- 时钟对齐 ---------- */
  function domainSupported(domain) { return SUPPORTED_DOMAINS.indexOf(domain) >= 0; }
  function alignClock(snap, opts) {
    const o = opts || {};
    const rawDomain = snap && snap.clockDomain;
    const domain = rawDomain != null ? String(rawDomain) : CLOCK_DOMAIN;
    const supported = domainSupported(domain);
    const mono = num(snap && snap.monoMs, 0);
    let latched = false, offsetMs = 0;
    if (o.sameClockDomain === true || (o.hostDomain && o.hostDomain === domain)) {
      latched = true; offsetMs = 0;
    } else if (o.latched === true && typeof o.offsetMs === 'number' && Number.isFinite(o.offsetMs)) {
      /* 宿主桥首帧锁存后透传：后续包不重算 */
      latched = true; offsetMs = o.offsetMs;
    } else if (o.latched !== false && typeof o.offsetMs === 'number' && Number.isFinite(o.offsetMs)) {
      latched = true; offsetMs = o.offsetMs;
    } else if (typeof o.rxLocalMs === 'number' && Number.isFinite(o.rxLocalMs) && mono > 0) {
      latched = true; offsetMs = o.rxLocalMs - mono;
    }
    const aligned = latched && supported;
    return { domain, offsetMs, calibrated: aligned, latched, domainSupported: supported, aligned, monoMs: mono };
  }
  function toLocal(ts, sync) {
    const n = num(ts, 0);
    if (n <= 0) return null;
    return n + ((sync && sync.offsetMs) || 0);
  }

  /* ---------- 开关（v2 switches 权威，v1 linkSettings 兼容） ---------- */
  function switchesOfSnap(snap) {
    const out = Object.assign({}, SWITCH_DEFAULTS);
    const previewActive = !!(snap && snap.switchesPreviewActive === true && isObj(snap.switchesPreview));
    let src = previewActive ? snap.switchesPreview : (snap && snap.switches);
    /* v1 兼容：architect 的 VehState v1 把 7 开关放在 linkSettings（camelCase：musicWing / modeTag） */
    if (!isObj(src) && snap && isObj(snap.linkSettings)) {
      const ls = snap.linkSettings;
      src = {
        nav: ls.nav, cruise: ls.cruise, lyrics: ls.lyrics, immersive: ls.immersive,
        'music-wing': ls.musicWing, voice: ls.voice, 'mode-tag': ls.modeTag
      };
    }
    if (isObj(src)) for (const k of SWITCH_KEYS) if (typeof src[k] === 'boolean') out[k] = src[k];
    if (!out.lyrics) out.immersive = false;              // 依赖自洽：无歌词不沉浸（与 signal.js 双层兜底）
    return out;
  }
  function projectLinkSettings(snap, sw) {
    const ls = snap && isObj(snap.linkSettings) ? snap.linkSettings : {};
    const pick = (k) => ls[k] !== undefined ? ls[k] : (snap && snap[k] !== undefined ? snap[k] : null);
    return {
      nav: sw.nav, cruise: sw.cruise, lyrics: sw.lyrics, immersive: sw.immersive,
      musicWing: sw['music-wing'], voice: sw.voice, modeTag: sw['mode-tag'],
      dayNight: pick('dayNight'), dayNightSource: pick('dayNightSource'), mapLaneMode: pick('mapLaneMode')
    };
  }

  /* VehState 拥有的字段：每次适配先清掉 base 旧值，缺数/link down 不得保留 D/33 等陈旧车辆值 */
  const VEHICLE_KEYS = [
    'gear', 'speedKmh', 'speed', 'ready', 'readyInd', 'charging', 'soc',
    'driveMode', 'mode', 'guideState', 'doors', 'door', 'windows', 'tires', 'tiresKPa', 'tirePressureWarn',
    'hvac', 'vehicleLight', 'timestamps', 'linkSettings', 'switches', 'switchesPreviewActive', 'switchesPreview',
    'vehState', 'vehStateSync', 'ageMs'
  ];
  const CABIN_VEHICLE_KEYS = ['fanLevel', 'acTemp', 'acTempR', 'acOn', 'ac', 'outdoorC'];

  function clearVehicle(base) {
    const raw = Object.assign({}, base || {});
    for (const k of VEHICLE_KEYS) delete raw[k];
    if (isObj(raw.cabin)) {
      raw.cabin = Object.assign({}, raw.cabin);
      for (const k of CABIN_VEHICLE_KEYS) delete raw.cabin[k];
    }
    raw.mode = null;
    raw.guideState = null;
    raw.timestamps = null;
    raw.linkSettings = null;
    raw.vehState = null;
    raw.vehStateSync = null;
    raw.switches = Object.assign({}, SWITCH_DEFAULTS);
    raw.switchesPreviewActive = false;
    raw.switchesPreview = null;
    return raw;
  }

  /* 新鲜度：只用宿主 lastRxLocalMs（任何回调含心跳刷新）/ nowLocal 或显式 ageMs；绝不用 monoMs 判新鲜 */
  function freshnessAge(snap, o, sync) {
    if (typeof o.ageMs === 'number' && Number.isFinite(o.ageMs)) return Math.max(0, o.ageMs);
    const now = typeof o.nowLocal === 'number' && Number.isFinite(o.nowLocal) ? o.nowLocal
      : (typeof o.nowMono === 'number' && Number.isFinite(o.nowMono) ? o.nowMono : null);
    if (now != null) {
      if (typeof o.lastRxLocalMs === 'number' && Number.isFinite(o.lastRxLocalMs)) {
        return Math.max(0, now - o.lastRxLocalMs);
      }
      if (typeof o.rxLocalMs === 'number' && Number.isFinite(o.rxLocalMs)) {
        return Math.max(0, now - o.rxLocalMs);
      }
    }
    return 0;
  }

  /* VehState 快照 → 合并进 InfoSignalV1；不修改 base。 */
  function toSignal(base, input, opts) {
    const snap = parse(input);
    /* 缺数铁律：非法/缺快照同样先清空 base 上 VehState 旧值（含 linkSettings/timestamps/mode/guideState） */
    if (!snap) return clearVehicle(base);
    const raw = Object.assign({}, base || {});
    const o = opts || {};
    const linkOk = snap.link == null || snap.link === 'ok';
    const sync = alignClock(snap, o);
    for (const k of VEHICLE_KEYS) delete raw[k];
    if (isObj(raw.cabin)) {
      raw.cabin = Object.assign({}, raw.cabin);
      for (const k of CABIN_VEHICLE_KEYS) delete raw.cabin[k];
    }

    const sw = linkOk ? switchesOfSnap(snap) : Object.assign({}, SWITCH_DEFAULTS);
    const previewActive = !!(linkOk && snap.switchesPreviewActive === true && isObj(snap.switchesPreview));
    raw.switches = sw;
    raw.switchesPreviewActive = previewActive;
    /* 预演态输出与生效值同源（已 sanitize：!lyrics ⇒ immersive=false），保持 switches==switchesPreview */
    raw.switchesPreview = previewActive ? Object.assign({}, sw) : null;

    const age = freshnessAge(snap, o, sync);
    raw.ageMs = age;
    raw.vehStateSync = sync;

    if (!linkOk) {
      /* link down：清空所有 VehState 字段与旧投影，并清掉 base 的导航距离/绿灯/时间/座舱数据，
       * 保证断链画面与正常 T1-nav 可辨识（不残留 266m / 21:47 / 绿灯 / 座舱数据） */
      raw.mode = null;
      raw.guideState = null;
      raw.timestamps = null;
      raw.linkSettings = null;
      raw.vehState = null;
      raw.nav = null;
      raw.light = null;
      raw.clock = null;
      raw.cabin = null;
      raw.lanes = null;
      raw.music = { playing: false };
      raw.voice = { mode: 'idle', text: null };
      raw.event = null;
      return raw;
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
    if (good(mode, linkOk)) {
      raw.driveMode = mode.v;
      if (MODE_TEXT[mode.v]) raw.mode = MODE_TEXT[mode.v];
    }

    // 车门 / 尾门：VehState doors.* → InfoSignalV1 可读键（逐字段判定）
    if (isObj(snap.doors)) {
      const map = { fl: 'row1Left', fr: 'row1Right', bl: 'row2Left', br: 'row2Right', trunk: 'trunk', frunk: 'frunk' };
      const m = {};
      let any = false;
      for (const k of Object.keys(map)) {
        const v = fieldVal(snap.doors, k, linkOk);
        if (v !== null && v !== undefined) { m[map[k]] = v; any = true; }
      }
      if (any) {
        raw.doors = m;
        if (typeof m.row1Left === 'boolean') raw.door = { row1Left: m.row1Left };
      }
    }
    // 车窗：逐字段透传（当前信息层不消费，保持契约完整性）
    if (isObj(snap.windows)) {
      const w = {};
      let any = false;
      for (const k of ['fl', 'fr', 'bl', 'br']) {
        const v = fieldVal(snap.windows, k, linkOk);
        if (v !== null && v !== undefined) { w[k] = v; any = true; }
      }
      if (any) raw.windows = w;
    }
    // 胎压：tiresKPa.* → raw.tires（kPa，供 signal.js 阈值/差值判断）；四轮独立
    if (isObj(snap.tiresKPa)) {
      const t = {};
      let any = false;
      for (const k of ['fl', 'fr', 'rl', 'rr']) {
        const v = fieldVal(snap.tiresKPa, k, linkOk);
        if (v !== null && v !== undefined) { t[k] = v; any = true; }
      }
      if (any) raw.tires = t;
      if (isObj(snap.tiresKPa.warn) && (isObj(snap.tiresKPa.fields) || (snap.tiresKPa.ever !== false && snap.tiresKPa.stale !== true))) {
        raw.tirePressureWarn = Object.assign({}, snap.tiresKPa.warn);
      }
    }

    // 空调 / 座舱：VehState hvac.* → hvac/cabin（逐字段；ac 缺失不得让 fan/tempL 失效）
    if (isObj(snap.hvac)) {
      const fan = fieldVal(snap.hvac, 'fan', linkOk);
      const ac = fieldVal(snap.hvac, 'ac', linkOk);
      const tempL = fieldVal(snap.hvac, 'tempL', linkOk);
      const tempR = fieldVal(snap.hvac, 'tempR', linkOk);
      const auto = fieldVal(snap.hvac, 'auto', linkOk);
      const ambient = fieldVal(snap.hvac, 'ambient', linkOk);
      const any = [fan, ac, tempL, tempR, auto, ambient].some(v => v !== null && v !== undefined);
      if (any) {
        const hobj = {};
        if (typeof fan === 'number') { hobj.fanLevel = fan; hobj.fanKnown = true; }
        else hobj.fanKnown = false;
        if (typeof ac === 'boolean') hobj.acOn = ac;
        else hobj.acOn = null;
        if (typeof auto === 'boolean') hobj.auto = auto;
        raw.hvac = hobj;
        const c = Object.assign({}, isObj(raw.cabin) ? raw.cabin : {});
        if (typeof tempL === 'number') c.acTemp = tempL;
        if (typeof tempR === 'number') c.acTempR = tempR;
        if (typeof ambient === 'number') c.outdoorC = ambient;
        if (typeof fan === 'number') c.fanLevel = fan;
        if (typeof ac === 'boolean') c.acOn = ac;
        raw.cabin = c;
      }
    }

    // 车灯（不是红绿灯 light，不覆盖 info 层灯环）：逐字段判定
    if (isObj(snap.light)) {
      const low = fieldVal(snap.light, 'low', linkOk);
      const high = fieldVal(snap.light, 'high', linkOk);
      const lmode = fieldVal(snap.light, 'mode', linkOk);
      if (low !== null || high !== null || lmode !== null) {
        raw.vehicleLight = {
          low: low == null ? null : !!low,
          high: high == null ? null : !!high,
          mode: lmode == null ? null : lmode
        };
      }
    }

    // 导航（若 VehState 带导航状态，透传给 signal 归一化）
    if (typeof snap.navGuideState === 'string' && /^(navigating|cruise|idle)$/.test(snap.navGuideState)) {
      raw.guideState = snap.navGuideState;
    }
    if (isObj(snap.nav)) raw.nav = Object.assign({}, isObj(raw.nav) ? raw.nav : {}, snap.nav);

    // 开关兼容投影：camelCase 7 开关 + dayNight/dayNightSource/mapLaneMode
    raw.linkSettings = projectLinkSettings(snap, sw);

    // 共享时间戳（已换算到本端单调时钟域）；未对齐（aligned=false）一律置 null
    const aligned = sync.aligned === true;
    raw.timestamps = {
      navStartMono: aligned ? toLocal(snap.navStartMono, sync) : null,
      chargingChangedAt: aligned ? toLocal(snap.chargingChangedAt, sync) : null,
      wakeEpoch: aligned ? toLocal(snap.wakeEpoch, sync) : null,
      monoMs: toLocal(snap.monoMs, sync),
      clockDomain: sync.domain,
      aligned,
      latched: sync.latched,
      domainSupported: sync.domainSupported,
      offsetMs: sync.offsetMs
    };
    // 保留原始快照供告示牌/调试直读（不含敏感信息）
    raw.vehState = snap;
    return raw;
  }

  INFO.VehState = {
    SCHEMA, CLOCK_DOMAIN, SUPPORTED_DOMAINS, SWITCH_KEYS, SWITCH_DEFAULTS,
    parse, field, good, fieldGood, fieldVal, groupGood, alignClock, toLocal,
    switchesOfSnap, projectLinkSettings, clearVehicle, freshnessAge, toSignal
  };
})(typeof window !== 'undefined' ? window : globalThis);
