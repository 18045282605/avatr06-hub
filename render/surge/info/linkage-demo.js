/* 远端联动样例（仅 render/surge-info.html 加载；不进入成片、不写 localStorage、不改默认 __frame(t)）
 * 8 组样例快照：余风 / 静息 / 低速 / 告示牌 / 唤醒 / 光场 / 预演 / 同拍。
 * window.__veh(snapshot, opts) 经 INFO.VehState.toSignal(INFO.baseSignal(), snap, {sameClockDomain:true}) 注入 INFO_PREVIEW.renderScene。 */
(function (root) {
  const INFO = (root.INFO = root.INFO || {});
  const PREVIEW = root.INFO_PREVIEW;
  if (!INFO.VehState || !PREVIEW) return;
  const sc = v => ({ v, ts: 1000, stale: false, ever: true });
  const SW = { nav: true, cruise: true, lyrics: true, immersive: false, 'music-wing': true, voice: true, 'mode-tag': true };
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
    afterbreeze: { label: '余风', snap: snap({ gear: sc('P'), speedKmh: sc(0), doors: { fl: true }, hvac: { ever: false, stale: true, tempL: null, tempR: null, fan: null, auto: null, ac: null, ambient: null } }), t: 0.58, clock: 580 },
    rest: { label: '静息', snap: snap({ gear: sc('P'), speedKmh: sc(0), readyInd: sc(true) }), t: 1.3, clock: 1300 },
    lowSpeed: { label: '低速', snap: snap({ gear: sc('D'), speedKmh: sc(2) }), t: 1.2, clock: 1200 },
    alert: { label: '告示牌', snap: snap({ gear: sc('D'), speedKmh: sc(30), tiresKPa: { rl: 190 } }), t: 1.6, clock: 1600 },
    wake: { label: '唤醒', snap: snap({ gear: sc('D'), speedKmh: sc(30), readyInd: sc(true), doors: { fl: false }, wakeEpoch: 0 }), t: 0.5, clock: 1640 },
    field: { label: '光场', snap: snap({ gear: sc('D'), speedKmh: sc(60) }), t: 1.0, clock: 1000 },
    preview: { label: '预演', snap: snap({ gear: sc('D'), speedKmh: sc(30), switchesPreviewActive: true, switchesPreview: { nav: true, cruise: true, lyrics: true, immersive: true, 'music-wing': false, voice: false, 'mode-tag': false } }), t: 0.5, clock: 1000 },
    sync: { label: '同拍', snap: snap({ gear: sc('D'), speedKmh: sc(30), charging: sc(true), navStartMono: 49900, chargingChangedAt: 49850, wakeEpoch: 49800, monoMs: 50000 }), t: 0.5, clock: 50000 }
  };

  function __veh(snapshot, opts) {
    opts = opts || {};
    const t = opts.t != null ? opts.t : ((PREVIEW.state && PREVIEW.state.t) || 0);
    const clock = opts.runtimeClockMs != null ? opts.runtimeClockMs : (opts.clockMs != null ? opts.clockMs : Math.round(t * 1000));
    const merged = INFO.VehState.toSignal(INFO.baseSignal(), snapshot, { sameClockDomain: true, nowMono: opts.nowMono != null ? opts.nowMono : clock });
    if (opts.form && PREVIEW.state) PREVIEW.state.form = opts.form;
    const ropts = Object.assign({ info: true, signal: merged, runtimeClockMs: clock, clockMs: clock }, opts.render || {});
    const frame = PREVIEW.renderScene(t, ropts);
    if (typeof document !== 'undefined') {
      const hud = document.getElementById('hud');
      if (hud && frame && frame.data && frame.data.switchesPreviewActive && hud.textContent.indexOf('PREVIEW') < 0) {
        hud.textContent = (hud.textContent || '') + ' | PREVIEW';
      }
    }
    return frame;
  }

  root.__veh = __veh;
  root.__vehSamples = SAMPLES;

  /* 预览按钮：仅追加在画布外 #ui 下方，不进入 4032 画布 */
  function installButtons() {
    if (typeof document === 'undefined') return;
    const host = document.getElementById('ui');
    if (!host) return;
    const row = document.createElement('div');
    row.id = 'linkage-demo';
    row.style.cssText = 'display:flex;gap:4px;flex-wrap:wrap;padding:4px 12px;';
    for (const key of Object.keys(SAMPLES)) {
      const s = SAMPLES[key];
      const b = document.createElement('button');
      b.textContent = s.label;
      b.onclick = () => {
        if (INFO.runtime && INFO.runtime.reset) INFO.runtime.reset();
        __veh(s.snap, { t: s.t, runtimeClockMs: s.clock });
      };
      row.appendChild(b);
    }
    host.parentNode.insertBefore(row, host.nextSibling);
  }
  if (typeof document !== 'undefined' && document.getElementById('ui')) installButtons();
  else if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('DOMContentLoaded', installButtons);
})(typeof window !== 'undefined' ? window : globalThis);
