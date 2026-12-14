/* 湿地面镜像 / 雨 / 涟漪 / 顶光弧 / 立柱 / 发丝地平线 / 收尾 */
const IMPACT_Y = 198;

const rainDrops = [];
(function () {
  const r = rng(4242);
  for (let i = 0; i < 620; i++) {
    const layer = i % 3;
    rainDrops.push({
      x: r() * (W + 400), y: r() * (H + 200),
      len: [12 + r() * 10, 24 + r() * 16, 52 + r() * 40][layer],
      w: [0.8, 1.1, 1.7][layer],
      a: [0.1 + r() * 0.06, 0.15 + r() * 0.08, 0.2 + r() * 0.1][layer],
      v: [520 + r() * 160, 760 + r() * 220, 1100 + r() * 320][layer],
      p: [0.5, 1.0, 1.6][layer]
    });
  }
})();

const rippleEvents = [];
(function () {
  const r = rng(9001);
  const add = (t0, x) => {
    const u = Math.pow(r(), 1.4), y = HZ + 6 + (GH - 12) * u, p = 1 + 0.7 * u;
    rippleEvents.push({ t0, x: camAt(t0) * p + x, y, p, size: 8 + 40 * u, life: 0.7 + r() * 0.5 });
  };
  for (let t0 = 0.05; t0 < 4.5; t0 += 0.008 + r() * 0.026) add(t0, r() * W);
  for (const t0 of [10.7, 11.3, 11.6, 12.2, 12.7, 13.0]) add(t0, 300 + r() * (W - 600));
})();

const glitter = [];
(function () {
  const r = rng(31337);
  for (let j = 0; j < 96; j++) {
    glitter.push({ u: Math.pow(j / 95, 1.25), w: 0.15 + r() * 0.85, o: (r() - 0.5) * 2, ph: r() * 6.283, sp: 1.5 + r() * 3.5 });
  }
})();

/* 湿地面：上半场景上下翻转后逐行错位（涟漪）+ 纵向拉长（湿沥青的拖影） */
function drawGround(m, bg, tx, t, S) {
  const d = S.dawn, wet = S.wet;
  const base = m.createLinearGradient(0, HZ, 0, H);
  base.addColorStop(0, rgba(mix([7, 10, 18], [58, 48, 70], d)));
  base.addColorStop(1, rgba(mix([2, 3, 6], [12, 11, 22], d)));
  m.fillStyle = base;
  m.fillRect(0, HZ, W, GH);
  const wave = i => (1.2 + 9 * (i / GH)) * (Math.sin(i * 0.62 + t * 2.3) * 0.6 + Math.sin(i * 0.21 - t * 1.4 + 1.7) * 0.4) * (0.3 + 0.7 * wet);
  m.save();
  m.imageSmoothingEnabled = true;
  for (let i = 0; i < GH; i++) {
    const f = i / GH, ys = HZ - 1 - i * 1.15;
    if (ys < 0) break;
    m.globalAlpha = wet * (0.62 - 0.44 * f);
    m.drawImage(bg, 0, ys, W, 1, wave(i), HZ + i, W, 1);
  }
  for (let i = 0; i < GH; i++) {
    const f = i / GH, ys = HZ - 1 - i * 1.5;
    if (ys < 0) break;
    m.globalAlpha = wet * 0.3 * (0.62 - 0.44 * f);
    m.drawImage(tx, 0, ys, W, 1, wave(i) * 1.2, HZ + i, W, 1);
  }
  for (let i = 0; i < GH; i += 3) {
    const f = i / GH, ys = HZ - 1 - i * 2.4;
    if (ys < 0) break;
    m.globalAlpha = wet * 0.2 * (1 - f);
    m.drawImage(bg, 0, ys, W, 3, wave(i) * 1.8, HZ + i, W, 3);
  }
  m.restore();
}

function drawRipples(m, t, S) {
  m.save();
  m.lineWidth = 1.3;
  for (const e of rippleEvents) {
    const age = t - e.t0;
    if (age < 0 || age > e.life) continue;
    const k = age / e.life, sx = e.x - S.cam * e.p;
    if (sx < -80 || sx > W + 80) continue;
    const rx = e.size * (0.12 + 0.88 * easeOut(k));
    const a = Math.pow(1 - k, 1.6) * 0.5 * (0.35 + 0.65 * S.wet);
    m.strokeStyle = `rgba(214,230,255,${a.toFixed(4)})`;
    m.beginPath();
    m.ellipse(sx, e.y, rx, rx * 0.2, 0, 0, Math.PI * 2);
    m.stroke();
    if (k > 0.25) {
      m.strokeStyle = `rgba(214,230,255,${(a * 0.55).toFixed(4)})`;
      m.beginPath();
      m.ellipse(sx, e.y, rx * 0.6, rx * 0.12, 0, 0, Math.PI * 2);
      m.stroke();
    }
  }
  m.restore();
}

