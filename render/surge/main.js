/* 驭光 SURGE v6 · 合成：影片光场底板 + INFO 整套信息层
 * 底板/氛围层保留 field.js（天空、极光、光斑、刻度、光流、闪电、速度线、湿地面倒影、发丝线、量程、模式涟漪、颗粒、暗角）；
 * 全部信息（文字精灵 / 歌词 / 音乐翼 / 座舱翼 / 模式标 / 导航卡 / 微地图 / 灯环 / 车道 / MAX）统一由 render/surge/info/* 绘制，
 * 影片时间轴只负责把 wake / navIn / navOut / T2 歌词段 / 爆发窗口 / fadeOut 映射为 INFO 形态与 envelope。 */
const cv = document.getElementById('cv');
const m = cv.getContext('2d');
const bg = document.createElement('canvas');
bg.width = W; bg.height = H;
const g = bg.getContext('2d');
const tx = document.createElement('canvas');
tx.width = W; tx.height = H;
const x = tx.getContext('2d');

let MOCK_FS = 96;

/* ---------- 影片事件 → INFO 形态 / envelope ---------- */
const FILM_NAV = { d0: 320, dMin: 215, speed: 50 / 3.6 };
const FILM_T2_X = 1.5, FILM_NAV_X = 1.5, FILM_NAV_CRUISE = 0.2, FILM_T3_IN = 0.28, FILM_T3_OUT = 0.36;
const FILM_HERO = [
  /* READY / D / P 是影片独有主角文字（INFO 九形态无对应项）：精灵仍由 INFO.sprites.define/draw，位置走 INFO 三轨基线 */
  { micro: 'avatr', main: 'filmReady', sub: 'filmReadySub', tIn: ST.bIn, tOut: ST.bOut, din: 0.5, dout: 0.42 },
  { micro: null, main: 'filmD', sub: null, tIn: ST.gear, tOut: ST.dOut, din: 0.25, dout: 0.36 },
  { micro: 'filmParkMicro', main: 'filmParkTime', sub: 'filmParkSub', tIn: ST.eIn, tOut: ST.eOut, din: 0.7, dout: 0.42 }
];

function filmNavDist(t) {
  return clamp(Math.round((FILM_NAV.d0 - FILM_NAV.speed * Math.max(0, t - ST.navIn)) / 5) * 5, FILM_NAV.dMin, FILM_NAV.d0);
}

function filmSignalFor(form, t) {
  if (form === 'T3') {
    /* 爆发表：走 INFO T3（MAX + 信息压 0.28），但不复活已收场的歌词/导航/微地图 */
    const s = INFO.baseSignal();
    s.guideState = 'cruise'; s.nav = null; s.lanes = INFO.LANES5;
    s.light = { color: 'green', remainSec: 6, totalSec: 9 };
    s.music = { playing: false }; s.cabin = null;
    s.event = 'surge'; s.origin = 'T2';
    s.clock = { text: '21:47', valid: true };
    return s;
  }
  const sig = INFO.signalFor(form, 'default');
  if (form === 'T1-nav') {
    sig.nav = Object.assign({}, sig.nav, { distanceM: filmNavDist(t) });
    const remain = Math.max(0, LIGHT_N - Math.max(0, t - ST.lightIn));
    sig.light = Object.assign({}, sig.light, { remainSec: remain, totalSec: LIGHT_N });
  }
  return sig;
}

const filmLaneState = { lanes: null, lanesPrev: null, mix: 1 };
function filmLaneSw() {
  filmLaneState.lanes = INFO.LANES5;
  return filmLaneState;
}

/* ---------- 影片驾驶模式标：4 档动态名称 + 4 枚档位三角 + 切换瞬时色晕（D-13） ----------
 * 常驻模式色只弥漫在背景光场（field.js，低饱和、R−B 收敛）；UI 层保持中性。
 * 切换瞬间模式标 + 墨框外扩 ≤24px 椭圆色晕：0–120ms 线性升到 α≤0.35，120–400ms 线性淡出，
 * 400ms 后色晕 α=0（回到常驻水平：常驻段色晕本身为 0，背景保持常驻弥漫色）。
 * 文字单层 180ms 线性 Δα=0.0926（≤0.10）；三角单层 165ms 线性 Δα=0.1010（≤0.11）；旧退/新进错峰 ≤400ms。 */
