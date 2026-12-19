/* 驭光 SURGE v6 · 时间线 / 车速 / 油门 / 加速度 / 驾驶模式 / 预积分 / 事件包络 / 让位窗 / 皮肤
 * 画幅 4032×284；系统带 y 0–48 与 236–284 不可覆盖，内容全部收在 y 48–236。
 * 原车只剩两处画不进去：顶部指示灯（在系统带内）、左下续航/里程/PWR 条（左端车速改为覆盖层，v10 起不再让位）；其余（含原车 SR 场景）皆可写。
 * 反馈以「加速的急缓」为主：强度由油门深度与纵向加速度决定，爆表态由急加速触发，车速只作上限。
 * renderFrame(t) 是 t 的纯函数：所有随机量固定种子，光流位置走油门、加速度与驾驶模式的预积分表。 */
const SHZ = 172;             // 发丝地平线
const STOP = 48, SBOT = 236; // 系统带边界
const SCX = CX;              // 舞台中心 = 物理中心
const SDUR = 34.2;

const ST = {
  wake: 0.30, wakeSpeed: 2600,
  aIn: 0.95, aOut: 2.35,      // 第一眼：AVATR 06 / 21:47 / 晚上好 · 雨夜 18°C
  brake: 2.35,                // 踩刹车「收」
  ready: 3.15, bIn: 3.30, bOut: 4.45,   // 上电 READY「放」
  gear: 4.90, dOut: 5.50,     // 挂档 D「咔」
  modeIn: 5.15,               // 驾驶模式标出现（默认 舒适）
  throttle: 5.70, accelEnd: 11.00,      // 起步 3.4→50（稳）
  musicIn: 11.30, lyric: [11.45, 12.70, 13.95], musicOut: 15.40,   // 沉浸歌词；封面与曲名收在右边缘小卡
  navIn: 15.70, lightIn: 16.40, navOut: 19.60,                      // 导航 + 微地图 + 红绿灯倒计时
  modeSport: 19.62,           // 舒适 → 运动（再加速之前）
  surge: 19.80, burstEnd: 26.90,       // 再加速 56→100（急）：油门到底触发爆表，车速只作上限
  modeEco: 29.50,             // 运动 → 节能（减速途中）
  modeSmart: 31.50,           // 节能 → 智能（末段，驻车前）
  decelEnd: 31.90,            // 减速 100→0
  park: 31.95, eIn: 32.20, eOut: 33.25, // 驻车 P
  fadeOut: 33.45
};

const COOL = [210, 222, 240], WARM = [250, 236, 200], AMBER = [255, 180, 90], INK = [236, 242, 255];
const GOLD = [255, 240, 214];          // 爆表态的炽白金
const HOT = [252, 229, 184];           // 运动模式的常驻暖橙（只许弥漫：S≤30%、R−B 收敛）
const ICE = [202, 221, 243];           // 节能模式的常驻冰蓝（只许弥漫：S≤30%、R−B 收敛）
const TEAL = [70, 190, 215];           // 专辑封面主色
const GO = [96, 226, 190];             // 绿灯语义色（柔和青绿）
const LIGHT_X = 2620, LIGHT_N = 9;     // 红绿灯倒计时位置与起始秒数

/* ---------- 原车不可覆盖的两条边（4032×284 实测；X 有约 ±20 不确定度，请用一张真机截图复核） ----------
 * 车速：挂 D 档才出现；一位数实测 X 120–180、y 87–154（数字高 67），km/h 在 X 129–177、y 169–184；三位数按居中外推 X 57–243。
 *   2026-12-15 信息层 v10（§0 / §2.1）取消 BAY 让位窗：原车车速是压在我方之上的覆盖层，不再为它留黑；
 *   底板光场向左自然延伸到左缘，只受「车速覆盖区（X 57–243、y 87–184）内不发可读文字与关键信息」约束。
 * 顶部指示灯：X 104–185、y 13–45；READY：X 544–610、y 6–26 —— 都在系统顶带内，我方内容本就不入。
 * 左下条：续航 X 60–157、油量/总里程 X 183–280、PWR X 299–392，y 233–262。 */