/* 破晓：太阳在湿路面上碎成一条粼光 */
function drawGlitter(m, t, S) {
  const d = S.dawn;
  if (d <= 0) return;
  m.save();
  for (const gl of glitter) {
    const y = HZ + 2 + gl.u * (GH - 5), half = 22 + 250 * gl.u;
    const fl = 0.55 + 0.45 * Math.sin(t * gl.sp + gl.ph);
    const len = half * gl.w * (0.5 + 0.5 * fl), x = SUNX + gl.o * half * (1 - gl.w * 0.5);
    m.globalAlpha = d * (0.2 + 0.6 * fl) * (1 - 0.55 * gl.u);
    m.fillStyle = gl.u < 0.35 ? '#ffe2b8' : '#ffb98a';
    m.fillRect(x - len / 2, y, len, 1.6);
  }
  m.restore();
}

/* 开场：一滴雨落下，唤醒整条街 */
function drawHeroDrop(m, t) {
  if (t < TL.dropStart) return;
  if (t < TL.impact) {
    const u = (t - TL.dropStart) / (TL.impact - TL.dropStart);
    const y = -20 + (IMPACT_Y + 20) * u * u;
    const lg = m.createLinearGradient(0, y - 60, 0, y);
    lg.addColorStop(0, 'rgba(214,232,255,0)');
    lg.addColorStop(1, 'rgba(232,242,255,0.95)');
    m.fillStyle = lg;
    m.fillRect(CX - 1.1, y - 60, 2.2, 60);
    const hg = m.createRadialGradient(CX, y, 0, CX, y, 9);
    hg.addColorStop(0, 'rgba(240,247,255,0.95)');
    hg.addColorStop(1, 'rgba(200,225,255,0)');
    m.fillStyle = hg;
    m.beginPath();
    m.arc(CX, y, 9, 0, Math.PI * 2);
    m.fill();
    return;
  }
  const age = t - TL.impact;
  if (age > 1.8) return;
  const fa = Math.exp(-age * 9) * 0.85;
  if (fa > 0.01) {
    const fg = m.createRadialGradient(CX, IMPACT_Y, 0, CX, IMPACT_Y, 72);
    fg.addColorStop(0, `rgba(235,244,255,${fa.toFixed(4)})`);
    fg.addColorStop(1, 'rgba(200,225,255,0)');
    m.fillStyle = fg;
    m.beginPath();
    m.arc(CX, IMPACT_Y, 72, 0, Math.PI * 2);
    m.fill();
  }
  for (let i = 0; i < 3; i++) {
    const a2 = age - i * 0.13;
    if (a2 <= 0) continue;
    const k = clamp(a2 / 1.5), rx = 8 + 170 * easeOut(k), al = Math.pow(1 - k, 1.8) * 0.6;
    m.strokeStyle = `rgba(224,238,255,${al.toFixed(4)})`;
    m.lineWidth = 1.6 - i * 0.3;
    m.beginPath();
    m.ellipse(CX, IMPACT_Y, rx, rx * 0.2, 0, 0, Math.PI * 2);
    m.stroke();
  }
  if (age < 0.42) {
    for (let i = 0; i < 6; i++) {
      const ang = -Math.PI / 2 + (i - 2.5) * 0.32, v = 150 + hash1(i + 3) * 60;
      const x = CX + Math.cos(ang) * v * age, y = IMPACT_Y + Math.sin(ang) * v * age + 420 * age * age;
      if (y > IMPACT_Y) continue;
      m.fillStyle = `rgba(232,242,255,${(0.8 * (1 - age / 0.42)).toFixed(4)})`;
      m.beginPath();
      m.arc(x, y, 1.5, 0, Math.PI * 2);
      m.fill();
    }
  }
}

function drawRain(m, t, S) {
  const amt = S.rain;
  if (amt <= 0.01) return;
  m.save();
  m.lineCap = 'round';
  m.strokeStyle = '#dbe8ff';
  const wrap = W + 400;
  for (const d of rainDrops) {
    const span = H + d.len + 40;
    const yy = ((d.y + d.v * t) % span) - d.len;
    const xx = (((d.x - S.cam * d.p) % wrap) + wrap) % wrap - 200;
    m.globalAlpha = d.a * amt;
    m.lineWidth = d.w;
    m.beginPath();
    m.moveTo(xx, yy);
    m.lineTo(xx - (0.1 * d.len + S.v * d.p * 0.014), yy + d.len);
    m.stroke();
  }
  m.restore();
}