const FILM_MODE_T = {
  textDur: 0.18, textInStart: 0.15, enOutStart: 0.03, enInStart: 0.21,
  pipDur: 0.165, pipOutStagger: 0.010, pipInStart: 0.16, pipInStagger: 0.015,
  haloRise: 0.12, haloFall: 0.28, haloPeak: 0.35
};
function filmModeFor(t, S) {
  const M = S.M, age = M.age, sw = age < 0.60, T = FILM_MODE_T;
  let halo = 0;
  if (age < T.haloRise + T.haloFall) {
    halo = T.haloPeak * (age < T.haloRise ? clamp(age / T.haloRise) : clamp((T.haloRise + T.haloFall - age) / T.haloFall));
  }
  const out = start => sw ? 1 - clamp((age - start) / T.textDur) : 0;
  const inn = start => sw ? clamp((age - start) / T.textDur) : 1;
  const pipOld = [], pipNew = [];
  for (let i = 0; i < 4; i++) {
    pipOld.push(sw ? 1 - clamp((age - i * T.pipOutStagger) / T.pipDur) : 0);
    pipNew.push(sw ? clamp((age - (T.pipInStart + i * T.pipInStagger)) / T.pipDur) : 1);
  }
  const a = sw ? M.a : M.b, b = M.b;
  return {
    a, b, sw, age: sw ? age : 99, halo, col: MODES[b].col, colA: MODES[a].col, pipsA: MODES[a].pips, pipsB: MODES[b].pips,
    zhOut: out(0), zhIn: inn(T.textInStart), enOut: out(T.enOutStart), enIn: inn(T.enInStart),
    miOut: out(0), miIn: inn(T.textInStart), pipOld, pipNew
  };
}

