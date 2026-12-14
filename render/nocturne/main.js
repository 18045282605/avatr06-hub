/* 合成：renderFrame(t) 是 t 的纯函数；__frame(t) 返回该帧 PNG */
const cv = document.getElementById('cv');
const m = cv.getContext('2d');
const bg = document.createElement('canvas');
bg.width = W; bg.height = H;
const g = bg.getContext('2d');
const tx = document.createElement('canvas');
tx.width = W; tx.height = H;
const x = tx.getContext('2d');

let SPR = null, CELL = 0;

function buildSprites() {
  const top = text => makeTextSprite(text, { size: 20, wght: 400, track: 0.42, color: 'rgba(255,255,255,0.66)', glow: 'rgba(255,214,170,0.4)', glowBlur: 10 });
  const sub = (text, track) => makeTextSprite(text, { size: 30, wght: 400, track, color: 'rgba(255,255,255,0.88)', shade: true });
  SPR = {
    aTop: top('AVATR 06'),
    aMain: makeTextSprite('21:47', { size: 116, wght: 500, track: 0.02, color: '#fff3e2', glow: 'rgba(255,196,130,0.55)', glowBlur: 30 }),
    aSub: sub('晚上好 · 雨夜 18°C', 0.2),
    bMain: makeTextSprite('READY', { size: 62, wght: 500, track: 0.5, color: '#eef4ff', glow: 'rgba(190,216,255,0.55)', glowBlur: 26 }),
    bSub: sub('夜路有光', 0.34),
    unit: makeTextSprite('km/h', { size: 22, wght: 400, track: 0.16, color: 'rgba(255,255,255,0.62)' }),
    dTop: top('P · AVATR 06'),
    dMain: makeTextSprite('06:12', { size: 116, wght: 500, track: 0.02, color: '#fff6ea', glow: 'rgba(255,190,140,0.5)', glowBlur: 30 }),
    dSub: sub('早安 · 晴 12°C', 0.2)
  };
  const c = document.createElement('canvas').getContext('2d');
  c.font = '600 150px "SairaWide"';
  CELL = 0;
  for (const d of '0123456789') CELL = Math.max(CELL, c.measureText(d).width);
  CELL = Math.ceil(CELL) + 2;
}

/* 车速：两位等宽格，右对齐，数字滚动时不抖 */
function numberSprite(v) {
  const key = 'num|' + v;
  if (spriteCache.has(key)) return spriteCache.get(key);
  const size = 150, pad = 96, s = String(v);
  const c = document.createElement('canvas');
  c.width = Math.ceil(CELL * 2 + pad * 2);
  c.height = Math.ceil(size * 1.5 + pad * 2);
  const q = c.getContext('2d'), baseY = pad + size * 1.08;
  const paint = () => {
    q.textAlign = 'center';
    q.textBaseline = 'alphabetic';
    q.font = `600 ${size}px "SairaWide"`;
    for (let i = 0; i < s.length; i++) q.fillText(s[i], pad + CELL * (2 - s.length + i + 0.5), baseY);
  };
  q.shadowColor = 'rgba(200,222,255,0.5)';
  q.shadowBlur = 34;
  q.fillStyle = '#f4f8ff';
  paint();
  q.shadowColor = 'transparent';
  q.shadowBlur = 0;
  paint();
  const sp = { cv: c, w: c.width, h: c.height, baseY, visW: CELL * 2 };
  spriteCache.set(key, sp);
  return sp;
}

function drawTexts(t) {
  let gap = 0;
  /* 主角文字进 tx（会在湿地面留下倒影）；副标骑在发丝地平线上，直接画进主画布 */
  const block = (top, main, sub, yTop, yMain, tIn, tOut) => {
    const stTop = textState(t, tIn + 0.12, tOut), stMain = textState(t, tIn, tOut), stSub = textState(t, tIn + 0.25, tOut);
    if (stTop) drawSprite(x, top, CX + stTop.drift, yTop, stTop.a, stTop.blur, stTop.sx);
    if (stMain) drawSprite(x, main, CX + stMain.drift, yMain, stMain.a, stMain.blur, stMain.sx);
    if (stSub) {
      drawSprite(m, sub, CX + stSub.drift, HZ + 11, stSub.a, stSub.blur, stSub.sx);
      gap = (sub.visW / 2 + 34) * stSub.a;
    }
  };
  block(SPR.aTop, SPR.aMain, SPR.aSub, 44, 148, TL.aIn, TL.aOut);
  block(SPR.aTop, SPR.bMain, SPR.bSub, 44, 142, TL.bIn, TL.bOut);
  block(SPR.dTop, SPR.dMain, SPR.dSub, 44, 148, TL.dawnIn, TL.dawnOut);
  const st = textState(t, TL.numIn, TL.numOut);
  if (!st) return { gauge: 0, track: 0, gap };
  const v = Math.round(86 * easeOut((t - TL.numIn - 0.05) / TL.numCount));
  drawSprite(x, numberSprite(v), CX + st.drift, 158, st.a, st.blur, st.sx);
  drawSprite(x, SPR.unit, CX + CELL + 24 + SPR.unit.visW / 2 + st.drift, 158, st.a, st.blur, st.sx);
  return { gauge: (v / 86) * st.a, track: st.a, gap };
}

function renderFrame(t) {
  const S = sceneAt(t);
  g.clearRect(0, 0, W, H);
  drawWorld(g, t, S);
  x.clearRect(0, 0, W, H);
  m.clearRect(0, 0, W, H);
  m.drawImage(bg, 0, 0);
  drawGround(m, bg, tx, t, S);
  drawRipples(m, t, S);
  drawGlitter(m, t, S);
  bloom(m);
  drawHeroDrop(m, t);
  drawRain(m, t, S);
  drawArc(m, t, S);
  const num = drawTexts(t);
  drawHairline(m, t, S, num.gauge, num.track, num.gap);
  m.drawImage(tx, 0, 0);
  finish(m, t, S, Math.round(t * FPS));
  return S;
}

window.__init = async () => {
  await loadFonts();
  buildSprites();
  return Object.assign(fontProbe(), { cell: CELL, camEnd: Math.round(camAt(DUR)), strips: strips.length, masts: masts.length, mid: midLamps.length });
};
window.__frame = t => { renderFrame(t); return cv.toDataURL('image/png'); };

/* 预览：直接打开本页可拖动时间轴；?t=3.2 定格；#play 循环播放 */
(async () => {
  const info = await window.__init();
  const q = new URLSearchParams(location.search);
  const bar = document.getElementById('bar'), lab = document.getElementById('lab');
  const show = t => { renderFrame(t); bar.value = t; lab.textContent = t.toFixed(2) + 's'; };
  if (q.has('t')) { show(parseFloat(q.get('t'))); return; }
  if (location.hash === '#play') {
    const t0 = performance.now();
    const loop = now => { show(((now - t0) / 1000) % DUR); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    return;
  }
  bar.addEventListener('input', () => show(parseFloat(bar.value)));
  show(0);
  window.__info = info;
})();