/* READY：顶部一道光弧自中心向两端画出 */
function drawArc(m, t, S) {
  if (t < TL.arcIn || t > TL.arcOut + 0.5) return;
  const p = easeInOut((t - TL.arcIn) / 0.95);
  const a = 1 - smooth(TL.arcOut, TL.arcOut + 0.5, t);
  const apex = 30, half = 1500, sag = 58, yEnd = apex + sag, yCtrl = apex - sag;
  const yAt = s => (1 - s) * (1 - s) * apex + 2 * s * (1 - s) * yCtrl + s * s * yEnd;
  m.save();
  m.lineCap = 'round';
  for (const dir of [-1, 1]) {
    m.beginPath();
    for (let i = 0; i <= 40; i++) {
      const s = (i / 40) * p, px = CX + dir * half * s, py = yAt(s);
      if (i === 0) m.moveTo(px, py); else m.lineTo(px, py);
    }
    const lg = m.createLinearGradient(CX, 0, CX + dir * half, 0);
    lg.addColorStop(0, `rgba(236,244,255,${(0.95 * a).toFixed(4)})`);
    lg.addColorStop(0.55, `rgba(214,232,255,${(0.5 * a).toFixed(4)})`);
    lg.addColorStop(1, 'rgba(214,232,255,0)');
    m.strokeStyle = lg;
    m.save();
    m.shadowColor = `rgba(190,216,255,${(0.9 * a).toFixed(4)})`;
    m.shadowBlur = 26;
    m.lineWidth = 7;
    m.globalAlpha = 0.24;
    m.stroke();
    m.restore();
    m.lineWidth = 1.8;
    m.stroke();
  }
  const hs = (t - TL.arcIn - 0.85) / 1.25;
  if (hs > 0 && hs < 1) {
    const s = hs * 0.82, hx = CX - half + half * 2 * hs, hy = yAt(s) - 2;
    const ha = Math.sin(hs * Math.PI) * a;
    const hg = m.createRadialGradient(hx, hy, 0, hx, hy, 46);
    hg.addColorStop(0, `rgba(240,247,255,${(0.85 * ha).toFixed(4)})`);
    hg.addColorStop(0.2, `rgba(214,232,255,${(0.3 * ha).toFixed(4)})`);
    hg.addColorStop(1, 'rgba(214,232,255,0)');
    m.fillStyle = hg;
    m.beginPath();
    m.arc(hx, hy, 46, 0, Math.PI * 2);
    m.fill();
  }
  m.restore();
}

/* 发丝地平线：开场是脉冲，行驶时是量程；有副标时在副标处断开 */
function drawHairline(m, t, S, gauge, track, gap) {
  const col = mix(mix([255, 236, 214], PAL.cool, S.cor), [255, 232, 208], S.dawn);
  const base = lerp(0.2, 0.3, S.cor) * smooth(TL.impact - 0.05, TL.impact + 0.1, t);
  const xl = CX - gap, xr = CX + gap, fade = gap > 0 ? Math.min(0.5, 40 / xl) : 0;
  const gl = m.createLinearGradient(0, 0, xl, 0);
  gl.addColorStop(0, rgba(col, 0));
  gl.addColorStop(Math.min(0.95, (0.27 * W) / xl), rgba(col, base));
  if (gap > 0) { gl.addColorStop(1 - fade, rgba(col, base)); gl.addColorStop(1, rgba(col, 0)); } else gl.addColorStop(1, rgba(col, base));
  m.fillStyle = gl;
  m.fillRect(0, HZ, xl, 1);
  const gr = m.createLinearGradient(xr, 0, W, 0);
  if (gap > 0) { gr.addColorStop(0, rgba(col, 0)); gr.addColorStop(fade, rgba(col, base)); } else gr.addColorStop(0, rgba(col, base));
  gr.addColorStop(Math.max(0.05, 1 - (0.27 * W) / (W - xr)), rgba(col, base));
  gr.addColorStop(1, rgba(col, 0));
  m.fillStyle = gr;
  m.fillRect(xr, HZ, W - xr, 1);
  const pt = t - TL.impact;
  if (pt > 0 && pt < 1.3) {
    const reach = Math.min(CX, TL.pulseSpeed * pt), fade = Math.pow(1 - pt / 1.3, 0.8);
    for (const dir of [-1, 1]) {
      const g2 = m.createLinearGradient(CX, 0, CX + dir * reach, 0);
      g2.addColorStop(0, rgba(col, 0));
      g2.addColorStop(0.75, rgba(col, 0.5 * fade));
      g2.addColorStop(1, rgba(col, fade));
      m.fillStyle = g2;
      m.fillRect(dir < 0 ? CX - reach : CX, HZ - 0.5, reach, 2);
      m.save();
      m.shadowColor = rgba(col, 0.9 * fade);
      m.shadowBlur = 18;
      m.fillStyle = rgba(col, fade);
      m.fillRect(CX + dir * reach - 3, HZ - 1, 6, 3);
      m.restore();
    }
  }
  if (track > 0.004) {
    m.fillStyle = rgba(col, 0.16 * track);
    m.fillRect(CX - 520, HZ, 1040, 1);
  }
  if (gauge > 0.002) {
    const hl = 520 * gauge;
    m.save();
    m.shadowColor = rgba(col, 0.95);
    m.shadowBlur = 16;
    m.fillStyle = rgba(col, 0.95);
    m.fillRect(CX - hl, HZ - 1, hl * 2, 3);
    for (const dir of [-1, 1]) {
      m.beginPath();
      m.arc(CX + dir * hl, HZ + 0.5, 3.2, 0, Math.PI * 2);
      m.fill();
    }
    m.restore();
  }
}

