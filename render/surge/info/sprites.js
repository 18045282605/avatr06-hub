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
    if (!cache[key]) cache[key] = compact
      ? makeTextSprite(String(n), { size: 60, wght: 500, track: 0.02, color: '#f6f8ff', tabular: true })
      : makeTextSprite(String(n), { size: 88, wght: 500, track: 0.02, color: '#f6f8ff', glow: 'rgba(190,216,255,0.45)', glowBlur: 18, tabular: true });
    return cache[key];
  }

  function init() {
    if (ready) return cache;
    mk('timeBig', T.timeBig || '21:47', { size: 100, wght: 500, track: 0.02, color: '#fff3e2', tabular: true });
    mk('timeSmall', T.timeSmall || '21:47', { size: 20, wght: 400, track: 0.06, color: 'rgba(255,255,255,0.80)', tabular: true });
    mk('avatr', T.avatr, { size: 20, wght: 400, track: 0.42, color: 'rgba(255,255,255,0.68)' });
    mk('greeting', T.greeting, { size: 25, wght: 400, cjkWght: 300, track: 0.20, color: 'rgba(255,255,255,0.96)', shade: true });
    mk('modeZh', T.modeZh, { size: 36, wght: 500, cjkWght: 500, track: 0.16, color: 'rgba(255,246,234,0.96)', shade: true });
    mk('modeEn', T.modeEn, { size: 16, wght: 500, track: 0.42, color: 'rgba(255,235,206,0.88)', shade: true });
    mk('modeMicro', T.modeMicro, { size: 20, wght: 500, cjkWght: 500, track: 0.10, color: 'rgba(255,255,255,0.90)' });
    mk('unit', 'm', { size: 30, wght: 400, track: 0, color: 'rgba(255,255,255,0.92)', tabular: true });
    mk('unitT2', 'm', { size: 20, wght: 400, track: 0, color: 'rgba(255,255,255,0.92)', tabular: true });
    mk('goLabel', T.goLabel, { size: 30, wght: 400, cjkWght: 400, track: 0.20, color: GO + '0.96)', glow: GO + '0.50)', glowBlur: 10 });
    mk('goLabel:green', T.goLabel, { size: 30, wght: 400, cjkWght: 400, track: 0.20, color: GO + '0.96)', glow: GO + '0.50)', glowBlur: 10 });
    mk('goLabel:red', '红灯', { size: 30, wght: 400, cjkWght: 400, track: 0.20, color: 'rgba(224,106,94,0.96)', glow: 'rgba(224,106,94,0.50)', glowBlur: 10 });
    mk('goLabel:amber', '黄灯', { size: 30, wght: 400, cjkWght: 400, track: 0.20, color: 'rgba(232,180,90,0.96)', glow: 'rgba(232,180,90,0.50)', glowBlur: 10 });
    mk('title', T.title, { size: 34, wght: 500, track: 0.20, color: 'rgba(255,255,255,0.96)', glow: 'rgba(190,216,255,0.40)', glowBlur: 8 });
    mk('artist', T.artist, { size: 20, wght: 400, cjkWght: 400, track: 0.10, color: 'rgba(255,255,255,0.95)' });
    mk('timecode', T.timecode, { size: 20, wght: 400, track: 0.02, color: 'rgba(255,255,255,0.95)', tabular: true });
    /* T2 歌词放大到 96（白名单）；与 IMM 96 同字距/柔光，墨框一致 */
    mk('lyric', T.lyric, { size: 96, wght: 400, cjkWght: 300, track: 0.06, color: '#fff3e2', glow: 'rgba(255,196,130,0.55)', glowBlur: 34 });
    mk('nextLyric', T.nextLyric, { size: 42, wght: 400, cjkWght: 300, track: 0.10, color: 'rgba(244,247,255,0.96)', shade: true });
    mk('imm', T.lyric, { size: 96, wght: 400, cjkWght: 300, track: 0.06, color: '#fff3e2', glow: 'rgba(255,196,130,0.55)', glowBlur: 34 });
    mk('weather', T.weather, { size: 34, wght: 500, cjkWght: 500, track: 0.20, color: 'rgba(255,255,255,0.96)' });
    mk('range', T.range, { size: 20, wght: 400, cjkWght: 400, track: 0.10, color: 'rgba(255,255,255,0.95)', tabular: true });
    mk('outdoor', T.outdoor, { size: 20, wght: 400, cjkWght: 400, track: 0.10, color: 'rgba(255,255,255,0.95)', tabular: true });
    mk('metrics', T.metrics, { size: 20, wght: 400, cjkWght: 400, track: 0.10, color: 'rgba(255,255,255,0.60)', tabular: true });
    mk('aqi', T.aqi, { size: 20, wght: 400, cjkWght: 400, track: 0.02, color: 'rgba(255,255,255,0.95)', tabular: true });
    mk('acTemp', T.acTemp, { size: 34, wght: 500, track: 0.10, color: 'rgba(255,255,255,0.96)', tabular: true });
    mk('acFan', T.acFan, { size: 20, wght: 400, cjkWght: 400, track: 0.10, color: 'rgba(255,255,255,0.92)' });
    mk('R', 'R', { size: 60, wght: 500, track: 0.02, color: '#fff6ea' });
    mk('hint', T.rHint, { size: 25, wght: 400, cjkWght: 300, track: 0.10, color: 'rgba(255,255,255,0.92)', shade: true });
    mk('max', T.max, { size: 16, wght: 500, track: 0.50, color: '#fff6e0' });
    mk('voice', T.voice, { size: 20, wght: 400, cjkWght: 400, track: 0.10, color: 'rgba(255,255,255,0.76)' });
    for (let n = 1; n <= 9; n++) mk('light:' + n, String(n), { size: 42, wght: 500, track: 0.02, color: 'rgba(255,255,255,0.96)' });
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

  function draw(ctx, key, cx, baseY, alpha) {
    const sp = get(key);
    if (!sp) return;
    drawSprite(ctx, sp, cx, baseY, alpha);
  }

  /* 右对齐绘制：cx 是右缘 */
  function drawRight(ctx, key, rightX, baseY, alpha) {
    const sp = get(key);
    if (!sp) return;
    drawSprite(ctx, sp, rightX - sp.visW / 2, baseY, alpha);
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
    drawSprite(ctx, sp, cx, baseY, alpha * HL_BOOST * Math.max(0, Math.min(1, hl)));
    ctx.restore();
  }
  function drawRightHL(ctx, key, rightX, baseY, alpha, hl) {
    drawRight(ctx, key, rightX, baseY, alpha);
    const sp = get(key);
    if (!sp || !(hl > 0.002)) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawSprite(ctx, sp, rightX - sp.visW / 2, baseY, alpha * HL_BOOST * Math.max(0, Math.min(1, hl)));
    ctx.restore();
  }

  INFO.sprites = { init, get, draw, drawRight, drawHL, drawRightHL, highlightEnv, HL_BOOST, inkBox, define, cache, dist: distSprite };
})(typeof window !== 'undefined' ? window : globalThis);
