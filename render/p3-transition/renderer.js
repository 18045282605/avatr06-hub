/* P3 信息层 v10.2 · 迁移逐帧渲染器（4032×284 / 60fps）
 * 依据：content/entries/remote-screen/fs-info-layer.md（v10.2）§4 坐标表、§5.2 迁移表。
 * v10.2 口径（2026-12-16 用户裁定）：
 *   - 位移 / 缩放仍走主缓动 cubic-bezier(.40,0,.20,1)（EP）；
 *   - 透明度一律线性淡变（P = prog，无缓动）；
 *   - T2→T0：歌词主句淡出 620ms（线性），导航组 240px / 280ms（起 80），时间接力仍 300 / 1840。
 * 该文件是本任务为“逐帧实渲验证第一法则”搭建的规格渲染器：
 *   - 现有 render/surge-film.html 是 SURGE v6 影片时间轴，不含 1840/1980/2140/2080 迁移；
 *   - 每个元素单独成层，renderFrame(t) 是 t 的纯函数；
 *   - __capture(t) 返回全帧 PNG + 逐层像素实测（独立层渲染后读回：质心 / bbox / 实测 α）。
 */
const W = 4032, H = 284;
const CX = 2016, LINE = 172;
const CJK = '"Noto Sans CJK SC","Noto Sans SC","Source Han Sans CN",sans-serif';
const FPS = 60;

function cubicBezier(x1, y1, x2, y2) {
  const A = 1 - 3 * x2 + 3 * x1, B = 3 * x2 - 6 * x1, C = 3 * x1;
  const calc = t => ((A * t + B) * t + C) * t;
  const slope = t => (3 * A * t + 2 * B) * t + C;
  return x => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 10; i++) {
      const cx = calc(t) - x;
      if (Math.abs(cx) < 1e-7) break;
      const d = slope(t);
      if (Math.abs(d) < 1e-7) break;
      t -= cx / d;
    }
    t = Math.max(0, Math.min(1, t));
    const yA = 1 - 3 * y2 + 3 * y1, yB = 3 * y2 - 6 * y1, yC = 3 * y1;
    return ((yA * t + yB) * t + yC) * t;
  };
}
const E = cubicBezier(0.40, 0, 0.20, 1);
const lerp = (a, b, u) => a + (b - a) * u;
const clamp01 = v => Math.max(0, Math.min(1, v));
const P = (t, start, dur) => dur <= 0 ? (t >= start ? 1 : 0) : clamp01((t - start) / dur); // 透明度：线性
const EP = (t, start, dur) => E(P(t, start, dur)); // 位移 / 缩放：主缓动

/* ---------- 字体 ---------- */
async function loadFonts() {
  const src = 'url(../assets/fonts/saira-latin-standard-normal.woff2) format("woff2")';
  const wide = new FontFace('SairaWide', src, { weight: '100 900', stretch: '125%' });
  const norm = new FontFace('SairaNorm', src, { weight: '100 900', stretch: '100%' });
  await Promise.all([wide.load(), norm.load()]);
  document.fonts.add(wide);
  document.fonts.add(norm);
  try { await document.fonts.load('300 30px "Noto Sans CJK SC"', '晚上好雨夜晴舒适'); } catch (e) {}
}

/* ---------- 画布 ---------- */
const cv = document.getElementById('cv');
const mainCtx = cv.getContext('2d');
let mc = document.createElement('canvas'), rc = document.createElement('canvas');
let measCtx = document.createElement('canvas').getContext('2d');
let prevBandLuma = null;

function timeWeight(size) { return Math.round(lerp(500, 400, clamp01((100 - size) / 80))); }
function timeWidth(size, weight) {
  measCtx.font = `${weight} ${size}px "SairaNorm"`;
  measCtx.letterSpacing = '0px';
  return measCtx.measureText('21:47').width;
}

/* ---------- 状态机：每条迁移独立时间线（§5.2 v10.2：透明度 P 线性 / 位移缩放 EP 主缓动） ---------- */
const TRANSITIONS = {
  T0_T1: { dur: 1840, label: 'T0 → T1（导航到达，无音乐）', from: 'T0', to: 'T1' },
  T1_T0: { dur: 1980, label: 'T1 → T0（导航结束）', from: 'T1', to: 'T0' },
  T2_T0: { dur: 2140, label: 'T2 → T0（音乐与导航同时结束）', from: 'T2', to: 'T0' },
  T0_T2: { dur: 1840, label: 'T0 → T2 直达（音乐与导航一起到）', from: 'T0', to: 'T2' },
  T0_R: { dur: 1840, label: 'T0 → R 档（来自 T0，时间接力 1840）', from: 'T0', to: 'R' },
  R_T0: { dur: 2080, label: 'R 档 → 出档到 T0（时间归中 1840，总 2080）', from: 'R', to: 'T0' },
  T1_T2: { dur: 1500, label: 'T1 → T2（音乐起，歌词接管）', from: 'T1', to: 'T2' },
  T2_T1: { dur: 1500, label: 'T2 → T1（音乐停）', from: 'T2', to: 'T1' },
  T2_R: { dur: 360, label: 'T2 → R 档（来自 T2，无时间接力）', from: 'T2', to: 'R' },
};
const LAYER_NAMES = ['time', 'avatar', 'greeting', 'mode', 'nav', 'map', 'ring', 'lyricsMain', 'lyricsNext', 'music', 'cabin', 'rLetter', 'rPrompt', 'island'];