const BAR = { x0: 40, x1: 404, y0: 218, y1: 300, f: 14 };    // 左下条让位（v10：BAR 不动）
const boxK = (B, x, y, d) => 1 - d * smooth(B.x0 - B.f, B.x0, x) * (1 - smooth(B.x1, B.x1 + (B.fr || B.f), x)) * smooth(B.y0 - B.f, B.y0, y) * (1 - smooth(B.y1, B.y1 + B.f, y));
const yieldK = (x, y) => boxK(BAR, x, y, 0.92);                    // 逐像素让位（极光）：BAY 取消后只让左下条
const bayX = () => 1;                                         // 横向让位（光流、刻度、光斑、速度线、光带）：BAY 取消后不再压暗
const HAIR_X0 = 0;                                            // 发丝线自左缘起（BAY 取消，原 312）

/* ---------- 日间「提亮皮」：同一构图，只抬底色、加粗线条、提高柔光倍率；信息层字重与亮度不变。?skin=day ---------- */
const QS = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
const SKIN = QS && QS.get('skin') === 'day' ? 'day' : 'night';
const SK = SKIN === 'day'
  ? { sky: [[12, 16, 28], [18, 25, 42], [30, 39, 60]], gnd: [[27, 34, 52], [18, 24, 38], [9, 12, 20]], line: 1.7, au: 1.05, glow: 1.05, bloom: 0.6, vig: 0.55, grain: 0.06 }
  : { sky: [[3, 3, 3], [6, 6, 6], [11, 11, 11]], gnd: [[8, 8, 8], [5, 5, 5], [2, 2, 2]], line: 1, au: 1, glow: 1, bloom: 1, vig: 1, grain: 0.085 };

/* ---------- 日间皮的 BAY / BAR 蒙层（P1 日间版遮挡修复）----------
 * 夜间皮靠暗底天然让位；日间皮把底色整体抬亮后，BAY 与左下条整块越过 ink 阈值（BAY 实测 76.968% / max luma 45.81）。
 * 处理方式：纯黑叠 alpha，**只覆盖两个窗口本身**，窗外一个像素都不压。
 * 两个窗口 alpha 不同（BAY 压整块抬亮的底色，BAR 只压地面反光），都取「刚好把窗内 max luma 压到 ≤23（ink 归零）」
 * 的最小值，二分过程与 alpha 曲线表见 docs/qa/p1-day-occlusion-fix.md。
 * 边缘两版：feather = 向外 2px 羽化（窗内仍是满 alpha，窗内数值不变，默认）；hard = 矩形直接盖（?edge=hard）。
 * 注：本蒙层只在 ?skin=day&bay=scrim 时生效，属 P1 日间遮挡的独立开关，不在 v10 取消 BAY 让位的两处改动内。 */
const BAY_SCRIM = SKIN === 'day' && QS.get('bay') === 'scrim' ? {
  edge: QS.get('edge') === 'hard' ? 'hard' : 'feather',
  feather: 2,
  win: [
    { id: 'BAY', x0: 0, y0: 60, x1: 300, y1: 200, a: 0.489 },
    { id: 'BAR', x0: 40, y0: 218, x1: 404, y1: 236, a: 0.202 }
  ]
} : null;

/* ---------- 车速（km/h）：日常区间 —— 起步 50、巡航 50、再加速到 100 为上限 ---------- */
const V_CRUISE = 50, V_PEAK = 100;
const accelShape = u => 1 - Math.pow(1 - Math.pow(clamp(u), 1.25), 1.25);   // 起步：近似匀加速，约 0.3g
const surgeShape = u => 1 - Math.pow(1 - Math.pow(clamp(u), 1.25), 3.6);    // 再加速：前段猛、尾段收，约 0.43g
const decelShape = u => { const x = clamp(u); return x * x * (3 - 2 * x); };
function speedAt(t) {
  if (t < ST.gear + 0.12) return 0;
  if (t < ST.throttle) return 3.4 * smooth(ST.gear + 0.12, ST.throttle, t);       // D 档蠕行
  if (t < ST.accelEnd) return lerp(3.4, V_CRUISE, accelShape((t - ST.throttle) / (ST.accelEnd - ST.throttle)));
  if (t < ST.surge) return V_CRUISE;
  if (t < ST.burstEnd) return lerp(V_CRUISE, V_PEAK, surgeShape((t - ST.surge) / (ST.burstEnd - ST.surge)));
  if (t < ST.decelEnd) return V_PEAK * (1 - decelShape((t - ST.burstEnd) / (ST.decelEnd - ST.burstEnd)));
  return 0;
}