/* 光晕：只让亮部溢出，暗部不抬 */
let bloomCv = null;
function bloom(m) {
  const s = 14;
  if (!bloomCv) { bloomCv = document.createElement('canvas'); bloomCv.width = Math.ceil(W / s); bloomCv.height = Math.ceil(H / s); }
  const b = bloomCv.getContext('2d');
  b.globalCompositeOperation = 'source-over';
  b.imageSmoothingEnabled = true;
  b.imageSmoothingQuality = 'high';
  b.clearRect(0, 0, bloomCv.width, bloomCv.height);
  b.drawImage(document.getElementById('cv'), 0, 0, W, H, 0, 0, bloomCv.width, bloomCv.height);
  b.globalCompositeOperation = 'multiply';
  b.drawImage(bloomCv, 0, 0);
  b.globalCompositeOperation = 'source-over';
  m.save();
  m.globalCompositeOperation = 'screen';
  m.globalAlpha = 0.55;
  m.imageSmoothingEnabled = true;
  m.imageSmoothingQuality = 'high';
  m.drawImage(bloomCv, 0, 0, bloomCv.width, bloomCv.height, 0, 0, W, H);
  m.restore();
}

let noiseCv = null;
function finish(m, t, S, frame) {
  const vg = m.createLinearGradient(0, 0, W, 0);
  vg.addColorStop(0, 'rgba(0,0,0,0.62)');
  vg.addColorStop(0.2, 'rgba(0,0,0,0.2)');
  vg.addColorStop(0.36, 'rgba(0,0,0,0)');
  vg.addColorStop(0.64, 'rgba(0,0,0,0)');
  vg.addColorStop(0.8, 'rgba(0,0,0,0.2)');
  vg.addColorStop(1, 'rgba(0,0,0,0.62)');
  m.fillStyle = vg;
  m.fillRect(0, 0, W, H);
  const tv = m.createLinearGradient(0, 0, 0, H);
  tv.addColorStop(0, 'rgba(0,0,0,0.3)');
  tv.addColorStop(0.2, 'rgba(0,0,0,0)');
  tv.addColorStop(0.82, 'rgba(0,0,0,0)');
  tv.addColorStop(1, 'rgba(0,0,0,0.34)');
  m.fillStyle = tv;
  m.fillRect(0, 0, W, H);
  if (!noiseCv) {
    noiseCv = document.createElement('canvas');
    noiseCv.width = noiseCv.height = 256;
    const n = noiseCv.getContext('2d'), id = n.createImageData(256, 256), r = rng(555);
    for (let i = 0; i < 65536; i++) {
      const v = 128 + (r() - 0.5) * 110;
      id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v;
      id.data[i * 4 + 3] = 255;
    }
    n.putImageData(id, 0, 0);
  }
  const ox = Math.floor(hash1(frame * 1.37) * 256), oy = Math.floor(hash1(frame * 2.11 + 5) * 256);
  m.save();
  m.globalCompositeOperation = 'overlay';
  m.globalAlpha = 0.085;
  m.translate(-ox, -oy);
  m.fillStyle = m.createPattern(noiseCv, 'repeat');
  m.fillRect(ox, oy, W, H);
  m.restore();
  if (S.fade > 0.001) {
    m.fillStyle = `rgba(0,0,0,${clamp(S.fade).toFixed(4)})`;
    m.fillRect(0, 0, W, H);
  }
}
