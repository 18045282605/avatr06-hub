/* 驭光 SURGE v6 · 合成：文字 / 悬浮信息层（沉浸歌词 / 右边缘音乐小卡 / 导航 + 微地图 + 红绿灯）/ 驾驶模式标 / 原车不可覆盖三处示意叠层
 * 信息层版式：微标签（基线 74）· 主信息（地平线上方，基线 152）· 次信息（地面一侧，基线 220）；
 * 微地图、红绿灯、模式标骑在地平线上并遮住发丝线，主信息在湿地面留倒影，整层缓慢起伏并滞后于车身俯仰 —— 悬浮感来自遮挡、倒影与滞后。
 * 专辑封面与曲名不再占主角位，统一收进右边缘小卡。 */
const cv = document.getElementById('cv');
const m = cv.getContext('2d');
const bg = document.createElement('canvas');
bg.width = W; bg.height = H;
const g = bg.getContext('2d');
const tx = document.createElement('canvas');
tx.width = W; tx.height = H;
const x = tx.getContext('2d');

const Y_MICRO = 64, Y_MAIN = 148, Y_SUB = 9;   // 副标骑在发丝线上：基线 = 地平线 + 9
let SPR = null, MOCK_FS = 94;

/* 沉浸歌词：当前句在地平线上方逐字点亮，下一句在地面一侧候场，到点升上来 */
const LYRICS = ['夜色被雨洗得很轻', '路灯一盏一盏后退', '我们踩着光往前飞'];
const LYR_SIZE = 66, LYR_TRACK = 0.1, LYR_SMALL = 42 / 66, LYR_UY = 152, LYR_LY = 220;
const CARD = { cx: 3918, size: 76, title: -14, bars: 26 };      // 右边缘小卡：封面骑线，曲名在线上，电平柱在线下
let LYR = null, LAY = null, coverCv = null;

function buildSprites() {
  const micro = text => makeTextSprite(text, { size: 18, wght: 400, track: 0.42, color: 'rgba(255,255,255,0.68)', glow: 'rgba(255,214,170,0.4)', glowBlur: 9 });
  const sub = (text, track) => makeTextSprite(text, { size: 25, wght: 400, track, color: 'rgba(255,255,255,0.9)', shade: true });
  const main = text => makeTextSprite(text, { size: 100, wght: 500, track: 0.02, color: '#fff3e2', glow: 'rgba(255,196,130,0.55)', glowBlur: 28 });
  SPR = {
    micro: micro('AVATR 06'),
    aMain: main('21:47'),
    aSub: sub('晚上好 · 雨夜 18°C', 0.2),
    bMain: makeTextSprite('READY', { size: 56, wght: 500, track: 0.5, color: '#eef4ff', glow: 'rgba(190,216,255,0.55)', glowBlur: 24 }),
    bSub: sub('夜路有光', 0.34),
    dMain: makeTextSprite('D', { size: 60, wght: 500, track: 0, color: '#fff6ea', glow: 'rgba(255,200,150,0.6)', glowBlur: 24 }),
    eMicro: micro('P · AVATR 06'),
    eMain: main('21:48'),
    eSub: sub('下次见', 0.34),
    track: makeTextSprite('夜航 · 雾屿', { size: 20, wght: 400, track: 0.3, color: 'rgba(255,255,255,0.92)', glow: 'rgba(190,216,255,0.4)', glowBlur: 8 }),
    max: makeTextSprite('MAX', { size: 16, wght: 500, track: 0.5, color: '#fff6e0', shade: true, glow: 'rgba(255,214,150,0.8)', glowBlur: 12 }),
    navLabel: makeTextSprite('前方 · 右转', { size: 20, wght: 400, track: 0.3, color: 'rgba(255,255,255,0.66)', glow: 'rgba(190,216,255,0.35)', glowBlur: 8 }),
    road: makeTextSprite('星澜路', { size: 34, wght: 400, cjkWght: 400, track: 0.16, color: 'rgba(255,255,255,0.88)', shade: true }),
    unit: makeTextSprite('m', { size: 30, wght: 400, track: 0, color: 'rgba(255,255,255,0.64)' }),
    goLabel: makeTextSprite('绿灯', { size: 30, wght: 400, cjkWght: 400, track: 0.2, color: rgba(GO, 0.96), glow: rgba(GO, 0.5), glowBlur: 10 }),
    lightLabel: makeTextSprite('前方路口', { size: 18, wght: 400, track: 0.3, color: 'rgba(255,255,255,0.58)' }),
    dist: {}, light: {}, mode: []
  };
  for (let d = NAV.d0; d >= NAV.dMin; d -= 5) SPR.dist[d] = makeTextSprite(String(d), { size: 88, wght: 500, track: 0.02, color: '#f6f8ff', glow: 'rgba(190,216,255,0.45)', glowBlur: 18 });
  for (let n = 1; n <= LIGHT_N; n++) SPR.light[n] = makeTextSprite(String(n), { size: 42, wght: 500, track: 0, color: '#f4fffb', shade: true });
  const pcLight = document.createElement('canvas').getContext('2d');
  pcLight.font = '500 42px "SairaWide"';
  for (let n = 1; n <= LIGHT_N; n++) {
    const mt = pcLight.measureText(String(n));
    SPR.light[n].inkBase = (mt.actualBoundingBoxAscent - mt.actualBoundingBoxDescent) / 2;   // 基线偏移：墨框中心对环心
  }
  for (const M of MODES) SPR.mode.push({
    zh: makeTextSprite(M.zh, { size: 36, wght: 500, cjkWght: 500, track: 0.16, color: rgba(M.text), shade: true }),
    en: makeTextSprite(M.en, { size: 16, wght: 500, track: 0.42, color: rgba(M.col, 0.88), shade: true })
  });
  /* 歌词两态：未唱 = 冷白满亮（与时间数字同一亮度档，不再用半透明压暗）；唱到 = 叠一层暖白辉光 */
  const lyrBase = { size: LYR_SIZE, wght: 400, cjkWght: 400, track: 0 };
  LYR = LYRICS.map(line => line.split('').map(ch => ({
    dim: makeTextSprite(ch, { ...lyrBase, color: '#f4f7ff', shade: true }),
    lit: makeTextSprite(ch, { ...lyrBase, color: '#fff3e2', glow: 'rgba(255,196,130,0.55)', glowBlur: 24 })
  })));
  const cjk = LYR_SIZE * 0.94, adv = LYR[0][0].dim.visW + LYR_TRACK * cjk, textW = adv * (LYR[0].length - 1) + LYR[0][0].dim.visW;
  LAY = { x0: SCX - textW / 2, xc: SCX, hw: textW / 2, textW };
  /* 合成预览里的车速字号：按实测数字高 67 反推 */
  const pc = document.createElement('canvas').getContext('2d');
  pc.font = '500 100px "SairaNorm"';
  const mt = pc.measureText('0');
  MOCK_FS = Math.round(67 / (mt.actualBoundingBoxAscent / 100));
}

