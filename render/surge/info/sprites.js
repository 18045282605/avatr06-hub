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
  const dayCache = Object.create(null);
  const defs = Object.create(null);
  let activeSkin = 'night';
  let ready = false;

  const D = C.DAY || {};
  const DAY_COLORS = {
    timeBig: D.inkPrimary || '#0B1220', timeSmall: D.inkSecondary || '#1E1C18',
    avatr: D.inkSecondary || '#1E1C18', greeting: D.inkSecondary || '#1E1C18',
    modeZh: D.inkMain || '#181613', modeEn: D.inkSecondary || '#1E1C18', modeMicro: D.inkMain || '#181613',
    unit: D.inkSecondary || '#1E1C18', unitT2: D.inkSecondary || '#1E1C18',
    goLabel: D.go || '#0A6F5C', 'goLabel:green': D.go || '#0A6F5C',
    'goLabel:red': D.red || '#A32626', 'goLabel:amber': D.amber || '#8A5A00',
    title: D.inkPrimary || '#0B1220', artist: D.inkSecondary || '#1E1C18', timecode: D.inkSecondary || '#1E1C18',
    lyric: D.inkPrimary || '#0B1220', nextLyric: D.inkSecondary || '#1E1C18', imm: D.inkPrimary || '#0B1220',
    weather: D.inkPrimary || '#0B1220', range: D.inkSecondary || '#1E1C18', outdoor: D.inkSecondary || '#1E1C18',
    metrics: D.inkSecondary || '#1E1C18', aqi: D.inkSecondary || '#1E1C18',
    acTemp: D.inkPrimary || '#0B1220', acFan: D.inkSecondary || '#1E1C18',
    R: D.inkPrimary || '#0B1220', hint: D.inkSecondary || '#1E1C18',
    max: D.inkSecondary || '#1E1C18', voice: D.inkSecondary || '#1E1C18'
  };
  function dayColor(key) {
    if (Object.prototype.hasOwnProperty.call(DAY_COLORS, key)) return DAY_COLORS[key];
    /* A++ v3 紧凑环（r20 / 数字 25 / 标签 20）：日间数字=灯环色、绿灯标签专用深绿 #044438 */
    if (typeof key === 'string' && key.startsWith('lightD32:')) {
      const c = key.split(':')[1];
      return c === 'red' ? (D.red || '#A32626') : c === 'amber' ? (D.amber || '#8A5A00') : (D.go || '#0A6F5C');
    }
    if (typeof key === 'string' && key.startsWith('goLabelD32:')) {
      const c = key.split(':')[1];
      return c === 'green' ? (D.goLabel || '#044438') : c === 'red' ? (D.red || '#A32626') : (D.amber || '#8A5A00');
    }
    if (typeof key === 'string' && (key.startsWith('dist:') || key.startsWith('distT2:') || key.startsWith('light:'))) return D.inkPrimary || '#0B1220';
    if (typeof key === 'string' && key.startsWith('fmodeZh')) return D.inkMain || '#181613';
    if (typeof key === 'string' && key.startsWith('fmode')) return D.inkSecondary || '#1E1C18';
    if (typeof key === 'string' && (key.startsWith('modeZh:') || key.startsWith('modeMicro:'))) return D.inkMain || '#181613';
    if (typeof key === 'string' && key.startsWith('modeEn:')) return D.inkSecondary || '#1E1C18';
    return D.inkSecondary || '#1E1C18';
  }
  function dayOpts(key, o) {
    /* 日间深墨细字：整像素基线/落点，避免半像素重采样把 16 号次级字洗成灰阶（夜间不带此标记） */
    return Object.assign({}, o, { color: dayColor(key), integerBaseline: true });
  }
  function buildDayCache() {
    for (const key of Object.keys(defs)) {
      if (dayCache[key]) continue;
      const d = defs[key];
      if (!d || !d.text) continue;
      dayCache[key] = makeTextSprite(String(d.text), dayOpts(key, d.o));
    }
  }
  function mk(key, text, o) {
    if (!text) return null;
    defs[key] = { text, o };
    cache[key] = makeTextSprite(String(text), o);
    if (activeSkin === 'day') dayCache[key] = makeTextSprite(String(text), dayOpts(key, o));
    return cache[key];
  }
  function distSprite(n, compact) {
    const key = (compact ? 'distT2:' : 'dist:') + n;
    const day = activeSkin === 'day';
    const c = day ? dayCache : cache;
    if (!c[key]) c[key] = makeTextSprite(String(n), { size: 60, wght: 500, track: 0.02, color: day ? (D.inkPrimary || '#0B1220') : '#ffffff', tabular: true });
    return c[key];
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
    /* 预览四模式：按 frame.data.mode 选文案/色值（色值与影片 MODE_MARK_COL = satBoost(模式色,0.68) 一致）；日间由 dayColor 走深墨 */
    const MODE_PREVIEW = {
      '舒适': { en: 'COMFORT', rgb: [139, 221, 233] },
      '运动': { en: 'SPORT', rgb: [229, 163, 121] },
      '节能': { en: 'ECO', rgb: [193, 232, 134] },
      '智能': { en: 'SMART', rgb: [132, 168, 232] }
    };
    for (const zh of Object.keys(MODE_PREVIEW)) {
      const md = MODE_PREVIEW[zh], col = 'rgb(' + md.rgb.join(',') + ')';
      mk('modeZh:' + zh, zh, { size: 36, wght: 500, cjkWght: 500, track: 0.16, color: col });
      mk('modeEn:' + zh, md.en, { size: 16, wght: 500, track: 0.42, color: col });
      mk('modeMicro:' + zh, zh, { size: 20, wght: 500, cjkWght: 500, track: 0.10, color: col });
    }
    mk('navLabel', T.navLabel, { size: 20, wght: 400, cjkWght: 400, track: 0.42, color: 'rgb(255,255,255)' });
    mk('unit', 'm', { size: 20, wght: 400, track: 0, color: 'rgb(255,255,255)', tabular: true });
    mk('unitT2', 'm', { size: 20, wght: 400, track: 0, color: 'rgb(255,255,255)', tabular: true });
    mk('goLabel', T.goLabel, { size: 36, wght: 400, cjkWght: 400, track: 0.20, color: GO + '1)' });
    mk('goLabel:green', T.goLabel, { size: 36, wght: 400, cjkWght: 400, track: 0.20, color: GO + '1)' });
    mk('goLabel:red', '红灯', { size: 36, wght: 400, cjkWght: 400, track: 0.20, color: 'rgb(224,106,94)' });
    mk('goLabel:amber', '黄灯', { size: 36, wght: 400, cjkWght: 400, track: 0.20, color: 'rgb(232,180,90)' });
    /* A++ v3 可见 SR 右上角紧凑环：标签 20/400（夜 GO α0.92，日 #044438）、数字 25/500 语义色 */
    mk('goLabelD32:green', T.goLabel || '绿灯', { size: 20, wght: 400, cjkWght: 400, track: 0.20, color: 'rgba(96,226,190,0.92)' });
    mk('goLabelD32:red', '红灯', { size: 20, wght: 400, cjkWght: 400, track: 0.20, color: 'rgba(224,106,94,0.92)' });
    mk('goLabelD32:amber', '黄灯', { size: 20, wght: 400, cjkWght: 400, track: 0.20, color: 'rgba(232,180,90,0.92)' });
    for (let n = 1; n <= 9; n++) {
      mk('lightD32:green:' + n, String(n), { size: 25, wght: 500, track: 0.02, color: 'rgb(96,226,190)' });
      mk('lightD32:amber:' + n, String(n), { size: 25, wght: 500, track: 0.02, color: 'rgb(232,180,90)' });
      mk('lightD32:red:' + n, String(n), { size: 25, wght: 500, track: 0.02, color: 'rgb(224,106,94)' });
    }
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
    if (activeSkin === 'day') {
      if (!dayCache[key] && defs[key] && defs[key].text) dayCache[key] = makeTextSprite(String(defs[key].text), dayOpts(key, defs[key].o));
      return dayCache[key];
    }
    return cache[key];
  }

  /* 日间皮切换：只切文字精灵缓存（夜/日独立调色板，夜间像素不变） */
  function setSkin(skin) {
    activeSkin = skin === 'day' ? 'day' : 'night';
    if (activeSkin === 'day') buildDayCache();
    return activeSkin;
  }
  function skin() { return activeSkin; }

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
  const alphaOf = alpha => alpha * (activeSkin === 'day' ? 1.0 : INK_ALPHA);
  function draw(ctx, key, cx, baseY, alpha) {
    const sp = get(key);
    if (!sp) return;
    drawSprite(ctx, sp, cx, baseY, alphaOf(alpha));
  }

  /* 右对齐时的屏幕墨框（右缘对齐 rightX；与 drawRight 同一 cx 口径） */
  function inkBoxRight(key, rightX, baseY) {
    const sp = get(key);
    if (!sp) return null;
    return inkBox(key, rightX - sp.visW / 2, baseY);
  }

  /* 右对齐绘制：cx 是右缘 */
  function drawRight(ctx, key, rightX, baseY, alpha) {
    const sp = get(key);
    if (!sp) return;
    drawSprite(ctx, sp, rightX - sp.visW / 2, baseY, alphaOf(alpha));
  }

  /* 次级文字「按需提亮」：值变化时叠加一层同字形 add 光，α 增量 0.24×hl（200ms 线性升降 → 单帧 Δα≈0.016） */
  const HL_BOOST = 0.24;
  function highlightEnv(age) {
    if (!(age > 0)) return age === 0 ? 1 : 0;
    const rise = 0.2, hold = 0.8, fall = 0.2;
    if (age < rise) return age / rise;                 // 200ms 线性升
    if (age < rise + hold) return 1;                   // 800ms 保持
    if (age < rise + hold + fall) return 1 - (age - rise - hold) / fall;   // 200ms 线性落
    return 0;
  }
  /* 原色原透明度绘制（不乘夜间 INK_ALPHA）：A++ v3 红绿灯数字/标签按实测色值直出 */
  function drawExact(ctx, key, cx, baseY, alpha) {
    const sp = get(key);
    if (!sp) return;
    drawSprite(ctx, sp, cx, baseY, alpha);
  }
  function drawHL(ctx, key, cx, baseY, alpha, hl) {
    draw(ctx, key, cx, baseY, alpha);
    const sp = get(key);
    if (!sp || !(hl > 0.002) || activeSkin === 'day') return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawSprite(ctx, sp, cx, baseY, alpha * INK_ALPHA * HL_BOOST * Math.max(0, Math.min(1, hl)));
    ctx.restore();
  }
  function drawRightHL(ctx, key, rightX, baseY, alpha, hl) {
    drawRight(ctx, key, rightX, baseY, alpha);
    const sp = get(key);
    if (!sp || !(hl > 0.002) || activeSkin === 'day') return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawSprite(ctx, sp, rightX - sp.visW / 2, baseY, alpha * INK_ALPHA * HL_BOOST * Math.max(0, Math.min(1, hl)));
    ctx.restore();
  }

  INFO.sprites = { init, get, draw, drawExact, drawRight, drawHL, drawRightHL, highlightEnv, HL_BOOST, INK_ALPHA, inkBox, inkBoxRight, define, cache, dist: distSprite, setSkin, skin };
})(typeof window !== 'undefined' ? window : globalThis);
