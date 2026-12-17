/* 信息层 · 歌词逐字扫光（T2 / IMM 实验）
 * 前沿按字形墨迹右缘从左向右推进，软过渡 RAMP=24px（横向 alpha 渐变）；
 * 已唱字 α=1.0×句α，未唱字 α=UNLIT×句α（默认 0.62）；
 * 进度来源优先级：注入 lyricProgress（INFO.lyricProgress / opts.lyricProgress / 信号 music.lyricProgress）→ 兜底 640ms 匀速（基于 render t，不用墙钟）。
 * 不改句子起止、字号、字重、描边/发光；仅在 INFO 信息层预览链生效。 */
(function (root) {
  const INFO = (root.INFO = root.INFO || {});
  const DUR_MS = 640;
  const RAMP = 24;
  let UNLIT = 0.62;
  const canv = new Map();
  const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);

  function numOf(v) {
    if (typeof v === 'number' && Number.isFinite(v)) return clamp01(v);
    if (v && typeof v === 'object' && typeof v.progress === 'number' && Number.isFinite(v.progress)) return clamp01(v.progress);
    return null;
  }

  function progressFor(o, key) {
    const info = { t: o.t, form: o.targetForm, key, frame: o.frame };
    /* 1. 可替换接口：opts / 全局注入 */
    if (o.opts && o.opts.lyricProgress != null) {
      const v = typeof o.opts.lyricProgress === 'function' ? numOf(o.opts.lyricProgress(info)) : numOf(o.opts.lyricProgress);
      if (v != null) return v;
    }
    if (INFO.lyricProgress != null) {
      const v = typeof INFO.lyricProgress === 'function' ? numOf(INFO.lyricProgress(info)) : numOf(INFO.lyricProgress);
      if (v != null) return v;
    }
    /* 2. 信号内音频/逐字进度 */
    const mu = o.frame && o.frame.data && o.frame.data.music;
    if (mu) {
      if (typeof mu.lyricProgress === 'number' && Number.isFinite(mu.lyricProgress)) return clamp01(mu.lyricProgress);
      if (Array.isArray(mu.lyricCharTimes) && mu.lyricCharTimes.length && typeof o.t === 'number') {
        const ts = mu.lyricCharTimes;
        const a = ts[0], b = ts[ts.length - 1];
        if (b > a) return clamp01((o.t - a) / (b - a));
      }
    }
    /* 3. 兜底：整句 640ms 匀速（t 来自渲染时钟，不使用 Date/performance） */
    const t = typeof o.t === 'number' && Number.isFinite(o.t) ? o.t : 0;
    return clamp01((t * 1000) / DUR_MS);
  }

  function canvasFor(key, w, h) {
    let c = canv.get(key);
    if (!c || c.cv.width !== w || c.cv.height !== h) {
      c = { cv: document.createElement('canvas') };
      c.cv.width = w; c.cv.height = h;
      c.ctx = c.cv.getContext('2d');
      canv.set(key, c);
    }
    return c;
  }

  /* 屏幕坐标下前沿位置（front）：p=0 在最左外侧，p=1 在最右外侧；返回屏幕 x */
  function frontFor(key, cx, baseY, p) {
    const sp = INFO.sprites.get(key);
    if (!sp) return cx;
    const dx = cx - sp.w / 2;
    return dx - 12 + clamp01(p) * (sp.w + 24);
  }

  function draw(c, key, cx, baseY, sentenceAlpha, progress) {
    const sp = INFO.sprites.get(key);
    if (!sp) return null;
    const p = clamp01(progress);
    const a = clamp01(sentenceAlpha);
    if (a <= 0.004) return null;
    const inkA = (INFO.sprites && INFO.sprites.INK_ALPHA) || 1;
    /* p 极值走原有直绘，保证 p=1 与旧精灵逐像素一致、p=0 整层 0.62 均匀 */
    if (p >= 0.9999) { INFO.sprites.draw(c, key, cx, baseY, a); return p; }
    const { cv, ctx } = canvasFor(key, sp.w, sp.h);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, sp.w, sp.h);
    ctx.drawImage(sp.cv, 0, 0);
    const dx = cx - sp.w / 2, dy = baseY - sp.baseY;
    const fx = frontFor(key, cx, baseY, p) - dx;   // 局部前沿
    const g = ctx.createLinearGradient(fx - RAMP / 2, 0, fx + RAMP / 2, 0);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, `rgba(0,0,0,${UNLIT.toFixed(3)})`);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, sp.w, sp.h);
    ctx.globalCompositeOperation = 'source-over';
    c.save();
    c.globalAlpha = a * inkA;   // 与其余文字同一投射透明度（背景透出 18%）
    c.drawImage(cv, dx, dy);
    c.restore();
    return p;
  }

  INFO.lyricSweep = {
    DUR_MS, RAMP,
    progressFor, draw, frontFor,
    get unlitAlpha() { return UNLIT; },
    setUnlitAlpha(v) { UNLIT = clamp01(v); }
  };
  INFO.lyricProgress = null;
  INFO.setLyricProgress = v => { INFO.lyricProgress = v; };

  /* 便于单测/外部按字检查 alpha：返回某进度下每个字的有效 alpha（按字格均分，未含句 α） */
  function charAlphasExact(key, cx, baseY, progress) {
    const sp = INFO.sprites.get(key);
    if (!sp) return [];
    const box = INFO.sprites.inkBox(key, cx, baseY);
    if (!box) return [];
    const n = 8, x0 = box[0], x1 = box[2], w = (x1 - x0) / n;
    const f = frontFor(key, cx, baseY, progress), lo = f - RAMP / 2, hi = f + RAMP / 2;
    const val = x => x <= lo ? 1 : x >= hi ? UNLIT : 1 + (UNLIT - 1) * (x - lo) / RAMP;
    const out = [];
    for (let i = 0; i < n; i++) {
      const a = x0 + i * w, b = a + w;
      /* 分段线性积分：采样 64 点足够平滑 */
      let s = 0; const N = 64;
      for (let j = 0; j < N; j++) s += val(a + (j + 0.5) * w / N);
      out.push(s / N);
    }
    return out;
  }
  INFO.lyricSweep.charAlphas = charAlphasExact;
})(typeof window !== 'undefined' ? window : globalThis);