/* 程序化专辑封面（虚构曲目《夜航》）：月、海平线、一片三角帆；降饱和到暖白，不再做全片唯一的冷色块 */
function buildCover() {
  const N = 256, c = document.createElement('canvas');
  c.width = c.height = N;
  const k = c.getContext('2d');
  const gr = k.createLinearGradient(0, 0, 0, N);
  gr.addColorStop(0, '#0e0d0e'); gr.addColorStop(0.62, '#231f1d'); gr.addColorStop(1, '#100e0e');
  k.fillStyle = gr;
  k.fillRect(0, 0, N, N);
  const rg = k.createRadialGradient(N * 0.4, N * 0.42, 0, N * 0.4, N * 0.42, N * 0.3);
  rg.addColorStop(0, 'rgba(255,248,238,0.95)'); rg.addColorStop(0.7, 'rgba(240,216,190,0.9)'); rg.addColorStop(1, 'rgba(226,198,170,0)');
  k.fillStyle = rg;
  k.beginPath(); k.arc(N * 0.4, N * 0.42, N * 0.3, 0, Math.PI * 2); k.fill();
  k.fillStyle = 'rgba(14,12,12,0.86)';
  k.fillRect(0, N * 0.62, N, N * 0.38);
  const rf = k.createLinearGradient(0, N * 0.62, 0, N);
  rf.addColorStop(0, 'rgba(255,228,200,0.5)'); rf.addColorStop(1, 'rgba(255,228,200,0)');
  k.fillStyle = rf;
  k.fillRect(N * 0.33, N * 0.62, N * 0.14, N * 0.38);
  k.fillStyle = 'rgba(255,240,226,0.55)';
  k.fillRect(0, N * 0.62, N, 2);
  k.fillStyle = '#fff8ee';
  k.beginPath(); k.moveTo(N * 0.7, N * 0.62); k.lineTo(N * 0.7, N * 0.42); k.lineTo(N * 0.82, N * 0.62); k.closePath(); k.fill();
  coverCv = c;
}

/* 主角坑位固定同位置接力：21:47 → READY → D → 21:48 */
function textPlan(t) {
  const mk = (micro, main, sub, tIn, tOut, din, dout) => ({
    micro, main, sub,
    stTop: micro ? textState(t, tIn + 0.12, tOut, din, dout) : null,
    stMain: main ? textState(t, tIn, tOut, din, dout) : null,
    stSub: sub ? textState(t, tIn + 0.25, tOut, din, dout) : null
  });
  return [
    mk(SPR.micro, SPR.aMain, SPR.aSub, ST.aIn, ST.aOut, 0.55, 0.42),
    mk(SPR.micro, SPR.bMain, SPR.bSub, ST.bIn, ST.bOut, 0.5, 0.42),
    mk(null, SPR.dMain, null, ST.gear, ST.dOut, 0.16, 0.36),
    mk(SPR.eMicro, SPR.eMain, SPR.eSub, ST.eIn, ST.eOut, 0.7, 0.42)
  ];
}

/* 主角文字身后把光流压下来，保证读数干净 */
function makeTextEnv(plan) {
  let a = 0, hw = 0;
  for (const p of plan) if (p.stMain) { a = Math.max(a, p.stMain.a); hw = Math.max(hw, p.main.visW / 2); }
  return px => 1 - 0.8 * a * (1 - smooth(hw + 40, hw + 280, Math.abs(px - SCX)));
}