/* 返回 INFO.evalInfoFrame 结果（含 frame / A / pos / microMode / ops） */
function filmInfoState(t, S) {
  const fadeK = 1 - clamp(S.fade);
  const ops = (form, extra) => Object.assign({
    form, signal: filmSignalFor(form, t), gate: 1, t, now: t * 1000, laneState: filmLaneSw(),
    filmMode: filmModeFor(t, S),
    /* 歌词逐字扫光进度：按该句在影片时间轴内的起止线性推进，与 __frame(t) 同源，不改句子起止 */
    lyricProgress: info => clamp((info.t - ST.musicIn) / (ST.musicOut - ST.musicIn))
  }, extra || {});
  let o;
  if (t < ST.modeIn) {
    /* wake → T0 问候：开场黑场/唤醒前为 0，0.95 起淡入，2.35 起淡出 */
    const t0In = smooth(ST.aIn - 0.12, ST.aIn + 0.55, t);
    const t0Out = 1 - smooth(ST.aOut, ST.aOut + 0.42, t);
    o = ops('T0', { gate: t0In * t0Out * fadeK });
  } else if (t < ST.musicIn) {
    /* 起步/巡航段：T1-cruise（车道 + 灯环 + 模式标 + 座舱翼） */
    o = ops('T1-cruise', { gate: smooth(ST.modeIn, ST.modeIn + 0.6, t) * fadeK });
  } else if (t < ST.musicIn + FILM_T2_X) {
    /* T1-cruise → T2：车道/灯环左移 60/49px、歌词入、音乐翼入（不含 T1> T2 的 navCard/map 旧轨道） */
    const ms = (t - ST.musicIn) * 1000;
    const plan = INFO.motion.evaluate('T1', 'T2', ms);
    const alpha = Object.assign({}, plan.alpha);
    alpha.map = 0;
    alpha.navCard = 0.72 * clamp(ms / 380);
    o = ops('T2', { from: 'T1', to: 'T2', ms, alpha, gate: fadeK });
  } else if (t < ST.navIn) {
    o = ops('T2', { gate: fadeK });
  } else if (t < ST.navIn + FILM_NAV_X) {
    /* T2 → T1-nav：卡框 404→1696（1500ms，峰值 ≤39.26px/帧）、微地图 1180ms 起淡入、车道先淡出 */
    const ms = (t - ST.navIn) * 1000;
    const plan = INFO.motion.evaluate('T2', 'T1', ms);
    const alpha = Object.assign({}, plan.alpha);
    alpha.lane = 0.72 * (1 - smooth(0, 380, ms));
    o = ops('T1-nav', { from: 'T2', to: 'T1', ms, alpha, gate: fadeK });
  } else if (t < ST.navOut) {
    o = ops('T1-nav', { gate: fadeK });
  } else if (t < ST.navOut + 0.65) {
    /* T1-nav → T1-cruise：
     * - 微地图 19.60–19.80 淡出到 0（与车道同槽，先退净，杜绝同槽叠影）；
     * - 车道 19.85–20.25 淡入；
     * - navCard 单独留到 19.80–20.00 淡出，与车道形成 ≥60ms 交叠（19.85–20.00），
     *   且 19.80–19.85 期间 navCard>0，不再出现 4 帧两边全零空档。 */
    const ms = (t - ST.navOut) * 1000;
    const fadeMap = clamp(ms / 200);
    const fadeNav = clamp((t - (ST.navOut + 0.20)) / 0.20);
    const laneIn = clamp((t - (ST.navOut + 0.25)) / 0.40);
    const alpha = {
      navCard: 1 - fadeNav, map: 1 - fadeMap, lane: laneIn,
      ring: 1, modeTag: 1, cabinWing: 1,
      lyrics: 0, nextLyric: 0, musicWing: 0, timeBig: 0, avatr: 0, greeting: 0, voice: 0, R: 0, hint: 0, max: 0
    };
    o = ops('T1-cruise', { from: 'T1-nav', to: 'T1-cruise', ms: Math.min(ms, 200), alpha, gate: fadeK });
  } else if (t < ST.burst) {
    o = ops('T1-cruise', { gate: smooth(ST.modeIn, ST.modeIn + 0.6, t) * (1 - smooth(ST.park, ST.park + 0.5, t)) * fadeK });
  } else if (t < ST.burst + FILM_T3_IN) {
    /* T1-cruise → T3：信息压到 0.28、座舱翼收、MAX 弹出，车道/灯环位置平滑收向 T3 槽位 */
    const ms = (t - ST.burst) * 1000;
    const u = clamp(ms / 140);
    const p = clamp(ms / 280);
    const alpha = {
      lane: 1 - 0.72 * u, ring: 1 - 0.72 * u, modeTag: 1 - 0.72 * u,
      cabinWing: 1 - smooth(0, 280, ms), max: clamp((ms - 60) / 140),
      lyrics: 0, nextLyric: 0, musicWing: 0, navCard: 0, map: 0, timeBig: 0, avatr: 0, greeting: 0, voice: 0, R: 0, hint: 0
    };
    const m0 = INFO.modeAnchor('T1-cruise'), m1 = INFO.modeAnchor('T3');
    /* 模式标字形交叉淡变放在后半段（140–280ms）：前半段 modeTag α 从 1→0.28 已占 Δα 0.0857/帧，
     * 后半段 α 稳定在 0.28 再换字形，单层 Δα ≤0.034/帧，位置沿用 280ms 线性迁移 ≤6px/帧 */
    const pos = { cardX: lerp(1696, 404, p), laneX: lerp(1250, 1190, p), ringCx: lerp(1153, 1104, p), modeX: lerp(m0.x, m1.x, p), modeY: lerp(m0.y, m1.y, p), modeMix: clamp((ms - 140) / 140) };
    o = ops('T3', { alpha, pos, gate: fadeK, microMode: true });
  } else if (t < ST.burstOver) {
    o = ops('T3', { gate: fadeK, microMode: true });
  } else if (t < ST.burstOver + FILM_T3_OUT) {
    const ms = (t - ST.burstOver) * 1000;
    const u = smooth(80, 360, ms);
    const p = smooth(0, 360, ms);
    const alpha = {
      lane: 0.28 + 0.72 * u, ring: 0.28 + 0.72 * u, modeTag: 0.28 + 0.72 * u,
      cabinWing: u, max: 1 - clamp(ms / 360),
      lyrics: 0, nextLyric: 0, musicWing: 0, navCard: 0, map: 0, timeBig: 0, avatr: 0, greeting: 0, voice: 0, R: 0, hint: 0
    };
    const m0 = INFO.modeAnchor('T3'), m1 = INFO.modeAnchor('T1-cruise');
    /* 模式标字形在 360ms 内 micro→non-micro 交叉淡变（1→0），与位置迁移同窗 */
    const pos = { cardX: lerp(404, 1696, p), laneX: lerp(1190, 1250, p), ringCx: lerp(1104, 1153, p), modeX: lerp(m0.x, m1.x, p), modeY: lerp(m0.y, m1.y, p), modeMix: 1 - clamp(ms / 360) };
    o = ops('T1-cruise', { from: 'T3', to: 'T1-cruise', ms, alpha, pos, gate: fadeK });
  } else {
    /* 驻车：巡航层与 park 主角同窗镜像交叉（32.20–32.90s），任一帧 max(信息, filmParkTime) ≥0.5，
     * 不再出现 1933–1952 全屏 max α<0.5 的空场；尾部 fadeOut 由 fadeK / finish 接管 */
    const parkCross = 1 - smooth(ST.eIn, ST.eIn + 0.7, t);
    o = ops('T1-cruise', { gate: smooth(ST.modeIn, ST.modeIn + 0.6, t) * parkCross * fadeK });
  }
  const st = INFO.evalInfoFrame(o);
  st.ops = o;
  return st;
}

