/* 信息层 v14 · 信号归一化：InfoSignalV1 → InfoFrame
 * 契约：沿用 guideState / nav / lanes / light / clock / switches，新增 schema / visible / glow.visible / glow.alphaMul。
 * 归一化只做三件事：判定形态（四态 + R / CHG / 沉浸 / 语音）、算每层是否可见、算每层基础倍率。
 * 缺数铁律：只归 0 或整组不出，不留占位、不重排、不位移（§4.5 / §5.2.1 / §7 第 37–38 条）。 */
(function (root) {
  const INFO = (root.INFO = root.INFO || {});
  const CFG = INFO.CFG || {};
  const A = CFG.ALPHA || {};
  const STALE = (CFG.MOTION && CFG.MOTION.STALE) || 1500;

  const LIGHT_COLORS = {
    green: { key: 'green', css: 'rgb(96,226,190)', label: '绿灯' },
    red: { key: 'red', css: 'rgb(224,106,94)', label: '红灯' },
    amber: { key: 'amber', css: 'rgb(232,180,90)', label: '黄灯' }
  };
  const SWITCH_KEYS = ['nav', 'cruise', 'lyrics', 'immersive', 'music-wing', 'voice', 'mode-tag'];
  const SWITCH_DEFAULTS = { nav: true, cruise: true, lyrics: true, immersive: false, 'music-wing': true, voice: true, 'mode-tag': true };

  const logs = [];
  const log = msg => { logs.push(msg); if (typeof console !== 'undefined' && console.info) console.info('[info] ' + msg); };

  const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  const str = v => (typeof v === 'string' && v.trim() ? v.trim() : null);
  const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
  const firstBool = (...vals) => { for (const v of vals) if (typeof v === 'boolean') return v; return null; };
  const firstNum = (...vals) => { for (const v of vals) if (typeof v === 'number' && Number.isFinite(v)) return v; return null; };
  const fmtTemp = v => String(Math.round(v * 10) / 10);
  function aqiGrade(n) {
    if (n <= 50) return '优';
    if (n <= 100) return '良';
    if (n <= 150) return '轻度污染';
    if (n <= 200) return '中度污染';
    if (n <= 300) return '重度污染';
    return '严重污染';
  }

  /* 主驾门：支持 DOOR_DOOR_OPEN_STATUS_ROW1_LEFT 归一后的布尔 / 'open' / {row1Left} */
  function doorOf(raw) {
    const v = raw && raw.door;
    if (v === true) return { known: true, open: true };
    if (v === false) return { known: true, open: false };
    if (typeof v === 'string') {
      const s = v.trim().toLowerCase();
      if (s === 'open' || s === 'opened' || s === '1' || s === 'true') return { known: true, open: true };
      if (s === 'closed' || s === 'close' || s === '0' || s === 'false') return { known: true, open: false };
    }
    if (v && typeof v === 'object') {
      const b = firstBool(v.row1Left, v.driver, v.driverDoorOpen, v.open, v.left);
      if (b !== null) return { known: true, open: b };
    }
    const b2 = firstBool(
      raw && raw.doorRow1Left,
      raw && raw.driverDoorOpen,
      raw && raw.doors && raw.doors.row1Left,
      raw && raw.doorOpen
    );
    if (b2 !== null) return { known: true, open: b2 };
    return { known: false, open: false };
  }

  /* AC / 风量：优先 cabin.fanLevel / cabin.acOn，其次 raw.hvac（HVAC_FAN_SPEED_STATUS / HVAC_AC_SWITCH_STATUS）
   * VehState v2：缺 fields 元数据时逐字段兜底；ac 缺失不得让 fan/tempL 失效 */
  function hvacOf(raw, cabin) {
    const h = raw && raw.hvac && typeof raw.hvac === 'object' ? raw.hvac : null;
    const snap = snapOf(raw);
    const sh = snap && snap.hvac && typeof snap.hvac === 'object' ? snap.hvac : null;
    const fanArr = [cabin && cabin.fanLevel, h && h.fanLevel, raw && raw.fanLevel, sh ? groupFieldVal(sh, 'fan') : null];
    let fanRaw = null, fanFound = false;
    for (const v of fanArr) if (typeof v === 'number' && Number.isFinite(v)) { fanRaw = v; fanFound = true; break; }
    const fanKnown = fanFound && !(h && h.fanKnown === false);
    const acOn = firstBool(
      cabin && cabin.acOn, cabin && cabin.ac,
      h && h.acOn, h && h.ac,
      raw && raw.hvacAc, raw && raw.acOn,
      sh ? groupFieldVal(sh, 'ac') : null
    );
    return {
      fanKnown,
      fanLevel: fanKnown ? Math.max(0, Math.min(5, Math.round(fanRaw))) : null,
      acOn
    };
  }

  /* 座舱翼可读格：把信号字段格式化成屏幕文案；缺字段不产出（缺数铁律：整格不出，不占位） */
  function cabinCells(cabin) {
    if (!cabin || typeof cabin !== 'object') return {};
    const out = {};
    const weather = str(cabin.weather);
    if (weather) out.weather = weather;
    const outdoor = str(cabin.outdoor) || (typeof cabin.outdoorC === 'number' && Number.isFinite(cabin.outdoorC)
      ? `室外 ${fmtTemp(cabin.outdoorC)}°C` : null);
    if (outdoor) out.outdoor = outdoor;
    let range = str(cabin.range);
    if (!range && typeof cabin.tempMin === 'number' && typeof cabin.tempMax === 'number') {
      range = `今日 ${fmtTemp(cabin.tempMin)}°–${fmtTemp(cabin.tempMax)}°`;
    }
    if (range) out.range = range;
    let aqi = str(cabin.aqiText);
    if (!aqi) {
      if (typeof cabin.aqi === 'number' && Number.isFinite(cabin.aqi)) {
        aqi = `AQI ${Math.round(cabin.aqi)} · ${str(cabin.aqiLabel) || aqiGrade(cabin.aqi)}`;
      } else if (typeof cabin.aqi === 'string' && cabin.aqi.trim()) aqi = cabin.aqi.trim();
    }
    if (aqi) out.aqi = aqi;
    const acTemp = str(cabin.acTempText) || (typeof cabin.acTemp === 'number' && Number.isFinite(cabin.acTemp)
      ? `${fmtTemp(cabin.acTemp)}°` : null);
    if (acTemp) out.acTemp = acTemp;
    const fan = str(cabin.acFan) || (typeof cabin.fanLevel === 'number' && Number.isFinite(cabin.fanLevel)
      ? `风量 ${Math.round(cabin.fanLevel)}` : null);
    if (fan) out.acFan = fan;
    return out;
  }

  /* ---------- 灵感 P1 归一化：氛围灯颜色（4.1）/ 车况短句告示牌（8.1） ---------- */
  function parseRgb(v) {
    if (!v) return null;
    const clampByte = x => Math.max(0, Math.min(255, Math.round(x)));
    if (Array.isArray(v) && v.length >= 3) {
      const a = [v[0], v[1], v[2]];
      if (a.every(x => typeof x === 'number' && Number.isFinite(x))) return { r: clampByte(a[0]), g: clampByte(a[1]), b: clampByte(a[2]) };
      return null;
    }
    if (typeof v === 'object' && v) {
      const a = [v.r, v.g, v.b];
      if (a.every(x => typeof x === 'number' && Number.isFinite(x))) return { r: clampByte(a[0]), g: clampByte(a[1]), b: clampByte(a[2]) };
      return null;
    }
    if (typeof v === 'string') {
      const s = v.trim();
      let m = s.match(/^#([0-9a-f]{6})$/i);
      if (m) { const n = parseInt(m[1], 16); return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }; }
      m = s.match(/^#([0-9a-f]{3})$/i);
      if (m) { const h = m[1]; return { r: parseInt(h[0] + h[0], 16), g: parseInt(h[1] + h[1], 16), b: parseInt(h[2] + h[2], 16) }; }
      m = s.match(/^rgba?\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)/i);
      if (m) return { r: clampByte(Number(m[1])), g: clampByte(Number(m[2])), b: clampByte(Number(m[3])) };
      m = s.match(/^([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)$/);
      if (m) return { r: clampByte(Number(m[1])), g: clampByte(Number(m[2])), b: clampByte(Number(m[3])) };
    }
    return null;
  }
  function lampColorOf(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const c = parseRgb(raw.atmosphereLampColor != null ? raw.atmosphereLampColor : raw.atmosphereLamp);
    if (!c) return null;
    return { r: c.r, g: c.g, b: c.b, key: `${c.r},${c.g},${c.b}` };
  }

  const TIRE_KEYS = ['fl', 'fr', 'rl', 'rr'];
  const TIRE_LABEL = { fl: '左前', fr: '右前', rl: '左后', rr: '右后' };
  const DOOR_LABEL = { row1Left: '主驾门', row1Right: '副驾门', row2Left: '后排左门', row2Right: '后排右门', trunk: '尾门' };
  const snapOf = raw => {
    const s = raw && raw.vehState && typeof raw.vehState === 'object' ? raw.vehState : null;
    if (!s) return null;
    if (s.link != null && s.link !== 'ok') return null;   // link down：快照兜底一律不可用
    return s;
  };
  /* 分组字段级缺数：新 fields 元数据逐字段判定；无 fields 时退回组级 */
  function groupFieldGood(g, key) {
    if (!g || typeof g !== 'object') return false;
    if (INFO.VehState && typeof INFO.VehState.fieldGood === 'function') return INFO.VehState.fieldGood(g, key, true);
    const v = g[key];
    if (v === null || v === undefined) return false;
    const val = (v && typeof v === 'object' && !Array.isArray(v) && ('v' in v || 'stale' in v || 'ever' in v)) ? v.v : v;
    if (val === null || val === undefined) return false;
    const meta = g.fields && typeof g.fields === 'object' ? g.fields[key] : null;
    if (meta) return !(meta.ever === false || meta.stale === true);
    if (g.fields && typeof g.fields === 'object') return true;
    return !(g.ever === false || g.stale === true);
  }
  function groupFieldVal(g, key) {
    if (!groupFieldGood(g, key)) return null;
    const v = g[key];
    return (v && typeof v === 'object' && !Array.isArray(v) && ('v' in v)) ? v.v : v;
  }
  const scalarVal = v => {
    if (v == null) return null;
    if (typeof v === 'object' && !Array.isArray(v)) return (v.ever === false || v.stale === true) ? null : (v.v != null ? v.v : null);
    return v;
  };
  function readTires(raw) {
    const kpa = {}, warn = {};
    const snap = snapOf(raw);
    const srcObj = raw && raw.tires && typeof raw.tires === 'object' ? raw.tires : null;
    const pSrc = raw && raw.tirePressure != null ? raw.tirePressure : null;
    const wSrc = raw && raw.tirePressureWarn != null ? raw.tirePressureWarn : null;
    const take = (src, out, kind) => {
      if (!src) return;
      if (Array.isArray(src)) {
        TIRE_KEYS.forEach((k, i) => {
          const v = src[i];
          if (v && typeof v === 'object') {
            if (kind === 'kpa' && typeof v.kpa === 'number' && Number.isFinite(v.kpa)) out[k] = v.kpa;
            if (kind === 'warn' && typeof v.warn === 'boolean') out[k] = v.warn;
          } else if (kind === 'kpa' && typeof v === 'number' && Number.isFinite(v)) out[k] = v;
          else if (kind === 'warn' && typeof v === 'boolean') out[k] = v;
        });
      } else if (typeof src === 'object') {
        TIRE_KEYS.forEach(k => {
          if (kind === 'kpa' && src.fields && typeof src.fields === 'object' && !groupFieldGood(src, k)) return;
          const v = src[k];
          if (kind === 'kpa') {
            const flat = src[k + 'Kpa'] != null ? src[k + 'Kpa'] : src[k + '_kpa'];
            if (typeof flat === 'number' && Number.isFinite(flat)) out[k] = flat;
            else if (v && typeof v === 'object' && typeof v.kpa === 'number' && Number.isFinite(v.kpa)) out[k] = v.kpa;
            else if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
          } else {
            const wf = src[k + 'Warn'] != null ? src[k + 'Warn'] : src[k + '_warn'];
            if (typeof wf === 'boolean') out[k] = wf;
            else if (v && typeof v === 'object' && typeof v.warn === 'boolean') out[k] = v.warn;
            else if (typeof v === 'boolean') out[k] = v;
          }
        });
      }
    };
    take(srcObj, kpa, 'kpa'); take(pSrc, kpa, 'kpa');
    /* VehState v2：tiresKPa.{fl,fr,rl,rr}（kPa）直接接实车；四轮逐字段独立 */
    take(raw && raw.tiresKPa, kpa, 'kpa');
    if (snap && snap.tiresKPa && typeof snap.tiresKPa === 'object') {
      for (const k of TIRE_KEYS) {
        const v = groupFieldVal(snap.tiresKPa, k);
        if (typeof v === 'number' && Number.isFinite(v)) kpa[k] = v;
        else if (v && typeof v === 'object' && typeof v.kpa === 'number' && Number.isFinite(v.kpa)) kpa[k] = v.kpa;
      }
    }
    if (snap && snap.tires && typeof snap.tires === 'object') {
      for (const k of TIRE_KEYS) {
        const v = groupFieldVal(snap.tires, k);
        if (typeof v === 'number' && Number.isFinite(v)) kpa[k] = v;
      }
    }
    take(srcObj, warn, 'warn'); take(wSrc, warn, 'warn');
    take(snap && snap.tiresKPa && snap.tiresKPa.warn, warn, 'warn');
    if (srcObj && typeof srcObj.warn === 'boolean') for (const k of TIRE_KEYS) if (warn[k] == null) warn[k] = srcObj.warn;
    if (raw && typeof raw.tireWarn === 'boolean') for (const k of TIRE_KEYS) if (warn[k] == null) warn[k] = raw.tireWarn;
    return { kpa, warn };
  }
  function readDoors(raw) {
    const out = {};
    const snap = snapOf(raw);
    const src = raw && raw.doors && typeof raw.doors === 'object' ? raw.doors : null;
    const main = doorOf(raw);
    if (main.known) out.row1Left = main.open;
    if (src) {
      if (src.fields && typeof src.fields === 'object') {
        for (const k of Object.keys(DOOR_LABEL)) {
          const v = groupFieldVal(src, k);
          if (typeof v === 'boolean') out[k] = v;
        }
      } else {
        for (const k of Object.keys(DOOR_LABEL)) if (typeof src[k] === 'boolean') out[k] = src[k];
      }
    }
    /* VehState v2：doors.{fl,fr,bl,br,trunk,frunk} → 可读车门/尾门（逐字段） */
    const vd = snap && snap.doors && typeof snap.doors === 'object' ? snap.doors : null;
    if (vd) {
      const map = { fl: 'row1Left', fr: 'row1Right', bl: 'row2Left', br: 'row2Right', trunk: 'trunk', frunk: 'frunk' };
      for (const k of Object.keys(map)) {
        const v = groupFieldVal(vd, k);
        if (typeof v === 'boolean') out[map[k]] = v;
      }
    }
    if (raw && typeof raw.trunk === 'boolean') out.trunk = raw.trunk;
    if (raw && typeof raw.doorTrunk === 'boolean') out.trunk = raw.doorTrunk;
    return out;
  }
  function alertConditionOf(raw, gear, charging) {
    if (!raw || typeof raw !== 'object') return null;
    const A = (CFG.RUNTIME && CFG.RUNTIME.alert) || {};
    const lowKpa = A.tireLowKpa != null ? A.tireLowKpa : 220;
    const spreadKpa = A.tireSpreadKpa != null ? A.tireSpreadKpa : 40;
    const socLow = A.socLowPct != null ? A.socLowPct : 20;
    /* 优先：胎压 → 可读车门/尾门（停车 P 档开门属于 1.2 下车流程，不报）→ 低电量 */
    const { kpa, warn } = readTires(raw);
    const vals = TIRE_KEYS.map(k => kpa[k]).filter(v => typeof v === 'number' && Number.isFinite(v));
    const hasWarn = TIRE_KEYS.some(k => warn[k] === true);
    const low = TIRE_KEYS.find(k => typeof kpa[k] === 'number' && kpa[k] < lowKpa);
    const spread = vals.length >= 2 ? Math.max(...vals) - Math.min(...vals) : 0;
    if (hasWarn || low || spread > spreadKpa) {
      let key = TIRE_KEYS.find(k => warn[k] === true) || low || null;
      if (!key) {
        let minV = Infinity;
        for (const k of TIRE_KEYS) if (typeof kpa[k] === 'number' && kpa[k] < minV) { minV = kpa[k]; key = k; }
      }
      const label = key ? TIRE_LABEL[key] : '轮胎';
      const p = key && typeof kpa[key] === 'number' ? kpa[key] : null;
      return {
        key: 'tire', sourceKey: key || null,
        title: '胎压',
        detail: p != null ? `${label} ${(p / 100).toFixed(1)} bar · 请检查` : `${label}胎压异常 · 请检查`
      };
    }
    if (gear !== 'P') {
      const doors = readDoors(raw);
      const open = Object.keys(DOOR_LABEL).filter(k => doors[k] === true);
      if (open.length) {
        const labels = open.map(k => DOOR_LABEL[k]);
        const title = open.length === 1 && open[0] === 'trunk' ? '尾门' : '车门';
        return { key: 'door', sourceKey: open.join(','), title, detail: `${labels.join('、')}未关 · 请检查` };
      }
    }
    if (!charging) {
      const b = raw.battery && typeof raw.battery === 'object' ? raw.battery : null;
      const snap = snapOf(raw);
      const rawSoc = scalarVal(raw.soc);
      const snapSoc = snap ? scalarVal(snap.soc) : null;
      const socRaw = b && typeof b.soc === 'number' ? b.soc
        : (typeof rawSoc === 'number' && Number.isFinite(rawSoc) ? rawSoc
          : (typeof snapSoc === 'number' && Number.isFinite(snapSoc) ? snapSoc
            : (typeof raw.batteryCapacity === 'number' ? raw.batteryCapacity : null)));
      const lowFlag = !!(b && b.lowSoc === true) || raw.lowSoc === true;
      if (lowFlag || (typeof socRaw === 'number' && Number.isFinite(socRaw) && socRaw <= socLow)) {
        const soc = typeof socRaw === 'number' && Number.isFinite(socRaw) ? Math.max(0, Math.min(100, socRaw)) : null;
        return {
          key: 'soc', sourceKey: soc != null ? String(Math.round(soc)) : 'low',
          title: '电量',
          detail: soc != null ? `电量 ${Math.round(soc)}% · 请充电` : '电量偏低 · 请充电'
        };
      }
    }
    return null;
  }

  function switchesOf(raw) {
    const s = Object.assign({}, SWITCH_DEFAULTS);
    const src = raw && raw.switches;
    if (src) for (const k of SWITCH_KEYS) if (typeof src[k] === 'boolean') s[k] = src[k];
    if (!s.lyrics) s.immersive = false;              // 依赖自洽：无歌词不沉浸
    return s;
  }

  function lightOf(raw) {
    const l = raw && raw.light;
    if (!l || typeof l !== 'object') return { known: false, color: null, remainSec: null, totalSec: null };
    const color = LIGHT_COLORS[l.color] || null;
    if (!color) return { known: false, color: null, remainSec: null, totalSec: null };
    const remain = (typeof l.remainSec === 'number' && Number.isFinite(l.remainSec)) ? Math.max(0, l.remainSec) : null;
    const total = num(l.totalSec, 20);
    return { known: true, color, remainSec: remain, totalSec: total > 0 ? total : 20 };
  }

  function lanesOf(raw) {
    if (!Array.isArray(raw && raw.lanes) || !raw.lanes.length) return null;
    const ok = raw.lanes.every(l => l && typeof l === 'object' && str(l.dir));
    if (!ok) return null;
    return raw.lanes.map((l, i) => ({ dir: l.dir, recommended: !!l.recommended || (l.recommended === undefined && i === Math.floor(raw.lanes.length / 2)) }));
  }

  /* 转向灯信号归一（App 实际转向灯口径）：
   * raw.turnSignal 支持 {left,right} 布尔对象、'left'/'right'/'both'/'off' 字符串；
   * 缺省/null 返回 null（由上层按影片导航转向指令 fallback 映射）。 */
  function turnSignalOf(raw) {
    const v = raw && raw.turnSignal;
    if (v === undefined || v === null) return null;
    if (typeof v === 'object') {
      const on = x => x === true || x === 1 || x === 'on' || x === 'true';
      return { left: on(v.left), right: on(v.right) };
    }
    const t = String(v).trim().toLowerCase();
    if (t === 'left' || t === 'l' || t === 'left_turn' || t === 'turn_left') return { left: true, right: false };
    if (t === 'right' || t === 'r' || t === 'right_turn' || t === 'turn_right') return { left: false, right: true };
    if (t === 'both' || t === 'hazard' || t === 'double') return { left: true, right: true };
    return { left: false, right: false };
  }

  function normalize(raw, nowMono) {
    logs.length = 0;
    const now = num(nowMono, 0);
    const frame = {
      schema: raw && raw.schema ? raw.schema : null,
      valid: false, error: null, ageMs: 0, stale: false,
      state: 'T0', variant: null, form: 'T0', source: 'signal',
      visibility: {}, alpha: {}, glow: { visible: true, alphaMul: 1 }, timeFade: { big: 1, small: 0 },
      transition: null, data: {}, logs: logs
    };

    if (!raw || typeof raw !== 'object') {
      frame.error = 'no-signal'; frame.source = 'error';
      zeroAll(frame); return frame;
    }
    if (raw.schema !== 'InfoSignalV1') {
      frame.error = 'schema'; frame.source = 'error';
      log('InfoSignalV1 schema mismatch → drop frame');
      zeroAll(frame); return frame;
    }
    frame.valid = true;
    frame.ageMs = typeof raw.ageMs === 'number' && Number.isFinite(raw.ageMs)
      ? Math.max(0, raw.ageMs)
      : (typeof raw.rxMono === 'number' ? Math.max(0, now - raw.rxMono) : 0);
    frame.stale = frame.ageMs > STALE;                 // =1500 仍有效
    const masterVisible = raw.visible !== false;

    const sw = switchesOf(raw);
    const glowRaw = (raw.glow && typeof raw.glow === 'object') ? raw.glow : {};
    frame.glow = {
      visible: glowRaw.visible !== false && masterVisible,
      alphaMul: clamp01(num(glowRaw.alphaMul, 1))
    };

    /* guideState：唯一版式开关；未知字段不猜巡航 */
    let guide = str(raw.guideState);
    if (guide !== 'navigating' && guide !== 'cruise' && guide !== 'idle') {
      guide = 'navigating';
      frame.source = 'fallback';
      log('guideState=unknown → fallback nav');
    } else frame.source = 'guideState';

    if (frame.stale) { frame.source = 'stale'; log(`NAV_SIGNAL_V0 stale age=${Math.round(frame.ageMs)}ms`); }
    const navAlive = !frame.stale && guide !== 'idle' && masterVisible;
    if (guide === 'idle') frame.source = 'idle';

    const clock = raw.clock && typeof raw.clock === 'object' ? raw.clock : null;
    const clockText = clock && clock.valid !== false && /^\d{1,2}:\d{2}$/.test(String(clock.text || '')) ? String(clock.text) : null;
    const nav = raw.nav && typeof raw.nav === 'object' ? raw.nav : null;
    const navDistReady = !!(nav && typeof nav.distanceM === 'number' && Number.isFinite(nav.distanceM));
    const navTurnReady = !!(nav && str(nav.turn));
    /* 巡航没有转向指令：转弯箭头只在 navigating 出；巡航卡只要求距离，距离也缺则整卡不出（不留空框） */
    const navFieldsReady = guide === 'cruise' ? navDistReady : (navTurnReady && navDistReady);
    const lanes = lanesOf(raw);
    const light = lightOf(raw);
    const music = raw.music && typeof raw.music === 'object' ? raw.music : null;
    const musicPlaying = !!(music && music.playing !== false && (str(music.title) || music.coverMode === 'image' || music.coverMode === 'abstract' || music.cover === true));
    const lyricText = music ? str(music.lyric) : str(raw.lyrics);
    const nextText = music ? str(music.nextLyric) : null;
    const hasLyrics = !!lyricText;
    const gear = str(raw.gear);
    const charging = raw.charging === true;
    const event = str(raw.event);
    const voice = raw.voice && typeof raw.voice === 'object' ? raw.voice : null;
    const cabin = raw.cabin && typeof raw.cabin === 'object' ? raw.cabin : null;
    const cabinCellsNorm = cabinCells(cabin);
    const cabinReady = !!(cabin && (str(cabin.weather) || typeof cabin.outdoorC === 'number' || typeof cabin.aqi === 'number'));
    const door = doorOf(raw);
    const hvac = hvacOf(raw, cabin);
    /* 实车联动字段：车速/READY/共享时间戳（VehState v2 适配层写入 raw.speedKmh/raw.ready/raw.timestamps） */
    const snapObj = snapOf(raw);
    const snapSpeed = snapObj && snapObj.speedKmh && snapObj.speedKmh.ever && !snapObj.speedKmh.stale ? snapObj.speedKmh.v : null;
    const snapReady = snapObj && snapObj.readyInd && snapObj.readyInd.ever && !snapObj.readyInd.stale ? snapObj.readyInd.v : null;
    const speed = firstNum(raw.speedKmh, raw.speed, raw.VehicleSpeedLiveData, snapSpeed);
    const ready = firstBool(raw.ready, raw.readyInd, snapReady);
    const timestamps = raw.timestamps && typeof raw.timestamps === 'object' ? raw.timestamps : null;

    /* ---- 形态判定：CHG > R > T3 > IMM > T2 > T1 > T0 ---- */
    let state = 'T0', variant = null;
    if (charging) state = 'CHG';
    else if (gear === 'R') state = 'R';
    else if (event) state = 'T3';
    else if (sw.immersive && hasLyrics) { state = 'T2'; variant = 'cruise'; }
    else if (musicPlaying && hasLyrics) { state = 'T2'; variant = guide === 'cruise' && sw.cruise ? 'cruise' : 'nav'; }
    else if (navAlive && sw.nav) { state = 'T1'; variant = guide === 'cruise' && sw.cruise ? 'cruise' : 'nav'; }
    else if (musicPlaying) { state = navAlive && sw.nav ? 'T1' : 'T0'; variant = state === 'T1' ? (guide === 'cruise' && sw.cruise ? 'cruise' : 'nav') : null; }
    const imm = state === 'T2' && sw.immersive;
    if (imm) variant = null;
    frame.state = state;
    frame.variant = variant;
    frame.immersive = imm;
    frame.form = state === 'T1' ? 'T1-' + variant : (imm ? 'IMM' : state);
    frame.source = frame.source === 'guideState' && !masterVisible ? 'hidden' : frame.source;
    frame.data = {
      clock: clockText, guideState: guide, showTurn: guide === 'navigating', nav, navFieldsReady, lanes, light: light.known ? light : null, turnSignal: turnSignalOf(raw),
      music: musicPlaying ? music : null, lyricText, nextText, gear, charging, event, voice, cabin, cabinCells: cabinCellsNorm, door, hvac, switches: sw,
      mode: str(raw.mode) || '舒适',
      lampColor: lampColorOf(raw),
      alert: alertConditionOf(raw, gear, charging),
      speed: speed != null ? Math.max(0, speed) : null,
      ready,
      timestamps,
      vehicleLight: raw.vehicleLight || null
    };

    /* ---- 每层可见性（缺数整组不出；不降级形态） ---- */
    const vis = frame.visibility;
    vis.master = masterVisible;
    vis.time = masterVisible && !!clockText;
    vis.timeBig = vis.time && (state === 'T0' || (state === 'T3' && raw.origin === 'T0'));
    vis.timeSmall = false; // v15：T1/T3/R 小号时间彻底取消；T0 的 AVATR 06 不受影响
    vis.avatr = masterVisible && state === 'T0';
    vis.greeting = masterVisible && state === 'T0';
    vis.modeTag = masterVisible && !!sw['mode-tag'] && state !== 'CHG' && !imm;
    vis.navCard = masterVisible && !!sw.nav && navAlive && navFieldsReady && !imm &&
      ((state === 'T1' && variant === 'nav') || state === 'T2' || state === 'R' || state === 'T3');
    vis.map = vis.navCard && variant === 'nav';
    vis.lane = masterVisible && navAlive && !!lanes && !imm &&
      ((variant === 'cruise' && state !== 'T1') || (state === 'T1' && variant === 'cruise') || state === 'R' || state === 'T3');
    vis.ring = masterVisible && !!sw.nav && navAlive && light.known && state !== 'CHG' && !imm;
    /* D-21：仅黄灯不出数字（其余两色 remainSec 非空才出） */
    vis.lightNumber = vis.ring && light.remainSec != null && light.color.key !== 'amber';
    /* R 档：歌词/下一句一律不出，R 字与提示语独占中心，杜绝幽灵叠字 */
    vis.lyrics = masterVisible && !!sw.lyrics && hasLyrics && (state === 'T2' || state === 'T3' || imm);
    vis.nextLyric = vis.lyrics && !!nextText && (state === 'T2' || state === 'T3') && !imm;
    vis.musicWing = masterVisible && !!sw['music-wing'] && musicPlaying && !!str(music.title) && !imm && state !== 'CHG';
    vis.cabinWing = masterVisible && !musicPlaying && cabinReady && !imm && state !== 'CHG';
    vis.voice = masterVisible && !!sw.voice && !imm && !!(voice && (voice.mode === 'listening' || voice.mode === 'reply') && (str(voice.text) || voice.mode === 'listening'));
    vis.R = masterVisible && state === 'R';
    vis.hint = vis.R;
    vis.max = masterVisible && state === 'T3';
    if (!masterVisible) for (const k of Object.keys(vis)) if (k !== 'master') vis[k] = false;

    /* ---- 基础倍率（R 一律绝对值 0.28，不叠乘 T2 的 0.72） ---- */
    const k = (ok, v) => (ok ? v : 0);
    const laneK = state === 'R' ? A.lane.R : state === 'T2' ? A.lane.T2 : A.lane['T1-cruise'];
    const cardK = state === 'R' ? A.card.R : state === 'T2' ? A.card.T2 : A.card['T1-nav'];
    const ringK = state === 'R' ? A.ring.R : state === 'T2' ? A.ring.T2 : 1.0;
    const wingK = (state === 'R' || state === 'T3') ? A.wing.R : 1.0;
    const lyricK = 1.0;
    const nextK = A.next.T2;
    const modeK = state === 'R' ? A.mode.R : state === 'T2' ? A.mode.T2 : 1.0;
    const dim = state === 'T3' ? 0.28 : 1.0;
    const a = frame.alpha;
    a.timeBig = k(vis.timeBig, A.time.big);
    a.timeSmall = k(vis.timeSmall, A.time.small);
    a.avatr = k(vis.avatr, 1.0);
    a.greeting = k(vis.greeting, 1.0);
    a.modeTag = k(vis.modeTag, modeK) * dim;
    a.navCard = k(vis.navCard, cardK) * dim;
    a.map = k(vis.map, 1.0) * dim;
    a.lane = k(vis.lane, laneK) * dim;
    a.ring = k(vis.ring, ringK) * dim;
    a.lyrics = k(vis.lyrics, lyricK) * dim;
    a.nextLyric = k(vis.nextLyric, nextK) * dim;
    a.musicWing = k(vis.musicWing, wingK);
    a.cabinWing = k(vis.cabinWing, wingK);
    a.voice = k(vis.voice, 1.0);
    a.R = k(vis.R, 1.0);
    a.hint = k(vis.hint, 1.0);
    a.max = k(vis.max, 1.0);

    frame.alphaMul = { lane: laneK, card: cardK, ring: ringK, wing: wingK, lyric: lyricK, next: nextK, mode: modeK };
    frame.timeFade = { big: a.timeBig, small: a.timeSmall };

    /* 失效 / 超时 / idle：显式给出应走的 T1→T0（§5.2.1），不硬切 */
    if (frame.stale || guide === 'idle') {
      frame.transition = { from: 'T1', to: 'T0', reason: frame.stale ? 'stale' : 'idle', duration: (CFG.MOTION && CFG.MOTION.T10) || 660 };
    }
    return frame;
  }

  function zeroAll(frame) {
    const v = frame.visibility;
    for (const key of ['master', 'time', 'timeBig', 'timeSmall', 'avatr', 'greeting', 'modeTag', 'navCard', 'map', 'lane', 'ring', 'lightNumber', 'lyrics', 'nextLyric', 'musicWing', 'cabinWing', 'voice', 'R', 'hint', 'max']) v[key] = false;
    const a = frame.alpha;
    for (const key of ['timeBig', 'timeSmall', 'avatr', 'greeting', 'modeTag', 'navCard', 'map', 'lane', 'ring', 'lyrics', 'nextLyric', 'musicWing', 'cabinWing', 'voice', 'R', 'hint', 'max']) a[key] = 0;
    frame.alphaMul = { lane: 0, card: 0, ring: 0, wing: 0, lyric: 0, next: 0, mode: 0 };
    frame.timeFade = { big: 0, small: 0 };
  }

  INFO.signal = { normalize, LIGHT_COLORS, SWITCH_KEYS, SWITCH_DEFAULTS, logs, STALE, cabinCells, parseRgb, lampColorOf, alertConditionOf };
})(typeof window !== 'undefined' ? window : globalThis);
