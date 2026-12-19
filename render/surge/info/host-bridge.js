/* 宿主桥 · VehState v2 快照流 → InfoSignalV1（2026-12-18）
 *
 * 职责：
 * - 接收 {snapshotJson, nowLocal, hostDomain}（或等价入参），按帧喂 INFO.VehState.toSignal；
 * - 首帧锁存 offset = rxLocalMs - monoMs，后续包/心跳不重算；reset() 才清；
 * - 心跳复用旧 monoMs：任何回调（含心跳）都刷新 lastRxLocalMs，monoMs 不参与新鲜度；
 * - 新鲜度 ageMs = nowLocal - lastRxLocalMs，>1500ms 判 stale，清车辆字段并让 signal 走过渡；
 * - aligned 需同时满足已锁存 + clockDomain 受支持；未对齐时共享时间戳置 null 由 runtime 忽略。
 * 预览页模拟快照流覆盖四态：loading / empty / link-down / unaligned。 */
(function (root) {
  const INFO = (root.INFO = root.INFO || {});
  const CLOCK_DOMAIN = (INFO.VehState && INFO.VehState.CLOCK_DOMAIN) || 'elapsedRealtime';
  const SUPPORTED_DOMAINS = (INFO.VehState && INFO.VehState.SUPPORTED_DOMAINS) || [CLOCK_DOMAIN];
  const STALE_MS = (INFO.CFG && INFO.CFG.MOTION && INFO.CFG.MOTION.STALE) || 1500;

  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  function nowDefault() {
    if (typeof performance !== 'undefined' && performance && typeof performance.now === 'function') return performance.now();
    return Date.now();
  }

  function create(opts) {
    const o = opts || {};
    const staleMs = num(o.staleMs, STALE_MS);
    const st = {
      offsetMs: null, latched: false, hostDomain: o.hostDomain || null,
      domain: null, domainSupported: true, aligned: false,
      lastRxLocalMs: null, lastMonoMs: null, ageMs: 0, stale: false,
      received: 0, seq: null, lastSnap: null, loading: true,
      logs: []
    };
    function log(msg) {
      st.logs.push(msg);
      if (st.logs.length > 64) st.logs.shift();
    }
    function reset() {
      st.offsetMs = null; st.latched = false; st.hostDomain = o.hostDomain || null;
      st.domain = null; st.domainSupported = true; st.aligned = false;
      st.lastRxLocalMs = null; st.lastMonoMs = null; st.ageMs = 0; st.stale = false;
      st.received = 0; st.seq = null; st.lastSnap = null; st.loading = true; st.logs = []; st.lastSignal = null;
    }
    function latchIfNeeded(snap, nowLocal, hostDomain) {
      const rawDomain = snap && snap.clockDomain;
      const domain = rawDomain != null ? String(rawDomain) : CLOCK_DOMAIN;
      const supported = SUPPORTED_DOMAINS.indexOf(domain) >= 0;
      st.domain = domain;
      st.domainSupported = supported;
      if (!st.latched) {
        if (hostDomain && hostDomain === domain) {
          st.offsetMs = 0; st.latched = true;
          log('clock latched same-domain offset=0');
        } else {
          const mono = num(snap && snap.monoMs, 0);
          if (typeof nowLocal === 'number' && Number.isFinite(nowLocal) && mono > 0) {
            st.offsetMs = nowLocal - mono; st.latched = true;
            log(`clock latched first-frame offset=${st.offsetMs}`);
          } else {
            st.offsetMs = 0; st.latched = false;
          }
        }
      }
      st.aligned = st.latched && supported;
      if (!supported) log(`clock domain unsupported: ${domain}`);
      return { domain, supported };
    }
    function summary() {
      return {
        offsetMs: st.offsetMs, latched: st.latched, aligned: st.aligned,
        domain: st.domain, domainSupported: st.domainSupported,
        hostDomain: st.hostDomain, lastRxLocalMs: st.lastRxLocalMs,
        ageMs: st.ageMs, stale: st.stale, loading: st.loading,
        received: st.received, seq: st.seq
      };
    }
    function emit(base, nowLocal, hostDomain) {
      const age = st.lastRxLocalMs != null ? Math.max(0, nowLocal - st.lastRxLocalMs) : 0;
      st.ageMs = age;
      st.stale = st.received > 0 && age > staleMs;
      const summaryNow = summary();
      let raw;
      if (st.lastSnap && !st.stale) {
        raw = INFO.VehState.toSignal(base, st.lastSnap, {
          nowLocal: nowLocal,
          lastRxLocalMs: st.lastRxLocalMs,
          ageMs: age,
          hostDomain: hostDomain || st.hostDomain,
          offsetMs: st.offsetMs == null ? 0 : st.offsetMs,
          latched: st.latched
        });
        raw.ageMs = age;
        raw.vehStateStale = false;
        raw.vehStateLoading = false;
      } else {
        raw = INFO.VehState.clearVehicle(base);
        raw.ageMs = age;
        raw.vehStateStale = st.stale;
        raw.vehStateLoading = !st.received;
      }
      raw.hostBridge = summaryNow;
      st.lastSignal = raw;
      return raw;
    }
    /* 兼容多种入参：
     *   feed({snapshotJson, nowLocal, hostDomain, base})
     *   feed(snapshotJson, {nowLocal, hostDomain, base})
     *   feed({nowLocal}) / tick(nowLocal, base) —— 无新包，仅按当前 now 判定 stale */
    function feed(input, second) {
      let snapInput, nowLocal, hostDomain, base, heartbeat = false;
      if (typeof input === 'string') {
        snapInput = input;
        const o2 = isObj(second) ? second : {};
        nowLocal = typeof second === 'number' && Number.isFinite(second) ? second : num(o2.nowLocal, num(o2.rxLocalMs, nowDefault()));
        hostDomain = o2.hostDomain; base = o2.base; heartbeat = o2.heartbeat === true;
      } else if (isObj(input) && ('snapshotJson' in input || 'nowLocal' in input || 'hostDomain' in input || 'heartbeat' in input || 'base' in input)) {
        snapInput = input.snapshotJson;
        nowLocal = num(input.nowLocal, num(input.rxLocalMs, nowDefault()));
        hostDomain = input.hostDomain;
        base = input.base || (isObj(second) ? second : null);
        heartbeat = input.heartbeat === true;
      } else if (isObj(input) || input == null) {
        snapInput = input;
        const o2 = isObj(second) ? second : {};
        nowLocal = typeof second === 'number' && Number.isFinite(second) ? second : num(o2.nowLocal, num(o2.rxLocalMs, nowDefault()));
        hostDomain = o2.hostDomain; base = o2.base; heartbeat = o2.heartbeat === true;
      } else {
        snapInput = null;
        const o2 = isObj(second) ? second : {};
        nowLocal = num(o2.nowLocal, nowDefault());
        hostDomain = o2.hostDomain; base = o2.base;
      }
      if (hostDomain != null) st.hostDomain = hostDomain;
      base = base || o.base || {};
      if (nowLocal == null || !Number.isFinite(nowLocal)) nowLocal = nowDefault();

      const hasPayload = snapInput !== undefined && snapInput !== null && snapInput !== '';
      if (hasPayload) {
        const snap = INFO.VehState.parse(snapInput);
        if (snap) {
          st.received++;
          st.lastRxLocalMs = nowLocal;
          st.lastSnap = snap;
          st.seq = snap.seq != null ? snap.seq : st.seq;
          st.lastMonoMs = num(snap.monoMs, 0);
          st.loading = false;
          latchIfNeeded(snap, nowLocal, hostDomain || st.hostDomain);
        } else {
          /* 回调到达但 JSON 无效：刷新存活时间，不更新快照/不锁存 */
          st.lastRxLocalMs = nowLocal;
          log('snapshot parse failed');
        }
      } else if (heartbeat && st.lastSnap) {
        st.lastRxLocalMs = nowLocal;
      }
      return emit(base, nowLocal, hostDomain);
    }
    function tick(nowLocal, base) {
      const t = num(nowLocal, nowDefault());
      return emit(base || o.base || {}, t, st.hostDomain);
    }
    function getState(nowLocal) {
      if (typeof nowLocal === 'number' && Number.isFinite(nowLocal)) {
        st.ageMs = st.lastRxLocalMs != null ? Math.max(0, nowLocal - st.lastRxLocalMs) : 0;
        st.stale = st.received > 0 && st.ageMs > staleMs;
      }
      return summary();
    }
    const api = {
      state: st, staleMs,
      feed, tick, reset, getState,
      get offsetMs() { return st.offsetMs; },
      get latched() { return st.latched; },
      get aligned() { return st.aligned; },
      get lastRxLocalMs() { return st.lastRxLocalMs; },
      get ageMs() { return st.ageMs; },
      get stale() { return st.stale; },
      get loading() { return st.loading; },
      get received() { return st.received; },
      get domain() { return st.domain; },
      get domainSupported() { return st.domainSupported; },
      get lastSignal() { return st.lastSignal; }
    };
    return api;
  }

  let defaultBridge = null;
  function getDefault() {
    if (!defaultBridge) defaultBridge = create();
    return defaultBridge;
  }

  /* ---------- 预览模拟快照流 ---------- */
  const SIM_STATES = ['loading', 'empty', 'link-down', 'unaligned'];
  const SIM_LABELS = { loading: '加载', empty: '空', 'link-down': '断链', unaligned: '未校准' };
  function sc(v, mono, extra) {
    return Object.assign({ v: v, ts: mono, stale: false, ever: true }, extra || {});
  }
  function dead(mono) { return { v: null, ts: 0, stale: true, ever: false }; }
  function makeSimSnapshot(stateName, opts) {
    if (stateName === 'loading') return null;
    const o = opts || {};
    const now = num(o.nowLocal, 0);
    const mono = num(o.monoMs, Math.round(now));
    const base = {
      v: 2, seq: num(o.seq, 1), tsMs: num(o.tsMs, 1700000000000 + mono), monoMs: mono,
      clockDomain: CLOCK_DOMAIN, link: 'ok', reason: '', stage: 'comfort',
      readyInd: sc(true, mono), gear: sc('D', mono), speedKmh: sc(30, mono), driveMode: sc(2, mono),
      charging: sc(false, mono), chargeVolt: sc(0, mono), chargeCurr: sc(0, mono), chargeLid: sc(0, mono),
      soc: sc(60, mono), rangeTotal: sc(380, mono), rangeFuel: sc(220, mono), rangeEv: sc(160, mono),
      lock: sc('LOCKED', mono),
      light: { low: true, high: false, mode: 1, ts: mono, stale: false, ever: true },
      doors: { fl: false, fr: false, bl: false, br: false, trunk: false, frunk: false, ts: mono, stale: false, ever: true },
      windows: { fl: 0, fr: 0, bl: 0, br: 0, ts: mono, stale: false, ever: true },
      tiresKPa: { fl: 250, fr: 250, rl: 250, rr: 250, ts: mono, stale: false, ever: true },
      hvac: { tempL: 22, tempR: 22, fan: 3, auto: false, ac: true, ambient: 18, ts: mono, stale: false, ever: true },
      turn: { left: null, right: null, hazard: null, ts: 0, stale: true, ever: false },
      navGuideState: 'navigating',
      navStartMono: mono > 0 ? mono - 1000 : 0,
      chargingChangedAt: 0,
      wakeEpoch: mono > 0 ? mono - 500 : 0,
      switches: { nav: true, cruise: true, lyrics: true, immersive: false, 'music-wing': true, voice: true, 'mode-tag': true },
      switchesPreviewActive: false, switchesPreview: null
    };
    if (stateName === 'empty') {
      const snap = Object.assign({}, base, {
        reason: 'empty', stage: 'idle', navGuideState: 'idle',
        readyInd: dead(mono), gear: dead(mono), speedKmh: dead(mono), driveMode: dead(mono),
        charging: dead(mono), soc: dead(mono), rangeTotal: dead(mono), rangeFuel: dead(mono), rangeEv: dead(mono),
        lock: dead(mono), light: { low: null, high: null, mode: null, ts: 0, stale: true, ever: false },
        doors: { fl: null, fr: null, bl: null, br: null, trunk: null, frunk: null, ts: 0, stale: true, ever: false },
        windows: { fl: null, fr: null, bl: null, br: null, ts: 0, stale: true, ever: false },
        tiresKPa: { fl: null, fr: null, rl: null, rr: null, ts: 0, stale: true, ever: false },
        hvac: { tempL: null, tempR: null, fan: null, auto: null, ac: null, ambient: null, ts: 0, stale: true, ever: false },
        navStartMono: 0, chargingChangedAt: 0, wakeEpoch: 0
      });
      return snap;
    }
    if (stateName === 'link-down') {
      return Object.assign({}, base, { link: 'down', reason: 'peer-lost', seq: num(o.seq, 1) });
    }
    if (stateName === 'unaligned') {
      /* 不支持的时钟域 → 锁存/支持不同时满足，aligned=false，共享时间戳置 null */
      return Object.assign({}, base, { clockDomain: 'wallClock', reason: 'unaligned' });
    }
    return base;
  }

  INFO.HostBridge = {
    STALE_MS, SUPPORTED_DOMAINS, SIM_STATES, SIM_LABELS,
    create, makeSimSnapshot, nowDefault,
    feed: (input, second) => getDefault().feed(input, second),
    tick: (nowLocal, base) => getDefault().tick(nowLocal, base),
    reset: () => getDefault().reset(),
    getState: (nowLocal) => getDefault().getState(nowLocal)
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = INFO.HostBridge;
})(typeof window !== 'undefined' ? window : globalThis);