function initState() {
  return {
    time: { size: 20, baseline: 74, leftX: 404, alpha: 0, yOff: 0 },
    avatar: 0,
    greeting: 0,
    mode: { u: 0, alpha: 1 },
    nav: { dx: 0, alpha: 0 },
    map: 0,
    ring: { cx: 1153, alpha: 0 },
    lyricsMain: { alpha: 0, yOff: 0 },
    lyricsNext: { alpha: 0 },
    music: { alpha: 0, sub: { cover: 1, title: 1, artist: 1, progress: 1, tc: 1, bars: 1 }, titleDx: 0 },
    cabin: 0,
    rLetter: { alpha: 0, scale: 1, yOff: 0 },
    rPrompt: { alpha: 0, yOff: 4, text: '缓行，不争这一刻' },
    island: { alpha: 0, text: '夜航' },
    anchors: {},
  };
}

function computeState(id, t) {
  const S = initState();
  const leftT0 = 2016 - timeWidth(100, 500) / 2;
  const setTime = (size, baseline, leftX, alpha, ax, ay) => {
    S.time = { size, baseline, leftX, alpha, yOff: 0 };
    S.anchors.time = [ax, ay];
  };
  const setTimeSmall = (alpha) => {
    S.time = { size: 20, baseline: 74, leftX: 404, alpha, yOff: 0 };
    S.anchors.time = [404, 74];
  };

  switch (id) {
    case 'T0_T1': {
      const u = EP(t, 0, 1840);
      setTime(lerp(100, 20, u), lerp(152, 74, u), lerp(leftT0, 404, u), lerp(1, 0.76, P(t, 0, 1840)), lerp(2016, 404, u), lerp(152, 74, u));
      S.avatar = 0.76 * (1 - P(t, 860, 240));
      S.greeting = 0.76 * (1 - P(t, 40, 280));
      S.mode = { u: 0, alpha: 1 };
      const un = EP(t, 340, 380);
      S.nav = { dx: 240 * (1 - un), alpha: P(t, 340, 380) };
      S.map = P(t, 680, 300);
      const ur = EP(t, 640, 380);
      S.ring = { cx: 1153 + 240 * (1 - ur), alpha: P(t, 640, 380) };
      S.cabin = 1;
      break;
    }
    case 'T1_T0': {
      const un = EP(t, 0, 300);
      S.nav = { dx: 240 * un, alpha: 1 - P(t, 0, 300) };
      S.map = 1 - P(t, 0, 240);
      S.ring = { cx: 1153 + 240 * un, alpha: 1 - P(t, 80, 260) };
      const u = EP(t, 140, 1840);
      setTime(lerp(20, 100, u), lerp(74, 152, u), lerp(404, leftT0, u), lerp(0.76, 1, P(t, 140, 1840)), lerp(404, 2016, u), lerp(74, 152, u));
      S.avatar = 0.76 * P(t, 500, 180);
      S.greeting = 0.76 * P(t, 460, 300);
      S.mode = { u: 0, alpha: 1 };
      S.cabin = 1;
      break;
    }
    case 'T2_T0': {
      // v10.2：歌词主句线性淡出 620ms（与时间接力交叠 320ms，其中 α≥0.10 双在场 74ms，空窗 0）
      S.lyricsMain = { alpha: 1 - P(t, 0, 620), yOff: 0 };
      S.lyricsNext.alpha = 0.50 * (1 - P(t, 0, 200));
      S.music.alpha = 1 - P(t, 0, 240);
      S.cabin = P(t, 180, 240);
      // v10.2：导航组 240px / 280ms（起 80，终 360），主缓动峰值 39.07 ≤ 40；与时间 300 起交叠 60ms
      const ud = EP(t, 80, 280);
      S.nav = { dx: -1292 + 240 * ud, alpha: 0.72 * (1 - P(t, 80, 280)) };
      S.ring = { cx: 1104 + 240 * ud, alpha: 0.72 * (1 - P(t, 80, 280)) };
      const um = EP(t, 120, 180);
      S.mode = { u: 1 - um, alpha: lerp(0.76, 1, P(t, 120, 180)) };
      const ut = EP(t, 300, 1840);
      setTime(lerp(20, 100, ut), lerp(74, 152, ut), lerp(404, leftT0, ut), P(t, 300, 1840), lerp(404, 2016, ut), lerp(74, 152, ut));
      S.avatar = 0.76 * P(t, 660, 180);
      S.greeting = 0.76 * P(t, 480, 300);
      S.island.alpha = 1 - P(t, 0, 240);
      break;
    }
    case 'T0_T2': {
      const ut = EP(t, 0, 1840);
      setTime(lerp(100, 20, ut), lerp(152, 74, ut), lerp(leftT0, 404, ut), 1 - P(t, 0, 1840), lerp(2016, 404, ut), lerp(152, 74, ut));
      S.avatar = 0.76 * (1 - P(t, 0, 180));
      S.greeting = 0.76 * (1 - P(t, 40, 280));
      const ul = EP(t, 460, 360);
      S.lyricsMain = { alpha: P(t, 460, 360), yOff: 8 * (1 - ul) };
      S.lyricsNext.alpha = 0.50 * P(t, 500, 300);
      S.music.alpha = 1;
      S.music.sub = {
        cover: P(t, 540, 340), title: P(t, 540, 340), artist: P(t, 600, 340),
        progress: P(t, 600, 300), tc: P(t, 600, 300), bars: P(t, 560, 340),
      };
      S.music.titleDx = 16 * (1 - EP(t, 540, 340));
      S.cabin = 1 - P(t, 220, 240);
      const un = EP(t, 1200, 380);
      S.nav = { dx: -1292 + 240 * (1 - un), alpha: 0.72 * P(t, 1200, 380) };
      S.ring = { cx: 1104 + 240 * (1 - un), alpha: 0.72 * P(t, 1200, 380) };
      const um = EP(t, 1660, 180);
      S.mode = { u: um, alpha: lerp(1, 0.76, P(t, 1660, 180)) };
      S.island.alpha = P(t, 700, 240);
      break;
    }
    case 'T0_R': {
      const ut = EP(t, 0, 1840);
      setTime(lerp(100, 20, ut), lerp(152, 74, ut), lerp(leftT0, 404, ut), lerp(1, 0.76, P(t, 0, 1840)), lerp(2016, 404, ut), lerp(152, 74, ut));
      S.avatar = 0.76 * (1 - P(t, 0, 180));
      S.greeting = 0.76 * (1 - P(t, 40, 280));
      S.mode = { u: 0, alpha: lerp(1, 0.28, P(t, 0, 200)) };
      S.cabin = lerp(1, 0.28, P(t, 0, 200));
      const ur = EP(t, 340, 160);
      S.rLetter = { alpha: P(t, 340, 160), scale: lerp(0.94, 1, ur), yOff: 0 };
      const up = EP(t, 380, 280);
      S.rPrompt = { alpha: P(t, 380, 280), yOff: 4 * (1 - up), text: '缓行，不争这一刻' };
      break;
    }
    case 'R_T0': {
      const ut = EP(t, 240, 1840);
      setTime(lerp(20, 100, ut), lerp(74, 152, ut), lerp(404, leftT0, ut), lerp(0.76, 1, P(t, 240, 1840)), lerp(404, 2016, ut), lerp(74, 152, ut));
      S.avatar = 0.76 * P(t, 600, 180);
      S.greeting = 0.76 * P(t, 560, 300);
      const um = EP(t, 200, 400);
      S.mode = { u: 0, alpha: lerp(0.28, 1, P(t, 200, 400)) };
      S.cabin = lerp(0.28, 1, P(t, 200, 400));
      const uo = EP(t, 0, 280);
      S.rLetter = { alpha: 1 - P(t, 0, 280), scale: 1, yOff: -4 * uo };
      S.rPrompt = { alpha: 1 - P(t, 0, 240), yOff: 0, text: '缓行，不争这一刻' };
      break;
    }
    case 'T1_T2': {
      setTimeSmall(0.76 * (1 - P(t, 0, 240)));
      const un = EP(t, 0, 1500);
      S.nav = { dx: -1292 * un, alpha: lerp(1, 0.72, P(t, 0, 1500)) };
      S.map = 1 - P(t, 0, 160);
      const ur = EP(t, 0, 380);
      S.ring = { cx: lerp(1153, 1104, ur), alpha: lerp(1, 0.72, P(t, 0, 380)) };
      const ul = EP(t, 600, 360);
      S.lyricsMain = { alpha: P(t, 600, 360), yOff: 8 * (1 - ul) };
      S.lyricsNext.alpha = 0.50 * P(t, 640, 300);
      S.music.alpha = 1;
      S.music.sub = {
        cover: P(t, 700, 340), title: P(t, 700, 340), artist: P(t, 760, 340),
        progress: P(t, 760, 300), tc: P(t, 740, 300), bars: P(t, 720, 340),
      };
      S.music.titleDx = 16 * (1 - EP(t, 700, 340));
      S.cabin = 1 - P(t, 220, 240);
      const um = EP(t, 0, 180);
      S.mode = { u: um, alpha: lerp(1, 0.76, P(t, 0, 180)) };
      S.island.alpha = P(t, 760, 240);
      break;
    }
    case 'T2_T1': {
      S.lyricsMain = { alpha: 1 - P(t, 0, 240), yOff: 0 };
      S.lyricsNext.alpha = 0.50 * (1 - P(t, 0, 200));
      S.music.alpha = 1 - P(t, 0, 240);
      S.cabin = P(t, 180, 240);
      const un = EP(t, 0, 1500);
      S.nav = { dx: -1292 * (1 - un), alpha: lerp(0.72, 1, P(t, 0, 1500)) };
      S.map = P(t, 1180, 240);
      const ur = EP(t, 0, 380);
      S.ring = { cx: lerp(1104, 1153, ur), alpha: lerp(0.72, 1, P(t, 0, 380)) };
      const um = EP(t, 120, 180);
      S.mode = { u: 1 - um, alpha: lerp(0.76, 1, P(t, 120, 180)) };
      setTimeSmall(0.76 * P(t, 120, 240));
      S.island.alpha = 1 - P(t, 0, 240);
      break;
    }
    case 'T2_R': {
      S.lyricsMain = { alpha: lerp(1, 0.07, P(t, 0, 200)), yOff: 0 };
      S.lyricsNext.alpha = lerp(0.50, 0.14, P(t, 0, 200));
      S.music.alpha = lerp(1, 0.28, P(t, 0, 200));
      const ud = P(t, 0, 200);
      S.nav = { dx: -1292, alpha: lerp(0.72, 0.28, ud) };
      S.ring = { cx: 1104, alpha: lerp(0.72, 0.28, ud) };
      S.mode = { u: 1, alpha: lerp(0.76, 0.28, ud) };
      S.island.alpha = 1 - P(t, 0, 200);
      const ur = EP(t, 0, 160);
      S.rLetter = { alpha: P(t, 0, 160), scale: lerp(0.94, 1, ur), yOff: 0 };
      const up = EP(t, 80, 280);
      S.rPrompt = { alpha: P(t, 80, 280), yOff: 4 * (1 - up), text: '缓行，不争这一刻' };
      break;
    }
  }

  S.anchors.nav = [2016 + S.nav.dx, 148];
  S.anchors.ring = [S.ring.cx, 172];
  S.anchors.mode = [lerp(504, 404, S.mode.u), lerp(172, 71, S.mode.u)];
  S.anchors.lyricsMain = [2016, 152 + S.lyricsMain.yOff];
  S.anchors.rLetter = [2016, 152 + S.rLetter.yOff];
  S.anchors.rPrompt = [2016, 96 + S.rPrompt.yOff];
  return S;
}