/* ---------- 油门（0–1）：起步稳踩 → 巡航轻点两下 → 再加速一脚到底（触发爆表）→ 收油稳住 → 松开 ---------- */
const tap = (t, a, b, amt) => amt * smooth(a, a + 0.5, t) * (1 - smooth(b - 0.6, b, t));
function throttleRaw(t) {
  if (t < ST.throttle) return 0;
  if (t < ST.accelEnd) return lerp(0.62, 0.16, smooth(ST.throttle + 0.6, ST.accelEnd - 0.3, t)) * smooth(ST.throttle, ST.throttle + 0.3, t);
  if (t < ST.surge) return lerp(0.16, 0.14, smooth(ST.accelEnd, ST.accelEnd + 0.9, t)) + tap(t, ST.musicIn + 0.5, ST.musicIn + 1.7, 0.3) + tap(t, ST.musicIn + 3.0, ST.musicIn + 4.1, 0.24);
  if (t < ST.surge + 4.2) return lerp(0.14, 1, smooth(ST.surge, ST.surge + 0.55, t));
  if (t < ST.burstEnd) return lerp(1, 0.34, smooth(ST.surge + 4.2, ST.surge + 5.4, t));
  return 0.34 * (1 - smooth(ST.burstEnd, ST.burstEnd + 0.5, t));
}

/* ---------- 驾驶模式：舒适（默认）→ 运动 → 节能 ----------
 * 切换时新模式沿发丝线自右侧模式标向两侧扩散：前沿扫过之处，色温、刻度高度、光流密度依次换档。
 * 名称用通用词，不臆造实车专属命名。 */
/* 模式标/涟漪/扩散前沿统一锚在接缝模式标中心（右对齐 seam 1042，大标中心≈978）；扩散速度 3400px/s 不变 */
const MODE_X = 978, MODE_WAVE = 3400;
const MODES = [
  { zh: '节能', en: 'ECO', pips: 1, col: [186, 198, 168], text: [224, 234, 216], wf: w => 0.22 * w - 0.12, gain: 0.8, dens: 0.72, ruler: 0.88, ray: 0.55, flow: 0.8 },
  { zh: '舒适', en: 'COMFORT', pips: 2, col: [170, 198, 202], text: [216, 238, 242], wf: w => w, gain: 1, dens: 1, ruler: 1, ray: 1, flow: 1 },
  { zh: '运动', en: 'SPORT', pips: 3, col: [226, 164, 124], peakCol: [244, 136, 88], text: [244, 214, 196], wf: w => w + 0.45, gain: 1.16, dens: 1.34, ruler: 1.3, ray: 1.4, flow: 1.18 },
  { zh: '智能', en: 'SMART', pips: 4, col: [160, 176, 204], text: [214, 224, 240], wf: w => w, gain: 1, dens: 1, ruler: 1, ray: 1, flow: 1 }
];
const MODE_SW = [{ t: ST.modeSport, from: 1, to: 2 }, { t: ST.modeEco, from: 2, to: 0 }, { t: ST.modeSmart, from: 0, to: 3 }];
/* 当前模式对：a = 切换前，b = 切换后，age = 距上次切换的秒数（未切换为 99） */
function modePair(t) { let a = 1, b = 1, age = 99; for (const s of MODE_SW) if (t >= s.t) { a = s.from; b = s.to; age = t - s.t; } return { a, b, age }; }
/* 扩散前沿：x 处在 t 时刻从旧模式过渡到新模式的比例 */
const modeK = (M, x) => M.age > 90 ? 1 : smooth(0, 0.5, M.age - Math.abs(x - MODE_X) / MODE_WAVE);
const modeVal = (M, x, key) => lerp(MODES[M.a][key], MODES[M.b][key], modeK(M, x));
/* 色温：w<0 冰蓝，0 冷白，1 暖琥珀，>1 炽橙 */
const modeWarm = (M, x) => lerp(MODES[M.a].wf(M.w), MODES[M.b].wf(M.w), modeK(M, x));
function modeCol(M, x, cool, warm, hot, ice) {
  const w = modeWarm(M, x);
  if (w <= 0) return mix(cool, ice, clamp(-w / 0.25));
  return w <= 1 ? mix(cool, warm, w) : mix(warm, hot, clamp((w - 1) / 0.45));
}
/* ---------- 常驻弥漫模式色（D-13 修订） ----------
 * 背景光场只保留低饱和、|R−B|≤20 的弥漫色：由各模式色等比例去饱和得到（色相不变）。
 * 模式标文字/三角用 D-16 固定模式色（satBoost 同色相提纯，常驻验收 S≥15%）；背景用 S≈18–24%。
 * 色相切换与模式标文字同一组淡入淡出权重（旧退 0–180ms / 新进 150–330ms），
 * 使任意一帧「文字色相 vs 舞台/背景色相」偏差 ≤3°（修 165.30° bug）。
 * 空间扩散前沿只留给亮度/刻度/光流密度等非色参数。 */