/* 悬浮信息层身后，光流、光斑、刻度同样让位：歌词块 / 音乐小卡 / 微地图 / 转向 / 红绿灯 / 驾驶模式标 */
const band = (px, c, hw) => 1 - smooth(0, 50, Math.abs(px - c) - hw);
function makeInfoEnv(S) {
  const mk = S.music, nv = S.nav, md = S.modeEnv;
  return px => {
    let e = 1;
    if (mk > 0.01) { e *= 1 - 0.85 * mk * band(px, LAY.xc, LAY.hw); e *= 1 - 0.8 * mk * band(px, CARD.cx - 60, 130); }
    if (nv > 0.01) { e *= 1 - 0.8 * nv * band(px, MAP.x + MAP.w / 2, MAP.w / 2); e *= 1 - 0.8 * nv * band(px, SCX, NAV.hw); e *= 1 - 0.8 * nv * band(px, LIGHT_X + 50, 110); }
    if (md > 0.01) e *= 1 - 0.7 * md * band(px, MODE_X, 84);
    return e;
  };
}

/* 发丝线与量程在悬浮物处断开：[x0, x1, 淡入宽度, 强度] */
function makeGaps(S) {
  const q = [];
  if (S.music > 0.01) q.push([CARD.cx - CARD.size / 2 - 10, CARD.cx + CARD.size / 2 + 10, 14, S.music]);
  if (S.nav > 0.01) { q.push([MAP.x + 30, MAP.x + MAP.w - 30, 30, S.nav]); q.push([LIGHT_X - 46, LIGHT_X + 46, 16, S.nav]); }
  if (S.modeEnv > 0.01) q.push([MODE_X - 36, MODE_X + 36, 14, S.modeEnv]);
  return q;
}

function drawHeroText(plan) {
  for (const p of plan) {
    if (p.stTop) drawSprite(x, p.micro, SCX + p.stTop.drift, Y_MICRO, p.stTop.a, p.stTop.blur, p.stTop.sx);
    if (p.stMain) drawSprite(x, p.main, SCX + p.stMain.drift, Y_MAIN, p.stMain.a, p.stMain.blur, p.stMain.sx);
  }
}

function drawSubText(plan, hy) {
  let gap = 0;
  for (const p of plan) {
    if (!p.stSub) continue;
    drawSprite(m, p.sub, SCX + p.stSub.drift, hy + Y_SUB, p.stSub.a, p.stSub.blur, p.stSub.sx);
    gap = (p.sub.visW / 2 + 34) * p.stSub.a;
  }
  return gap;
}

/* 悬浮物在水面投下的一片柔光（只落在地面一侧） */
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
function drawPools(ctx, t, S, hy) {
  drawPool(ctx, LAY.xc, hy, 540, [120, 214, 236], 0.11 * S.music);
  drawPool(ctx, CARD.cx, hy, 150, [255, 232, 208], 0.08 * S.music);
  drawPool(ctx, SCX, hy, 400, [190, 214, 255], 0.09 * S.nav);
  const age = S.M.age, flash = age < 3 ? Math.exp(-age * 3) : 0;
  drawPool(ctx, MODE_X, hy, 150 + 120 * flash, MODES[S.M.b].col, (0.09 + 0.2 * flash) * S.modeEnv);
}

/* ---------- 沉浸歌词 ---------- */
function drawLyricChars(ctx, chars, baseY, scale, alphaFn, litFn) {
  ctx.save();
  ctx.translate(LAY.x0, baseY);
  ctx.scale(scale, scale);
  const adv = chars[0].dim.visW * (1 + LYR_TRACK);
  for (let j = 0; j < chars.length; j++) {
    const a = alphaFn(j);
    if (a <= 0.004) continue;
    const dim = chars[j].dim, lit = chars[j].lit, k = litFn ? clamp(litFn(j)) : 0;
    ctx.globalAlpha = clamp(a);
    ctx.drawImage(dim.cv, j * adv + dim.visW / 2 - dim.w / 2, -dim.baseY);
    if (k > 0.004) {
      ctx.globalAlpha = clamp(a * k);
      ctx.drawImage(lit.cv, j * adv + lit.visW / 2 - lit.w / 2, -lit.baseY);
    }
  }
  ctx.restore();
}