/* ---------- 绘制：背景（z0/z1） ---------- */
function drawBackground(ctx) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  // 内容带
  const g = ctx.createLinearGradient(0, 48, 0, 236);
  g.addColorStop(0, '#050a14');
  g.addColorStop(0.58, '#0a1424');
  g.addColorStop(0.62, '#0c182a');
  g.addColorStop(1, '#04070d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 48, W, 188);
  // 中心光晕 + 左右极光
  const rg = ctx.createRadialGradient(2016, 172, 10, 2016, 172, 1900);
  rg.addColorStop(0, 'rgba(70,118,168,0.30)');
  rg.addColorStop(0.35, 'rgba(42,78,126,0.16)');
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 48, W, 188);
  const aur = (cx, cy, rx, ry, col) => {
    const a = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx);
    a.addColorStop(0, col);
    a.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.translate(cx, cy); ctx.scale(1, ry / rx); ctx.translate(-cx, -cy);
    ctx.fillStyle = a; ctx.fillRect(cx - rx, cy - rx, rx * 2, rx * 2); ctx.restore();
  };
  aur(700, 176, 780, 70, 'rgba(34,86,120,0.18)');
  aur(3300, 150, 820, 80, 'rgba(30,74,112,0.15)');
  aur(2016, 180, 520, 44, 'rgba(120,160,210,0.10)');
  // 地面暗带
  const gg = ctx.createLinearGradient(0, 172, 0, 236);
  gg.addColorStop(0, 'rgba(0,0,0,0.0)');
  gg.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = gg; ctx.fillRect(0, 172, W, 64);
  // 刻度尺（z1）
  for (let x = 336; x <= 3944; x += 24) {
    const major = ((x - 336) / 24) % 5 === 0;
    const h = major ? 9 : 4;
    const inRange = x >= 1749 && x <= 2280;
    ctx.fillStyle = `rgba(255,255,255,${major ? (inRange ? 0.22 : 0.14) : (inRange ? 0.12 : 0.08)})`;
    ctx.fillRect(x, 172 - h, 1, h * 2 + 1);
  }
  // 发丝线 y=172
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(336, 172, 3608, 1);
  // 量程 1496–2536 微亮
  const lg = ctx.createLinearGradient(1496, 0, 2536, 0);
  lg.addColorStop(0, 'rgba(180,214,255,0)');
  lg.addColorStop(0.5, 'rgba(180,214,255,0.20)');
  lg.addColorStop(1, 'rgba(180,214,255,0)');
  ctx.fillStyle = lg; ctx.fillRect(1496, 171, 1040, 2);
  // 上下系统带纯黑
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, 48);
  ctx.fillRect(0, 236, W, 48);
}