function filmHeroState(t, h) {
  if (t < h.tIn || t > h.tOut + h.dout) return null;
  if (t < h.tOut) return smooth(0, 1, (t - h.tIn) / h.din);
  return 1 - smooth(0, 1, (t - h.tOut) / h.dout);
}

function drawFilmHero(c, t, S) {
  const fadeK = 1 - clamp(S.fade);
  for (const h of FILM_HERO) {
    const a = filmHeroState(t, h);
    if (a == null || a * fadeK <= 0.004) continue;
    const ak = clamp(a * fadeK);
    if (h.micro) {
      const sp = INFO.sprites.get(h.micro);
      if (sp) INFO.sprites.draw(c, h.micro, 404 + sp.visW / 2, 74, 0.76 * ak);
    }
    INFO.sprites.draw(c, h.main, 2016, 152, ak);
    if (h.sub) INFO.sprites.draw(c, h.sub, 2016, 220, 0.9 * ak);
  }
}

/* ---------- 影片氛围层：光场让位 / 发丝线断口 / 水面柔光（均由 INFO envelope 与落位驱动） ---------- */
const band = (px, c, hw) => 1 - smooth(0, 50, Math.abs(px - c) - hw);

function makeInfoEnv(A, pos, microMode) {
  const spHw = (key, fallback) => { const sp = INFO.sprites.get(key); return sp ? sp.visW / 2 : fallback; };
  const timeK = A('timeBig'), lyrK = A('lyrics'), nextK = A('nextLyric'), greetK = A('greeting');
  const musicK = Math.max(A('musicWing'), A('cabinWing'));
  const navK = A('navCard'), mapK = A('map'), laneK = A('lane'), ringK = A('ring'), modeK = A('modeTag');
  const timeHw = spHw('timeBig', 150), lyrHw = spHw('lyric', 260), nextHw = spHw('nextLyric', 190);
  return px => {
    let e = 1;
    if (timeK > 0.01) e *= 1 - 0.85 * timeK * band(px, 2016, timeHw);
    if (lyrK > 0.01) e *= 1 - 0.85 * lyrK * band(px, 2016, lyrHw);
    if (nextK > 0.01) e *= 1 - 0.55 * nextK * band(px, 2016, nextHw);
    if (greetK > 0.01) e *= 1 - 0.55 * greetK * band(px, 2016, spHw('greeting', 220));
    if (musicK > 0.01) e *= 1 - 0.8 * musicK * band(px, 3494, 374);
    if (navK > 0.01) e *= 1 - 0.8 * navK * band(px, pos.cardX + 320, 320);
    if (mapK > 0.01) e *= 1 - 0.8 * mapK * band(px, pos.cardX - 447 + 203, 203);
    if (laneK > 0.01) e *= 1 - 0.8 * laneK * band(px, pos.laneX + 202, 202);
    if (ringK > 0.01) e *= 1 - 0.7 * ringK * band(px, pos.ringCx, 60);
    if (modeK > 0.01) e *= 1 - 0.7 * modeK * band(px, microMode ? 404 : 504, 100);
    return e;
  };
}