/* layer 1：主歌词；2：地面一侧候场的下一句 */
function drawMusic(t, S, layer) {
  const out = 1 - smooth(ST.musicOut, ST.musicOut + 0.45, t);
  if (t < ST.musicIn || out <= 0.004) return;
  const L = ST.lyric, fyG = S.fy * 0.5;                           // 地面一侧的次信息跟着水面
  if (layer === 2) {                                              // 候场的下一句：画在地面一侧
    for (let i = 1; i < LYR.length; i++) {
      if (t >= L[i]) continue;
      const a = smooth(L[i - 1] + 0.5, L[i - 1] + 0.9, t) * 0.62 * out;
      if (a > 0.004) drawLyricChars(m, LYR[i], LYR_LY + fyG, LYR_SMALL, () => a);
    }
    return;
  }
  const fy = S.fy + 0.8 * Math.exp(-((t - ST.accelEnd) / BEAT - Math.floor((t - ST.accelEnd) / BEAT)) * 6);   // 主信息随拍轻浮
  for (let i = 0; i < LYR.length; i++) {
    const next = i < LYR.length - 1 ? L[i + 1] : ST.musicOut;
    if (t < L[i]) continue;
    if (t < next) {
      const p = i === 0 ? 1 : easeOut((t - L[i]) / 0.45);                 // 升到主位
      const chars = j => (i === 0 ? smooth(0, 0.28, t - (L[0] + 0.02 + j * 0.06)) : smooth(0, 0.24, t - L[i])) * out;
      const lit = j => smooth(0, 0.2, t - (L[i] + 0.32 + j * 0.11));             // 逐字点亮
      drawLyricChars(m, LYR[i], lerp(LYR_LY + fyG, LYR_UY + fy, p), lerp(LYR_SMALL, 1, p), chars, lit);
    } else if (t < next + 0.3) {
      const e = (t - next) / 0.3;                                         // 退场
      drawLyricChars(m, LYR[i], LYR_UY + fy - 12 * e, 1, () => (1 - e) * out);
    }
  }
}

/* 右边缘音乐小卡：封面骑线（发丝线在卡处断开），曲名在线上、电平柱在线下；画进文字层，湿地面留倒影 */
function drawMusicCard(t, S, hy) {
  const out = 1 - smooth(ST.musicOut, ST.musicOut + 0.45, t);
  if (t < ST.musicIn || out <= 0.004) return;
  const kin = smooth(ST.musicIn, ST.musicIn + 0.6, t), beat = (t - ST.accelEnd) / BEAT;
  const pulse = Math.exp(-(beat - Math.floor(beat)) * 6), fy = S.fy * 0.6, k = clamp(kin * out);
  const cs = CARD.size / 2, rx = CARD.cx - cs - 18;            // 曲名右对齐到封面左缘
  x.save();
  x.globalAlpha = k;
  x.translate(CARD.cx, hy + fy + 8 * (1 - easeOut(kin)));
  const sc = 0.92 + 0.08 * easeOut(kin) + 0.02 * pulse;
  x.scale(sc, sc);
  x.beginPath();
  x.roundRect(-cs, -cs, CARD.size, CARD.size, CARD.size * 0.18);
  x.clip();
  x.imageSmoothingEnabled = true;
  x.imageSmoothingQuality = 'high';
  x.drawImage(coverCv, -cs, -cs, CARD.size, CARD.size);
  x.restore();
  x.save();
  x.fillStyle = 'rgba(255,255,255,0.76)';
  const rate = [1, 2, 1.5, 3], ph = [0, 1.3, 2.6, 0.7];
  for (let i = 0; i < 4; i++) {
    const h = 4 + 9 * (0.5 + 0.5 * Math.sin(Math.PI * 2 * beat * rate[i] + ph[i]));
    x.globalAlpha = clamp(k * (0.5 + 0.4 * pulse));
    x.fillRect(rx - 26 + i * 6.5, hy + CARD.bars + fy - h, 2.4, h);
  }
  x.restore();
  drawSprite(x, SPR.track, rx - SPR.track.visW / 2, hy + CARD.title + fy, 0.92 * k);
}

/* ---------- 导航：转向 + 微地图 + 红绿灯倒计时（全部无壳，直接浮在光场上） ---------- */
const NAV = { d0: 320, dMin: 215, speed: 50 / 3.6, arrowW: 56, gap: 36, hw: 185 };   // 距离按巡航车速实时递减
const MAP_S = 1.3, MAP = { x: 1209, y: 74, w: 406, h: 135, lw: 312, lh: 104, cx: 156, turn: 33, pxPerM: 1 / 6 };   // 逻辑坐标 312×104，×1.3 输出
let mapCv = null;
const distAt = t => NAV.d0 - NAV.speed * Math.max(0, t - ST.navIn);

