/* 夜曲 NOCTURNE · 核心：常量 / 工具 / 镜头 / 时间线 / 字体 / 文字精灵
 * 画幅 4032×284（14.2:1），60fps，14s，一镜到底。
 * 所有随机量走固定种子，renderFrame(t) 是 t 的纯函数。 */
const W = 4032, H = 284, HZ = 178, GH = H - HZ, CX = W / 2;
const DUR = 14, FPS = 60;
const SUNX = 2900;

const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeOut = t => 1 - Math.pow(1 - clamp(t), 3);
const easeIn = t => Math.pow(clamp(t), 3);
const easeInOut = t => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const rgba = (c, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a.toFixed(4)})`;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash1(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

/* ---------- 镜头：只前进，不切镜 ---------- */
const CAM_DT = 1 / 240;
const CAM_N = Math.ceil(DUR / CAM_DT) + 2;
const CAM = new Float64Array(CAM_N);
function camSpeed(t) {
  if (t < 2.6) return lerp(70, 120, smooth(0, 2.6, t));
  if (t < 5.4) return lerp(120, 1500, easeInOut((t - 2.6) / 2.8));
  if (t < 9.6) return lerp(1500, 1680, (t - 5.4) / 4.2);
  if (t < 12.2) return lerp(1680, 130, easeInOut((t - 9.6) / 2.6));
  return lerp(130, 60, smooth(12.2, DUR, t));
}
(function () {
  let x = 0;
  CAM[0] = 0;
  for (let i = 1; i < CAM_N; i++) {
    x += 0.5 * (camSpeed((i - 1) * CAM_DT) + camSpeed(i * CAM_DT)) * CAM_DT;
    CAM[i] = x;
  }
})();
function camAt(t) {
  const f = clamp(t, 0, DUR) / CAM_DT;
  const i = Math.floor(f);
  return lerp(CAM[i], CAM[Math.min(i + 1, CAM_N - 1)], f - i);
}

/* ---------- 时间线 ---------- */
const TL = {
  dropStart: 0.22, impact: 0.70, pulseSpeed: 2600,
  aIn: 1.20, aOut: 2.90,
  arcIn: 3.00, arcOut: 5.20,
  bIn: 3.70, bOut: 5.25,
  nearLamp: 4.35, tunnelCeil: 4.30, tunnelWall: 4.55,
  exitCeil: 10.10, exitWall: 10.30,
  numIn: 5.90, numOut: 9.40, numCount: 1.35,
  dawnIn: 10.60, dawnOut: 13.30,
  fadeOut: 13.35
};

function sceneAt(t) {
  const v = camSpeed(t);
  const dawn = smooth(9.2, 10.7, t);
  const wet = t < 4.3 ? 1 : t < 5.6 ? lerp(1, 0.42, smooth(4.3, 5.6, t)) : t < 9.9 ? 0.42 : lerp(0.42, 0.9, smooth(9.9, 11.0, t));
  return {
    t, cam: camAt(t), v, dawn, wet,
    rain: 1 - smooth(3.0, 4.2, t),
    cor: smooth(5.0, 6.0, t) * (1 - smooth(9.8, 10.6, t)),
    fade: (1 - smooth(0, 0.3, t)) + smooth(TL.fadeOut, DUR - 0.04, t)
  };
}
/* 某视差层在 t 时刻的洞口屏幕 x：近层先到，远层后到，自然形成斜切入口 */
const edgeX = (te, p, t) => CX + (camAt(te) - camAt(t)) * p;

/* ---------- 字体 ---------- */
const CJK_STACK = '"SurgeCJK","Noto Sans SC","Source Han Sans CN","Microsoft YaHei",sans-serif';
async function loadFonts() {
  const src = 'url(assets/fonts/saira-latin-standard-normal.woff2) format("woff2")';
  const wide = new FontFace('SairaWide', src, { weight: '100 900', stretch: '125%' });
  const norm = new FontFace('SairaNorm', src, { weight: '100 900', stretch: '100%' });
  /* 中文字形随仓库入库（Noto Sans CJK SC Regular 子集），不依赖 CI/本机系统字体；
   * 否则 Linux runner 缺中文字体时会回退 DejaVu 缺字框，歌手区 p99 从 188 掉到 111。 */
  const cjk = new FontFace('SurgeCJK', 'url(assets/fonts/noto-sans-cjk-sc-regular-subset.woff2) format("woff2")', { weight: '100 900' });
  await Promise.all([wide.load(), norm.load(), cjk.load()]);
  document.fonts.add(wide);
  document.fonts.add(norm);
  document.fonts.add(cjk);
  await document.fonts.load('400 30px "SurgeCJK"', '晚上好雨夜早安晴林屿夜航雾屿');
}
function fontProbe() {
  const c = document.createElement('canvas').getContext('2d');
  const m = f => { c.font = f; return +c.measureText('0').width.toFixed(2); };
  const out = {
    wide600: m('600 100px "SairaWide"'),
    norm600: m('600 100px "SairaNorm"'),
    wide300: m('300 100px "SairaWide"'),
    cjk: (() => { c.font = '300 100px "Noto Sans SC"'; return +c.measureText('晚').width.toFixed(2); })(),
    letterSpacing: 'letterSpacing' in c
  };
  return out;
}

/* ---------- 文字精灵：拉丁走 Saira 宽体，中文走 Noto Sans SC Light ---------- */
const LATIN_RE = /[\u0020-\u024F\u2000-\u206F]+|[^\u0020-\u024F\u2000-\u206F]+/g;
const splitRuns = text => text.match(LATIN_RE) || [text];
const spriteCache = new Map();

function makeTextSprite(text, o) {
  const key = text + '|' + JSON.stringify(o);
  if (spriteCache.has(key)) return spriteCache.get(key);
  const size = o.size, cjk = size * (o.cjkScale || 0.94), track = o.track || 0;
  const m = document.createElement('canvas').getContext('2d');
  const runs = splitRuns(text).map(s => {
    const latin = /^[\u0020-\u024F\u2000-\u206F]/.test(s);
    const px = latin ? size : cjk;
    return { s, px, font: latin ? `${o.wght} ${size}px "SairaWide"` : `${o.cjkWght || 300} ${cjk}px ${CJK_STACK}`, ls: track * px };
  });
  let visW = 0;
  for (const r of runs) {
    m.font = r.font;
    m.letterSpacing = r.ls + 'px';
    r.w = m.measureText(r.s).width;
    r.adv = r.w - r.ls;
    if (o.tabular) {
      /* 等宽数字：0–9 统一按最宽数字字格居中，其余字符保持自然宽；字距与 visW 口径不变 */
      m.letterSpacing = '0px';
      let maxD = 0;
      for (const d of '0123456789') maxD = Math.max(maxD, m.measureText(d).width);
      const glyphs = [];
      let advSum = 0;
      for (const ch of r.s) {
        const isD = ch >= '0' && ch <= '9';
        const w = m.measureText(ch).width;
        const cell = isD ? maxD : w;
        glyphs.push({ ch, w, cell, isD });
        advSum += cell + r.ls;
      }
      r.glyphs = glyphs;
      r.adv = advSum - r.ls;
    }
    visW += r.adv;
  }
  const pad = Math.ceil((o.glowBlur || 0) * 2.6 + 18);
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(visW + pad * 2);
  cv.height = Math.ceil(size * 1.5 + pad * 2);
  const x = cv.getContext('2d');
  const baseY = pad + (o.integerBaseline ? Math.ceil(size * 1.08) : size * 1.08);
  const paint = () => {
    let cx = pad;
    x.textBaseline = 'alphabetic';
    x.textAlign = 'left';
    for (const r of runs) {
      x.font = r.font;
      if (r.glyphs) {
        x.letterSpacing = '0px';
        for (const g of r.glyphs) {
          x.fillText(g.ch, cx + (g.cell - g.w) / 2, baseY);
          cx += g.cell + r.ls;
        }
        cx -= r.ls;
      } else {
        x.letterSpacing = r.ls + 'px';
        x.fillText(r.s, cx, baseY);
        cx += r.adv;
      }
    }
  };
  if (o.shade) { x.shadowColor = 'rgba(0,0,0,0.72)'; x.shadowBlur = 14; x.fillStyle = 'rgba(0,0,0,0.55)'; paint(); }
  if (o.glow) { x.shadowColor = o.glow; x.shadowBlur = o.glowBlur || 18; x.fillStyle = o.color; paint(); }
  x.shadowColor = 'transparent';
  x.shadowBlur = 0;
  x.fillStyle = o.color;
  paint();
  const sp = { cv, w: cv.width, h: cv.height, baseY, visW, crisp: !!o.integerBaseline };
  spriteCache.set(key, sp);
  return sp;
}

let blurTmp = null;
function drawSprite(ctx, sp, cx, baseY, alpha, blur = 0, sx = 1) {
  if (alpha <= 0.004) return;
  const dx = sp.crisp ? Math.round(cx - sp.w / 2) : cx - sp.w / 2;
  const dy = sp.crisp ? Math.round(baseY - sp.baseY) : baseY - sp.baseY;
  ctx.save();
  ctx.globalAlpha = clamp(alpha);
  if (sx !== 1) { ctx.translate(cx, 0); ctx.scale(sx, 1); ctx.translate(-cx, 0); }
  if (blur > 1.5) {
    /* 横向运动模糊：先横向压扁再拉回，得到盒式方向模糊 */
    if (!blurTmp) blurTmp = document.createElement('canvas');
    const bw = Math.max(2, Math.round(sp.w / blur));
    blurTmp.width = bw;
    blurTmp.height = sp.h;
    const b = blurTmp.getContext('2d');
    b.imageSmoothingEnabled = true;
    b.imageSmoothingQuality = 'high';
    b.drawImage(sp.cv, 0, 0, bw, sp.h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(blurTmp, 0, 0, bw, sp.h, dx, dy, sp.w, sp.h);
  } else {
    ctx.drawImage(sp.cv, dx, dy);
  }
  ctx.restore();
}

/* 文字由光擦入擦出：横向模糊→清晰，退出时被镜头带走 */
function textState(t, tIn, tOut, din = 0.55, dout = 0.42) {
  if (t < tIn || t > tOut + dout) return null;
  if (t < tOut) {
    const e = easeOut((t - tIn) / din);
    return { a: e, blur: 26 * (1 - e), drift: 16 * (1 - e), sx: 1 + 0.05 * (1 - e) };
  }
  const e = smooth(0, 1, (t - tOut) / dout);
  return { a: 1 - e, blur: 24 * e, drift: -54 * easeIn((t - tOut) / dout), sx: 1 };
}