function makeInfoGaps(A, pos) {
  const q = [];
  if (A('lane') > 0.01) q.push([pos.laneX, pos.laneX + 404, 20, A('lane')]);
  if (A('map') > 0.01) q.push([pos.cardX - 447 + 20, pos.cardX - 447 + 386, 30, A('map')]);
  if (A('ring') > 0.01) q.push([pos.ringCx - 44, pos.ringCx + 44, 16, A('ring')]);
  if (A('modeTag') > 0.01) q.push([446, 562, 14, A('modeTag')]);
  return q;
}

function drawPool(ctx, cx, hy, rx, col, a) {
  if (a <= 0.003) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, hy, W, SBOT - hy);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(cx, hy + 2);
  ctx.scale(1, 0.12);
  const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  rg.addColorStop(0, rgba(col, a));
  rg.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPools(ctx, t, S, hy, A, pos, microMode) {
  drawPool(ctx, 2016, hy, 540, [120, 214, 236], 0.11 * Math.max(A('lyrics'), A('timeBig')));
  drawPool(ctx, 3494, hy, 300, [255, 232, 208], 0.08 * Math.max(A('musicWing'), A('cabinWing')));
  drawPool(ctx, pos.laneX + 202, hy, 260, [190, 214, 255], 0.08 * A('lane'));
  drawPool(ctx, pos.cardX + 320, hy, 200, [190, 214, 255], 0.07 * Math.max(A('navCard'), A('map')));
  const age = S.M.age, flash = age < 3 ? Math.exp(-age * 3) : 0;
  /* 模式标脚下水面柔光是氛围层：固定中性白，不随模式染色（模式色只在模式标 + 墨框外扩 ≤24px 的瞬时色晕里） */
  drawPool(ctx, microMode ? 404 : 504, hy, 150 + 120 * flash, UI_WARM, (0.09 + 0.2 * flash) * A('modeTag'));
}

/* 原车不可覆盖的三处（仅合成预览用，位置按实拍标定，X 有约 ±20 不确定度）：
 * 车速块（挂 D 档才出现）、顶部指示灯（在系统带内）、左下续航/油量/PWR 条。 */
function drawClusterMock(m, t, S) {
  m.save();
  m.textBaseline = 'alphabetic';
  const green = 'rgba(120,235,170,0.9)';
  m.fillStyle = green;
  for (let i = 0; i < 3; i++) { m.beginPath(); m.roundRect(106 + i * 27, 17, 22, 22, 5); m.fill(); }
  m.font = '500 15px "SairaNorm"';
  m.textAlign = 'center';
  m.fillText('READY', 577, 24);
  const bar = (x0, x1, y, col, k) => { m.fillStyle = 'rgba(255,255,255,0.28)'; m.fillRect(x0, y, x1 - x0, 5); m.fillStyle = col; m.fillRect(x0, y, (x1 - x0) * k, 5); };
  m.textAlign = 'left';
  m.fillStyle = 'rgba(255,255,255,0.92)';
  m.font = '500 20px "SairaNorm"'; m.fillText('98', 108, 250);
  m.font = '400 12px "SairaNorm"'; m.fillText('km', 134, 250);
  m.font = '500 20px "SairaNorm"'; m.fillText('716', 216, 250);
  m.font = '400 12px "SairaNorm"'; m.fillText('km', 254, 250);
  m.font = '500 20px "SairaNorm"'; m.fillText('0', 300, 250);
  m.font = '400 12px "SairaNorm"'; m.fillText('%', 313, 250); m.fillText('PWR', 360, 250);
  bar(62, 157, 256, 'rgba(90,225,140,0.95)', 0.5);
  bar(186, 280, 256, 'rgba(80,170,255,0.95)', 0.55);
  bar(300, 392, 256, 'rgba(255,255,255,0.85)', 0.02);
  if (t >= ST.gear && t < ST.park) {
    m.textAlign = 'center';
    m.font = `500 ${MOCK_FS}px "SairaNorm"`;
    m.fillStyle = 'rgba(255,255,255,0.96)';
    m.fillText(String(Math.round(S.v)), 150, 154);
    m.font = '400 19px "SairaNorm"';
    m.fillStyle = 'rgba(255,255,255,0.72)';
    m.fillText('km/h', 150, 184);
  }
  m.restore();
}