function drawTurnArrow(ctx, cx, cy, alpha, dx) {
  if (alpha <= 0.004) return;
  const x0 = -15 + dx, yb = 20, yt = -4, r = 12;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1.6, 1.6);
  ctx.globalAlpha = clamp(alpha);
  ctx.strokeStyle = '#f6f8ff';
  ctx.fillStyle = '#f6f8ff';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(190,216,255,0.5)';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.moveTo(x0, yb);
  ctx.lineTo(x0, yt);
  ctx.arc(x0 + r, yt, r, Math.PI, Math.PI * 1.5);
  ctx.lineTo(x0 + r + 10, yt - r);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x0 + r + 20, yt - r); ctx.lineTo(x0 + r + 8, yt - r - 9.5); ctx.lineTo(x0 + r + 8, yt - r + 9.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

let mapHi = null;
function drawMiniMap(ctx, t, S) {
  const k = S.nav;
  if (k <= 0.004) return;
  if (!mapCv) { mapCv = document.createElement('canvas'); mapCv.width = MAP.w; mapCv.height = MAP.h; }
  if (!mapHi) { mapHi = document.createElement('canvas'); mapHi.width = MAP.w * 3; mapHi.height = MAP.h * 3; }
  const c = mapCv.getContext('2d');
  const hc = mapHi.getContext('2d');
  const SS = 3;
  hc.setTransform(1, 0, 0, 1, 0, 0);
  hc.clearRect(0, 0, mapHi.width, mapHi.height);
  hc.setTransform(SS * MAP_S, 0, 0, SS * MAP_S, 0, 0);
  hc.lineCap = 'butt'; hc.lineJoin = 'round';
  hc.globalCompositeOperation = 'source-over';
  hc.shadowBlur = 0;
  /* 1) 支路 1.0 / α0.09 */
  hc.strokeStyle = 'rgba(200,220,255,0.09)'; hc.lineWidth = 1;
  hc.beginPath();
  for (const x of [24, 48, 100, 124, 184, 208, 264, 288]) { hc.moveTo(x, 4); hc.lineTo(x, 100); }
  for (const y of [16, 54, 88]) { hc.moveTo(4, y); hc.lineTo(308, y); }
  hc.stroke();
  /* 2) 次干道 1.4 / α0.17 */
  hc.strokeStyle = 'rgba(200,220,255,0.17)'; hc.lineWidth = 1.4;
  hc.beginPath();
  for (const x of [74, 240]) { hc.moveTo(x, 4); hc.lineTo(x, 100); }
  hc.moveTo(4, 72); hc.lineTo(308, 72);
  hc.stroke();
  /* 3) 主干道 2.0 / α0.28 */
  hc.strokeStyle = 'rgba(200,220,255,0.28)'; hc.lineWidth = 2;
  hc.beginPath();
  hc.moveTo(156, 4); hc.lineTo(156, 100);
  hc.moveTo(4, 33); hc.lineTo(308, 33);
  hc.stroke();
  /* 4) 主干道车道虚线 1.0 / 实5空5 / α0.22 */
  hc.strokeStyle = 'rgba(200,220,255,0.22)'; hc.lineWidth = 1; hc.setLineDash([5, 5]);
  hc.beginPath();
  hc.moveTo(156, 4); hc.lineTo(156, 100);
  hc.moveTo(4, 33); hc.lineTo(308, 33);
  hc.stroke();
  hc.setLineDash([]);
  /* 5) 路口示意：右转路口 (156,33) 南进口斑马线 + 停止线 */
  hc.strokeStyle = 'rgba(200,220,255,0.30)'; hc.lineWidth = 1.2;
  hc.beginPath();
  for (const y of [41, 44.5, 48]) { hc.moveTo(146, y); hc.lineTo(166, y); }
  hc.stroke();
  hc.strokeStyle = 'rgba(200,220,255,0.34)'; hc.lineWidth = 1.2;
  hc.beginPath(); hc.moveTo(146, 50.5); hc.lineTo(166, 50.5); hc.stroke();
  /* 6) 路线：起点底部 (156,104) 向北，右转圆角 r8，向东至 (292,33) */
  const carY = MAP.turn + distAt(t) * MAP.pxPerM;
  const RR = 8;
  const remainPath = () => {
    hc.beginPath();
    hc.moveTo(MAP.cx, carY);
    hc.lineTo(MAP.cx, MAP.turn + RR);
    hc.arcTo(MAP.cx, MAP.turn, MAP.cx + RR, MAP.turn, RR);
    hc.lineTo(292, MAP.turn);
  };
  hc.save();
  hc.lineCap = 'round'; hc.lineJoin = 'round';
  hc.strokeStyle = 'rgba(255,244,226,0.10)'; hc.lineWidth = 5.5; remainPath(); hc.stroke();
  /* 已走段：淡 */
  hc.strokeStyle = 'rgba(255,244,226,0.30)'; hc.lineWidth = 2.2;
  hc.beginPath(); hc.moveTo(MAP.cx, MAP.lh); hc.lineTo(MAP.cx, carY); hc.stroke();
  /* 剩余段：亮 */
  hc.strokeStyle = 'rgba(255,244,226,0.95)'; hc.lineWidth = 3.2;
  hc.shadowColor = 'rgba(255,214,170,0.9)';
  hc.shadowBlur = 8;
  remainPath(); hc.stroke();
  hc.shadowBlur = 0;
  hc.restore();
  /* 7) 终点：光晕 + 环 + 芯点 */
  const dg = hc.createRadialGradient(292, MAP.turn, 0, 292, MAP.turn, 13);
  dg.addColorStop(0, 'rgba(255,244,226,0.16)'); dg.addColorStop(1, 'rgba(255,244,226,0)');
  hc.fillStyle = dg; hc.beginPath(); hc.arc(292, MAP.turn, 13, 0, Math.PI * 2); hc.fill();
  hc.strokeStyle = 'rgba(255,255,255,0.90)'; hc.lineWidth = 1.5;
  hc.beginPath(); hc.arc(292, MAP.turn, 4.5, 0, Math.PI * 2); hc.stroke();
  hc.fillStyle = 'rgba(255,255,255,0.95)';
  hc.beginPath(); hc.arc(292, MAP.turn, 1.6, 0, Math.PI * 2); hc.fill();
  /* 每秒一圈涟漪 */
  const u = ((t - ST.navIn) / 1.4) % 1, tp = u < 0.5 ? Math.sin(Math.PI * u * 2) * 0.5 : 0;
  hc.strokeStyle = `rgba(255,236,206,${(0.7 * tp).toFixed(3)})`;
  hc.lineWidth = 1.2;
  hc.beginPath(); hc.arc(MAP.cx, MAP.turn, 5 + 6 * tp, 0, Math.PI * 2); hc.stroke();
  /* 8) 车标光晕 + 三角 */
  const hg = hc.createRadialGradient(MAP.cx, carY, 0, MAP.cx, carY, 18);
  hg.addColorStop(0, 'rgba(255,244,226,0.34)');
  hg.addColorStop(1, 'rgba(255,244,226,0)');
  hc.fillStyle = hg;
  hc.beginPath(); hc.arc(MAP.cx, carY, 18, 0, Math.PI * 2); hc.fill();
  hc.fillStyle = '#ffffff';
  hc.beginPath(); hc.moveTo(MAP.cx, carY - 7); hc.lineTo(MAP.cx + 5, carY + 5); hc.lineTo(MAP.cx, carY + 2.2); hc.lineTo(MAP.cx - 5, carY + 5); hc.closePath(); hc.fill();
  /* 3× 超采样降采样到 1× */
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, MAP.w, MAP.h);
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.drawImage(mapHi, 0, 0, MAP.w, MAP.h);
  /* 无壳：四周渐隐，融进光场 */
  c.globalCompositeOperation = 'destination-in';
  let mg = c.createLinearGradient(0, 0, MAP.w, 0);
  mg.addColorStop(0, 'rgba(0,0,0,0)'); mg.addColorStop(0.14, 'rgba(0,0,0,1)'); mg.addColorStop(0.86, 'rgba(0,0,0,1)'); mg.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = mg;
  c.fillRect(0, 0, MAP.w, MAP.h);
  mg = c.createLinearGradient(0, 0, 0, MAP.h);
  mg.addColorStop(0, 'rgba(0,0,0,0)'); mg.addColorStop(0.15, 'rgba(0,0,0,1)'); mg.addColorStop(0.76, 'rgba(0,0,0,1)'); mg.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = mg;
  c.fillRect(0, 0, MAP.w, MAP.h);
  c.globalCompositeOperation = 'source-over';
  ctx.save();
  ctx.globalAlpha = clamp(k);
  ctx.drawImage(mapCv, MAP.x - 14 * (1 - easeOut(k)), MAP.y + S.fy * 0.5);
  ctx.restore();
}