/* ---------- 逐层绘制（z2–z6） ---------- */
const al = (S, v) => S.__full ? 1 : v;

function drawTime(ctx, S) {
  const a = al(S, S.time.alpha);
  if (a <= 0.001 && !S.__full) return;
  ctx.save();
  const weight = timeWeight(S.time.size);
  ctx.font = `${weight} ${S.time.size}px "SairaNorm"`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.letterSpacing = '0px';
  ctx.fillStyle = `rgba(255,255,255,${a})`;
  ctx.fillText('21:47', S.time.leftX, S.time.baseline);
  ctx.restore();
}

function drawAvatar(ctx, S) {
  const a = al(S, S.avatar);
  if (a <= 0.001 && !S.__full) return;
  ctx.save();
  ctx.font = '400 20px "SairaNorm"';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.letterSpacing = '8.4px';
  ctx.fillStyle = `rgba(255,255,255,${a})`;
  ctx.fillText('AVATR 06', 404, 74);
  ctx.restore();
}

function drawGreeting(ctx, S) {
  const a = al(S, S.greeting);
  if (a <= 0.001 && !S.__full) return;
  ctx.save();
  ctx.font = `300 25px ${CJK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = `rgba(255,255,255,${a})`;
  ctx.fillText('晚上好 · 雨夜 18°C · 注意湿滑', 2016, 220);
  ctx.restore();
}

function drawMode(ctx, S) {
  const m = S.mode;
  const A = al(S, m.alpha);
  if (A <= 0.001 && !S.__full) return;
  const u = clamp01(m.u);
  const size = lerp(36, 20, u);
  const y = lerp(172, 71, u);
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  ctx.font = `500 ${size}px ${CJK}`;
  const w = ctx.measureText('舒适').width;
  const leftX = lerp(504 - w / 2, 404, u);
  ctx.textAlign = 'left';
  ctx.fillStyle = `rgba(255,255,255,${A})`;
  ctx.fillText('舒适', leftX, y);
  const enA = A * (1 - u);
  if (enA > 0.001) {
    ctx.font = '500 16px "SairaNorm"';
    ctx.textAlign = 'center';
    ctx.letterSpacing = '6.72px';
    ctx.fillStyle = `rgba(255,255,255,${enA})`;
    ctx.fillText('COMFORT', 504, 204);
  }
  ctx.restore();
}

function drawTurnArrow(ctx, x, y, s, a) {
  ctx.save();
  ctx.strokeStyle = `rgba(255,255,255,${a})`;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const sx = x + s * 0.30, topY = y + s * 0.22, turnY = y + s * 0.52, ex = x + s * 0.78;
  ctx.beginPath();
  ctx.moveTo(sx, y + s * 0.92);
  ctx.lineTo(sx, turnY);
  ctx.quadraticCurveTo(sx, topY, sx + s * 0.20, topY);
  ctx.lineTo(ex, topY);
  ctx.moveTo(ex - s * 0.20, topY - s * 0.18);
  ctx.lineTo(ex, topY);
  ctx.lineTo(ex - s * 0.20, topY + s * 0.18);
  ctx.stroke();
  ctx.restore();
}

function drawNav(ctx, S) {
  const A = al(S, S.nav.alpha);
  if (A <= 0.001 && !S.__full) return;
  ctx.save();
  ctx.translate(S.nav.dx, 0);
  // 箭头 88×88 @1720,128
  drawTurnArrow(ctx, 1720, 128, 88, A);
  // 距离右对齐 2312，基线 152，Saira 88/500
  ctx.font = '500 88px "SairaNorm"';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.letterSpacing = '0px';
  ctx.fillStyle = `rgba(255,255,255,${A})`;
  ctx.fillText('266 m', 2312, 152);
  // 前方 · 右转（微标签 α 写死 0.76）
  ctx.font = '400 20px ' + CJK;
  ctx.textAlign = 'left';
  ctx.letterSpacing = '8.4px';
  ctx.fillStyle = `rgba(255,255,255,${A * 0.76})`;
  ctx.fillText('前方 · 右转', 1836, 100);
  // 路名 α 0.92
  ctx.font = `400 34px ${CJK}`;
  ctx.letterSpacing = '0px';
  ctx.fillStyle = `rgba(255,255,255,${A * 0.92})`;
  ctx.fillText('星澜路', 1836, 216);
  ctx.restore();
}

function drawMap(ctx, S) {
  const A = al(S, S.map);
  if (A <= 0.001 && !S.__full) return;
  const x = 1249, y = 74, w = 406, h = 135;
  ctx.save();
  ctx.globalAlpha = A;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fillStyle = 'rgba(11,22,40,0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.clip();
  ctx.strokeStyle = 'rgba(140,178,226,0.16)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(x + 30 + i * 76, y);
    ctx.lineTo(x + 10 + i * 76, y + h);
    ctx.stroke();
  }
  for (let j = 0; j < 3; j++) {
    ctx.beginPath();
    ctx.moveTo(x, y + 32 + j * 42);
    ctx.lineTo(x + w, y + 26 + j * 42);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(110,205,255,0.90)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 64, y + 108);
  ctx.lineTo(x + 150, y + 82);
  ctx.lineTo(x + 232, y + 82);
  ctx.lineTo(x + 332, y + 38);
  ctx.stroke();
  ctx.fillStyle = 'rgba(200,240,255,0.95)';
  ctx.beginPath(); ctx.arc(x + 332, y + 38, 7, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawRing(ctx, S) {
  const A = al(S, S.ring.alpha);
  if (A <= 0.001 && !S.__full) return;
  const cx = S.ring.cx, cy = 172, r = 36;
  ctx.save();
  ctx.globalAlpha = A;
  ctx.lineCap = 'butt';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.26)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (6 / 9));
  ctx.strokeStyle = 'rgba(110,232,172,0.95)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.font = '500 42px "SairaNorm"';
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(255,255,255,0.96)';
  ctx.fillText('6', cx, cy + 15);
  ctx.font = `400 30px ${CJK}`;
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText('绿灯', cx, 130);
  ctx.fillStyle = 'rgba(255,255,255,0.76)';
  ctx.fillText('前方路口', cx, 232);
  ctx.restore();
}

function drawLyricsMain(ctx, S) {
  const A = al(S, S.lyricsMain.alpha);
  if (A <= 0.001 && !S.__full) return;
  ctx.save();
  ctx.font = `300 66px ${CJK}`;
  ctx.letterSpacing = '6.6px';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = `rgba(255,255,255,${A})`;
  ctx.fillText('把夜色折成一条河', 2016, 152 + S.lyricsMain.yOff);
  ctx.restore();
}

function drawLyricsNext(ctx, S) {
  const A = al(S, S.lyricsNext.alpha);
  if (A <= 0.001 && !S.__full) return;
  ctx.save();
  ctx.font = `300 42px ${CJK}`;
  ctx.letterSpacing = '0px';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = `rgba(255,255,255,${A})`;
  ctx.fillText('你把雾留在窗上', 2016, 220);
  ctx.restore();
}

function drawMusic(ctx, S) {
  const m = S.music;
  const A = al(S, m.alpha);
  if (A <= 0.001 && !S.__full) return;
  const sub = k => S.__full ? 1 : m.sub[k];
  ctx.save();
  // 封面 148×148 @3720,60 圆角 8
  const aCover = A * sub('cover');
  if (aCover > 0.001) {
    ctx.save();
    ctx.globalAlpha = aCover;
    const g = ctx.createLinearGradient(3720, 60, 3868, 208);
    g.addColorStop(0, '#123e50');
    g.addColorStop(0.5, '#1d6f78');
    g.addColorStop(1, '#0c2636');
    ctx.beginPath(); ctx.roundRect(3720, 60, 148, 148, 8); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(190,240,255,0.35)'; ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(3794, 134, 18 + i * 14, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.80)';
    ctx.font = '500 20px "SairaNorm"';
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('NOCTURNE', 3794, 102);
    ctx.restore();
  }
  // 曲名
  const aTitle = A * sub('title');
  if (aTitle > 0.001) {
    ctx.save();
    ctx.font = '500 34px "SairaNorm"';
    ctx.letterSpacing = '6.8px';
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = `rgba(255,255,255,${aTitle})`;
    ctx.fillText('夜航 · 雾屿', 3120 + m.titleDx, 116);
    ctx.restore();
  }
  // 歌手 α .76
  const aArtist = A * sub('artist');
  if (aArtist > 0.001) {
    ctx.save();
    ctx.font = `400 20px ${CJK}`;
    ctx.letterSpacing = '2px';
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = `rgba(255,255,255,${aArtist * 0.76})`;
    ctx.fillText('林屿', 3120 + m.titleDx * 0.5, 148);
    ctx.restore();
  }
  // 进度轨 + 已播
  const aProg = A * sub('progress');
  if (aProg > 0.001) {
    ctx.save();
    ctx.fillStyle = `rgba(255,255,255,${aProg * 0.12})`;
    ctx.fillRect(3120, 182, 560, 1);
    ctx.fillStyle = `rgba(255,255,255,${aProg * 0.76})`;
    ctx.fillRect(3120, 182, 560 * 0.42, 1);
    ctx.restore();
  }
  // 时间码 α .60
  const aTc = A * sub('tc');
  if (aTc > 0.001) {
    ctx.save();
    ctx.font = '400 20px "SairaNorm"';
    ctx.letterSpacing = '0px';
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = `rgba(255,255,255,${aTc * 0.60})`;
    ctx.fillText('1:42 / 3:28', 3120, 210);
    ctx.restore();
  }
  // 电平柱 11×8 宽，间距 9.5（组宽 183），y210–232，α .76
  const aBars = A * sub('bars');
  if (aBars > 0.001) {
    const hs = [12, 18, 10, 20, 15, 9, 19, 13, 21, 11, 16];
    ctx.save();
    ctx.fillStyle = `rgba(255,255,255,${aBars * 0.76})`;
    for (let i = 0; i < 11; i++) {
      const x = 3497 + i * 17.5;
      ctx.fillRect(x, 232 - hs[i], 8, hs[i]);
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawCabin(ctx, S) {
  const A = al(S, S.cabin);
  if (A <= 0.001 && !S.__full) return;
  ctx.save();
  ctx.globalAlpha = A;
  // 天况图标 36×36 @3120,86（云 + 雨线，线宽 2，墨左缘 3120）
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(3132, 100, 9, Math.PI * 0.5, Math.PI * 1.5);
  ctx.arc(3144, 96, 11, Math.PI * 1.0, Math.PI * 1.85);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(3123, 108); ctx.lineTo(3153, 108);
  ctx.moveTo(3128, 114); ctx.lineTo(3124, 121);
  ctx.moveTo(3138, 114); ctx.lineTo(3134, 121);
  ctx.moveTo(3148, 114); ctx.lineTo(3144, 121);
  ctx.stroke();
  ctx.restore();
  // 天况名 34 @3168,116
  ctx.save();
  ctx.font = `500 34px ${CJK}`;
  ctx.letterSpacing = '6.8px';
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(255,255,255,1)';
  ctx.fillText('小雨', 3168, 116);
  // 室外温度 20 @3120,148 α .76
  ctx.font = `400 20px ${CJK}`;
  ctx.letterSpacing = '2px';
  ctx.fillStyle = 'rgba(255,255,255,0.76)';
  ctx.fillText('室外 18°C', 3120, 148);
  // AQI 轨：比例段 3120–3198 (78px, α.76) 与轨底 3198–3680 (α.12) 不叠画
  ctx.fillStyle = 'rgba(255,255,255,0.76)';
  ctx.fillRect(3120, 182, 78, 1);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(3198, 182, 482, 1);
  // AQI 读数 20 @3120,210 α .60
  ctx.font = '400 20px "SairaNorm","Noto Sans CJK SC"';
  ctx.letterSpacing = '0px';
  ctx.fillStyle = 'rgba(255,255,255,0.60)';
  ctx.fillText('AQI 42 · 优', 3120, 210);
  // 空调卡：设定温度 @3720,116
  ctx.font = `400 20px ${CJK}`;
  ctx.letterSpacing = '0px';
  ctx.fillStyle = 'rgba(255,255,255,1)';
  ctx.fillText('设定', 3720, 116);
  ctx.font = '500 34px "SairaNorm"';
  ctx.fillStyle = 'rgba(255,255,255,1)';
  ctx.fillText('21°', 3764, 116);
  // 风量读数 @3720,148 α .76
  ctx.font = `400 20px ${CJK}`;
  ctx.letterSpacing = '2px';
  ctx.fillStyle = 'rgba(255,255,255,0.76)';
  ctx.fillText('风量 3', 3720, 148);
  // 风量柱 5 级：20 宽 / 间距 12 / 底 208 / 高 8·16·24·32·40
  const hs = [8, 16, 24, 32, 40];
  for (let i = 0; i < 5; i++) {
    const lit = i < 3;
    ctx.fillStyle = `rgba(255,255,255,${lit ? 0.92 : 0.24})`;
    ctx.fillRect(3720 + i * 32, 208 - hs[i], 20, hs[i]);
  }
  ctx.restore();
  ctx.restore();
}

function drawRLetter(ctx, S) {
  const r = S.rLetter;
  const A = al(S, r.alpha);
  if (A <= 0.001 && !S.__full) return;
  ctx.save();
  ctx.translate(2016, 152 + r.yOff);
  ctx.scale(r.scale, r.scale);
  ctx.font = '500 60px "SairaWide"';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = `rgba(255,255,255,${A})`;
  ctx.fillText('R', 0, 0);
  ctx.restore();
}

function drawRPrompt(ctx, S) {
  const r = S.rPrompt;
  const A = al(S, r.alpha);
  if (A <= 0.001 && !S.__full) return;
  ctx.save();
  ctx.font = `300 25px ${CJK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = `rgba(255,255,255,${A * 0.92})`;
  ctx.fillText(r.text, 2016, 96 + r.yOff);
  ctx.restore();
}

function drawIsland(ctx, S) {
  const A = al(S, S.island.alpha);
  if (A <= 0.001 && !S.__full) return;
  ctx.save();
  ctx.globalAlpha = A;
  ctx.beginPath();
  ctx.roundRect(1896, 48, 240, 44, 22);
  ctx.fillStyle = 'rgba(38,52,74,0.82)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.font = `400 20px ${CJK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText(S.island.text, 2016, 77);
  ctx.restore();
}

const DRAWERS = {
  time: drawTime, avatar: drawAvatar, greeting: drawGreeting, mode: drawMode,
  nav: drawNav, map: drawMap, ring: drawRing, lyricsMain: drawLyricsMain,
  lyricsNext: drawLyricsNext, music: drawMusic, cabin: drawCabin,
  rLetter: drawRLetter, rPrompt: drawRPrompt, island: drawIsland,
};

function drawLayer(ctx, name, S, t) {
  DRAWERS[name](ctx, S, t || 0);
}

function renderFrame(ctx, S, t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  drawBackground(ctx);
  for (const name of ['map', 'ring', 'nav', 'time', 'avatar', 'greeting', 'lyricsMain', 'lyricsNext', 'music', 'cabin', 'mode', 'rLetter', 'rPrompt', 'island']) {
    ctx.save();
    drawLayer(ctx, name, S, t);
    ctx.restore();
  }
}

/* ---------- 逐层 ROI（只读回该层可能落墨的区域，保证实测可复算） ---------- */
function roiFor(name, S) {
  const clip = (x0, y0, x1, y1) => {
    x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0));
    x1 = Math.min(W, Math.ceil(x1)); y1 = Math.min(H, Math.ceil(y1));
    return x1 > x0 && y1 > y0 ? [x0, y0, x1, y1] : null;
  };
  switch (name) {
    case 'time': {
      const w = timeWidth(S.time.size, timeWeight(S.time.size));
      return clip(S.time.leftX - 18, S.time.baseline - S.time.size * 1.15 - 10, S.time.leftX + w + 28, S.time.baseline + S.time.size * 0.28 + 10);
    }
    case 'avatar': return [390, 48, 690, 92];
    case 'greeting': return [1180, 188, 2852, 236];
    case 'mode': return [380, 48, 650, 236];
    case 'nav': return clip(1706 + S.nav.dx, 68, 2332 + S.nav.dx, 234);
    case 'map': return [1239, 64, 1665, 219];
    case 'ring': return clip(S.ring.cx - 92, 94, S.ring.cx + 92, 240);
    case 'lyricsMain': return [1596, 68, 2436, 186];
    case 'lyricsNext': return [1596, 180, 2436, 236];
    case 'music': return [3108, 50, 3882, 236];
    case 'cabin': return [3108, 50, 3882, 236];
    case 'rLetter': return [1830, 72, 2202, 176];
    case 'rPrompt': return [1588, 62, 2444, 118];
    case 'island': return [1878, 44, 2154, 104];
  }
  return null;
}