/* 背景弥漫色（等比例降饱和、色相保持=模式色相；亮场渲染后再做小幅色相补偿，使舞台均值色相落在模式色 ±3° 内）
 * 2026-12-17 模式色新基准：舒适冷青 187.5° / 运动琥珀橙红 ~22° / 节能苔绿 ~84°（背景 G−max(R,B) 必须 ≤7）/ 智能不变
 * 2026-12-19 D-16 修正：模式标常驻色保持固定色板色相，提升色彩饱和以抵消 INK_ALPHA 0.82 叠加后的去饱和，验收目标色相 ±6° 且 S≥15% */
const MODE_BG_TINT = [[236, 250, 218], [215, 250, 255], [255, 230, 215], [209, 224, 255]];
function satBoost(col, S) {
  const r = col[0] / 255, g = col[1] / 255, b = col[2] / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (d < 1e-6) return col.slice();
  const l = (mx + mn) / 2;
  const den = 1 - Math.abs(2 * l - 1);
  if (den < 1e-9) return col.slice();
  const h = mx === r ? (((g - b) / d) % 6 + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const C = den * S, X = C * (1 - Math.abs((h % 2) - 1)), m = l - C / 2;
  const seg = h < 1 ? [C, X, 0] : h < 2 ? [X, C, 0] : h < 3 ? [0, C, X] : h < 4 ? [0, X, C] : h < 5 ? [X, 0, C] : [C, 0, X];
  return seg.map(v => Math.round((v + m) * 255));
}
const MODE_MARK_COL = MODES.map(m => satBoost(m.col, 0.68));
function modeColorAt(M) {
  const a = M.a, b = M.b;
  if (M.age >= 0.60 || a === b) return MODE_BG_TINT[b];
  const wOld = 1 - clamp(M.age / 0.18), wNew = clamp((M.age - 0.15) / 0.18), s = wOld + wNew;
  if (s <= 1e-6) return MODE_BG_TINT[b];
  return mix(MODE_BG_TINT[a], MODE_BG_TINT[b], wNew / s);
}
/* 前沿扫过 x 的瞬间（刻度掀起一道波） */
const modeKick = (M, x) => { if (M.age > 90) return 0; const a = M.age - Math.abs(x - MODE_X) / MODE_WAVE; return a <= 0 ? 0 : Math.exp(-a * 5) * (1 - Math.exp(-a * 30)); };
/* 全局量（光流相位、整体强度）不做横向扩散，只随切换平滑换档 */
function modeGainT(t, key) { let v = 1; for (const s of MODE_SW) v += (MODES[s.to][key] - MODES[s.from][key]) * smooth(0, 0.7, t - s.t); return v; }

/* ---------- 预积分：加速度、爆表量、光流相位、极光漂移、油门低通、车身俯仰 ---------- */
const SDT = 1 / 240, SN = Math.ceil(SDUR / SDT) + 2;
const SPHI = new Float64Array(SN), SPHIT = new Float64Array(SN), SPITCH = new Float64Array(SN), STH = new Float64Array(SN);
const SACC = new Float64Array(SN), SB = new Float64Array(SN), SSKY = new Float64Array(SN), SGND = new Float64Array(SN);
(function () {
  let ph = 0, pt = 0, p1 = 0, p2 = 0, th = 0, acc = 0, b = 0, sky = 0, gnd = 0;
  const kp = 1 - Math.exp(-SDT / 0.16), kt = 1 - Math.exp(-SDT / 0.2), ka = 1 - Math.exp(-SDT / 0.12);
  const kbUp = 1 - Math.exp(-SDT / 0.12), kbDn = 1 - Math.exp(-SDT / 0.9);
  for (let i = 1; i < SN; i++) {
    const ta = (i - 1) * SDT, tb = i * SDT;
    const va = speedAt(ta), vb = speedAt(tb), ga = modeGainT(ta, 'flow'), gb = modeGainT(tb, 'flow');
    th += (throttleRaw(tb) - th) * kt;
    /* 纵向加速度（m/s²）：由车速曲线差分得到（实车可由车速变化推断），再低通 */
    acc += ((vb - va) / SDT / 3.6 - acc) * ka;
    /* 爆表量：油门到底 且 加速度够大 才触发；上升快、回落慢（留一段余韵） */
    const raw = smooth(0.78, 0.92, th) * smooth(1.6, 3.2, acc);
    b += (raw - b) * (raw > b ? kbUp : kbDn);
    /* 强度：车速只占小头，油门深度与「油门 × 加速度」是主项 */
    const s = vb / 100, an = clamp(acc / 4, 0, 1.5);
    const I = (0.30 * Math.pow(s, 1.3) + 0.55 * th + 0.45 * th * an + 0.35 * b) * modeGainT(tb, 'gain');
    sky += (240 + 1550 * Math.pow(I, 1.05)) * gb * SDT;
    gnd += (180 + 2150 * Math.pow(I, 1.05)) * gb * SDT;
    ph += 0.5 * (Math.pow(va / 100, 1.3) * ga + Math.pow(vb / 100, 1.3) * gb) * SDT;
    pt += th * gb * SDT;
    SPHI[i] = ph; SPHIT[i] = pt; STH[i] = th; SACC[i] = acc; SB[i] = b; SSKY[i] = sky; SGND[i] = gnd;
    /* 纵向加速度 → 地平线位移：加速下沉（抬头），制动上移（点头）；油门越深越明显 */
    const target = clamp(acc * (0.6 + 2.6 * th), -5, 9);
    p1 += (target - p1) * kp;
    p2 += (p1 - p2) * kp;
    SPITCH[i] = p2;
  }
})();
const tabAt = (arr, t) => {
  const f = clamp(t, 0, SDUR) / SDT, i = Math.floor(f);
  return lerp(arr[i], arr[Math.min(i + 1, SN - 1)], f - i);
};
/* 爆表起点与终点：由爆表量曲线反解，画面与音效共用 */
ST.burst = (() => { for (let t = ST.surge; t < ST.burstEnd; t += 1 / 240) if (tabAt(SB, t) >= 0.5) return t; return ST.burstEnd; })();
ST.burstOver = (() => { let e = ST.burst; for (let t = ST.burst; t < ST.burstEnd; t += 1 / 240) if (tabAt(SB, t) >= 0.3) e = t; return e; })();

/* 悬浮感：信息层不贴地——自身缓慢起伏，并滞后于车身俯仰 */
const floatY = t => 1.3 * Math.sin(t * 1.95 + 0.6) + 0.55 * Math.sin(t * 3.3 + 2.1) + 0.5 * tabAt(SPITCH, t - 0.18);

/* 音乐律动（很轻）：96 BPM，每拍一个衰减脉冲；只用来调背景的亮度与幅度，不新增图层。
 * 鼓点在巡航段起、爆表后一小节收；导航段音乐压低，律动同步减弱。 */
const BEAT = 0.625, DRUM_END = ST.accelEnd + 7 * 2.5;   // 七小节鼓点
const beatPulse = t => {
  const e = smooth(ST.accelEnd, ST.accelEnd + 0.4, t) * (1 - smooth(DRUM_END - 0.6, DRUM_END + 0.1, t));
  if (e <= 0) return 0;
  const b = (t - ST.accelEnd) / BEAT;
  return e * Math.exp(-(b - Math.floor(b)) * 5);
};

/* 环境光整体 ×0.80（夜间皮，全片恒定，含爆表段）：只压天空 / 地面 / 极光 / veil 这四层基底，亮带、刻度、闪电不动。
 * 恒定倍率而非按爆表量门控——爆表段同样 ×0.80，闪电与亮带因此相对更突出；全片无开关，不存在切换跳变，也不动时间轴与事件包络。日间皮底色不动。 */
const AMBIENT_CUT = SKIN === 'day' ? 0 : 0.2;
function surgeState(t) {
  const v = speedAt(t), s = v / 100, p13 = Math.pow(s, 1.3);
  const th = tabAt(STH, t), acc = tabAt(SACC, t), B = tabAt(SB, t), M = modePair(t);
  const an = clamp(acc / 4, 0, 1.5);
  M.w = clamp(0.55 * smooth(0.05, 1, s) + 0.5 * th + 0.35 * B);      // 暖意：车速一小半，油门与爆表是主项
  const I = (0.30 * p13 + 0.55 * th + 0.45 * th * an + 0.35 * B) * modeGainT(t, 'gain');
  const la = t - ST.lightIn, lightK = smooth(ST.lightIn, ST.lightIn + 0.4, t) * (1 - smooth(ST.navOut, ST.navOut + 0.45, t));
  const nav = smooth(ST.navIn, ST.navIn + 0.5, t) * (1 - smooth(ST.navOut, ST.navOut + 0.45, t));
  const pitchS = tabAt(SPITCH, t);
  return {
    t, v, s, th, acc, an, I, B, M, w: M.w,
    g: s + 0.22 * B,                                        // 量程：爆表时冲过端帽
    front: 520 * (0.6 * s + 0.5 * th + 0.25 * B),            // 刻度点亮前沿：油门一深踩，刻度立刻多亮一截
    pitch: pitchS + B * 1.5 * (hash1(Math.floor(t * 60) * 3.7) - 0.5), pitchS,
    fy: floatY(t),
    phi: tabAt(SPHI, t), phit: tabAt(SPHIT, t),
    skyV: 240 + 1550 * Math.pow(I, 1.05), gndV: 180 + 2150 * Math.pow(I, 1.05),
    skyPhase: tabAt(SSKY, t), gndPhase: tabAt(SGND, t),
    breath: 1 + 0.04 * Math.sin(t * 1.7),
    amb: 1 - AMBIENT_CUT,
    beat: beatPulse(t) * (1 - 0.4 * nav) * (1 + 0.5 * B),
    music: smooth(ST.musicIn, ST.musicIn + 0.9, t) * (1 - smooth(ST.musicOut, ST.musicOut + 0.8, t)),
    nav,
    lightK, lightLeft: Math.max(0, LIGHT_N - Math.max(0, la)), lightTick: la >= 0 ? la - Math.floor(la) : 9,
    modeEnv: smooth(ST.modeIn, ST.modeIn + 0.6, t) * (1 - smooth(ST.park, ST.park + 0.5, t)),
    fade: 0.2 * (1 - smooth(0, 0.08, t)) + 0.3 * smooth(ST.fadeOut, SDUR - 0.04, t)   // 首尾只留极浅的一层压暗：循环点不落黑场
  };
}

/* ---------- 事件包络 ---------- */
const pulseAge = (x, t, t0, sp) => t - t0 - Math.abs(x - SCX) / sp;
const wakeK = (x, t) => {
  const a = pulseAge(x, t, ST.wake, ST.wakeSpeed);
  if (a <= 0) return 0;
  const u = clamp(a / 0.7);
  return smooth(0, 0.5, a) * (1 + 0.55 * Math.sin(Math.PI * u) * (1 - u));
};
const brakeDip = t => smooth(ST.brake, ST.brake + 0.3, t) * (1 - smooth(ST.ready, ST.ready + 0.22, t));
const readyBurst = (x, t) => {
  const a = pulseAge(x, t, ST.ready, 3000);
  return a <= 0 ? 0 : Math.exp(-a * 4.2) * (1 - Math.exp(-a * 32));
};
const kick = (t, t0) => { const a = t - t0; return a <= 0 ? 0 : Math.exp(-a * 7) * Math.cos(a * 15); };

/* 横向分区：左下条让位（BAY 取消后左侧不再收），右端收一点 */
const zoneR = x => 1 - 0.28 * smooth(3500, 4032, x);
