/* 信息层 v14 · 预览与自测入口（render/surge-info.html）
 * 主链路：InfoSignalV1 → signal.js 归一化为 InfoFrame → motion.js 取迁移轨道 → lane/ring/nav/sprites 绘制。
 * 只服务信息层预览：底板是轻量光场替身（不是 render/surge/field.js 的影片底板），
 * 因此所有 ink 判据都用「同帧有信息层 / 无信息层底板」差集，避免把底板刻度算成信息层墨。
 * 不修改 core.js / field.js；不写 data/。 */
(function (root) {
  const INFO = (root.INFO = root.INFO || {});
  const C = INFO.CFG || {};
  const W = C.W || 4032, H = C.H || 284;
  const T = C.TEXT || {};
  const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
  const lerp = (a, b, t) => a + (b - a) * t;

  const state = {
    form: 'T0', caseName: 'default', skin: 'night', mode: T.modeZh || '舒适',
    transition: null, t: 0, ready: false, lastFrame: null, logs: [], ambient: 'on',
    demo: null, demoRaf: 0,
    hostMode: 'off', overlayMode: 'full'
  };
  /* 实车叠层预览（仅预览宿主）：洞 [0,0,1042,284] 暗底占位，信息层裁到 x≥1042，
   * 发丝线从 x=1042 起 32px α 0→0.12 渐入；不影响 surge-film.html 与 __frame(t)。 */
  const OVERLAY_HOLE_W = 1042;
  const OVERLAY_HAIR_FADE = 32;
  const OVERLAY_DARK = '#0a0a0a';
  const hostSim = { mode: 'off', bridge: null, origin: null, seq: 0, lastSend: 0, timer: null };

  let cv = null, ctx = null, coverCv = null;
  let dayPlateImg = null;
  const D = C.DAY || {};
  /* 可见 SR 右上角红绿灯环心唯一来源：CFG.RING.cxT1（781）；不随模式标宽度/模式/页面变化 */
  const RING_CX = (C.RING && C.RING.cxT1 != null) ? C.RING.cxT1 : 781;
  /* 驾驶模式标接缝锚点唯一来源：右对齐 seamX=1042；大标 y=172 / 微标 y=71 */
  const MODE_TAG = Object.assign({ seamX: 1042, yBig: 172, yMicro: 71, enDy: 32 }, C.MODE_TAG || {});
  const MODE_NAMES = ['舒适', '运动', '节能', '智能'];
  function modeKey(prefix, frame) {
    const m = frame && frame.data && frame.data.mode;
    return MODE_NAMES.indexOf(m) >= 0 ? prefix + ':' + m : prefix;
  }

  /* ---------- 演示信号（接口接管前的真值） ---------- */
  const LANES5 = [
    { dir: 'left' }, { dir: 'straight' }, { dir: 'straight', recommended: true }, { dir: 'straight' }, { dir: 'right' }
  ];
  /* 演示用 2/3/4 车道集合（几条车道就画几条；recommended = 自车车道，恒对齐 cx） */
  const LANE_SETS = {
    'lanes-2': [{ dir: 'left' }, { dir: 'straight', recommended: true }],
    'lanes-3': [{ dir: 'left' }, { dir: 'straight', recommended: true }, { dir: 'right' }],
    'lanes-4': [{ dir: 'left' }, { dir: 'straight' }, { dir: 'straight', recommended: true }, { dir: 'right' }]
  };
  const SWITCHES = { nav: true, cruise: true, lyrics: true, immersive: false, 'music-wing': true, voice: true, 'mode-tag': true };
  const CABIN = { weather: '小雨', outdoorC: 18, range: '今日 11°–24°', feels: 17, humidity: 72, wind: '东北风 2 级', aqi: 42, acTemp: 22, fanLevel: 3 };
  /* 封面改走「无封面」半档：默认不出封面、不出电平柱，其余锚点不动（避免合成假专辑读作不可点的播放键） */
  const MUSIC = { playing: true, title: T.title, artist: T.artist, coverMode: 'none', progress: 0.42, elapsed: 102, duration: 208, lyric: T.lyric, nextLyric: T.nextLyric };

  function baseSignal() {
    return {
      schema: 'InfoSignalV1', visible: true,
      glow: { visible: true, alphaMul: 1 },
      guideState: 'navigating',
      nav: { turn: 'right', distanceM: 266 },
      lanes: LANES5,
      light: { color: 'green', remainSec: 6, totalSec: 9 },
      clock: { text: '21:47', valid: true },
      switches: Object.assign({}, SWITCHES),
      mode: state.mode || T.modeZh,
      music: { playing: false },
      cabin: Object.assign({}, CABIN),
      gear: 'D',
      charging: false,
      event: null,
      voice: { mode: 'idle', text: null },
      ageMs: 0
    };
  }

  function signalFor(form, caseName) {
    const s = baseSignal();
    switch (form) {
      case 'T0':
        s.guideState = 'idle'; s.nav = null; s.lanes = null; s.light = null; s.music = { playing: false };
        break;
      case 'T1-nav':
        break;
      case 'T1-cruise':
        s.guideState = 'cruise';
        break;
      case 'T2':
        s.guideState = 'cruise'; s.music = Object.assign({}, MUSIC);
        break;
      case 'T3':
        s.guideState = 'cruise'; s.music = Object.assign({}, MUSIC); s.event = 'surge'; s.origin = 'T2';
        break;
      case 'R':
        s.guideState = 'cruise'; s.music = Object.assign({}, MUSIC); s.gear = 'R'; s.origin = 'T2';
        break;
      case 'CHG':
        s.charging = true; s.music = Object.assign({}, MUSIC);
        break;
      case 'voice':
        s.guideState = 'idle'; s.nav = null; s.lanes = null; s.light = null;
        s.music = { playing: false }; s.voice = { mode: 'listening', text: null };
        break;
      case 'IMM':
        s.music = Object.assign({}, MUSIC); s.switches.immersive = true;
        break;
      default: break;
    }
    const c = caseName || 'default';
    if (LANE_SETS[c] && s.lanes) s.lanes = LANE_SETS[c];
    if (c === 'lanes-missing') { s.lanes = null; s.guideState = 'cruise'; }
    if (c === 'nav-card-missing') s.nav = { turn: 'right', distanceM: null };
    if (c === 'light-unknown') s.light = { color: '*', remainSec: 6, totalSec: 9 };
    if (c === 'light-no-countdown') s.light = { color: 'green', remainSec: null, totalSec: 9 };
    if (c === 'time-invalid') s.clock = { text: '--:--', valid: false };
    if (c === 'guide-unknown') delete s.guideState;
    if (c === 'idle') { s.guideState = 'idle'; s.nav = null; s.lanes = null; s.light = null; }
    if (c === 'age-1500') s.ageMs = 1500;
    if (c === 'age-1501') s.ageMs = 1501;
    if (c === 'singer-missing') { s.music = Object.assign({}, MUSIC, { artist: null }); }
    if (c === 'cover-missing') { s.music = Object.assign({}, MUSIC, { coverMode: 'none' }); }
    if (c === 'empty') {
      s.guideState = 'idle'; s.nav = null; s.lanes = null; s.light = null; s.clock = null;
      s.music = { playing: false }; s.cabin = null; s.voice = { mode: 'idle', text: null };
    }
    if (c === 'error') s.schema = 'InfoSignalV0';
    if (c === 'loading') s.visible = false;
    if (c === 'hidden') s.visible = false;
    return s;
  }

  /* ---------- 底板：日间皮 A 版大气弥散（D-22，render/surge/day-bg-A.png） ---------- */
  function loadDayPlate() {
    return new Promise(resolve => {
      if (typeof Image === 'undefined') { resolve(null); return; }
      const img = new Image();
      img.onload = () => { dayPlateImg = img; resolve(img); };
      img.onerror = () => resolve(null);
      img.src = D.bgPlate || 'surge/day-bg-A.png';
    });
  }

  /* ---------- 底板（轻量光场替身；只为信息层提供压暗参照） ---------- */
  /* 车速驱动光场（6）：field 为空时与旧基线逐字节一致；有 speed 时 gain 连续映射 0–120，0 速静止。 */
  function drawBackdrop(c, t, skin, field) {
    if (skin === 'day' && dayPlateImg) {
      c.drawImage(dayPlateImg, 0, 0, W, H);
      return;
    }
    const day = skin === 'day';
    const sky = day ? [[16, 22, 38], [26, 35, 55], [38, 50, 74]] : [[1, 2, 5], [4, 7, 15], [9, 14, 27]];
    const gnd = day ? [[30, 38, 58], [20, 27, 43], [15, 20, 33]] : [[8, 11, 19], [4, 6, 11], [1, 2, 4]];
    const hz = 172;
    const fk = field && typeof field.gain === 'number' ? field.gain : 1;
    const fkMotion = field && typeof field.k === 'number' ? field.k : 0;
    const ft = field ? (field.static ? 0 : t) : 0;
    let gr = c.createLinearGradient(0, 0, 0, hz);
    gr.addColorStop(0, `rgb(${sky[0].join(',')})`); gr.addColorStop(0.55, `rgb(${sky[1].join(',')})`); gr.addColorStop(1, `rgb(${sky[2].join(',')})`);
    c.fillStyle = gr; c.fillRect(0, 0, W, hz);
    gr = c.createLinearGradient(0, hz, 0, H);
    gr.addColorStop(0, `rgb(${gnd[0].join(',')})`); gr.addColorStop(0.55, `rgb(${gnd[1].join(',')})`); gr.addColorStop(1, `rgb(${gnd[2].join(',')})`);
    c.fillStyle = gr; c.fillRect(0, hz, W, H - hz);
    /* 地平线光带（物后轻压的参照） */
    c.save();
    c.globalCompositeOperation = 'lighter';
    const rg = c.createRadialGradient(2016, hz, 0, 2016, hz, 1500);
    if (field) {
      rg.addColorStop(0, day ? `rgba(255,232,200,${(0.20 * fk).toFixed(4)})` : `rgba(255,214,170,${(0.13 * fk).toFixed(4)})`);
      rg.addColorStop(0.4, day ? `rgba(255,224,180,${(0.06 * fk).toFixed(4)})` : `rgba(120,190,230,${(0.05 * fk).toFixed(4)})`);
    } else {
      rg.addColorStop(0, day ? 'rgba(255,232,200,0.20)' : 'rgba(255,214,170,0.13)');
      rg.addColorStop(0.4, day ? 'rgba(255,224,180,0.06)' : 'rgba(120,190,230,0.05)');
    }
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = rg;
    c.fillRect(0, 0, W, H);
    /* 车速光场：0 速静止无漂移；速度抬升时两团柔光沿 X 缓慢流动（只看 t，不看墙钟） */
    if (field && fkMotion > 0) {
      for (let i = 0; i < 2; i++) {
        const cx = 2016 + (i === 0 ? -1 : 1) * (260 + 180 * ft) + 240 * Math.sin(ft * (0.7 + i * 0.35) + i * 2.1);
        const a = 0.10 * fk * fkMotion * (0.75 + 0.25 * Math.sin(ft * 1.1 + i * 1.7));
        const g2 = c.createRadialGradient(cx, hz - 24, 0, cx, hz - 24, 620);
        g2.addColorStop(0, day ? `rgba(255,236,210,${a.toFixed(4)})` : `rgba(200,220,255,${a.toFixed(4)})`);
        g2.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g2;
        c.fillRect(0, 0, W, H);
      }
    }
    c.restore();
    /* 刻度：只做基底，不参与信息层 ink 判定 */
    c.save();
    const base = day ? 1.35 : 1;
    for (let x = 0; x <= 3944; x += 8) {
      const d = Math.abs(x - 2016) / 2016;
      const prof = Math.pow(1 - d, 1.7);
      const tall = (x % 40 === 0) ? 1 : 0;
      const hgt = 2 + 11 * prof + 7 * tall * prof;
      const a = (0.10 + 0.18 * prof + 0.10 * tall * prof) * base * fk;
      c.strokeStyle = `rgba(220,232,255,${a.toFixed(3)})`;
      c.lineWidth = 1;
      c.beginPath(); c.moveTo(x + 0.5, hz - hgt); c.lineTo(x + 0.5, hz); c.stroke();
    }
    c.restore();
  }

  /* 信息层发丝线：锁死 y=172 / lineWidth=1px / rgba(255,255,255,.12) / shadowBlur=0；
   * 全宽固定、不分段、不随形态/背景光带/断口移位或变亮（背景光带归氛围层）。 */
  function drawHairline(c) {
    const HL = C.HAIRLINE || { x0: 336, x1: 3944, y: 172, lw: 1, rgba: 'rgba(255,255,255,0.12)' };
    c.save();
    c.shadowBlur = 0;
    c.shadowColor = 'transparent';
    c.globalAlpha = 1;
    c.fillStyle = INFO.skin === 'day' ? (D.hair || '#070C14') : HL.rgba;
    c.fillRect(HL.x0, HL.y, HL.x1 - HL.x0, HL.lw || 1);
    c.restore();
  }
  /* 实车叠层专用发丝线：从 x=1042 起，32px 内 α 0→0.12 渐入（洞内不画） */
  function drawHairlineOverlay(c) {
    const HL = C.HAIRLINE || { x1: 3944, y: 172, lw: 1, rgba: 'rgba(255,255,255,0.12)' };
    const x0 = OVERLAY_HOLE_W, fade = OVERLAY_HAIR_FADE, y = HL.y, lw = HL.lw || 1;
    const x1 = HL.x1;
    c.save();
    c.shadowBlur = 0;
    c.shadowColor = 'transparent';
    c.globalAlpha = 1;
    const g = c.createLinearGradient(x0, 0, x0 + fade, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(1, HL.rgba || 'rgba(255,255,255,0.12)');
    c.fillStyle = g;
    c.fillRect(x0, y, fade, lw);
    c.fillStyle = HL.rgba || 'rgba(255,255,255,0.12)';
    c.fillRect(x0 + fade, y, Math.max(0, x1 - (x0 + fade)), lw);
    c.restore();
  }
  function applyOverlayHole(c) {
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.fillStyle = OVERLAY_DARK;
    c.fillRect(0, 0, OVERLAY_HOLE_W, H);
    c.restore();
  }

  /* ---------- 右翼：音乐翼 / 座舱翼 ---------- */
  /* 封面抽象纹：只留暗底 + 细同心弧 + 噪点；不含三角/矩形轮廓等可读作播放键或具体物体的形状 */
  function buildCover() {
    if (coverCv) return coverCv;
    const N = 148, c = document.createElement('canvas');
    c.width = c.height = N;
    const k = c.getContext('2d');
    const gr = k.createLinearGradient(0, 0, 0, N);
    gr.addColorStop(0, '#0c0b0c'); gr.addColorStop(0.58, '#1f1b19'); gr.addColorStop(1, '#0b0a0b');
    k.fillStyle = gr; k.fillRect(0, 0, N, N);
    /* 柔和径向底色（低亮，无实体轮廓） */
    const rg = k.createRadialGradient(N * 0.42, N * 0.44, 0, N * 0.42, N * 0.44, N * 0.62);
    rg.addColorStop(0, 'rgba(255,236,208,0.16)'); rg.addColorStop(0.55, 'rgba(255,220,188,0.06)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    k.fillStyle = rg; k.fillRect(0, 0, N, N);
    /* 细同心弧（分段弧，非闭合实体） */
    k.save();
    k.lineCap = 'round';
    const cx = N * 0.42, cy = N * 0.44;
    for (let i = 0; i < 6; i++) {
      const r = 16 + i * 11.5;
      k.strokeStyle = `rgba(255,240,222,${(0.20 - i * 0.024).toFixed(3)})`;
      k.lineWidth = 1 + (i % 2) * 0.4;
      k.beginPath();
      const a0 = -2.45 + i * 0.34, a1 = a0 + 2.6 + (i % 3) * 0.38;
      k.arc(cx, cy, r, a0, a1);
      k.stroke();
    }
    k.restore();
    /* 固定种子噪点（抽象颗粒） */
    let seed = 0x9e3779b9;
    const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < 140; i++) {
      const x = rnd() * N, y = rnd() * N, rr = 0.45 + rnd() * 0.75;
      k.fillStyle = `rgba(255,242,224,${(0.035 + rnd() * 0.085).toFixed(3)})`;
      k.beginPath(); k.arc(x, y, rr, 0, Math.PI * 2); k.fill();
    }
    coverCv = c;
    return c;
  }
  function coverModeOf(mu) {
    const m = mu && mu.coverMode;
    if (m === 'none' || m === 'image' || m === 'abstract') return m;
    if (mu && (mu.cover === false || mu.cover === null)) return 'none';
    return 'none';                 // 默认「无封面」半档
  }

  const REDUCED_MOTION = () => !!(root.__INFO_REDUCED_MOTION__ ||
    (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches));

  function mockLevel(i) {
    /* 演示信号无 48 条原始电平时的静态包络；接入真实信号后优先用 music.levels 分组峰值 */
    const hs = [10, 15, 21, 12, 18, 22, 13, 19, 9, 16, 11];
    return clamp01((hs[i] - 8) / 14);
  }

  function levelValues(mu) {
    const raw = Array.isArray(mu.levels) ? mu.levels : null;
    const out = [];
    for (let i = 0; i < 11; i++) {
      if (!raw) { out.push(mockLevel(i)); continue; }
      const i0 = Math.floor(i * 48 / 11), i1 = Math.max(i0 + 1, Math.floor((i + 1) * 48 / 11));
      let v = 0;
      for (let j = i0; j < i1 && j < raw.length; j++) v = Math.max(v, Number(raw[j]) || 0);
      out.push(clamp01(v));
    }
    return out;
  }

  function capsule(c, x, y, w, h, r) {
    const rr = Math.max(0, Math.min(r, w / 2, h / 2));
    c.beginPath();
    c.roundRect(x, y, w, h, rr);
  }

  function drawLevelBars(c, a, t, music) {
    const K = C.LEVEL;
    if (!K) return;
    const vals = levelValues(music || {});
    const active = (music || {}).playing !== false && !REDUCED_MOTION();
    c.save();
    c.beginPath(); c.rect(3480, 180, 220, 56); c.clip(); // 内容带下沿 y=236：微光也不得出带
    for (let i = 0; i < K.n; i++) {
      const phi = i * K.phaseStep;
      const s = active ? Math.sin(2 * Math.PI * t / K.period + phi) : 0;
      const h = active
        ? K.hMin + 14 * vals[i] * (0.65 + 0.35 * s)
        : K.hMin + 14 * vals[i];
      const ai = active ? 0.88 + 0.12 * s : 1.0;
      const x = K.x0 + i * K.pitch, y = K.bottom - h;
      const g = c.createLinearGradient(0, y, 0, K.bottom);
      if (INFO.skin === 'day') {
        g.addColorStop(0, `rgba(31,51,72,${(0.86 * ai * a).toFixed(4)})`);
        g.addColorStop(1, `rgba(31,51,72,${(0.48 * ai * a).toFixed(4)})`);
      } else {
        g.addColorStop(0, `rgba(${K.gradTop.join(',')},${K.gradTopA * ai * a})`);
        g.addColorStop(1, `rgba(${K.gradBot.join(',')},${K.gradBotA * ai * a})`);
      }
      c.save();
      c.shadowBlur = 0;
      c.fillStyle = g;
      capsule(c, x, y, K.w, h, K.r);
      c.fill();
      c.restore();
    }
    c.restore();
  }

  function drawFanBars(c, a, t, cabin, wing) {
    const K = (C.CABIN || {}).fan;
    if (!K) return;
    const level = Math.max(1, Math.min(5, Math.round(Number((cabin || {}).fanLevel) || 3)));
    const day = INFO.skin === 'day';
    /* 一屏一个呼吸：量柱固定静态（原风量柱各自的呼吸撤掉），不再发光。
     * 1.2 余风散场：wing.barMix[i] 逐档 1→0（140ms/档），随后整簇由 clusterAlpha 淡出。 */
    const mix = wing && wing.active && Array.isArray(wing.barMix) ? wing.barMix : null;
    for (let i = 0; i < K.n; i++) {
      const litK = mix ? mix[i] : (i < level ? 1 : 0);
      const h = K.h[i];
      const x = K.x0 + i * K.pitch, y = K.bottom - h;
      c.save();
      if (mix) {
        const g = c.createLinearGradient(0, y, 0, K.bottom);
        if (day) {
          g.addColorStop(0, `rgba(31,51,72,${(lerp(0.42, 0.86, litK) * a).toFixed(4)})`);
          g.addColorStop(1, `rgba(31,51,72,${(lerp(0.42, 0.52, litK) * a).toFixed(4)})`);
        } else {
          const topR = 255, topG = lerp(244, 236, litK), topB = lerp(226, 210, litK);
          const botR = 255, botG = 244, botB = 226;
          const topA = lerp(K.dim, K.gradTopA, litK) * a;
          const botA = lerp(K.dim, K.gradBotA, litK) * a;
          g.addColorStop(0, `rgba(${topR},${Math.round(topG)},${Math.round(topB)},${topA})`);
          g.addColorStop(1, `rgba(${botR},${Math.round(botG)},${Math.round(botB)},${botA})`);
        }
        c.fillStyle = g;
      } else if (litK >= 0.999) {
        const g = c.createLinearGradient(0, y, 0, K.bottom);
        if (day) {
          g.addColorStop(0, `rgba(31,51,72,${(0.86 * a).toFixed(4)})`);
          g.addColorStop(1, `rgba(31,51,72,${(0.52 * a).toFixed(4)})`);
        } else {
          g.addColorStop(0, `rgba(${K.gradTop.join(',')},${K.gradTopA * a})`);
          g.addColorStop(1, `rgba(${K.gradBot.join(',')},${K.gradBotA * a})`);
        }
        c.fillStyle = g;
      } else {
        c.fillStyle = day ? `rgba(91,111,133,${(0.42 * a).toFixed(4)})` : `rgba(255,244,226,${K.dim * a})`;
      }
      capsule(c, x, y, K.w, h, K.r[i]);
      c.fill();
      c.restore();
    }
  }

  function drawMusicWing(c, a, t, music, coverFactor, hlMusic) {
    if (!(a > 0.003)) return;
    const hlM = hlMusic || 0;
    const mu = music || {};
    const M = C.MUSIC || { l: 3120, r: 3868, cover: 148 };
    const rows = (M.rows) || { a: 116, b: 148, track: 182, c: 210 };
    const cmode = coverModeOf(mu);
    const showCover = cmode !== 'none';
    c.save();
    /* 封面 148×148 @ 3720,60；coverMode: image | abstract | none
     * none：不出封面也不出电平柱，其余锚点不动；出歌词时整卡 α×0.72、不加外发光、不缩放 */
    if (showCover) {
      const img = cmode === 'image' && mu.coverImage && mu.coverImage.width && mu.coverImage.height ? mu.coverImage : null;
      const cover = img || buildCover();
      c.save();
      c.globalAlpha = clamp01(a * (coverFactor != null ? coverFactor : 1));
      c.shadowBlur = 0;
      c.shadowColor = 'transparent';
      c.beginPath(); c.roundRect(3720, 60, M.cover || 148, M.cover || 148, 8); c.clip();
      c.drawImage(cover, 3720, 60, M.cover || 148, M.cover || 148);
      c.restore();
    }
    if (mu.title) INFO.sprites.drawHL(c, 'title', M.l + INFO.sprites.get('title').visW / 2, rows.a, a, hlM);
    if (mu.artist) INFO.sprites.drawHL(c, 'artist', M.l + INFO.sprites.get('artist').visW / 2, rows.b, a, hlM);
    /* 进度按当前曲目 progress 取（缺省才回退 0.42）；已播段末端加 3px 圆头播放头，轨道坐标一律不动 */
    const progRaw = (typeof mu.progress === 'number' && Number.isFinite(mu.progress))
      ? mu.progress
      : ((typeof mu.elapsed === 'number' && typeof mu.duration === 'number' && mu.duration > 0) ? mu.elapsed / mu.duration : 0.42);
    const prog = clamp01(progRaw);
    const played = Math.round(560 * prog);
    if (INFO.skin === 'day') {
      c.fillStyle = `rgba(31,51,72,${0.72 * a})`;
      c.fillRect(M.l, rows.track, played, 1);
      c.fillStyle = `rgba(91,111,133,${0.34 * a})`;
      c.fillRect(M.l + played, rows.track, 560 - played, 1);
      c.fillStyle = `rgba(31,51,72,${a})`;
    } else {
      c.fillStyle = `rgba(255,255,255,${0.76 * a})`;
      c.fillRect(M.l, rows.track, played, 1);
      c.fillStyle = `rgba(255,255,255,${0.14 * a})`;
      c.fillRect(M.l + played, rows.track, 560 - played, 1);
      c.fillStyle = `rgba(255,255,255,${a})`;
    }
    c.beginPath();
    c.arc(M.l + played + 0.5, rows.track + 0.5, 1.5, 0, Math.PI * 2);
    c.fill();
    INFO.sprites.drawHL(c, 'timecode', M.l + INFO.sprites.get('timecode').visW / 2, rows.c, a, hlM);
    /* 电平柱 11 根 × 8×22，间距 9.5（只在非 none 档出） */
    if (showCover) drawLevelBars(c, a, t, mu);
    c.restore();
  }

  function drawWeatherIcon(c, x, y, s, a) {
    c.save();
    c.globalAlpha = clamp01(a);
    c.strokeStyle = INFO.skin === 'day' ? (D.inkSecondary || '#1E1C18') : 'rgba(255,255,255,0.92)';
    c.lineWidth = 2;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(x + s * 0.34, y + s * 0.42, s * 0.18, Math.PI * 1.05, Math.PI * 1.9);
    c.arc(x + s * 0.56, y + s * 0.36, s * 0.24, Math.PI * 1.15, Math.PI * 2.0);
    c.arc(x + s * 0.76, y + s * 0.46, s * 0.16, Math.PI * 1.25, Math.PI * 2.1);
    c.stroke();
    c.beginPath(); c.moveTo(x + s * 0.2, y + s * 0.62); c.lineTo(x + s * 0.84, y + s * 0.62); c.stroke();
    for (let i = 0; i < 3; i++) {
      c.beginPath(); c.moveTo(x + s * (0.32 + i * 0.2), y + s * 0.72); c.lineTo(x + s * (0.26 + i * 0.2), y + s * 0.92); c.stroke();
    }
    c.restore();
  }

  function drawCabinWing(c, a, t, cabin, hlWeather, wing) {
    if (!(a > 0.003)) return;
    const hlW = hlWeather || 0;
    const K = C.CABIN || { rows: { a: 116, b: 148, track: 182, c: 210 } };
    const rows = K.rows;
    c.save();
    const icon = K.icon || { x: 3120, y: 86, s: 36 };
    drawWeatherIcon(c, icon.x, icon.y, icon.s, a);
    INFO.sprites.drawHL(c, 'weather', 3168 + INFO.sprites.get('weather').visW / 2, rows.a, a, hlW);
    /* 天气副行与主行同字号层级（20 三级），不再各自压 α */
    INFO.sprites.drawRightHL(c, 'outdoor', 3680, rows.a, a, hlW);
    INFO.sprites.drawHL(c, 'range', 3120 + INFO.sprites.get('range').visW / 2, rows.b, a, hlW);
    INFO.sprites.drawRightHL(c, 'aqi', 3680, rows.b, a, hlW);
    /* AQI：比例段与轨底不叠画，y182 不动 */
    const ratio = Math.round(560 * Math.min(1, 42 / 300));
    if (INFO.skin === 'day') {
      c.fillStyle = `rgba(31,51,72,${0.72 * a})`; c.fillRect(3120, rows.track, ratio, 1);
      c.fillStyle = `rgba(91,111,133,${0.34 * a})`; c.fillRect(3120 + ratio, rows.track, 560 - ratio, 1);
    } else {
      c.fillStyle = `rgba(255,255,255,${0.76 * a})`; c.fillRect(3120, rows.track, ratio, 1);
      c.fillStyle = `rgba(255,255,255,${0.12 * a})`; c.fillRect(3120 + ratio, rows.track, 560 - ratio, 1);
    }
    /* 空调卡 3720–3868 */
    INFO.sprites.drawHL(c, 'acTemp', 3720 + INFO.sprites.get('acTemp').visW / 2, rows.a, a, hlW);
    INFO.sprites.drawHL(c, 'acFan', 3720 + INFO.sprites.get('acFan').visW / 2, rows.b, a, hlW);
    drawFanBars(c, a, t, cabin, wing);
    c.restore();
  }

  /* ---------- 迁移几何（有位移的只有卡框 / 车道 / 灯环） ---------- */
  function bezierEase(u) {
    u = clamp01(u);
    /* cubic-bezier(.40,0,.20,1) 的数值近似（只用于位移插值） */
    const y = t => 3 * (1 - t) * t * t + t * t * t;
    const x = t => 3 * 0.4 * Math.pow(1 - t, 2) * t + 3 * 0.2 * (1 - t) * t * t + t * t * t;
    let lo = 0, hi = 1, tt = u;
    for (let i = 0; i < 18; i++) { const xx = x(tt); if (xx < u) lo = tt; else hi = tt; tt = (lo + hi) / 2; }
    return y(tt);
  }

  function modeMicroForm(f) { return f === 'T2' || f === 'IMM' || f === 'T3' || f === 'R'; }
  /* 锚点语义：x = 右对齐接缝（seamX=1042），y = 基线；大标 zh/en 逐行右对齐，微标单行右对齐。
   * T2/T3/R 维持微标 y=71（接缝中段 y111–151 有导航距离，避免叠墨）；环心 RING_CX=781 独立不随动。 */
  function modeAnchor(form) {
    return { x: MODE_TAG.seamX, y: modeMicroForm(form) ? MODE_TAG.yMicro : MODE_TAG.yBig };
  }
  /* 模式标字形过渡：non-micro（modeZh+modeEn 36/16）⇄ micro（modeMicro 20）双字形同锚交叉淡变。
   * 时长取「单层 Δα≤0.12」可行值（alpha 变化 + 交叉斜率叠加后仍≤0.12）；位置仍走既有迁移。 */
  function modeGlyphMix(srcForm, dstForm, pair, ms) {
    const sm = modeMicroForm(srcForm), dm = modeMicroForm(dstForm);
    if (sm === dm) return dm ? 1 : 0;
    let start = 0, dur = 240;
    if (pair === 'T1>T2') { start = 0; dur = 240; }
    else if (pair === 'T2>T1') { start = 120; dur = 240; }
    else if (pair === 'T0>T2') { start = 300; dur = 240; }
    else if (pair === 'T2>T0') { start = 120; dur = 240; }
    else if (pair === 'T0>R') { start = 0; dur = 300; }
    else if (pair === 'R>T0') { start = 120; dur = 240; }
    const u = clamp01((ms - start) / dur);
    return sm ? 1 - u : u;
  }

  function layoutFor(pair, ms, form) {
    let cardX = (form === 'T2' || form === 'IMM' || form === 'T3' || form === 'R') ? 404 : 1696;
    let laneX = (form === 'T2' || form === 'IMM' || form === 'T3' || form === 'R') ? 1190 : 1250;
    /* A++ v3 定稿：T1/T2/R（含 IMM/T3）红绿灯统一在「可见 SR 右上角」环心 (781,72)、r20；切换位移 0 */
    let ringCx = RING_CX;
    const E = bezierEase;
    if (pair === 'T0>T1') {
      cardX = lerp(1936, 1696, E((ms - 120) / 380));
      laneX = lerp(1490, 1250, E((ms - 160) / 380));
    } else if (pair === 'T1>T0') {
      cardX = lerp(1696, 1936, E(ms / 300));
      laneX = lerp(1250, 1490, E(ms / 300));
    } else if (pair === 'T0>T2') {
      cardX = lerp(644, 404, E((ms - 280) / 380));
      laneX = lerp(1250, 1190, E((ms - 280) / 380));
    } else if (pair === 'T2>T0') {
      cardX = lerp(404, 644, E((ms - 80) / 280));
      laneX = lerp(1190, 1250, E((ms - 80) / 280));
    } else if (pair === 'T1>T2') {
      cardX = lerp(1696, 404, E(ms / 1500));
      laneX = lerp(1250, 1190, E(ms / 380));
    } else if (pair === 'T2>T1') {
      cardX = lerp(404, 1696, E(ms / 1500));
      laneX = lerp(1190, 1250, E(ms / 380));
    } else if (pair === 'R>T0') {
      /* R 出到 T0：导航组 0.28→0 退场，待在 R 原位不瞬移（目标 T0 无导航组，不可见） */
      cardX = 404; laneX = 1190; ringCx = RING_CX;
    } else if (pair === 'T2>IMM' || pair === 'IMM>T2') {
      /* 沉浸式与 T2 同槽位：只切显示内容/氛围层，左簇与卡框零位移 */
      cardX = 404; laneX = 1190; ringCx = RING_CX;
    }
    /* 模式标锚点：接缝右对齐 x=1042 恒定；大标 y=172 ⇄ 微标 y=71 按 180ms 线性位移，源/目标 seam 与静态帧一致 */
    const srcForm = pair ? pair.split('>')[0] : form;
    const dstForm = pair ? pair.split('>')[1] : form;
    const A0 = modeAnchor(srcForm), A1 = modeAnchor(dstForm);
    let mu = 1;
    if (pair && (A0.x !== A1.x || A0.y !== A1.y)) {
      let start = 0, dur = 180;
      if (pair === 'T2>T1') start = 120;
      else if (pair === 'T0>T2') start = 300;
      else if (pair === 'T2>T0') start = 120;
      else if (pair === 'R>T0') start = 120;
      else if (pair === 'T1>T2') start = 0;
      else if (pair === 'T0>R') start = 0;
      mu = clamp01((ms - start) / dur);
    }
    const modeX = lerp(A0.x, A1.x, mu), modeY = lerp(A0.y, A1.y, mu);
    const modeMix = modeGlyphMix(srcForm, dstForm, pair, ms);
    return { cardX, laneX, ringCx, modeX, modeY, modeMix };
  }

  /* 形态名 → 迁移表键（T1 两个变体共用一套 T1 迁移） */
  function mkey(f) { return (f === 'T1-nav' || f === 'T1-cruise') ? 'T1' : f; }

  /* T1↔T2 导航距离两档（88 ↔ 60）在既有 1500ms 迁移内右对齐交叉淡变 */
  function navCompactMix(pair, ms, targetForm) {
    if (pair === 'T1>T2') return clamp01(ms / 1500);
    if (pair === 'T2>T1') return 1 - clamp01(ms / 1500);
    if (pair && pair.indexOf('T2') >= 0) return 1;
    return (targetForm === 'T2' || targetForm === 'T3' || targetForm === 'R') ? 1 : 0;
  }

  /* ---------- 物后轻压（v14 修订：底板压到 0.90±0.03，不做暗角） ---------- */
  let maskCv = null;
  function occlusionBoxes(pos, A, microMode, targetForm, frame, pair, ms) {
    const S = INFO.sprites;
    const b = [];
    const add = (x0, y0, x1, y1) => { if (x1 > x0 && y1 > y0) b.push([x0, y0, x1, y1]); };
    const txt = (key, cx, baseY) => { const r = S.inkBox(key, cx, baseY); if (r) add(r[0], r[1], r[2], r[3]); };
    const txtRight = (key, rightX, baseY) => { const r = S.inkBoxRight(key, rightX, baseY); if (r) add(r[0], r[1], r[2], r[3]); };
    const cxOf = key => S.get(key).visW / 2;

    if (A('timeBig') > 0.01) txt('timeBig', 2016, 152);
    /* v15：T1/T3/R 时间小号已删除，404/74 不占位；T0 的 AVATR 06 保留 */
    if (A('avatr') > 0.01) txt('avatr', 404 + cxOf('avatr'), 74);
    if (A('greeting') > 0.01) txt('greeting', 2016, 220);
    if (A('modeTag') > 0.01) {
      const mk = modeKey('modeMicro', frame), zk = modeKey('modeZh', frame), ek = modeKey('modeEn', frame);
      const mTag = modeAnchor(targetForm);
      const mRight = pos.modeX != null ? pos.modeX : mTag.x;
      const mBase = pos.modeY != null ? pos.modeY : mTag.y;
      const mMicro = pos.modeMix != null ? clamp01(pos.modeMix) : (microMode ? 1 : 0);
      if (mMicro < 0.999) { txtRight(zk, mRight, mBase); txtRight(ek, mRight, mBase + MODE_TAG.enDy); }
      if (mMicro > 0.001) txtRight(mk, mRight, mBase);
    }
    if (A('navCard') > 0.01) {
      /* 卡内字段按实测墨迹收框；巡航无转弯箭头，箭头框也不参与物后轻压 */
      const nd = frame.data.nav || {};
      const distM = Math.max(0, Math.round(Number(nd.distanceM || 0)));
      const mix = navCompactMix(pair, ms || 0, targetForm);
      for (const [key, unitKey, w] of [['dist:' + distM, 'unit', 1 - mix], ['distT2:' + distM, 'unitT2', mix]]) {
        if (!(w > 0.001)) continue;
        const dsp = S.get(key), unit = S.get(unitKey);
        const total = (dsp ? dsp.visW : 0) + 8 + (unit ? unit.visW : 0);
        const left = pos.cardX + 616 - total;
        if (dsp) txt(key, left + dsp.visW / 2, 152);
        if (unit) txt(unitKey, left + (dsp ? dsp.visW : 0) + 8 + unit.visW / 2, 152);
      }
      if (frame.data.showTurn !== false) add(pos.cardX + 16, 85, pos.cardX + 105, 159);
    }
    if (A('map') > 0.01) add(pos.cardX - 441, 80, pos.cardX - 47, 202);
    if (A('lane') > 0.01) add(pos.laneX, 122, pos.laneX + 404, 220);
    if (A('ring') > 0.01) add(pos.ringCx - 24, 46, pos.ringCx + 24, 122);
    if (A('lyrics') > 0.01) txt((targetForm === 'IMM') ? 'imm' : 'lyric', 2016, 152);
    if (A('nextLyric') > 0.01) txt('nextLyric', 2016, 220);
    if (A('voice') > 0.01) txt('voice', 2016, 74);
    if (A('R') > 0.01) txt('R', 2016, 152);
    if (A('hint') > 0.01) txt('hint', 2016, 96);
    if (A('max') > 0.01) {
      txt('max', 2548 + cxOf('max'), 128);
      add(2524, 166, 2536, 178);
    }
    const M = C.MUSIC || { l: 3120, r: 3868, cover: 148 };
    const rows = M.rows || { a: 116, b: 148, track: 182, c: 210 };
    if (A('musicWing') > 0.01) {
      const showCover = coverModeOf(frame.data.music || {}) !== 'none';
      if (showCover) {
        add(3720, 60, 3720 + (M.cover || 148), 60 + (M.cover || 148));
        add(3497, 190, 3600, 232);
      }
      txt('title', M.l + cxOf('title'), rows.a);
      txt('artist', M.l + cxOf('artist'), rows.b);
      add(M.l, rows.track - 1, M.l + 560, rows.track + 2);
      txt('timecode', M.l + cxOf('timecode'), rows.c);
    }
    if (A('cabinWing') > 0.01) {
      const K = C.CABIN || {};
      const icon = K.icon || { x: 3120, y: 86, s: 36 };
      const crows = (K.rows) || rows;
      add(icon.x, icon.y, icon.x + icon.s, icon.y + icon.s);
      txt('weather', 3168 + cxOf('weather'), crows.a);
      txt('outdoor', 3680 - cxOf('outdoor'), crows.a);
      txt('range', 3120 + cxOf('range'), crows.b);
      txt('aqi', 3680 - cxOf('aqi'), crows.b);
      add(3120, crows.track - 1, 3680, crows.track + 2);
      txt('acTemp', 3720 + cxOf('acTemp'), crows.a);
      txt('acFan', 3720 + cxOf('acFan'), crows.b);
      add(3720, 168, 3868, 208);
    }
    return b;
  }
  function drawOcclusion(c, boxes) {
    if (!boxes.length) return;
    if (!maskCv) { maskCv = document.createElement('canvas'); maskCv.width = W; maskCv.height = H; }
    const mk = maskCv.getContext('2d');
    mk.setTransform(1, 0, 0, 1, 0, 0);
    mk.clearRect(0, 0, W, H);
    mk.fillStyle = '#000';
    for (const [x0, y0, x1, y1] of boxes) mk.fillRect(x0 - 4, y0 - 4, x1 - x0 + 8, y1 - y0 + 8);
    c.save();
    if ('filter' in c) c.filter = 'blur(6px)';
    c.globalAlpha = 0.082;
    c.drawImage(maskCv, 0, 0);
    c.restore();
  }

  /* ---------- 车道集合切换（线性交叉淡化，位移 0） ----------
   * 只在调用方给 opts.clockMs 时推进；自测 / 量测路径不带 clockMs → 恒取终态（mix=1），保证 36 项自测与量测可复现。
   * 淡化途中又来新集合：排队（深度 1，后者覆盖前者），等当前淡化走完再切，不产生硬切。 */
  const laneSwap = { key: null, cur: null, prev: null, pending: null, t0: 0, active: false, mix: 1, progress: 1 };
  function lanesKeyOf(lanes) {
    if (!lanes || !lanes.length) return 'none';
    return lanes.map(l => ((l && l.dir) || 'straight') + (l && l.recommended ? '*' : '')).join('|');
  }
  function resetLaneSwap(cur) {
    laneSwap.key = lanesKeyOf(cur); laneSwap.cur = cur; laneSwap.prev = null; laneSwap.pending = null;
    laneSwap.active = false; laneSwap.mix = 1; laneSwap.progress = 1; laneSwap.t0 = 0;
  }
  function resolveLanes(cur, clockMs) {
    const ls = C.MOTION && C.MOTION.LANE_SWAP;
    const dur = (typeof ls === 'object' && ls && ls.duration) ? ls.duration : (typeof ls === 'number' ? ls : 420);
    const ease = (typeof ls === 'object' && ls && ls.easing) ? ls.easing : 'sine';
    if (clockMs == null) { resetLaneSwap(cur); return { lanes: laneSwap.cur, lanesPrev: null, mix: 1, progress: 1 }; }
    if (laneSwap.key == null || !laneSwap.cur) resetLaneSwap(cur);
    const key = lanesKeyOf(cur);
    if (key !== laneSwap.key) {
      if (laneSwap.active) laneSwap.pending = cur;
      else { laneSwap.prev = laneSwap.cur; laneSwap.cur = cur; laneSwap.key = key; laneSwap.t0 = clockMs; laneSwap.active = true; laneSwap.mix = 0; laneSwap.progress = 0; }
    } else laneSwap.pending = null;
    if (laneSwap.active) {
      const p = clamp01((clockMs - laneSwap.t0) / dur);
      laneSwap.progress = p;                   // 原始线性进度：透明度交叠用（保证单层 Δα≤0.12）
      laneSwap.mix = ease === 'linear' ? p : 0.5 - 0.5 * Math.cos(Math.PI * p);  // 几何位移缓动：sine ease-in-out
      if (p >= 1) {
        laneSwap.prev = null; laneSwap.active = false; laneSwap.mix = 1; laneSwap.progress = 1;
        if (laneSwap.pending) {
          const nx = laneSwap.pending; laneSwap.pending = null;
          laneSwap.prev = laneSwap.cur; laneSwap.cur = nx; laneSwap.key = lanesKeyOf(nx);
          laneSwap.t0 = clockMs; laneSwap.active = true; laneSwap.mix = 0; laneSwap.progress = 0;
        }
      }
    }
    return { lanes: laneSwap.cur, lanesPrev: laneSwap.active ? laneSwap.prev : null, mix: laneSwap.active ? laneSwap.mix : 1, progress: laneSwap.active ? laneSwap.progress : 1 };
  }

  /* ---------- 影片模式标专用：4 枚档位三角 + 切换瞬时椭圆色晕（预览无 opts.filmMode，不走这里） ---------- */
  function filmModeInkBox(fm, mx, my, mix) {
    const S = INFO.sprites;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const add = r => { if (r) { x0 = Math.min(x0, r[0]); y0 = Math.min(y0, r[1]); x1 = Math.max(x1, r[2]); y1 = Math.max(y1, r[3]); } };
    if (mix < 0.999) {
      /* mx = 右对齐接缝；zh/en 逐行右对齐 */
      add(S.inkBoxRight('fmodeZh:' + fm.b, mx, my));
      add(S.inkBoxRight('fmodeEn:' + fm.b, mx, my + MODE_TAG.enDy));
      const spEn = S.get('fmodeEn:' + fm.b);
      const enCx = mx - (spEn ? spEn.visW / 2 : 0);
      const pipCx = Math.min(MODE_TAG.seamX - 35, enCx);
      add([pipCx - 35, my - 45, pipCx + 35, my - 33]);     // 4 枚三角行（间距 19、半宽 6.5、高 12）
    }
    if (mix > 0.001) add(S.inkBoxRight('fmodeMicro:' + fm.b, mx, my));
    return x1 > x0 && y1 > y0 ? [x0, y0, x1, y1] : null;
  }
  function drawFilmModeHalo(c, fm, mx, my, mix, modeA) {
    const a = fm.halo * clamp01(modeA);
    if (a <= 0.002) return;
    const b = filmModeInkBox(fm, mx, my, mix);
    if (!b) return;
    const pad = 24;                                         // 墨框外扩 ≤24px
    const x0 = Math.max(0, b[0] - pad), y0 = Math.max(48, b[1] - pad), x1 = Math.min(W, b[2] + pad), y1 = Math.min(236, b[3] + pad);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = Math.max(1, (x1 - x0) / 2), ry = Math.max(1, (y1 - y0) / 2), col = fm.col;
    c.save();
    c.translate(cx, cy);
    c.scale(rx, ry);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(${col[0]},${col[1]},${col[2]},${a.toFixed(4)})`);
    g.addColorStop(0.55, `rgba(${col[0]},${col[1]},${col[2]},${(a * 0.45).toFixed(4)})`);
    g.addColorStop(1, `rgba(${col[0]},${col[1]},${col[2]},0)`);
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, 1, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  function drawFilmPips(c, cx, baseY, fm, bodyK) {
    if (bodyK <= 0.0005) return;
    const P = 4, gap = 19, hw = 6.5, hgt = 12;
    /* 内容带硬约束：pips 最高点不得越过 y=48（过渡期也不画顶带内的 pips） */
    if (baseY - hgt < 48) return;
    const row = (pips, alphas, mark) => {
      for (let i = 0; i < P; i++) {
        const a = alphas[i] * bodyK;
        if (a <= 0.0008) continue;
        const x = cx + (i - (P - 1) / 2) * gap, lit = i < pips;
        c.save();
        if (lit) {
          c.fillStyle = `rgba(${mark[0]},${mark[1]},${mark[2]},${a.toFixed(4)})`;
          /* 模式标恢复语义柔光：点亮三角 shadowBlur 8（v6.1 / v16 §2.6② 原值） */
          c.shadowColor = `rgba(${mark[0]},${mark[1]},${mark[2]},${(0.9 * a).toFixed(4)})`;
          c.shadowBlur = 8;
        } else {
          c.fillStyle = `rgba(255,255,255,${(0.22 * a).toFixed(4)})`;
          c.shadowBlur = 0;
        }
        c.beginPath();
        c.moveTo(x - hw, baseY); c.lineTo(x + hw, baseY); c.lineTo(x, baseY - hgt);
        c.closePath();
        c.fill();
        c.restore();
      }
    };
    if (fm.sw) { row(fm.pipsA, fm.pipOld, fm.markA); row(fm.pipsB, fm.pipNew, fm.markB); }
    else row(fm.pipsB, fm.pipNew, fm.markB);
  }

  /* ---------- 信息层主体绘制（预览与影片共用同一套 INFO 绘制路径） ---------- */
  function drawInfoContent(c, o) {
    const frame = o.frame, pos = o.pos, A0 = o.A, targetForm = o.targetForm, microMode = o.microMode, t = o.t, opts = o.opts || {};
    const HL = opts.highlights || {};
    /* 三处错峰呼吸：歌词 / 灯环 / 时间各自 ±3%，相位分别错开 0 / 1.7 / 3.3s（周期 5s），其余元素静止 */
    const brLyric = 1 + 0.03 * Math.sin(2 * Math.PI * t / 5.0);
    const brRing = 1 + 0.03 * Math.sin(2 * Math.PI * (t - 1.7) / 5.0);
    const brTime = 1 + 0.03 * Math.sin(2 * Math.PI * (t - 3.3) / 5.0);
    /* z3 右翼（座舱 / 音乐互斥） */
    const rt = INFO.runtime;
    const rclock = opts.runtimeClockMs != null ? opts.runtimeClockMs : Math.round(t * 1000);
    if (rt) rt.observe(frame, rclock);
    /* 8.1 短句告示牌：其余层按 dimK 压到 0.28（不减坐标、不撤场）；告示牌自身在最后绘制 */
    const alert = rt ? rt.alertState(rclock) : null;
    /* 2 驻车/等灯静息：副体压到 0.28 保留（主角时间/AVATR/问候不动）；5 上电唤醒：右翼→模式标→时间依次点亮 */
    const restSt = rt ? rt.restState(rclock) : null;
    const wakeSt = rt ? rt.wakeState(rclock) : null;
    const wing = rt ? rt.cabinWing(frame, rclock) : null;
    const SECONDARY = { lane: 1, navCard: 1, map: 1, ring: 1, modeTag: 1, musicWing: 1, cabinWing: 1, lyrics: 1, nextLyric: 1, voice: 1, R: 1, hint: 1, max: 1 };
    /* 压暗优先级：告示牌 > 余风 > 静息 > 唤醒；用绝对上限 Math.min 夹紧，绝不连乘（R/静息保持 0.28，不叠成 0.078） */
    const A = name => {
      if (opts.hideLane && name === 'lane') return 0;
      const v = A0(name);
      let cap = 1;
      if (alert) cap = alert.dimK;
      else if (name === 'cabinWing' && wing && wing.active) cap = wing.clusterAlpha;
      else if (restSt && SECONDARY[name]) cap = restSt.dimK;
      else if (wakeSt) {
        if (name === 'cabinWing' || name === 'musicWing') cap = wakeSt.alpha.wing;
        else if (name === 'modeTag') cap = wakeSt.alpha.mode;
        else if (name === 'timeBig') cap = wakeSt.alpha.time;
      }
      return Math.min(v, cap);
    };
    const laneT = rt && rt.laneTime ? rt.laneTime(t, rclock) : t;
    const laneA = A('lane'), mapA = A('map'), ringA = A('ring'), modeA = A('modeTag');
    const cabinA = A('cabinWing'), musicA = A('musicWing');
    if (cabinA > 0.004) drawCabinWing(c, cabinA, t, frame.data.cabin || {}, HL.weather || 0, wing);
    if (musicA > 0.004) {
      /* 仅 T2 出现歌词时封面整体 ×0.72；T2 纯音乐（lyrics off）回 1.0；T3/R 由 musicWing 自身 0.28 副体倍率控制 */
      const t2Lyric = frame.state === 'T2' && !!(frame.visibility && frame.visibility.lyrics);
      const coverMul = t2Lyric ? ((C.COVER && C.COVER.lyricAlphaMul) || 0.72) : 1.0;
      drawMusicWing(c, musicA, t, frame.data.music || {}, coverMul, HL.music || 0);
    }

    /* z4 主信息 */
    const timeBigA = A('timeBig') * brTime;
    if (timeBigA > 0.004) INFO.sprites.draw(c, 'timeBig', 2016, 152, timeBigA);
    /* v15：不再绘制 timeSmall（不是 α=0 占位，而是 draw call 已删除） */
    const avatrA = A('avatr');
    if (avatrA > 0.004) INFO.sprites.draw(c, 'avatr', 404 + INFO.sprites.get('avatr').visW / 2, 74, avatrA);
    const greetA = A('greeting');
    if (greetA > 0.004) INFO.sprites.draw(c, 'greeting', 2016, 220, greetA);
    const lyricA = A('lyrics') * brLyric;
    if (lyricA > 0.004) {
      const key = (targetForm === 'IMM') ? 'imm' : 'lyric';
      if (INFO.lyricSweep && (targetForm === 'T2' || targetForm === 'IMM')) {
        const prog = INFO.lyricSweep.progressFor({ t, targetForm, frame, opts }, key);
        INFO.lyricSweep.draw(c, key, 2016, 152, lyricA, prog);
      } else {
        INFO.sprites.draw(c, key, 2016, 152, lyricA);
      }
    }
    const nextA = A('nextLyric');
    if (nextA > 0.004) {
      INFO.sprites.draw(c, 'nextLyric', 2016, 220, nextA);
    }
    const voiceA = A('voice');
    if (voiceA > 0.004) {
      const sp = INFO.sprites.get('voice');
      INFO.sprites.draw(c, 'voice', 2016, 74, voiceA);
      for (let i = 0; i < 4; i++) {
        const hgt = 6 + 14 * (0.5 + 0.5 * Math.sin(t * 6 + i));
        c.fillStyle = INFO.skin === 'day' ? `rgba(31,51,72,${0.76 * voiceA})` : `rgba(255,255,255,${0.76 * voiceA})`;
        c.fillRect(2016 - sp.visW / 2 - 36 + i * 8, 74 - 4 - hgt, 3, hgt);
      }
    }

    /* z5 骑线物：卡内四件 / 微地图 / 车道 / 灯环 / 模式标
     * 舞台让位窗硬约束（x1616–2416）：歌词 α>0 时导航路径/数字不得进入舞台，
     * 以硬裁剪兜底（正常迁移里歌词/导航已在舞台外错开）。 */
    const cardA = A('navCard');
    const stageGuard = lyricA > 0.004;
    const drawNavGroup = () => {
      if (cardA > 0.004) {
        const cm = navCompactMix(o.pair, o.ms || 0, targetForm);
        INFO.nav.drawNavCard(c, { alpha: cardA, cardX: pos.cardX, compactMix: cm, data: frame.data.nav || {}, hlDist: HL.dist || 0, hlTurn: HL.light || 0, arrowX: pos.arrowX, showTurn: frame.data.showTurn !== false, navFx: opts.navFx || null });
      }
      if (mapA > 0.004) INFO.nav.drawMiniMap(c, { x: pos.mapX != null ? pos.mapX : pos.cardX - 447, y: 74 }, mapA);
    };
    if (stageGuard) {
      c.save();
      c.beginPath();
      c.rect(0, 0, (C.ZONE && C.ZONE.stage && C.ZONE.stage[0]) || 1616, H);
      c.clip();
      drawNavGroup();
      c.restore();
    } else drawNavGroup();
    if (laneA > 0.004) {
      const curLanes = (frame.data.lanes && frame.data.lanes.length) ? frame.data.lanes : LANES5;
      const sw = opts.laneState ? opts.laneState : resolveLanes(curLanes, opts.clockMs);
      INFO.lane.drawLane(c, { x0: pos.laneX, alpha: laneA, alphaMul: laneA, glowMul: frame.glow.visible ? frame.glow.alphaMul : 0, lanes: sw.lanes, lanesPrev: sw.lanesPrev, mix: sw.mix, progress: sw.progress, t: laneT, reducedMotion: (typeof REDUCED_MOTION === 'function' && REDUCED_MOTION()) || !!(opts && opts.reducedMotion) });
    } else if (!opts.laneState && laneSwap.key != null) {
      /* 车道层不可见：复位，重新出现时不从旧集合淡入 */
      laneSwap.key = null; laneSwap.cur = null; laneSwap.prev = null; laneSwap.pending = null;
      laneSwap.active = false; laneSwap.mix = 1; laneSwap.t0 = 0;
    }
    if (ringA > 0.004) {
      const light = frame.data.light;
      /* 演示序列（lightSeq）按层交叉淡变；常规单层走 frame.data.light，几何全部复用 ring.js */
      const ringLayers = (opts.lightSeq && opts.lightSeq.layers && opts.lightSeq.layers.length)
        ? opts.lightSeq.layers
        : [{
            colorKey: light ? light.color.key : 'green',
            colorCss: light ? light.color.css : 'rgb(96,226,190)',
            remainSec: light ? light.remainSec : null,
            totalSec: light ? light.totalSec : 20,
            showNumber: true,
            alpha: 1
          }];
      /* A++ v3：可见 SR 内容右缘 x=803；整组（含日间轻投影）裁到 x≤803 → 墨层右缘不越 802 */
      c.save();
      c.beginPath(); c.rect(0, 0, 803, H); c.clip();
      for (const ly of ringLayers) {
        if (!(ly.alpha > 0.003)) continue;
        INFO.ring.draw(c, {
          cx: pos.ringCx, cy: 72, r: 20, profile: 'd32',
          remainSec: ly.remainSec, totalSec: ly.totalSec,
          colorCss: ly.colorCss, colorKey: ly.colorKey,
          showNumber: ly.showNumber !== false,
          glowMul: frame.glow.visible ? frame.glow.alphaMul : 0,
          boostNum: HL.light || 0, boostLabel: HL.light || 0
        }, ringA * brRing * ly.alpha);
      }
      c.restore();
    }
    if (modeA > 0.004) {
      const micro = microMode != null ? microMode : (targetForm === 'T2' || targetForm === 'IMM' || targetForm === 'T3' || targetForm === 'R');
      const mAnchor = modeAnchor(targetForm);
      const mx = pos.modeX != null ? pos.modeX : mAnchor.x;
      const my = pos.modeY != null ? pos.modeY : mAnchor.y;
      const mix = pos.modeMix != null ? clamp01(pos.modeMix) : (micro ? 1 : 0);
      const fm = opts.filmMode;
      if (fm) {
        /* 影片驾驶模式标：恢复 36/16 大形态 + 四档三角 + D-13 切换色晕（色晕仍在模式下单独发；文字 blur=0） */
        const body = modeA * (1 - mix), miK = modeA * mix;
        drawFilmModeHalo(c, fm, mx, my, mix, modeA);
        const enTopOk = (key, x, y) => {
          const sp = INFO.sprites.get(key);
          if (!sp || !sp.core) return y - 16 >= 48;
          return (y - (sp.baseY - sp.core.y0)) >= 48;
        };
        if (body > 0.0005) {
          const dxO = fm.sw ? -10 * clamp01(fm.age / 0.18) : 0, dxN = fm.sw ? 10 * (1 - clamp01((fm.age - 0.15) / 0.18)) : 0;
          if (fm.sw && fm.zhOut > 0.0005) INFO.sprites.drawRight(c, 'fmodeZh:' + fm.a, mx + dxO, my, body * fm.zhOut);
          if (fm.sw && fm.enOut > 0.0005 && enTopOk('fmodeEn:' + fm.a, mx + dxO, my + MODE_TAG.enDy)) INFO.sprites.drawRight(c, 'fmodeEn:' + fm.a, mx + dxO, my + MODE_TAG.enDy, body * fm.enOut);
          if (fm.zhIn > 0.0005) INFO.sprites.drawRight(c, 'fmodeZh:' + fm.b, mx + dxN, my, body * fm.zhIn);
          if (fm.enIn > 0.0005 && enTopOk('fmodeEn:' + fm.b, mx + dxN, my + MODE_TAG.enDy)) INFO.sprites.drawRight(c, 'fmodeEn:' + fm.b, mx + dxN, my + MODE_TAG.enDy, body * fm.enIn);
          const spEn = INFO.sprites.get('fmodeEn:' + fm.b);
          const enCx = mx - (spEn ? spEn.visW / 2 : 0);
          const pipCx = Math.min(MODE_TAG.seamX - 35, enCx);
          drawFilmPips(c, pipCx, my - 33, fm, body);
        }
        if (miK > 0.0005) {
          if (fm.sw) {
            if (fm.miOut > 0.0005) INFO.sprites.drawRight(c, 'fmodeMicro:' + fm.a, mx, my, miK * fm.miOut);
            if (fm.miIn > 0.0005) INFO.sprites.drawRight(c, 'fmodeMicro:' + fm.b, mx, my, miK * fm.miIn);
          } else INFO.sprites.drawRight(c, 'fmodeMicro:' + fm.b, mx, my, miK);
        }
      } else {
        /* 预览模式标：按 frame.data.mode 选文案/色值（接缝右对齐 x=1042；环心仍恒 RING_CX，模式标不参与环位） */
        const zk = modeKey('modeZh', frame), ek = modeKey('modeEn', frame), mk = modeKey('modeMicro', frame);
        if (mix < 0.999) {
          /* 大标→微标混合期间：大标上缘不得越过内容带上边界 y=48（抗锯齿 +2px 安全边） */
          const bz = INFO.sprites.inkBox(zk, 0, 0), be = INFO.sprites.inkBox(ek, 0, 0);
          const offZ = bz ? -bz[1] : 36, offE = be ? -be[1] : 12;
          const minBigY = Math.max(48 + offZ, 48 - MODE_TAG.enDy + offE) + 2;
          const myBig = Math.max(my, minBigY);
          INFO.sprites.drawRight(c, zk, mx, myBig, modeA * (1 - mix));
          INFO.sprites.drawRight(c, ek, mx, myBig + MODE_TAG.enDy, modeA * (1 - mix));
        }
        if (mix > 0.001) {
          INFO.sprites.drawRight(c, mk, mx, my, modeA * mix);
        }
      }
    }
    /* R 档 / 执行窗口 */
    const rA = A('R');
    if (rA > 0.004) INFO.sprites.draw(c, 'R', 2016, 152, rA);
    const hintA = A('hint');
    if (hintA > 0.004) INFO.sprites.draw(c, 'hint', 2016, 96, hintA);
    const maxA = A('max');
    if (maxA > 0.004) {
      /* 单枚 MAX @ 左 2548 / 基线 128；端帽 12×12 @ 2524,166 */
      INFO.sprites.draw(c, 'max', 2548 + INFO.sprites.get('max').visW / 2, 128, maxA);
      c.fillStyle = INFO.skin === 'day' ? `rgba(30,28,24,${maxA})` : `rgba(255,246,224,${maxA})`;
      c.fillRect(2524, 166, 12, 12);
    }
    /* 8.1 车况短句告示牌：借用 R 档位置（短词 66 / 基线 152，人话 25 / 基线 96），4s 后淡回 */
    if (alert && alert.env > 0.004) {
      const cond = alert.cond || {};
      if (cond.title) {
        const tk = 'alertTitle:' + cond.title;
        if (!INFO.sprites.cache[tk]) INFO.sprites.define(tk, cond.title, { size: 66, wght: 500, cjkWght: 500, track: 0.16, color: '#fff3e2' });
        INFO.sprites.draw(c, tk, 2016, 152, alert.env);
      }
      if (cond.detail) {
        const dk = 'alertDetail:' + cond.detail;
        if (!INFO.sprites.cache[dk]) INFO.sprites.define(dk, cond.detail, { size: 25, wght: 400, cjkWght: 400, track: 0.10, color: 'rgb(255,255,255)' });
        INFO.sprites.draw(c, dk, 2016, 96, alert.env);
      }
    }
  }

  /* 供影片页调用：按外部喂入的 INFO 形态 / 信号 / 转场 / envelope 画整套信息层（无底板、无发丝线） */
  function evalInfoFrame(ops) {
    ops = ops || {};
    const targetForm = ops.form || 'T0';
    const sig = ops.signal || signalFor(targetForm, ops.caseName || 'default');
    const frame = INFO.signal.normalize(sig, ops.now != null ? ops.now : (typeof performance !== 'undefined' ? performance.now() : 0));
    const pair = ops.from ? mkey(ops.from) + '>' + mkey(ops.to || targetForm) : null;
    const ms = ops.ms != null ? ops.ms : 0;
    const plan = ops.from ? INFO.motion.evaluate(ops.from, ops.to || targetForm, ms) : null;
    const gate = ops.gate != null ? clamp01(ops.gate) : 1;
    const A = name => {
      let v;
      if (ops.alpha && Object.prototype.hasOwnProperty.call(ops.alpha, name)) v = clamp01(ops.alpha[name]);
      else if (plan && Object.prototype.hasOwnProperty.call(plan.alpha, name)) v = clamp01(plan.alpha[name]);
      else v = clamp01(frame.alpha[name] || 0);
      return clamp01(v * gate);
    };
    const pos = ops.pos || layoutFor(pair, ms, targetForm);
    const microMode = ops.microMode != null ? ops.microMode : (targetForm === 'T2' || targetForm === 'IMM' || targetForm === 'T3' || targetForm === 'R');
    return { frame, pos, A, targetForm, microMode, pair, ms, plan, gate };
  }

  function renderInfoFrame(c, ops) {
    const s = evalInfoFrame(ops);
    if (s.frame.form === 'CHG') return s;
    drawInfoContent(c, { frame: s.frame, pos: s.pos, A: s.A, targetForm: s.targetForm, microMode: s.microMode, pair: s.pair, ms: s.ms, t: ops.t || 0, opts: Object.assign({}, ops, { hideLane: true }) });
    return s;
  }

  /* ---------- 场景渲染 ---------- */
  function applySkin(skin) {
    INFO.skin = skin === 'day' ? 'day' : 'night';
    if (INFO.sprites && INFO.sprites.setSkin) INFO.sprites.setSkin(INFO.skin);
  }
  function renderScene(t, opts) {
    opts = opts || {};
    applySkin(state.skin);
    const infoOn = opts.info !== false;
    const realCarOverlay = opts.realCarOverlay === true;
    const tr = state.transition;
    const targetForm = tr ? tr.to : state.form;
    /* opts.signal 允许外部注入任意 InfoSignalV1（采样/门禁用）；缺省仍走内置 signalFor */
    const sig = opts.signal || signalFor(targetForm, state.caseName);
    const rtClock0 = opts.runtimeClockMs != null ? opts.runtimeClockMs : (opts.clockMs != null ? opts.clockMs : Math.round(t * 1000));
    const frame = INFO.signal.normalize(sig, rtClock0);
    state.lastFrame = frame;
    state.logs = INFO.signal.logs.slice();
    const pair = tr ? mkey(tr.from) + '>' + mkey(tr.to) : null;
    const ms = tr ? tr.ms : 0;
    const planFrom = tr ? tr.from : null, planTo = tr ? tr.to : null;
    const plan = tr ? INFO.motion.evaluate(planFrom, planTo, ms) : null;
    /* seam 统一：源静态帧 α → 迁移帧 → 目标静态帧 α，同一元素首尾连续，不在 seam 跳变 */
    const srcFrame = tr ? INFO.signal.normalize(signalFor(tr.from, state.caseName), 0) : null;
    /* CHG 进出：真正消费 plan 的 baseLight / infoDim 主轨道。
     * 进 CHG：源态画面 0–300ms 淡出，z0 底板（含发丝线）1→0.35 600ms；
     * 出 CHG：z0 0.35→1 480ms，目标态信息层延后 200ms 再线性淡入（200–720ms，总 780ms）。 */
    const trFrom = tr ? mkey(tr.from) : null, trTo = tr ? mkey(tr.to) : null;
    const chgIn = !!(tr && trTo === 'CHG' && trFrom !== 'CHG');
    const chgOut = !!(tr && trFrom === 'CHG' && trTo !== 'CHG');
    const hasTr = name => !!(plan && plan.tracks && Object.prototype.hasOwnProperty.call(plan.tracks, name));
    const baseLight = hasTr('baseLight')
      ? clamp01(INFO.motion.sample(plan.tracks.baseLight, ms))
      : ((!tr && frame.form === 'CHG') ? 0.35 : 1);
    const infoDim = (chgIn || chgOut)
      ? (hasTr('infoDim') ? clamp01(INFO.motion.sample(plan.tracks.infoDim, ms)) : 1)
      : ((!tr && frame.form === 'CHG') ? 0 : 1);
    const drawFrame = chgIn ? srcFrame : frame;
    const drawForm = chgIn ? tr.from : targetForm;
    const drawPair = (chgIn || chgOut) ? null : pair;
    const drawMs = (chgIn || chgOut) ? 0 : ms;
    const A = (name) => {
      if (chgIn || chgOut) {
        const base = clamp01((chgIn ? srcFrame.alpha[name] : frame.alpha[name]) || 0);
        return clamp01(base * infoDim);
      }
      const va = srcFrame ? clamp01(srcFrame.alpha[name] || 0) : clamp01(frame.alpha[name] || 0);
      const vb = clamp01(frame.alpha[name] || 0);
      if (!tr) return vb;
      const trk = plan && plan.tracks[name];
      const dur = plan && plan.duration ? plan.duration : 660;
      let u;
      if (trk && Math.abs(trk.to - trk.from) > 1e-6) u = clamp01((INFO.motion.sample(trk, ms) - trk.from) / (trk.to - trk.from));
      else u = clamp01(ms / dur);
      return clamp01(va + (vb - va) * u);
    };
    const pos = (chgIn || chgOut) ? layoutFor(null, 0, drawForm) : layoutFor(pair, ms, targetForm);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const rt = INFO.runtime;
    /* info:false 仅画干净底板（采样/样片底板用），不推进运行态、不染灯，避免污染 state 信号的时间线 */
    if (infoOn && rt && rt.observe) rt.observe(frame, rtClock0);
    const bgT = rt && rt.backgroundTime ? rt.backgroundTime(t, rtClock0) : t;
    const speedNow = frame.data && typeof frame.data.speed === 'number' ? frame.data.speed : null;
    const fieldNow = rt && rt.speedField && speedNow != null ? rt.speedField(speedNow) : null;
    /* v15 静帧合成：opts.plate 给定外部底板（影片 t=13.000s 关闭信息层的干净底板，自带发丝线）时不画替身光场 */
    const plate = opts.plate || null;
    if (plate) ctx.drawImage(plate, 0, 0, W, H); else drawBackdrop(ctx, bgT, state.skin, fieldNow);
    /* 4.1 氛围灯低饱和雾色：只染 z0–z1 背景（发丝线 / 信息层之前），模式色优先、仅叠加 */
    if (infoOn && !plate && rt && rt.lampFog) {
      const lamp = rt.lampFog(rtClock0);
      if (lamp && lamp.alpha > 0.0005) {
        ctx.save();
        ctx.fillStyle = `rgba(${lamp.r},${lamp.g},${lamp.b},${lamp.alpha.toFixed(4)})`;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
    }
    /* 信息层发丝线：锁死常量；任何形态都绘制，与信息层开关无关（有/无信息层差集里自消）
     * 实车叠层预览：从 x≥1042 起 32px α 0→0.12 渐入，洞内不画 */
    if (realCarOverlay) drawHairlineOverlay(ctx); else drawHairline(ctx);
    /* z0 光场底（连同发丝线）亮度倍率：CHG 稳态 0.35；过渡按 baseLight 轨道线性，不再一帧跳变 */
    if (baseLight < 0.9999) {
      ctx.save();
      ctx.fillStyle = `rgba(0,0,0,${clamp01(1 - baseLight).toFixed(4)})`;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    const microMode = (drawForm === 'T2' || drawForm === 'IMM' || drawForm === 'T3' || drawForm === 'R');
    if (!infoOn) {
      if (opts.occlusion) drawOcclusion(ctx, occlusionBoxes(pos, A, microMode, drawForm, drawFrame, drawPair, drawMs));
      if (realCarOverlay) applyOverlayHole(ctx);
      return frame;
    }
    if (!tr && frame.form === 'CHG') {
      /* CHG 稳态净屏：z0 0.35 + 发丝线，z1–z6 ink 0 */
      if (realCarOverlay) applyOverlayHole(ctx);
      return frame;
    }
    const infoA = (name) => (name === 'lane' ? 0 : A(name));
    const boxes = occlusionBoxes(pos, infoA, microMode, drawForm, drawFrame, drawPair, drawMs);
    if (state.skin !== 'day') drawOcclusion(ctx, boxes);

    /* v15 沉浸式氛围层：z1 内子层，底板之后、96 号歌词之前；仅 immersive=on 且未被 R/CHG/L3 顶掉时存在。
     * 进出按 §4.9：进入 120ms 起线性升到 1（360ms，至 480ms）；退出 0–240ms 线性降到 0。 */
    const srcImm = !!(srcFrame && srcFrame.immersive), dstImm = !!frame.immersive;
    let ambFade = 0;
    if (!tr) ambFade = dstImm ? (opts.ambientFade != null ? opts.ambientFade : 1) : 0;
    else if (srcImm && dstImm) ambFade = 1;
    else if (!srcImm && dstImm) ambFade = INFO.ambient ? INFO.ambient.fadeInAt(ms) : 1;
    else if (srcImm && !dstImm) ambFade = INFO.ambient ? INFO.ambient.fadeOutAt(ms) : Math.max(0, 1 - ms / 240);
    if (ambFade > 0.0001 && !opts.noAmbient && state.ambient !== 'off' && INFO.ambient) {
      INFO.ambient.draw(ctx, bgT, {
        fade: ambFade,
        eLow: opts.eLow,
        reducedMotion: opts.reducedMotion,
        frozen: opts.frozen != null ? opts.frozen : (rt ? rt.frozenBackground() : false)
      });
    }

    const baseOpts = Object.assign({}, opts, { runtimeClockMs: rtClock0, lyricProgress: opts.lyricProgress != null ? opts.lyricProgress : state.lyricProgress, hideLane: true });
    const seq = state.demo === 'light-rgy' && INFO.lightSeq ? INFO.lightSeq.at(t) : null;
    const dOpts = seq ? Object.assign({}, baseOpts, { lightSeq: seq }) : baseOpts;
    drawInfoContent(ctx, { frame: drawFrame, pos, A: infoA, targetForm: drawForm, microMode, pair: drawPair, ms: drawMs, t, opts: dOpts });
    if (realCarOverlay) applyOverlayHole(ctx);
    return frame;
  }
  /* ---------- 墨迹测量（全部基于「有 / 无信息层」同帧差集） ---------- */
  function pixels(canvas) {
    return canvas.getContext('2d').getImageData(0, 0, W, H).data;
  }
  function lumaAt(d, i) { return 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; }
  function diffRegion(a, b, x0, y0, x1, y1, th) {
    th = th == null ? 3 : th;
    let n = 0, sum = 0, minX = 1e9, minY = 1e9, maxX = -1, maxY = -1;
    for (let y = Math.max(0, y0); y < Math.min(H, y1); y++) {
      for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) {
        const i = (y * W + x) * 4;
        const d = lumaAt(a, i) - lumaAt(b, i);
        if (d > th) { n++; sum += d; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
      }
    }
    return { n, sum: Math.round(sum), bbox: n ? [minX, minY, maxX, maxY] : null };
  }
  function alphaRegion(d, x0, y0, x1, y1, th) {
    th = th == null ? 5 : th;
    let n = 0, sum = 0, minX = 1e9, minY = 1e9, maxX = -1, maxY = -1;
    for (let y = Math.max(0, y0); y < Math.min(H, y1); y++) {
      for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) {
        const i = (y * W + x) * 4, av = d[i + 3];
        if (av > th) { n++; sum += av / 255; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
      }
    }
    return { n, sum: +sum.toFixed(1), bbox: n ? [minX, minY, maxX, maxY] : null };
  }
  function scratch() {
    const c = document.createElement('canvas'); c.width = W; c.height = H; return c;
  }

  /* 灯环：缺口角 / 径向 FWHM / r40·r44·r55 柔光残余 */
  function ringMetrics(cx, cy, r, remain, total) {
    const c = scratch(), g = c.getContext('2d');
    INFO.ring.draw(g, { cx, cy, r, profile: 'd32', remainSec: remain, totalSec: total, colorCss: 'rgb(96,226,190)', colorKey: 'green', showNumber: false, labels: false }, 1);
    const d = pixels(c);
    const at = (x, y) => d[((y | 0) * W + (x | 0)) * 4 + 3] / 255;
    /* 角向：r 34–38 的最大 alpha（50% 阈值口径，与 §7 第 40 条一致） */
    const ang = [];
    let peakAll = 0;
    for (let deg = -180; deg < 180; deg += 1) {
      let m = 0;
      for (let rr = r - 2; rr <= r + 2; rr += 0.5) {
        const x = cx + Math.cos(deg * Math.PI / 180) * rr;
        const y = cy + Math.sin(deg * Math.PI / 180) * rr;
        const v = at(x, y); if (v > m) m = v;
      }
      if (m > peakAll) peakAll = m;
      ang.push({ deg, a: m });
    }
    const th = 0.5 * peakAll;                    // 50% 阈值
    /* 结构缺口单独量：只画 0.30 暗轨（无亮弧 / 无柔光），50% 阈值下即几何缺口 */
    const c2 = scratch(), g2 = c2.getContext('2d');
    INFO.ring.draw(g2, { cx, cy, r, profile: 'd32', remainSec: null, totalSec: 20, colorCss: 'rgb(96,226,190)', colorKey: 'green', showNumber: false, labels: false }, 1);
    const d2 = pixels(c2);
    const at2 = (x, y) => d2[((y | 0) * W + (x | 0)) * 4 + 3] / 255;
    let peakTrack = 0;
    const ang2 = [];
    for (let deg = -180; deg < 180; deg += 1) {
      let m = 0;
      for (let rr = r - 2; rr <= r + 2; rr += 0.5) {
        const x = cx + Math.cos(deg * Math.PI / 180) * rr;
        const y = cy + Math.sin(deg * Math.PI / 180) * rr;
        const v = at2(x, y); if (v > m) m = v;
      }
      if (m > peakTrack) peakTrack = m;
      ang2.push({ deg, a: m });
    }
    const th2 = 0.5 * peakTrack;
    /* 找最大连续空白段（α<th2，结构缺口口径） */
    let best = 0, run = 0, start = 0, bestStart = 0;
    for (let i = 0; i < ang2.length; i++) {
      if (ang2[i].a < th2) { if (run === 0) start = ang2[i].deg; run++; if (run > best) { best = run; bestStart = start; } }
      else run = 0;
    }
    /* 径向（取 0° 即亮弧中段，避开 12 点缺口） */
    const prof = [];
    for (let rr = 12; rr <= 44; rr += 1) prof.push({ r: rr, a: at(cx + rr, cy) });
    const peak = prof.reduce((m, p) => Math.max(m, p.a), 0);
    const half = peak / 2;
    let fw = 0;
    for (const p of prof) if (p.a >= half) fw++;
    const resid = d => { const p = prof.find(p => p.r === r + d); return p ? +(p.a / (peak || 1)).toFixed(3) : 0; };
    return { gapDeg: best, gapFrom: bestStart, fwhm: fw, peak: +peak.toFixed(3), rNear: resid(4), rMid: resid(8), rFar: resid(19) };
  }

  function arrowMetrics() {
    const c = scratch(), g = c.getContext('2d');
    INFO.nav.drawTurnArrow(g, { x: 1720, y: 77, w: 88, h: 88 }, 1);
    const d = pixels(c);
    const m = alphaRegion(d, 1700, 60, 1830, 180, 12);
    let overlap = 0;
    for (let y = 170; y <= 173; y++) for (let x = 1700; x < 1830; x++) if (d[(y * W + x) * 4 + 3] > 12) overlap++;
    return { bbox: m.bbox, overlapY170_173: overlap };
  }

  function timeMetrics() {
    const c = scratch(), g = c.getContext('2d');
    INFO.sprites.draw(g, 'timeBig', 2016, 152, 1);
    const d = pixels(c);
    const m = alphaRegion(d, 1700, 60, 2350, 180, 12);
    const core = alphaRegion(d, 1700, 60, 2350, 180, 102);
    return { bbox: m.bbox, coreBbox: core.bbox };
  }

  function laneMetrics(x0, alphaMul, mode) {
    const c = scratch(), g = c.getContext('2d');
    if (mode === 'glow') INFO.lane.drawLaneGlow(g, { x0 }, alphaMul, 1);
    else INFO.lane.drawLane(g, { x0, alpha: alphaMul, alphaMul, glowMul: 1, lanes: LANES5 });
    const m = alphaRegion(pixels(c), x0 - 60, 60, x0 + 460, 240, 5);
    return { bbox: m.bbox, inkPx: m.n, sumAlpha: m.sum };
  }

  /* v16（v9 定稿）：车道结构判据——自车宽 68、边线/自车标柔光未恢复（blur 0）、仅推荐箭头 shadowBlur 8 */
  function laneGlowTest() {
    const cx = 1250 + 202;
    const c = scratch(), g = c.getContext('2d');
    INFO.lane.drawLaneGlow(g, { x0: 1250 }, 1, 1);
    const d = pixels(c);
    let edgeSpill = 0;
    for (let y = 136; y <= 198; y++) {
      for (let x = cx + 37; x <= cx + 42; x++) edgeSpill = Math.max(edgeSpill, d[(y * W + x) * 4 + 3]);
      for (let x = cx - 42; x <= cx - 37; x++) edgeSpill = Math.max(edgeSpill, d[(y * W + x) * 4 + 3]);
    }
    /* 自车两侧边线（cx±34，2px）的 alpha 质心间距 = 自车宽 68（fadeY 中段 y=160） */
    let lw = 0, lx = 0, rw = 0, rx = 0;
    const edgeW = av => av > 80 ? av : 0;   // 边线 α≈1；填充渐变 α≈0.09 不计入质心
    for (let x = cx - 40; x <= cx - 28; x++) { const av = edgeW(d[(160 * W + x) * 4 + 3]); lw += av; lx += av * x; }
    for (let x = cx + 28; x <= cx + 40; x++) { const av = edgeW(d[(160 * W + x) * 4 + 3]); rw += av; rx += av * x; }
    const fillW = lw > 0 && rw > 0 ? rx / rw - lx / lw : 0;
    const c2 = scratch(), g2 = c2.getContext('2d');
    INFO.lane.laneArrows(g2, { x0: 1250, alpha: 1, lanes: LANES5, t: 0 });
    const d2 = pixels(c2);
    const at2 = (x, y) => d2[(y * W + x) * 4 + 3];
    let ownHalo = 0, otherHalo = 0;
    for (let y = 132; y <= 152; y++) {
      ownHalo = Math.max(ownHalo, at2(cx + 4, y), at2(cx - 4, y));
      otherHalo = Math.max(otherHalo, at2(cx - 68 + 4, y), at2(cx - 68 - 4, y));
    }
    /* v17 推荐车道实心箭头：straight/turn 最宽处 ≤28px（半宽 14）→ 外侧 x±20..22 必须为 0（blur 0，无柔光） */
    let flowEdge = 0;
    for (let y = 92; y <= 172; y++) for (const dx of [-22, -21, -20, 20, 21, 22]) flowEdge = Math.max(flowEdge, at2(cx + dx, y));
    const flow = INFO.lane.FLOW || {};
    return { edgeSpill, fillW, ownHalo, otherHalo, flowEdge, flowSpeed: flow.speed, flowCount: flow.count,
      cfgW: INFO.CFG.LANE_GLOW.fill.w, cfgDx: INFO.CFG.LANE_GLOW.edge.dx,
      edgeBlur: INFO.CFG.LANE_GLOW.edge.blur, carBlur: INFO.CFG.LANE_GLOW.car.blur };
  }

  function occlusionMetrics(form, region) {
    const saved = { form: state.form, caseName: state.caseName, skin: state.skin, transition: state.transition };
    state.form = form; state.caseName = 'default'; state.skin = 'night'; state.transition = null;
    renderScene(0, { info: true });
    const withCv = scratch(); withCv.getContext('2d').drawImage(cv, 0, 0);
    renderScene(0, { info: false });
    const baseCv = scratch(); baseCv.getContext('2d').drawImage(cv, 0, 0);
    renderScene(0, { info: false, occlusion: true });
    const occCv = scratch(); occCv.getContext('2d').drawImage(cv, 0, 0);
    const w = pixels(withCv), a = pixels(baseCv), b = pixels(occCv);
    const ks = [];
    for (let y = region[1]; y < region[3]; y++) {
      if (y >= 171 && y <= 173) continue;
      for (let x = region[0]; x < region[2]; x++) {
        const i = (y * W + x) * 4;
        /* 排除元素自身墨迹 / 文字柔光（仅取正向增量，压板是负向） */
        if (lumaAt(w, i) - lumaAt(a, i) > 3) continue;
        const lb = lumaAt(a, i), lo = lumaAt(b, i);
        if (lb > 6) ks.push(lo / lb);
      }
    }
    ks.sort((p, q) => p - q);
    const q = f => ks.length ? +ks[Math.min(ks.length - 1, Math.floor(f * (ks.length - 1)))].toFixed(3) : 0;
    state.form = saved.form; state.caseName = saved.caseName; state.skin = saved.skin; state.transition = saved.transition;
    return { kMed: q(0.5), p10: q(0.1), p90: q(0.9), samples: ks.length };
  }

  /* 文字柔光带：字形上方 2–18px 的 luma 增量（排除字形） */
  function glowBand(key, cx, baseY, form) {
    const saved = { form: state.form, caseName: state.caseName, skin: state.skin };
    state.form = form || ((key === 'imm') ? 'IMM' : 'T2'); state.caseName = 'default'; state.skin = 'night'; state.transition = null;
    renderScene(0, { info: true });
    const withCv = scratch(); withCv.getContext('2d').drawImage(cv, 0, 0);
    renderScene(0, { info: false });
    const baseCv = scratch(); baseCv.getContext('2d').drawImage(cv, 0, 0);
    const a = pixels(withCv), b = pixels(baseCv);
    const box = INFO.sprites.inkBox(key, cx, baseY);
    const ds = [], near = [];
    if (box) {
      for (let y = Math.max(48, box[1] - 12); y < box[1] - 1; y++) {
        for (let x = box[0]; x < box[2]; x++) {
          const i = (y * W + x) * 4;
          const d = lumaAt(a, i) - lumaAt(b, i);
          ds.push(d);
          if (y >= box[1] - 4) near.push(d);
        }
      }
    }
    ds.sort((p, q) => p - q); near.sort((p, q) => p - q);
    const q = f => ds.length ? +ds[Math.min(ds.length - 1, Math.floor(f * (ds.length - 1)))].toFixed(2) : 0;
    const qn = f => near.length ? +near[Math.min(near.length - 1, Math.floor(f * (near.length - 1)))].toFixed(2) : 0;
    state.form = saved.form; state.caseName = saved.caseName; state.skin = saved.skin;
    return { p50: q(0.5), p90: q(0.9), max: ds.length ? +ds[ds.length - 1].toFixed(2) : 0, nearP90: qn(0.9), samples: ds.length, box };
  }

  /* 车道隔离层 Σα：CHG 反推底板（CHG = 0.35·base）后按 L = α·255 + (1−α)·0.90·base 求解 */
  function laneSigma() {
    const saved = { form: state.form, caseName: state.caseName, skin: state.skin, transition: state.transition };
    state.form = 'T1-cruise'; state.caseName = 'default'; state.skin = 'night'; state.transition = null;
    renderScene(0, { info: true });
    const t1 = pixels(scratchFrom(cv));
    state.form = 'CHG';
    renderScene(0, { info: true });
    const chg = pixels(scratchFrom(cv));
    let a090 = 0, a100 = 0, add = 0, n = 0;
    for (let y = 122; y <= 220; y++) {
      if (y >= 171 && y <= 173) continue;
      for (let x = 1256; x < 1648; x++) {
        const i = (y * W + x) * 4;
        const L = lumaAt(t1, i);
        const b = lumaAt(chg, i) / 0.35;
        for (const [k, acc] of [[0.90, 'a090'], [1.0, 'a100']]) {
          const den = 255 - k * b;
          const av = den > 4 ? (L - k * b) / den : 0;
          if (av > 0) { if (acc === 'a090') a090 += Math.min(1, av); else a100 += Math.min(1, av); }
        }
        const ad = (L - b) / 255; if (ad > 0) add += ad;
        n++;
      }
    }
    state.form = saved.form; state.caseName = saved.caseName; state.skin = saved.skin; state.transition = saved.transition;
    return { chg090: +a090.toFixed(1), chg100: +a100.toFixed(1), additive: +add.toFixed(1), px: n };
  }
  function scratchFrom(src) { const c = scratch(); c.getContext('2d').drawImage(src, 0, 0); return c; }

  function coverMean(form) {
    const saved = { form: state.form, caseName: state.caseName, skin: state.skin, transition: state.transition };
    state.form = form; state.caseName = 'default'; state.skin = 'night'; state.transition = null;
    renderScene(0, { info: true });
    const a = pixels(cv);
    renderScene(0, { info: false });
    const b = pixels(cv);
    let sw = 0, sb = 0, n = 0, pw = 0, pb = 0;
    for (let y = 60; y < 208; y++) for (let x = 3720; x < 3868; x++) {
      const i = (y * W + x) * 4; sw += lumaAt(a, i); sb += lumaAt(b, i); n++;
      if (y === 100 && x === 3800) { pw = lumaAt(a, i); pb = lumaAt(b, i); }
    }
    state.form = saved.form; state.caseName = saved.caseName; state.skin = saved.skin; state.transition = saved.transition;
    return { withMean: +(sw / n).toFixed(2), baseMean: +(sb / n).toFixed(2), ratio: +(sw / Math.max(1, sb)).toFixed(3), sample: [+pw.toFixed(1), +pb.toFixed(1)] };
  }

  function maxMetrics() {
    const c = scratch(), g = c.getContext('2d');
    INFO.sprites.draw(g, 'max', 2548 + INFO.sprites.get('max').visW / 2, 128, 1);
    g.fillStyle = 'rgba(255,246,224,1)';
    g.fillRect(2524, 166, 12, 12);
    const d = pixels(c);
    const m = alphaRegion(d, 2480, 60, 2660, 200, 3);
    const letter = alphaRegion(d, 2540, 60, 2660, 160, 3);
    const cap = alphaRegion(d, 2524, 166, 2536, 178, 3);
    return { bbox: m.bbox, maxBBox: letter.bbox, capInk: cap.n };
  }

  function carMetrics() {
    const c = scratch(), g = c.getContext('2d');
    INFO.lane.drawLaneGlow(g, { x0: 1250 }, 1, 1);
    const m = alphaRegion(pixels(c), 1421, 160, 1470, 205, 102);
    return { bbox: m.bbox, corePx: m.n };
  }

  function bandMeans(form, skin) {
    const saved = { form: state.form, caseName: state.caseName, skin: state.skin, transition: state.transition };
    state.form = form; state.caseName = 'default'; state.skin = skin; state.transition = null;
    renderScene(0, { info: false });
    const d = pixels(cv);
    let top = 0, bot = 0, nt = 0, nb = 0;
    for (let y = 0; y < 48; y++) for (let x = 0; x < W; x++) { top += lumaAt(d, (y * W + x) * 4); nt++; }
    for (let y = 236; y < H; y++) for (let x = 0; x < W; x++) { bot += lumaAt(d, (y * W + x) * 4); nb++; }
    state.form = saved.form; state.caseName = saved.caseName; state.skin = saved.skin; state.transition = saved.transition;
    applySkin(saved.skin);
    return { top: +(top / nt).toFixed(1), bottom: +(bot / nb).toFixed(1) };
  }

  /* ---------- 自测 ---------- */
  function formList() { return ['T0', 'T1-nav', 'T1-cruise', 'T2', 'T3', 'R', 'CHG', 'voice', 'IMM']; }

  function renderToPath(form, caseName, skin) {
    const old = { form: state.form, caseName: state.caseName, skin: state.skin, transition: state.transition };
    state.form = form; state.caseName = caseName || 'default'; state.skin = skin || 'night'; state.transition = null;
    renderScene(0, { info: true });
    const withCv = scratch(); withCv.getContext('2d').drawImage(cv, 0, 0);
    renderScene(0, { info: false });
    const baseCv = scratch(); baseCv.getContext('2d').drawImage(cv, 0, 0);
    state.form = old.form; state.caseName = old.caseName; state.skin = old.skin; state.transition = old.transition;
    applySkin(old.skin);
    return { withCv, baseCv };
  }

  function selfTest() {
    const saved = { form: state.form, caseName: state.caseName, skin: state.skin, transition: state.transition };
    /* 自测基线固定夜间皮（含灯环柔光/墨量口径）；日间 query 不污染自测 */
    state.skin = 'night';
    applySkin('night');
    const out = { size: [W, H], skin: saved.skin, forms: {}, cases: {}, lane: {}, ring: {}, arrow: null, time: null, motion: {}, checks: {} };
    /* 9 形态：带外 / BAR / 车速覆盖区 / 信息层墨框 */
    for (const form of formList()) {
      const { withCv, baseCv } = renderToPath(form, 'default', 'night');
      const a = pixels(withCv), b = pixels(baseCv);
      const band = diffRegion(a, b, 0, 48, W, 236, 3);
      const outside = diffRegion(a, b, 0, 0, W, 48, 3).n + diffRegion(a, b, 0, 236, W, H, 3).n;
      const bar = diffRegion(a, b, 40, 218, 404, 236, 3).n;
      const speed = diffRegion(a, b, 57, 87, 243, 184, 3).n;
      out.forms[form] = { inkPx: band.n, inkSum: band.sum, bbox: band.bbox, outsideInk: outside, barInk: bar, speedZoneInk: speed };
    }
    /* 车道发光层（T1-cruise / T2 / R） */
    out.lane['T1-cruise'] = laneMetrics(1250, 1, 'full');
    out.lane['T1-cruise-glow'] = laneMetrics(1250, 1, 'glow');
    out.lane.T2 = laneMetrics(1190, 1.0, 'full');
    out.lane.R = laneMetrics(1190, 0.28, 'full');
    out.lane['T1-nav'] = { inkPx: 0, sumAlpha: 0, bbox: null };
    out.laneGlowTest = laneGlowTest();
    /* 灯环 */
    out.ring.T1 = ringMetrics(RING_CX, 72, 20, 6, 9);
    out.ring.T2 = ringMetrics(RING_CX, 72, 20, 6, 9);
    out.ring.R = ringMetrics(RING_CX, 72, 20, 6, 9);
    /* 箭头 / 时间 */
    out.arrow = arrowMetrics();
    out.time = timeMetrics();
    /* 物后轻压：只取元素核心墨迹框 +4（排除墨迹与柔光），不再按版式大框铺 */
    const lb = INFO.sprites.inkBox('lyric', 2016, 152);
    out.occlusion = {
      'T1-nav': occlusionMetrics('T1-nav', [1255, 84, 1645, 198]),
      T2: occlusionMetrics('T2', [lb[0] - 4, lb[1] - 4, lb[2] + 4, lb[3] + 4])
    };
    out.glow = { lyric: glowBand('lyric', 2016, 152), imm: glowBand('imm', 2016, 152) };
    const tw = INFO.sprites.get('title').visW;
    out.glow.title = glowBand('title', 3120 + tw / 2, 116);
    const dsp = INFO.sprites.get('dist:266'), usp = INFO.sprites.get('unit');
    const dTotal = dsp.visW + 8 + usp.visW;
    out.glow.dist = glowBand('dist:266', 2312 - dTotal + dsp.visW / 2, 152, 'T1-nav');
    out.laneSigma = laneSigma();
    out.cover = { T2: coverMean('T2'), T3: coverMean('T3'), R: coverMean('R') };
    const cd = out.cover.T2.withMean - out.cover.T2.baseMean;
    const cdPx = out.cover.T2.sample[0] - out.cover.T2.sample[1];
    for (const f of ['T3', 'R']) {
      out.cover[f].rel = +((out.cover[f].withMean - out.cover[f].baseMean) / Math.max(0.01, cd)).toFixed(3);
      out.cover[f].relPx = +((out.cover[f].sample[0] - out.cover[f].sample[1]) / Math.max(0.01, cdPx)).toFixed(3);
    }
    out.t3 = maxMetrics();
    out.car = carMetrics();
    out.dayRows = { T0: bandMeans('T0', 'day'), T1: bandMeans('T1-nav', 'day') };
    /* 迁移：单层 Δα 峰值 & 主交接交叠 */
    for (const pair of ['T0>T1', 'T1>T0', 'T2>T0', 'T0>T2', 'T0>R', 'T2>R', 'R>T0', 'T1>T2', 'T2>T1', 'T1-nav>T1-cruise']) {
      const [from, to] = pair.split('>');
      const plan = INFO.motion.plan(from, to);
      let peak = 0;
      for (const k of Object.keys(plan.tracks)) {
        const tr = plan.tracks[k];
        if (Math.abs(tr.to - tr.from) < 0.001) continue;
        peak = Math.max(peak, Math.abs(tr.to - tr.from) / Math.max(1, tr.dur / (1000 / 60)));
      }
      out.motion[pair] = {
        duration: plan.duration,
        peakDelta: +peak.toFixed(4),
        overlapLyricsTime: INFO.motion.overlap(from, to, 'lyrics', 'timeBig', 0.10),
        minFade: Math.min.apply(null, Object.keys(plan.tracks).map(k => plan.tracks[k]).filter(t => Math.abs(t.to - t.from) > 0.001).map(t => t.dur))
      };
    }
    /* 边界：缺数 / 超时 / unknown / error / empty */
    const boundary = [
      ['lanes-missing', 'T1-cruise'], ['nav-card-missing', 'T1-nav'], ['light-unknown', 'T1-nav'],
      ['light-no-countdown', 'T1-nav'], ['time-invalid', 'T0'], ['guide-unknown', 'T1-nav'],
      ['age-1500', 'T1-nav'], ['age-1501', 'T1-nav'], ['idle', 'T1-nav'], ['empty', 'T0'], ['error', 'T0'], ['loading', 'T1-nav'], ['singer-missing', 'T2'], ['cover-missing', 'T2']
    ];
    for (const [c, form] of boundary) {
      const { withCv, baseCv } = renderToPath(form, c, 'night');
      const a = pixels(withCv), b = pixels(baseCv);
      const band = diffRegion(a, b, 0, 48, W, 236, 3);
      state.form = form; state.caseName = c; state.transition = null;
      const frame = INFO.signal.normalize(signalFor(form, c), 1e6);
      out.cases[c] = {
        form, state: frame.form, valid: frame.valid, ageMs: frame.ageMs, source: frame.source,
        vis: Object.keys(frame.visibility).filter(k => frame.visibility[k]),
        alpha: Object.fromEntries(Object.entries(frame.alpha).map(([k, v]) => [k, +v.toFixed(3)])),
        inkPx: band.n, inkSum: band.sum, logs: frame.logs.slice()
      };
    }
    /* 静态判定（把关键验收写成布尔） */
    out.checks = {
      canvas4032x284: W === 4032 && H === 284,
      forms9: Object.keys(out.forms).length === 9,
      outsideInkZero: Object.values(out.forms).every(f => f.outsideInk === 0),
      barInkZero: Object.values(out.forms).every(f => f.barInk === 0),
      speedZoneInkZero: Object.values(out.forms).every(f => f.speedZoneInk === 0),
      /* v16（v9 定稿）取代 v14 发光层墨量阈值：自车宽 68 / 边线·自车标柔光未恢复 / 仅推荐箭头发光 8 */
      laneWidth68: Math.abs(out.laneGlowTest.fillW - 68) <= 0.5 && out.laneGlowTest.cfgW === 68 && out.laneGlowTest.cfgDx === 34,
      laneEdgeCarGlowOff: out.laneGlowTest.edgeSpill === 0 && out.laneGlowTest.edgeBlur === 0 && out.laneGlowTest.carBlur === 0,
      /* v17：推荐车道改为前向流动 ∧ 串（无发光 blur0；速度 48px/s = 0.8px/帧 ≤ 1px/帧） */
      laneFlowContract: out.laneGlowTest.flowEdge === 0 && out.laneGlowTest.flowCount >= 2 && out.laneGlowTest.flowSpeed > 0 && out.laneGlowTest.flowSpeed / 60 <= 1,
      laneAlphaT2: Math.abs(frameLane('T2') - 1.0) < 1e-6,
      laneAlphaR: Math.abs(frameLane('R') - 0.28) < 1e-6,
      laneNavHidden: frameLane('T1-nav') === 0,
      ringGap24: Math.abs(out.ring.T1.gapDeg - 24) <= 3,
      ringWidth: out.ring.T1.fwhm >= 4 && out.ring.T1.fwhm <= 5,
      /* A++ v3 紧凑环：夜间无宽柔光外溢（夜墨 [759,50,802,117]），仅 1px 抗锯齿边 */
      ringD32NoGlow: out.ring.T1.rNear < 0.02 && out.ring.T1.rMid < 0.02 && out.ring.T1.rFar < 0.02,
      arrowNoOverlap: out.arrow.overlapY170_173 === 0,
      occlusion090: Object.values(out.occlusion).every(o => Math.abs(o.kMed - 0.90) <= 0.03 && o.p10 >= 0.82 && o.p90 <= 0.98),
      textGlowZero: ['lyric', 'imm', 'title', 'dist'].every(k => out.glow[k].p90 <= 1 && out.glow[k].max <= 1),
      /* v7d 起封面改走「无封面」半档：T2/T3/R 封面区与底板一致（不出封面、不出电平柱） */
      coverNone: ['T2', 'T3', 'R'].every(f => Math.abs(out.cover[f].withMean - out.cover[f].baseMean) < 0.05),
      maxSingle: out.t3.capInk > 0 && out.t3.bbox && out.t3.bbox[0] >= 2520 && out.t3.bbox[2] <= 2660,
      carCoreBBox: out.car.bbox && out.car.bbox[1] >= 173 && out.car.bbox[3] <= 195 && out.car.bbox[0] >= 1431 && out.car.bbox[2] <= 1450,
      dayBandStep: Math.abs(out.dayRows.T0.top - out.dayRows.T0.bottom) <= 3 && Math.abs(out.dayRows.T1.top - out.dayRows.T1.bottom) <= 3,
      timeXfadeLinear: out.motion['T2>T0'].peakDelta <= 0.12,
      fadeMin140: Object.values(out.motion).every(m => m.minFade >= 140),
      unknownFallback: out.cases['guide-unknown'].source === 'fallback' && out.cases['guide-unknown'].logs.some(l => l.indexOf('fallback nav') >= 0),
      age1500Valid: out.cases['age-1500'].vis.includes('navCard'),
      age1501Stale: out.cases['age-1501'].source === 'stale' && !out.cases['age-1501'].vis.includes('navCard'),
      lightUnknownHidden: !out.cases['light-unknown'].vis.includes('ring'),
      lightNoCountdownTrackOnly: out.cases['light-no-countdown'].vis.includes('ring') && !out.cases['light-no-countdown'].vis.includes('lightNumber'),
      timeInvalidHidden: !out.cases['time-invalid'].vis.includes('time'),
      lanesMissingEmpty: !out.cases['lanes-missing'].vis.includes('lane') && out.cases['lanes-missing'].state === 'T1-cruise',
      navCardMissingGroup: !out.cases['nav-card-missing'].vis.includes('navCard'),
      errorNoInk: out.cases['error'].inkPx === 0,
      loadingNoInk: out.cases['loading'].inkPx === 0,
      emptyNoTime: !out.cases['empty'].vis.includes('time')
    };
    function frameLane(form) {
      if (form === 'T1-nav') return 0;
      return INFO.signal.normalize(signalFor(form, 'default'), 1e6).alpha.lane;
    }
    state.form = saved.form; state.caseName = saved.caseName; state.skin = saved.skin; state.transition = saved.transition;
    applySkin(saved.skin);
    return out;
  }

  /* ---------- 页面 ---------- */
  function setCanvas(c) { cv = c; ctx = cv.getContext('2d'); }
  function nowMs() {
    if (typeof performance !== 'undefined' && performance && typeof performance.now === 'function') return performance.now();
    return Date.now();
  }
  function hostSignalFor(base, nowLocal) {
    const mode = hostSim.mode;
    if (!INFO.HostBridge || mode === 'off') return base;
    if (!hostSim.bridge) {
      hostSim.bridge = INFO.HostBridge.create({ hostDomain: 'elapsedRealtime' });
      hostSim.origin = nowLocal; hostSim.seq = 0; hostSim.lastSend = 0;
    }
    const b = hostSim.bridge;
    if (mode === 'loading') {
      const sig = b.feed({ snapshotJson: null, nowLocal, hostDomain: 'elapsedRealtime', base });
      sig.visible = false;
      return sig;
    }
    const mono = Math.round(nowLocal);
    if (!b.state.received || nowLocal - hostSim.lastSend >= 400) {
      hostSim.lastSend = nowLocal; hostSim.seq++;
      const snap = INFO.HostBridge.makeSimSnapshot(mode, { nowLocal: mono, monoMs: mono, seq: hostSim.seq });
      return b.feed({ snapshotJson: snap, nowLocal, hostDomain: 'elapsedRealtime', base });
    }
    return b.tick(nowLocal, base);
  }
  function updateHostHud() {
    const el = document.getElementById('hosthud');
    if (!el) return;
    if (hostSim.mode === 'off' || !hostSim.bridge) { el.textContent = '关闭'; return; }
    const st = hostSim.bridge.getState();
    const label = (INFO.HostBridge && INFO.HostBridge.SIM_LABELS[hostSim.mode]) || hostSim.mode;
    el.textContent = `${label} | offset=${st.offsetMs == null ? '-' : Math.round(st.offsetMs)} latched=${st.latched} aligned=${st.aligned} age=${Math.round(st.ageMs)}ms stale=${st.stale} rx=${st.received}`;
  }
  function syncHostButtons() {
    const box = document.getElementById('hoststates');
    if (!box) return;
    Array.from(box.children).forEach(x => {
      const m = x.getAttribute('data-host-state');
      x.classList.toggle('on', (hostSim.mode === 'off' ? 'off' : hostSim.mode) === m);
    });
  }
  function setHostState(mode) {
    const m = mode === 'off' || !mode ? 'off' : mode;
    if (m !== 'off' && (!INFO.HostBridge || INFO.HostBridge.SIM_STATES.indexOf(m) < 0)) return;
    hostSim.mode = m; state.hostMode = m;
    hostSim.bridge = m === 'off' ? null : INFO.HostBridge.create({ hostDomain: 'elapsedRealtime' });
    hostSim.origin = nowMs(); hostSim.seq = 0; hostSim.lastSend = 0;
    if (m === 'empty') { state.form = 'T0'; state.caseName = 'empty'; }
    else if (m === 'unaligned') { state.form = 'T0'; state.caseName = 'default'; }
    else if (m === 'loading' || m === 'link-down') { state.form = 'T1-nav'; state.caseName = 'default'; }
    state.transition = null;
    /* 切换宿主状态时重置 runtime，释放上一状态的 wake/alert/门边沿等残留 */
    if (INFO.runtime && typeof INFO.runtime.reset === 'function') INFO.runtime.reset();
    const tabs = document.getElementById('tabs');
    if (tabs) Array.from(tabs.children).forEach(x => x.classList.toggle('on', x.textContent === state.form));
    syncHostButtons();
    updateHostHud();
    draw();
  }
  function syncOverlayButtons() {
    const box = document.getElementById('overlaymodes');
    if (!box) return;
    Array.from(box.children).forEach(x => {
      x.classList.toggle('on', x.getAttribute('data-overlay') === state.overlayMode);
    });
  }
  function setOverlayMode(mode) {
    state.overlayMode = mode === 'car' ? 'car' : 'full';
    syncOverlayButtons();
    draw();
  }

  function draw() {
    if (!state.ready) return null;
    const nowLocal = nowMs();
    const realCarOverlay = state.overlayMode === 'car';
    let frame;
    if (hostSim.mode !== 'off' && INFO.HostBridge) {
      const base = signalFor(state.form, state.caseName);
      const sig = hostSignalFor(base, nowLocal);
      frame = renderScene(state.t, { info: true, clockMs: nowLocal, runtimeClockMs: nowLocal, signal: sig, realCarOverlay });
      updateHostHud();
    } else {
      frame = renderScene(state.t, { info: true, clockMs: nowLocal, realCarOverlay });
    }
    if (frame) updateHud(frame);
    return frame;
  }

  function updateHud(frame) {
    const el = document.getElementById('hud');
    if (!el) return;
    const flags = Object.keys(frame.visibility).filter(k => frame.visibility[k]);
    el.textContent = `${frame.form}${state.caseName !== 'default' ? ' · ' + state.caseName : ''} | source=${frame.source} | valid=${frame.valid} age=${frame.ageMs}ms` +
      ` | vis=${flags.join(',') || 'none'} | lane α=${(frame.alpha.lane || 0).toFixed(2)} ring α=${(frame.alpha.ring || 0).toFixed(2)}` +
      ` | overlay=${state.overlayMode}` +
      (state.demo === 'light-rgy' ? ' | demo=light-rgy（演示序列；实车红绿灯信号未接）' : '') +
      (state.logs.length ? ' | log=' + state.logs.join('; ') : '');
  }

  /* 36 项自检面板：逐项显示 PASS/FAIL（不只在 console） */
  function renderSelfTestPanel(checks) {
    const box = document.getElementById('selftest');
    if (!box) return;
    const keys = Object.keys(checks || {});
    const pass = keys.filter(k => checks[k]).length;
    box.innerHTML = '';
    const head = document.createElement('div');
    head.className = 'st-summary' + (pass === keys.length ? ' pass' : ' fail');
    head.textContent = `自检 ${pass}/${keys.length} PASS` + (pass === keys.length ? '' : ` · ${keys.length - pass} FAIL`);
    box.appendChild(head);
    for (const k of keys) {
      const ok = !!checks[k];
      const row = document.createElement('div');
      row.className = 'st-item ' + (ok ? 'pass' : 'fail');
      row.setAttribute('data-check', k);
      row.setAttribute('data-status', ok ? 'PASS' : 'FAIL');
      row.textContent = `${ok ? 'PASS' : 'FAIL'} ${k}`;
      box.appendChild(row);
    }
  }

  async function init() {
    await Promise.all([loadFonts(), loadDayPlate()]);
    INFO.sprites.init();
    buildCover();
    state.ready = true;
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams('');
    const demoQ = q.get('demo');
    state.skin = q.get('skin') === 'day' ? 'day' : 'night';
    state.ambient = q.get('ambient') === '0' ? 'off' : 'on';
    state.lyricProgress = q.get('lp') != null && q.get('lp') !== '' ? parseFloat(q.get('lp')) : null;
    state.form = q.get('form') || 'T1-nav';
    state.caseName = q.get('case') || 'default';
    const modeQ = q.get('mode');
    state.mode = MODE_NAMES.indexOf(modeQ) >= 0 ? modeQ : (T.modeZh || '舒适');
    if (q.get('from') && q.get('to')) state.transition = { from: q.get('from'), to: q.get('to'), ms: parseFloat(q.get('ms') || '0') };
    state.t = parseFloat(q.get('t') || '0');
    const test = selfTest();
    state.demo = demoQ === 'light-rgy' ? 'light-rgy' : null;
    renderSelfTestPanel(test.checks);
    draw();
    return { ok: true, size: [W, H], checks: test.checks, metrics: test, logs: state.logs };
  }

  function installPage() {
    const cvEl = document.getElementById('cv');
    if (!cvEl) return;
    setCanvas(cvEl);
    const forms = formList();
    const bar = document.getElementById('bar');
    const lab = document.getElementById('lab');
    if (bar) {
      bar.max = 34.2; bar.step = 0.0166;
      bar.addEventListener('input', () => { state.t = parseFloat(bar.value); if (lab) lab.textContent = state.t.toFixed(2) + 's'; draw(); });
    }
    const tabs = document.getElementById('tabs');
    if (tabs) {
      for (const f of forms) {
        const b = document.createElement('button');
        b.textContent = f; b.className = 'tab' + (f === state.form ? ' on' : '');
        b.onclick = () => {
          state.form = f; state.transition = null;
          Array.from(tabs.children).forEach(x => x.classList.toggle('on', x === b));
          draw();
        };
        tabs.appendChild(b);
      }
    }
    const cases = document.getElementById('cases');
    if (cases) {
      const list = [['default', '默认'], ['lanes-2', '2 车道'], ['lanes-3', '3 车道'], ['lanes-4', '4 车道'], ['loading', '加载中'], ['lanes-missing', '缺车道'], ['nav-card-missing', '缺卡内'], ['light-unknown', '灯未知'], ['light-no-countdown', '无倒计时'], ['time-invalid', '时间无效'], ['guide-unknown', 'guide 未知'], ['age-1500', 'age=1500'], ['age-1501', 'age=1501'], ['idle', 'idle'], ['empty', '空信号'], ['error', 'schema 错'], ['singer-missing', '缺歌手'], ['cover-missing', '缺封面']];
      for (const [key, label] of list) {
        const b = document.createElement('button');
        b.textContent = label; b.className = 'case' + (key === state.caseName ? ' on' : '');
        b.onclick = () => { state.caseName = key; draw(); };
        cases.appendChild(b);
      }
    }
    const skinBtn = document.getElementById('skin');
    if (skinBtn) skinBtn.onclick = () => { state.skin = state.skin === 'day' ? 'night' : 'day'; skinBtn.textContent = state.skin === 'day' ? '日间皮' : '夜间皮'; draw(); };
    const rgyBtn = document.getElementById('rgy');
    if (rgyBtn) {
      rgyBtn.onclick = () => {
        state.demo = state.demo === 'light-rgy' ? null : 'light-rgy';
        rgyBtn.classList.toggle('on', state.demo === 'light-rgy');
        if (state.demo) {
          state.form = 'T1-nav'; state.transition = null;
          if (!state.demoRaf) {
            const tick = ts => {
              if (state.demo !== 'light-rgy') { state.demoRaf = 0; return; }
              state.t = (ts % 4000) / 1000;
              draw();
              state.demoRaf = requestAnimationFrame(tick);
            };
            state.demoRaf = requestAnimationFrame(tick);
          }
        }
        draw();
      };
    }
    const ovBox = document.getElementById('overlaymodes');
    if (ovBox) {
      const modes = [['full', '全幅母版'], ['car', '实车叠层']];
      for (const [m, label] of modes) {
        const b = document.createElement('button');
        b.id = 'overlay-' + m;
        b.className = 'overlaymode' + (m === state.overlayMode ? ' on' : '');
        b.textContent = label;
        b.setAttribute('data-overlay', m);
        b.onclick = () => setOverlayMode(m);
        ovBox.appendChild(b);
      }
    }
    const hostBox = document.getElementById('hoststates');
    if (hostBox && INFO.HostBridge) {
      const addHostBtn = (mode, label) => {
        const b = document.createElement('button');
        b.id = 'host-' + mode;
        b.className = 'hoststate' + (mode === 'off' ? ' on' : '');
        b.textContent = label;
        b.setAttribute('data-host-state', mode);
        b.onclick = () => setHostState(mode);
        hostBox.appendChild(b);
      };
      addHostBtn('off', '关闭');
      for (const m of INFO.HostBridge.SIM_STATES) addHostBtn(m, INFO.HostBridge.SIM_LABELS[m] || m);
      if (!hostSim.timer) {
        hostSim.timer = setInterval(() => {
          if (state.ready && hostSim.mode !== 'off') draw();
        }, 100);
      }
    }
    const trSel = document.getElementById('tr');
    if (trSel) {
      const pairs = ['', 'T0>T1', 'T1>T0', 'T2>T0', 'T0>T2', 'T0>R', 'T2>R', 'R>T0', 'T1>T2', 'T2>T1', 'T1-nav>T1-cruise'];
      for (const p of pairs) { const o = document.createElement('option'); o.value = p; o.textContent = p || '静态形态'; trSel.appendChild(o); }
      trSel.onchange = () => {
        if (!trSel.value) { state.transition = null; } else { const [from, to] = trSel.value.split('>'); state.transition = { from, to, ms: 0 }; }
        draw();
      };
    }
    const ms = document.getElementById('ms');
    if (ms) ms.addEventListener('input', () => { if (state.transition) { state.transition.ms = parseFloat(ms.value); draw(); } });
    draw();
  }

  /* ---------- 暴露给 capture-film.mjs / 调试 ---------- */
  let bootPromise = null;
  async function bootInfo() {
    if (bootPromise) return bootPromise;
    bootPromise = (async () => {
      installPage();
      return await init();
    })();
    return bootPromise;
  }
  root.__init = bootInfo;
  /* 预览页打开即自动初始化（仅 surge-info.html；surge-film.html 有自己的 __init，不受影响） */
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    const autoBoot = () => {
      if (root.__init !== bootInfo) return;
      if (!document.getElementById('hud')) return;
      bootInfo().catch(err => {
        const el = document.getElementById('hud');
        if (el) el.textContent = '初始化失败：' + (err && err.message ? err.message : err);
      });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', autoBoot, { once: true });
    else setTimeout(autoBoot, 0);
  }
  root.__frame = function (t) {
    state.t = t || 0;
    renderScene(state.t, { info: true, clockMs: (state.t || 0) * 1000 });
    return cv.toDataURL('image/png');
  };
  root.__frameComp = root.__frame;
  INFO.renderInfoFrame = renderInfoFrame;
  INFO.evalInfoFrame = evalInfoFrame;
  INFO.drawInfoContent = drawInfoContent;
  INFO.drawHairline = drawHairline;
  INFO.navCompactMix = navCompactMix;
  INFO.layoutFor = layoutFor;
  INFO.modeAnchor = modeAnchor;
  INFO.modeGlyphMix = modeGlyphMix;
  INFO.signalFor = signalFor;
  INFO.baseSignal = baseSignal;
  INFO.LANES5 = LANES5;
  root.__setForm = f => { state.form = f; state.transition = null; draw(); };
  root.__setCase = c => { state.caseName = c; draw(); };
  root.__setSkin = s => { state.skin = s; draw(); };
  root.__setDemo = d => { state.demo = d === 'light-rgy' ? 'light-rgy' : null; draw(); };
  root.__setHostState = m => { setHostState(m); };
  root.__setOverlayMode = m => { setOverlayMode(m); };
  root.__probe = () => selfTest();
  root.__info = () => ({ state: { ready: state.ready, form: state.form, caseName: state.caseName, skin: state.skin, transition: state.transition, hostMode: hostSim.mode, overlayMode: state.overlayMode }, host: hostSim.bridge ? hostSim.bridge.getState() : null, logs: state.logs, frame: state.lastFrame });
  root.INFO_PREVIEW = { renderScene, selfTest, signalFor, state, setCanvas, laneSwap, resolveLanes, LANE_SETS, LANES5, setHostState, setOverlayMode };
})(typeof window !== 'undefined' ? window : globalThis);