function measureLayer(name, S, t) {
  const roi = roiFor(name, S);
  if (!roi) return { alpha: 0, ink: 0, cx: null, cy: null };
  const [rx0, ry0, rx1, ry1] = roi;
  const rw = rx1 - rx0, rh = ry1 - ry0;
  const grab = (canvas, full) => {
    if (canvas.width !== rw || canvas.height !== rh) { canvas.width = rw; canvas.height = rh; }
    const g = canvas.getContext('2d', { willReadFrequently: true });
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.clearRect(0, 0, rw, rh);
    g.save();
    g.translate(-rx0, -ry0);
    S.__full = full;
    drawLayer(g, name, S, t);
    S.__full = false;
    g.restore();
    return g.getImageData(0, 0, rw, rh).data;
  };
  const cur = grab(mc, false);
  const ref = grab(rc, true);
  const npx = rw * rh;
  const lcArr = new Float32Array(npx);
  let curSum = 0, refSum = 0, maxL = 0;
  for (let i = 0, p = 0; i < npx; i++, p += 4) {
    // v10.2：层 α 改用 alpha 通道求和（透明离屏上 A = 覆盖率 × 颜色α × 层倍率）。
    // 8bit RGB 在暗色/低α下量化误差可达 ±0.02，会把线性 160ms（理论 0.1042）误量成 0.1236；
    // alpha 通道直接承载覆盖率，求和相对误差 <0.5%，更能反映真实透明度。
    const lc = cur[p + 3];
    const lr = ref[p + 3];
    lcArr[i] = lc; curSum += lc; refSum += lr;
    if (lc > maxL) maxL = lc;
  }
  if (curSum < 1.0 || maxL < 1.0) return { alpha: 0, ink: 0, cx: null, cy: null };
  const th = Math.max(1.5, maxL * 0.06);
  let ink = 0, sx = 0, sy = 0;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let y = 0, i = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++, i++) {
      const lc = lcArr[i];
      if (lc <= 0) continue;
      sx += (rx0 + x) * lc; sy += (ry0 + y) * lc;
      if (lc >= th) {
        ink++;
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
  }
  if (ink === 0) return { alpha: 0, ink: 0, cx: null, cy: null };
  return {
    alpha: refSum > 0.5 ? curSum / refSum : 0,
    ink,
    cx: +(sx / curSum).toFixed(3),
    cy: +(sy / curSum).toFixed(3),
    x0: rx0 + x0, y0: ry0 + y0, x1: rx0 + x1, y1: ry0 + y1,
  };
}