function renderFrame(t, overlay, infoOn = true) {
  const S = surgeState(t), hy = SHZ + S.pitch;
  const info = infoOn ? filmInfoState(t, S) : null;
  const A = info ? info.A : (() => 0);
  const pos = info ? info.pos : { cardX: 1696, laneX: 1250, ringCx: 1153 };
  const microMode = info ? info.microMode : false;
  const ienv = info ? makeInfoEnv(A, pos, microMode) : (() => 1);
  const env = ienv;
  const heroK = (() => { let k = 0; for (const h of FILM_HERO) { const a = filmHeroState(t, h); if (a != null) k = Math.max(k, a); } return k; })();
  const txtK = Math.max(A('timeBig'), A('lyrics'), A('imm'), A('R'), heroK);
  const ptrK = (1 - txtK) * (1 - Math.max(A('navCard'), A('map')));
  const gaps = info ? makeInfoGaps(A, pos) : [];

  g.clearRect(0, 0, W, H);
  drawSky(g, t, S, hy);
  drawAurora(g, t, S, hy);
  drawHorizonGlow(g, t, S, hy, ienv);
  drawGlints(g, t, S, hy, ienv);
  drawRuler(g, t, S, hy, -1, ptrK, env);
  drawFlow(g, t, S, hy, -1, env);
  drawBolts(g, t, hy);
  drawStreaks(g, t, S);

  /* 信息层画进透明 tx：既有 INFO 全套；湿地面只反射背景底 bg，不反射 tx */
  x.clearRect(0, 0, W, H);
  if (info) {
    INFO.drawInfoContent(x, {
      frame: info.frame, pos: info.pos, A: info.A, targetForm: info.targetForm,
      microMode: info.microMode, pair: info.pair, ms: info.ms, t, opts: info.ops
    });
    drawFilmHero(x, t, S);
  }

  m.clearRect(0, 0, W, H);
  m.drawImage(bg, 0, 0);
  drawGround(m, bg, tx, t, S, hy);
  drawRuler(m, t, S, hy, 1, 0, env);
  drawFlow(m, t, S, hy, 1, env);
  bloom(m, S);
  if (info) drawPools(m, t, S, hy, A, pos, microMode);
  const G = { gaps, env: ienv };
  drawReadyRing(m, t, S, hy);
  drawHairline(m, t, S, hy, G);
  drawModeRipple(m, t, S, hy);
  finish(m, t, S, Math.round(t * FPS));
  /* 信息层发丝线锁死：恒定 y172 / 1px / rgba(255,255,255,.12) / shadowBlur0，压在氛围光带之上；
   * 歌词下方的量程短线（x1746–2285 y168–172 带两端圆点）已删除，不再调用 drawGauge */
  if (INFO.drawHairline) INFO.drawHairline(m);
  if (info) m.drawImage(tx, 0, 0);
  drawBayScrim(m);                       // 日间 BAY / BAR 蒙层：仅 ?skin=day&bay=scrim 时生效
  if (overlay) drawClusterMock(m, t, S);
  return S;
}

