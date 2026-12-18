/* 远端联动样例（仅 render/surge-info.html 加载；不进入成片、不写 localStorage、不改默认 __frame(t)）
 * 8 组样例快照：余风 / 静息 / 低速 / 告示牌 / 唤醒 / 光场 / 预演 / 同拍。
 * 按钮先预热 runtime 到包络中段，再停在目标帧；未 ready 前禁用。 */
(function (root) {
  const INFO = (root.INFO = root.INFO || {});
  const PREVIEW = root.INFO_PREVIEW;
  if (!INFO.VehState || !PREVIEW) return;
  const sc = v => ({ v, ts: 1000, stale: false, ever: true });
  const SW = { nav: true, cruise: true, lyrics: true, immersive: false, 'music-wing': true, voice: true, 'mode-tag': true };
  const NO_DOORS = { fl: false, fr: false, bl: false, br: false, trunk: false, frunk: false, ts: 0, stale: true, ever: false };
  function snap(over) {
    const base = {
      v: 2, seq: 1, tsMs: 1700000000000, monoMs: 50000, clockDomain: 'elapsedRealtime', link: 'ok', reason: '', stage: 'park',
      readyInd: sc(true), gear: sc('D'), speedKmh: sc(30), driveMode: sc(2), charging: sc(false), soc: sc(60),
      light: { low: false, high: false, mode: 3, ts: 1000, stale: false, ever: true },
      doors: { fl: false, fr: false, bl: false, br: false, trunk: false, frunk: false, ts: 1000, stale: false, ever: true },
      tiresKPa: { fl: 250, fr: 250, rl: 250, rr: 250, ts: 1000, stale: false, ever: true },
      hvac: { tempL: 22, tempR: 22, fan: 3, auto: false, ac: false, ambient: 18, ts: 1000, stale: false, ever: true },
      navStartMono: 0, chargingChangedAt: 0, wakeEpoch: 0,
      switches: Object.assign({}, SW), switchesPreviewActive: false, switchesPreview: null
    };
    const out = Object.assign({}, base, over || {});
    if (over && over.doors) out.doors = Object.assign({}, base.doors, over.doors);
    if (over && over.tiresKPa) out.tiresKPa = Object.assign({}, base.tiresKPa, over.tiresKPa);
    if (over && over.hvac) out.hvac = Object.assign({}, base.hvac, over.hvac);
    if (over && over.light) out.light = Object.assign({}, base.light, over.light);
    if (over && over.switches) out.switches = Object.assign({}, base.switches, over.switches);
    return out;
  }

  const SAMPLES = {
    afterbreeze: {
      label: '余风',
      snap: snap({ navGuideState: 'idle', gear: sc('P'), speedKmh: sc(30), doors: { fl: true }, hvac: { ever: false, stale: true, tempL: null, tempR: null, fan: null, auto: null, ac: null, ambient: null } }),
      t: 0.58, clock: 580, warmFrom: 300
    },
    rest: {
      label: '静息',
      snap: snap({ navGuideState: 'navigating', gear: sc('P'), speedKmh: sc(0), readyInd: sc(true), doors: NO_DOORS }),
      t: 1.3, clock: 1300, warmFrom: 1000
    },
    lowSpeed: {
      label: '低速',
      snap: snap({ navGuideState: 'cruise', gear: sc('D'), speedKmh: sc(2), doors: NO_DOORS }),
      t: 1.2, clock: 1200, warmFrom: 0
    },
    alert: {
      label: '告示牌',
      snap: snap({ navGuideState: 'cruise', gear: sc('D'), speedKmh: sc(30), doors: NO_DOORS, tiresKPa: { rl: 190 } }),
      t: 1.6, clock: 1600, warmFrom: 1000
    },
    wake: {
      label: '唤醒',
      snap: snap({ navGuideState: 'idle', gear: sc('D'), speedKmh: sc(30), readyInd: sc(true), doors: { fl: false }, wakeEpoch: 0 }),
      t: 0.5, clock: 1640, warmFrom: 1000
    },
    field: {
      label: '光场',
      snap: snap({ navGuideState: 'cruise', gear: sc('D'), speedKmh: sc(60), doors: NO_DOORS }),
      t: 1.0, clock: 1000, warmFrom: 600
    },
    preview: {
      label: '预演',
      snap: snap({ navGuideState: 'cruise', gear: sc('D'), speedKmh: sc(30), doors: NO_DOORS, switchesPreviewActive: true, switchesPreview: { nav: true, cruise: true, lyrics: true, immersive: true, 'music-wing': false, voice: false, 'mode-tag': false } }),
      t: 0.5, clock: 1000, warmFrom: 800
    },
    sync: {
      label: '同拍',
      snap: snap({ navGuideState: 'cruise', gear: sc('D'), speedKmh: sc(30), doors: NO_DOORS, charging: sc(false), navStartMono: 49900, chargingChangedAt: 49850, wakeEpoch: 0, monoMs: 50000 }),
      t: 0.5, clock: 50000, warmFrom: 49500
    }
  };

  function __veh(snapshot, opts) {
    opts = opts || {};
    const t = opts.t != null ? opts.t : ((PREVIEW.state && PREVIEW.state.t) || 0);
    const clock = opts.runtimeClockMs != null ? opts.runtimeClockMs : (opts.clockMs != null ? opts.clockMs : Math.round(t * 1000));
    const merged = INFO.VehState.toSignal(INFO.baseSignal(), snapshot, { sameClockDomain: true, nowMono: opts.nowMono != null ? opts.nowMono : clock });
    if (opts.form && PREVIEW.state) PREVIEW.state.form = opts.form;
    const ropts = Object.assign({ info: true, signal: merged, runtimeClockMs: clock, clockMs: clock }, opts.render || {});
    const frame = PREVIEW.renderScene(t, ropts);
    if (!opts.quiet && PREVIEW.updateHud) PREVIEW.updateHud(frame);
    return frame;
  }

  function warmSample(s) {
    if (!PREVIEW.state || !PREVIEW.state.ready) return null;
    INFO.runtime.reset();
    /* 清掉样例之间的信号迁移残留，从干净状态预热 */
    PREVIEW.state.sigPrevForm = null;
    PREVIEW.state.sigPrevFrame = null;
    PREVIEW.state.sigPrevClock = null;
    PREVIEW.state.pendingTr = null;
    PREVIEW.state.lastTr = null;
    PREVIEW.state.transition = null;
    const start = s.warmFrom != null ? s.warmFrom : Math.max(0, s.clock - 600);
    const step = 1000 / 60;
    for (let c = start; c < s.clock - 1e-6; c += step) {
      __veh(s.snap, { t: c / 1000, runtimeClockMs: c, quiet: true });
    }
    return __veh(s.snap, { t: s.t, runtimeClockMs: s.clock });
  }

  root.__veh = __veh;
  root.__vehSamples = SAMPLES;

  /* 预览按钮：仅追加在画布外，不进入 4032 画布；未 ready 前禁用 */
  function installButtons() {
    if (typeof document === 'undefined') return;
    const host = document.getElementById('ui');
    if (!host) return;
    const row = document.createElement('div');
    row.id = 'linkage-demo';
    row.style.cssText = 'display:flex;gap:4px;flex-wrap:wrap;padding:4px 12px;';
    const btns = [];
    for (const key of Object.keys(SAMPLES)) {
      const s = SAMPLES[key];
      const b = document.createElement('button');
      b.textContent = s.label;
      b.disabled = !(PREVIEW.state && PREVIEW.state.ready);
      b.onclick = () => { if (!b.disabled) warmSample(s); };
      btns.push(b);
      row.appendChild(b);
    }
    host.parentNode.insertBefore(row, host.nextSibling);
    const sync = () => {
      const ready = !!(PREVIEW.state && PREVIEW.state.ready);
      for (const b of btns) b.disabled = !ready;
      if (ready) { clearInterval(timer); timer = null; }
    };
    let timer = setInterval(sync, 60);
    sync();
  }
  if (typeof document !== 'undefined' && document.getElementById('ui')) installButtons();
  else if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('DOMContentLoaded', installButtons);
})(typeof window !== 'undefined' ? window : globalThis);