/* 红绿灯倒计时：细环骑在发丝线上（线在环处断开），标签骑线上下；每秒一圈涟漪 */
function drawLight(ctx, t, S, hy) {
  const k = S.lightK;
  if (k <= 0.004) return;
  const cx = LIGHT_X, cy = hy, r = 36, LW = 3.6, GAP = 24, SWEEP = (360 - GAP) * Math.PI / 180;
  const a0 = (-90 + GAP / 2) * Math.PI / 180;
  const frac = clamp(S.lightLeft / LIGHT_N), pulse = Math.exp(-S.lightTick * 5), age = S.lightTick;
  ctx.save();
  ctx.globalAlpha = clamp(k);
  ctx.lineCap = 'butt';
  /* 暗轨（336° 内，与亮弧共用 12 点 24° 缺口） */
  ctx.strokeStyle = rgba(GO, 0.22);
  ctx.lineWidth = LW;
  ctx.beginPath(); ctx.arc(cx, cy, r, a0, a0 + SWEEP); ctx.stroke();
  /* 亮弧：自缺口右侧顺时针，剩余比例 */
  if (frac > 1e-4) {
    ctx.strokeStyle = rgba(GO, 0.95);
    ctx.lineWidth = LW;
    ctx.shadowColor = rgba(GO, 0.8);
    ctx.shadowBlur = 14 + 12 * pulse;
    ctx.beginPath(); ctx.arc(cx, cy, r, a0, a0 + SWEEP * frac); ctx.stroke();
    ctx.shadowBlur = 0;
  }
  if (age < 0.7) {                                           // 每秒一圈涟漪
    const e = 1 - age / 0.7;
    ctx.strokeStyle = rgba(GO, 0.5 * e * e);
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(cx, cy, r + 6 + 30 * easeOut(age / 0.7), 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
  const n = clamp(Math.ceil(S.lightLeft), 1, LIGHT_N);
  drawSprite(ctx, SPR.light[n], cx, cy + SPR.light[n].inkBase, k);
  drawSprite(ctx, SPR.goLabel, cx + r + 20 + SPR.goLabel.visW / 2, cy - 12, 0.94 * k);
  drawSprite(ctx, SPR.lightLabel, cx + r + 20 + SPR.lightLabel.visW / 2, cy + 28, 0.62 * k);
}

function drawNav(ctx, t, S, hy) {
  const k = S.nav;
  if (k <= 0.004) return;
  const fy = S.fy;
  const numW = SPR.dist[NAV.d0].visW, total = NAV.arrowW + NAV.gap + numW + 12 + SPR.unit.visW;
  const left = SCX - total / 2, numL = left + NAV.arrowW + NAV.gap, numR = numL + numW, e = easeOut(k);
  const d = clamp(Math.round(distAt(t) / 5) * 5, NAV.dMin, NAV.d0), sp = SPR.dist[d];
  const u = ((t - ST.navIn) / 1.4) % 1, nudge = u < 0.5 ? Math.sin(Math.PI * u * 2) * (1 - u * 2) : 0;
  drawTurnArrow(ctx, left + NAV.arrowW / 2 - 14 * (1 - e), 132 + fy, k, 5 * nudge);
  drawSprite(ctx, sp, numR - sp.visW / 2, 160 + fy, k);
  drawSprite(ctx, SPR.unit, numR + 12 + SPR.unit.visW / 2, 160 + fy, 0.9 * k);
  drawSprite(ctx, SPR.navLabel, numL + SPR.navLabel.visW / 2, 74 + fy, 0.9 * k);
  drawSprite(ctx, SPR.road, numL + SPR.road.visW / 2, 218 + fy * 0.5, 0.92 * k);
  drawMiniMap(ctx, t, S);
  drawLight(ctx, t, S, hy);
}

/* ---------- 驾驶模式标：骑在发丝线上，行驶中常驻 ----------
 * 线上三枚三角是档位（节能 1 / 舒适 2 / 运动 3），线上是中文名、线下是英文名；
 * 切换时旧名向左擦出、新名自右擦入，三角逐枚弹出，同时涟漪与脉冲沿发丝线带出新模式。 */
const backOut = u => { u = clamp(u); const c1 = 1.70158; return 1 + (c1 + 1) * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); };
function drawMode(ctx, t, S, hy) {
  const k = S.modeEnv;
  if (k <= 0.004) return;
  const M = S.M, age = M.age, sw = age < 3, cur = MODES[M.b];
  if (sw && age < 1.2) {                                           // 切换瞬间：模式标自身亮一下
    const e = Math.exp(-age * 3.2);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(MODE_X, hy);
    ctx.scale(1, 0.42);
    const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, 150);
    rg.addColorStop(0, rgba(cur.col, 0.3 * e * k));
    rg.addColorStop(1, rgba(cur.col, 0));
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(0, 0, 150, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  const tri = (i, mode, al, sc) => {
    if (al <= 0.004) return;
    const lit = i < MODES[mode].pips, cx = MODE_X + (i - 1) * 19, hw = 6.5 * sc, hgt = 12 * sc;
    ctx.save();
    if (lit) { ctx.shadowColor = rgba(MODES[mode].col, 0.9 * al * k); ctx.shadowBlur = 8; }
    ctx.fillStyle = rgba(lit ? MODES[mode].col : [255, 255, 255], clamp((lit ? 0.96 : 0.2) * al * k));
    ctx.beginPath();
    ctx.moveTo(cx - hw, hy - 1.5); ctx.lineTo(cx + hw, hy - 1.5); ctx.lineTo(cx, hy - 1.5 - hgt);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  if (sw) {
    const out = 1 - smooth(0, 0.14, age);
    for (let i = 0; i < 3; i++) tri(i, M.a, out, 1 - 0.3 * (1 - out));
    for (let i = 0; i < 3; i++) { const u = (age - 0.1 - i * 0.07) / 0.3; tri(i, M.b, clamp(u * 3), u <= 0 ? 0 : backOut(u)); }
  } else for (let i = 0; i < 3; i++) tri(i, M.b, 1, 1);
  const name = (key, baseY, d) => {
    if (sw) {
      const o = smooth(d, d + 0.24, age), i = easeOut(clamp((age - 0.14 - d) / 0.45));
      drawSprite(ctx, SPR.mode[M.a][key], MODE_X - 20 * easeIn(o), baseY, k * (1 - o), 18 * o);
      drawSprite(ctx, SPR.mode[M.b][key], MODE_X + 16 * (1 - i), baseY, k * i, 22 * (1 - i));
    } else drawSprite(ctx, SPR.mode[M.b][key], MODE_X, baseY, k);
  };
  name('zh', hy - 16, 0);
  name('en', hy + 30, 0.04);
}

/* 爆表态：量程冲破轨道后，端帽旁闪出 MAX */
function drawMax(ctx, t, S, hy) {
  if (S.B <= 0.01) return;
  const fr = Math.floor(t * 60);
  for (const dir of [-1, 1]) drawSprite(ctx, SPR.max, SCX + dir * 572, hy - 14, S.B * (0.65 + 0.35 * hash1(fr * 5.3 + dir)), 0, 1);
}

/* 原车不可覆盖的三处（仅合成预览用，位置按实拍标定，X 有约 ±20 不确定度）：
 * 车速块（挂 D 档才出现）、顶部指示灯（在系统带内）、左下续航/油量/PWR 条。
 * 其余原车元素（SR 场景、限速圈、智驾三角、D 档位、时间温度、胎压、导航）都在可写区，被我方底层覆盖，不画。 */
function drawClusterMock(m, t, S) {
  m.save();
  m.textBaseline = 'alphabetic';
  const green = 'rgba(120,235,170,0.9)';
  m.fillStyle = green;
  for (let i = 0; i < 3; i++) { m.beginPath(); m.roundRect(106 + i * 27, 17, 22, 22, 5); m.fill(); }
  m.font = '500 15px "SairaNorm"';
  m.textAlign = 'center';
  m.fillText('READY', 577, 24);
  /* 左下条：续航 / 油量 / PWR */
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
  /* 车速：挂 D 档才出现 */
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

function renderFrame(t, overlay) {
  const S = surgeState(t), hy = SHZ + S.pitch, plan = textPlan(t);
  const env0 = makeTextEnv(plan), ienv = makeInfoEnv(S), env = px => env0(px) * ienv(px);
  let subA = 0, mainA = 0;
  for (const p of plan) { if (p.stSub) subA = Math.max(subA, p.stSub.a); if (p.stMain) mainA = Math.max(mainA, p.stMain.a); }
  const ptrK = (1 - mainA) * (1 - subA) * (1 - S.music) * (1 - S.nav);
  const gaps = makeGaps(S);
  g.clearRect(0, 0, W, H);
  drawSky(g, t, S, hy);
  drawAurora(g, t, S, hy);
  drawHorizonGlow(g, t, S, hy, ienv);
  drawGlints(g, t, S, hy, ienv);
  drawRuler(g, t, S, hy, -1, ptrK, env);
  drawFlow(g, t, S, hy, -1, env);
  drawBolts(g, t, hy);
  drawStreaks(g, t, S);
  x.clearRect(0, 0, W, H);
  drawHeroText(plan);
  drawMusicCard(t, S, hy);               // 封面画进文字层：遮住光条，也在湿地面留下倒影
  m.clearRect(0, 0, W, H);
  m.drawImage(bg, 0, 0);
  drawGround(m, bg, tx, t, S, hy);
  drawRuler(m, t, S, hy, 1, 0, env);
  drawFlow(m, t, S, hy, 1, env);
  bloom(m, S);
  drawPools(m, t, S, hy);
  const subGap = drawSubText(plan, hy);
  if (subGap > 1) gaps.push([SCX - subGap, SCX + subGap, 40, 1]);
  const G = { gaps, env: ienv };
  drawReadyRing(m, t, S, hy);
  drawHairline(m, t, S, hy, G);
  drawGauge(m, t, S, hy, G);
  drawMusic(t, S, 1);                    // 主歌词：光条上方
  drawMusic(t, S, 2);                    // 候场的下一句：地面一侧
  drawModeRipple(m, t, S, hy);
  drawNav(m, t, S, hy);
  drawMode(m, t, S, hy);
  drawMax(m, t, S, hy);
  m.drawImage(tx, 0, 0);
  finish(m, t, S, Math.round(t * FPS));
  drawBayScrim(m);                       // 日间 BAY / BAR 蒙层：仅 ?skin=day&bay=scrim 时生效
  if (overlay) drawClusterMock(m, t, S);
  return S;
}

window.__init = async () => {
  await loadFonts();
  buildSprites();
  buildCover();
  const N = Math.round(SDUR * 20);
  let iMax = 0, vPeak = 0, bMax = 0, aMax = 0;
  for (let i = 0; i <= N; i++) { const s = surgeState(i / 20); iMax = Math.max(iMax, s.I); vPeak = Math.max(vPeak, s.v); bMax = Math.max(bMax, s.B); aMax = Math.max(aMax, s.acc); }
  return Object.assign(fontProbe(), {
    skin: SKIN, scrim: BAY_SCRIM ? [BAY_SCRIM.edge, ...BAY_SCRIM.win.map(w => [w.id, w.a])] : null, glints: glints.length, ticks: RULER.length, dur: SDUR, vPeak, iMax, bMax, aMax,
    burst: [+ST.burst.toFixed(2), +ST.burstOver.toFixed(2)], bolts: BOLTS.map(b => [+b.t.toFixed(2), Math.round(b.x)]),
    dist: [Math.round(distAt(ST.navIn)), Math.round(distAt(ST.navOut))],
    modes: MODE_SW.map(s => [s.t, MODES[s.from].zh, MODES[s.to].zh]),
    lyric: [Math.round(LAY.x0), Math.round(LAY.x0 + LAY.textW)], card: [CARD.cx - CARD.size / 2, CARD.cx + CARD.size / 2],
    map: [MAP.x, MAP.x + MAP.w, MAP.y, MAP.y + MAP.h], lay: [LYR_UY, LYR_LY], mockFs: MOCK_FS
  });
};
window.__frame = t => { renderFrame(t, false); return cv.toDataURL('image/png'); };
window.__frameComp = t => { renderFrame(t, true); return cv.toDataURL('image/png'); };

/* 预览：直接打开本页可拖动时间轴；?t=3.2 定格；?overlay=1 叠加原车不可覆盖三处；?skin=day 日间提亮皮；?skin=day&bay=scrim 日间 BAY/BAR 蒙层（默认 2px 羽化，&edge=hard 为硬边）；#play 循环播放 */
(async () => {
  const info = await window.__init();
  const q = new URLSearchParams(location.search), overlay = q.get('overlay') === '1';
  const bar = document.getElementById('bar'), lab = document.getElementById('lab');
  bar.max = SDUR;
  const show = t => { renderFrame(t, overlay); bar.value = t; lab.textContent = t.toFixed(2) + 's'; };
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