window.__init = async () => {
  await loadFonts();
  INFO.sprites.init();
  INFO.sprites.define('filmReady', 'READY', { size: 56, wght: 500, track: 0.5, color: '#eef4ff', glow: 'rgba(190,216,255,0.55)', glowBlur: 24 });
  INFO.sprites.define('filmReadySub', '夜路有光', { size: 25, wght: 400, track: 0.34, color: 'rgba(255,255,255,0.9)', shade: true });
  INFO.sprites.define('filmD', 'D', { size: 60, wght: 500, track: 0, color: '#fff6ea', glow: 'rgba(255,200,150,0.6)', glowBlur: 24 });
  INFO.sprites.define('filmParkMicro', 'P · AVATR 06', { size: 18, wght: 400, track: 0.42, color: 'rgba(255,255,255,0.68)', glow: 'rgba(255,214,170,0.4)', glowBlur: 9 });
  INFO.sprites.define('filmParkTime', '21:48', { size: 100, wght: 500, track: 0.02, color: '#fff3e2', glow: 'rgba(255,196,130,0.55)', glowBlur: 28 });
  INFO.sprites.define('filmParkSub', '下次见', { size: 25, wght: 400, track: 0.34, color: 'rgba(255,255,255,0.9)', shade: true });
  /* 影片驾驶模式标：4 个模式（节能/舒适/运动/智能）各自的 36/16 骑线名与 20 微标签，字号/字重/字距/颜色对齐 INFO 模式标 */
  MODES.forEach((md, i) => {
    INFO.sprites.define('fmodeZh:' + i, md.zh, { size: 36, wght: 500, cjkWght: 500, track: 0.16, color: 'rgba(255,246,234,0.96)', shade: true });
    INFO.sprites.define('fmodeEn:' + i, md.en, { size: 16, wght: 500, track: 0.42, color: 'rgba(255,235,206,0.88)', shade: true });
    INFO.sprites.define('fmodeMicro:' + i, md.zh, { size: 20, wght: 500, cjkWght: 500, track: 0.10, color: 'rgba(255,255,255,0.90)' });
  });
  const pc = document.createElement('canvas').getContext('2d');
  pc.font = '500 100px "SairaNorm"';
  const mt = pc.measureText('0');
  MOCK_FS = Math.round(67 / (mt.actualBoundingBoxAscent / 100));
  const N = Math.round(SDUR * 20);
  let iMax = 0, vPeak = 0, bMax = 0, aMax = 0;
  for (let i = 0; i <= N; i++) { const s = surgeState(i / 20); iMax = Math.max(iMax, s.I); vPeak = Math.max(vPeak, s.v); bMax = Math.max(bMax, s.B); aMax = Math.max(aMax, s.acc); }
  return Object.assign(fontProbe(), {
    skin: SKIN, scrim: BAY_SCRIM ? [BAY_SCRIM.edge, ...BAY_SCRIM.win.map(w => [w.id, w.a])] : null, glints: glints.length, ticks: RULER.length, dur: SDUR, vPeak, iMax, bMax, aMax,
    burst: [+ST.burst.toFixed(2), +ST.burstOver.toFixed(2)], bolts: BOLTS.map(b => [+b.t.toFixed(2), Math.round(b.x)]),
    mockFs: MOCK_FS, info: 'INFO'
  });
};
window.__frame = t => { renderFrame(t, false, true); return cv.toDataURL('image/png'); };
window.__frameComp = t => { renderFrame(t, true, true); return cv.toDataURL('image/png'); };
window.__frameField = t => { renderFrame(t, false, false); return cv.toDataURL('image/png'); };

/* 预览：直接打开本页可拖动时间轴；?t=3.2 定格；?overlay=1 叠加原车不可覆盖三处；?skin=day 日间提亮皮；?skin=day&bay=scrim 日间 BAY/BAR 蒙层（默认 2px 羽化，&edge=hard 为硬边）；#play 循环播放 */
(async () => {
  const info = await window.__init();
  const q = new URLSearchParams(location.search), overlay = q.get('overlay') === '1';
  const bar = document.getElementById('bar'), lab = document.getElementById('lab');
  bar.max = SDUR;
  const show = t => { renderFrame(t, overlay, true); bar.value = t; lab.textContent = t.toFixed(2) + 's'; };
  if (q.has('t')) { show(parseFloat(q.get('t'))); return; }
  if (location.hash === '#play') {
    const t0 = performance.now();
    const loop = now => { show(((now - t0) / 1000) % SDUR); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    return;
  }
  bar.addEventListener('input', () => show(parseFloat(bar.value)));
  show(0);
  window.__info = info;
})();