/* ---------- 全帧像素差（硬切检测） ---------- */
function fullBandDiff() {
  const id = mainCtx.getImageData(0, 48, W, 188);
  const d = id.data;
  const n = W * 188;
  const luma = new Uint8Array(n);
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    luma[i] = Math.round(0.2126 * d[p] + 0.7152 * d[p + 1] + 0.0722 * d[p + 2]);
  }
  let mad = null, changed = null, maxDiff = null;
  if (prevBandLuma) {
    let sum = 0, cnt = 0, mx = 0;
    for (let i = 0; i < n; i++) {
      const df = Math.abs(luma[i] - prevBandLuma[i]);
      sum += df; if (df > 16) cnt++; if (df > mx) mx = df;
    }
    mad = +(sum / n).toFixed(4);
    changed = +(cnt / n).toFixed(5);
    maxDiff = mx;
  }
  prevBandLuma = luma;
  return { mad, changed, maxDiff };
}

/* ---------- 对外接口 ---------- */
let CUR_TRANS = 'T0_T1';
window.__setTransition = id => { if (!TRANSITIONS[id]) throw new Error('unknown transition ' + id); CUR_TRANS = id; prevBandLuma = null; return TRANSITIONS[id]; };
window.__transitions = () => TRANSITIONS;

window.__init = async () => {
  await loadFonts();
  return {
    w: W, h: H, fps: FPS,
    transitions: Object.keys(TRANSITIONS).map(k => ({ id: k, dur: TRANSITIONS[k].dur, label: TRANSITIONS[k].label })),
    font: timeWidth(100, 500),
  };
};

window.__frame = tSec => {
  const S = computeState(CUR_TRANS, tSec * 1000);
  renderFrame(mainCtx, S, tSec);
  return cv.toDataURL('image/png');
};

window.__capture = tSec => {
  const tMs = tSec * 1000;
  const S = computeState(CUR_TRANS, tMs);
  renderFrame(mainCtx, S, tSec);
  const diff = fullBandDiff();
  const layers = {};
  for (const name of LAYER_NAMES) layers[name] = measureLayer(name, S, tSec);
  const anchors = S.anchors || {};
  const png = cv.toDataURL('image/png');
  return JSON.stringify({ png, layers, anchors, diff });
};
