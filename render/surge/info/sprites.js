/* 信息层 v14 · 文字精灵 + 柔光缓存
 * v6.1 发光质感：距离 18 / 微标签 8 / 绿灯 10 / 曲名 8 / 歌词 24 / 沉浸 34（§4.2.4 文字柔光）。
 * 字号 / 字重 / 字距 / 基线 / 锚点保持不动；光晕由文字精灵自带的 shadow 生成并随 globalAlpha 同倍率缩放。
 * 精灵只在 init 时构建一次，逐帧只做 drawImage。 */
(function (root) {
  const INFO = (root.INFO = root.INFO || {});
  const C = INFO.CFG || {};
  const T = C.TEXT || {};
  const GO = 'rgba(96,226,190,';
  const cache = Object.create(null);
  let ready = false;

  function mk(key, text, o) {
    if (!text) return null;
    cache[key] = makeTextSprite(String(text), o);
    return cache[key];
  }
  function distSprite(n, compact) {
    const key = (compact ? 'distT2:' : 'dist:') + n;
    if (!cache[key]) cache[key] = makeTextSprite(String(n), { size: 60, wght: 500, track: 0.02, color: '#ffffff', tabular: true });
    return cache[key];
  }

  /* v9 尺寸分层：层级靠字号（96 主 / 60·36 次 / 20·16 三级），全部字色不透明、无 glow/shade；
   * 文字统一由 INK_ALPHA 让背景透出 18% 形成投射感（不再各层自己压 α） */
  function init() {
    if (ready) return cache;
    mk('timeBig', T.timeBig || '21:47', { size: 96, wght: 500, track: 0.02, color: '#fff3e2', tabular: true });
    mk('timeSmall', T.timeSmall || '21:47', { size: 20, wght: 400, track: 0.06, color: 'rgb(255,255,255)', tabular: true });
    mk('avatr', T.avatr, { size: 20, wght: 400, track: 0.42, color: 'rgb(255,255,255)' });
    mk('greeting', T.greeting, { size: 36, wght: 400, cjkWght: 300, track: 0.20, color: 'rgb(255,255,255)' });
    mk('modeZh', T.modeZh, { size: 36, wght: 500, cjkWght: 500, track: 0.16, color: 'rgb(255,246,234)' });
    mk('modeEn', T.modeEn, { size: 16, wght: 500, track: 0.42, color: 'rgb(255,235,206)' });
    mk('modeMicro', T.modeMicro, { size: 20, wght: 500, cjkWght: 500, track: 0.10, color: 'rgb(255,255,255)' });
    mk('unit', 'm', { size: 20, wght: 400, track: 0, color: 'rgb(255,255,255)', tabular: true });
    mk('unitT2', 'm', { size: 20, wght: 400, track: 0, color: 'rgb(255,255,255)', tabular: true });
    mk('goLabel', T.goLabel, { size: 36, wght: 400, cjkWght: 400, track: 0.20, color: GO + '1)' });
    mk('goLabel:green', T.goLabel, { size: 36, wght: 400, cjkWght: 400, track: 0.20, color: GO + '1)' });
    mk('goLabel:red', '红灯', { size: 36, wght: 400, cjkWght: 400, track: 0.20, color: 'rgb(224,106,94)' });
    mk('goLabel:amber', '黄灯', { size: 36, wght: 400, cjkWght: 400, track: 0.20, color: 'rgb(232,180,90)' });
    mk('title', T.title, { size: 36, wght: 500, track: 0.20, color: 'rgb(255,255,255)' });
    mk('artist', T.artist, { size: 20, wght: 400, cjkWght: 400, track: 0.10, color: 'rgb(255,255,255)' });
    mk('timecode', T.timecode, { size: 20, wght: 400, track: 0.02, color: 'rgb(255,255,255)', tabular: true });
    mk('lyric', T.lyric, { size: 96, wght: 400, cjkWght: 300, track: 0.06, color: '#fff3e2' });
    mk('nextLyric', T.nextLyric, { size: 36, wght: 400, cjkWght: 300, track: 0.10, color: 'rgb(244,247,255)' });
    mk('imm', T.lyric, { size: 96, wght: 400, cjkWght: 300, track: 0.06, color: '#fff3e2' });
    mk('weather', T.weather, { size: 36, wght: 500, cjkWght: 500, track: 0.20, color: 'rgb(255,255,255)' });
    mk('range', T.range, { size: 20, wght: 400, cjkWght: 400, track: 0.10, color: 'rgb(255,255,255)', tabular: true });
    mk('outdoor', T.outdoor, { size: 20, wght: 400, cjkWght: 400, track: 0.10, color: 'rgb(255,255,255)', tabular: true });
    mk('metrics', T.metrics, { size: 20, wght: 400, cjkWght: 400, track: 0.10, color: 'rgb(255,255,255)', tabular: true });
    mk('aqi', T.aqi, { size: 20, wght: 400, cjkWght: 400, track: 0.02, color: 'rgb(255,255,255)', tabular: true });
    mk('acTemp', T.acTemp, { size: 36, wght: 500, track: 0.10, color: 'rgb(255,255,255)', tabular: true });
    mk('acFan', T.acFan, { size: 20, wght: 400, cjkWght: 400, track: 0.10, color: 'rgb(255,255,255)' });
    mk('R', 'R', { size: 60, wght: 500, track: 0.02, color: '#fff6ea' });
    mk('hint', T.rHint, { size: 36, wght: 400, cjkWght: 300, track: 0.10, color: 'rgb(255,255,255)' });
    mk('max', T.max, { size: 16, wght: 500, track: 0.50, color: '#fff6e0' });
    mk('voice', T.voice, { size: 20, wght: 400, cjkWght: 400, track: 0.10, color: 'rgb(255,255,255)' });
    for (let n = 1; n <= 9; n++) mk('light:' + n, String(n), { size: 36, wght: 500, track: 0.02, color: 'rgb(255,255,255)' });
    ready = true;
    return cache;
  }

  function define(key, text, o) {
    return mk(key, text, o);
  }

  function get(key) {
    if (!ready) init();
    if (key === 'dist') return distSprite(266);
    if (typeof key === 'string' && key.startsWith('distT2:')) return distSprite(key.slice(7), true);
    if (typeof key === 'string' && key.startsWith('dist:')) return distSprite(key.slice(5));
    return cache[key];
  }

  /* 精灵核心墨迹（α≥0.5，排除柔光），用于物后压板收框；画布 padding = blur×2.6+18 ≥ glowBlur */
  function coreOf(sp) {
    if (sp.core !== undefined) return sp.core;
    const d = sp.cv.getContext('2d').getImageData(0, 0, sp.w, sp.h).data;
    let x0 = sp.w, y0 = sp.h, x1 = -1, y1 = -1;
    for (let y = 0; y < sp.h; y++) {
      for (let x = 0; x < sp.w; x++) {
        if (d[(y * sp.w + x) * 4 + 3] >= 128) {
          if (x < x0) x0 = x; if (x > x1) x1 = x;
          if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
      }
    }
    sp.core = x1 < 0 ? null : { x0, y0, x1: x1 + 1, y1: y1 + 1 };
    return sp.core;
  }

  /* 屏幕坐标下的精灵核心墨迹 bbox（左闭右开） */
  function inkBox(key, cx, baseY) {
    const sp = get(key);
    if (!sp) return null;
    const k = coreOf(sp);
    if (!k) return null;
    const dx = cx - sp.w / 2, dy = baseY - sp.baseY;
    return [Math.floor(dx + k.x0), Math.floor(dy + k.y0), Math.ceil(dx + k.x1), Math.ceil(dy + k.y1)];
  }

  const INK_ALPHA = 0.82;   // 统一投射感：文字让背景透出 18%（15–25% 区间），不做逐层压 α
  function draw(ctx, key, cx, baseY, alpha) {
    const sp = get(key);
    if (!sp) return;
    drawSprite(ctx, sp, cx, baseY, alpha * INK_ALPHA);
  }

  /* 右对齐绘制：cx 是右缘 */
  function drawRight(ctx, key, rightX, baseY, alpha) {
    const sp = get(key);
    if (!sp) return;
    drawSprite(ctx, sp, rightX - sp.visW / 2, baseY, alpha * INK_ALPHA);
  }

  /* 次级文字「按需提亮」：值变化时叠加一层同字形 add 光，α 增量 0.144×hl（200ms 线性升降 → 单帧 Δα≈0.012） */
  const HL_BOOST = 0.144;
  function highlightEnv(age) {
    if (!(age > 0)) return age === 0 ? 1 : 0;
    const rise = 0.2, hold = 0.8, fall = 0.2;
    if (age < rise) return age / rise;                 // 200ms 线性升
    if (age < rise + hold) return 1;                   // 800ms 保持
    if (age < rise + hold + fall) return 1 - (age - rise - hold) / fall;   // 200ms 线性落
    return 0;
  }
  function drawHL(ctx, key, cx, baseY, alpha, hl) {
    draw(ctx, key, cx, baseY, alpha);
    const sp = get(key);
    if (!sp || !(hl > 0.002)) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawSprite(ctx, sp, cx, baseY, alpha * INK_ALPHA * HL_BOOST * Math.max(0, Math.min(1, hl)));
    ctx.restore();
  }
  function drawRightHL(ctx, key, rightX, baseY, alpha, hl) {
    drawRight(ctx, key, rightX, baseY, alpha);
    const sp = get(key);
    if (!sp || !(hl > 0.002)) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawSprite(ctx, sp, rightX - sp.visW / 2, baseY, alpha * INK_ALPHA * HL_BOOST * Math.max(0, Math.min(1, hl)));
    ctx.restore();
  }

  /* 6.1 变化格提亮：只提升该格自身墨阶（76 档/INK_ALPHA 0.82 → 100 档 1.0），不叠加多一层、不动同排其他字 */
  const CELL_BASE = INK_ALPHA;
  function cellAlpha(alpha, hl) {
    const k = Math.max(0, Math.min(1, hl || 0));
    return alpha * (CELL_BASE + (1 - CELL_BASE) * k);
  }
  function drawCell(ctx, key, cx, baseY, alpha, hl) {
    const sp = get(key);
    if (!sp) return;
    drawSprite(ctx, sp, cx, baseY, cellAlpha(alpha, hl));
  }
  function drawCellRight(ctx, key, rightX, baseY, alpha, hl) {
    const sp = get(key);
    if (!sp) return;
    drawSprite(ctx, sp, rightX - sp.visW / 2, baseY, cellAlpha(alpha, hl));
  }

  INFO.sprites = { init, get, draw, drawRight, drawHL, drawRightHL, drawCell, drawCellRight, highlightEnv, HL_BOOST, INK_ALPHA, inkBox, define, cache, dist: distSprite };
})(typeof window !== 'undefined' ? window : globalThis);
