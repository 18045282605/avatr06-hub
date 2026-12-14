#!/usr/bin/env node
/* 驭光 SURGE v6 · 音效：Node 合成 WAV（无外部依赖）。
 * 时间线、车速曲线、油门曲线、爆表量、驾驶模式切换、闪电时刻直接取自 core.js / field.js，与画面同源：
 * 车速决定音高与风声，每过 10 km/h 落一个五声音阶音符（音游感），急加速触发爆表时每道闪电配一声雷，切换驾驶模式各有一组上行/下行提示音。
 * 用法：node render/surge/audio.mjs [out.wav] */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const src = ['../nocturne/core.js', 'core.js', 'field.js'].map(f => fs.readFileSync(path.join(HERE, f), 'utf8')).join('\n;\n');
const ctx = vm.createContext({ console });
vm.runInContext(src + '\n;globalThis.__api = { ST, SDUR, speedAt, surgeState, BOLTS, LIGHT_N, SCX, MODE_SW, MODES };', ctx);
const { ST, SDUR, speedAt, surgeState, BOLTS, SCX, MODE_SW, MODES } = ctx.__api;

const SR = 48000, N = Math.ceil(SDUR * SR);
const mk = () => new Float32Array(N);
const newBus = () => ({ d: [mk(), mk()], s: [mk(), mk()] });
const BUS = newBus(), MUS = newBus();
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2;

let seed = 20261214;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const put = (bus, i, v, pan = 0, send = 0) => {
  if (i < 0 || i >= N) return;
  const a = (clamp(pan, -1, 1) + 1) * Math.PI / 4, gl = Math.cos(a) * v, gr = Math.sin(a) * v;
  bus.d[0][i] += gl; bus.d[1][i] += gr;
  if (send) { bus.s[0][i] += gl * send; bus.s[1][i] += gr * send; }
};
const env = (t, a, d) => (t < 0 ? 0 : t < a ? t / a : Math.exp(-(t - a) / d));
const svf = () => ({ lo: 0, bd: 0 });
function svfStep(s, x, f, q) {
  const fc = 2 * Math.sin(Math.PI * Math.min(f, SR / 6.5) / SR);
  s.lo += fc * s.bd;
  const hi = x - s.lo - q * s.bd;
  s.bd += fc * hi;
  return s;
}

/* ---------- 音色 ---------- */
function pluck(t0, f, amp, dec = 0.22, pan = 0, send = 0.5, bright = 0.35, bus = BUS) {
  const n = Math.floor(SR * dec * 7), i0 = Math.floor(t0 * SR);
  for (let i = 0; i < n; i++) {
    const t = i / SR, w = TAU * f * t;
    const v = Math.sin(w) + bright * Math.exp(-t / (dec * 0.35)) * Math.sin(2 * w) + 0.1 * Math.exp(-t / (dec * 0.2)) * Math.sin(3 * w);
    put(bus, i0 + i, v * env(t, 0.003, dec) * amp, pan, send);
  }
}
function bell(t0, f, amp, dec = 0.9, pan = 0, send = 0.7, bus = BUS) {
  const n = Math.floor(SR * dec * 6), i0 = Math.floor(t0 * SR);
  for (let i = 0; i < n; i++) {
    const t = i / SR, w = TAU * f * t;
    const v = Math.sin(w) + 0.45 * Math.exp(-t / (dec * 0.5)) * Math.sin(2.76 * w) + 0.2 * Math.exp(-t / (dec * 0.22)) * Math.sin(5.4 * w);
    put(bus, i0 + i, v * env(t, 0.004, dec) * amp, pan, send);
  }
}
function kick(t0, amp, bus = MUS) {
  const n = Math.floor(SR * 0.5), i0 = Math.floor(t0 * SR);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    ph += TAU * (46 + 90 * Math.exp(-t / 0.035)) / SR;
    put(bus, i0 + i, Math.sin(ph) * env(t, 0.002, 0.13) * amp, 0, 0.04);
  }
}
function hat(t0, amp, pan = 0, dec = 0.022, bus = MUS) {
  const n = Math.floor(SR * dec * 7), i0 = Math.floor(t0 * SR);
  let lp = 0, prev = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, x = rnd() * 2 - 1;
    lp += (x - lp) * 0.55;
    const hp = lp - prev;
    prev = lp;
    put(bus, i0 + i, hp * env(t, 0.001, dec) * amp, pan, 0.12);
  }
}
function snare(t0, amp, pan = 0, bus = MUS) {
  const n = Math.floor(SR * 0.3), i0 = Math.floor(t0 * SR), s = svf();
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const o = svfStep(s, rnd() * 2 - 1, 1900, 0.6).bd;
    put(bus, i0 + i, (o * 0.9 + Math.sin(TAU * 190 * t) * 0.25) * env(t, 0.001, 0.07) * amp, pan, 0.3);
  }
}
function whoosh(t0, dur, f0, f1, amp, pan0 = 0, pan1 = 0, send = 0.5, mode = 'bell') {
  const n = Math.floor(SR * dur), i0 = Math.floor(t0 * SR), s = svf();
  for (let i = 0; i < n; i++) {
    const u = i / n, o = svfStep(s, rnd() * 2 - 1, f0 * Math.pow(f1 / f0, u), 0.5).bd;
    const e = mode === 'rise' ? (u < 0.97 ? u * u : (1 - u) / 0.03) : Math.pow(Math.sin(Math.PI * u), 2);
    put(BUS, i0 + i, o * e * amp, pan0 + (pan1 - pan0) * u, send);
  }
}
function thud(t0, amp) {
  const n = Math.floor(SR * 0.5), i0 = Math.floor(t0 * SR);
  let ph = 0, lp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    ph += TAU * (42 + 48 * Math.exp(-t / 0.05)) / SR;
    lp += (rnd() * 2 - 1 - lp) * 0.04;
    put(BUS, i0 + i, (Math.sin(ph) * Math.exp(-t / 0.16) + lp * Math.exp(-t / 0.03) * 1.2) * amp * Math.min(1, t / 0.004), 0, 0.15);
  }
}
function click(t0, amp) {
  const n = Math.floor(SR * 0.1), i0 = Math.floor(t0 * SR);
  let lp = 0, ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, x = rnd() * 2 - 1;
    lp += (x - lp) * 0.35;
    ph += TAU * (70 + 60 * Math.exp(-t / 0.02)) / SR;
    const v = (x - lp) * Math.exp(-t / 0.006) * 0.8 + Math.sin(TAU * 1900 * t) * Math.exp(-t / 0.02) * 0.18 + Math.sin(ph) * Math.exp(-t / 0.03) * 0.9;
    put(BUS, i0 + i, v * amp, 0, 0.2);
  }
}
function thunder(t0, amp, pan = 0) {
  const n = Math.floor(SR * 2.4), i0 = Math.floor(t0 * SR), s = svf();
  const p = [rnd() * TAU, rnd() * TAU, rnd() * TAU];
  let lp = 0, ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, x = rnd() * 2 - 1;
    const body = svfStep(s, x, 220 + 2600 * Math.exp(-t / 0.16), 0.9).lo;
    const roll = 0.6 + 0.4 * (0.5 * Math.sin(TAU * 7.3 * t + p[0]) + 0.3 * Math.sin(TAU * 11.7 * t + p[1]) + 0.2 * Math.sin(TAU * 4.1 * t + p[2]));
    lp += (x - lp) * 0.3;
    ph += TAU * (44 + 20 * Math.exp(-t / 0.08)) / SR;
    const v = body * Math.exp(-t / 0.55) * roll * 1.6 + (x - lp) * Math.exp(-t / 0.018) * 0.9 + Math.sin(ph) * Math.exp(-t / 0.5) * 0.8;
    put(BUS, i0 + i, v * amp * (1 - Math.exp(-t / 0.003)), pan, 0.35);
  }
}
function zap(t0, dur, amp, pan = 0) {
  const n = Math.floor(SR * dur), i0 = Math.floor(t0 * SR), s = svf();
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, u = i / n;
    ph += (92 + 30 * (rnd() - 0.5)) / SR;
    const x = (2 * (ph - Math.floor(ph)) - 1) * 0.7 + (rnd() * 2 - 1) * 0.5;
    const o = svfStep(s, x, 2600 + 1800 * Math.sin(TAU * 23 * t), 0.35).bd;
    const fl = (Math.sin(TAU * 31 * t) > -0.2 ? 1 : 0.15) * (1 - u * 0.6);
    put(BUS, i0 + i, o * fl * env(t, 0.002, dur * 0.5) * amp, pan, 0.3);
  }
}
function pad(freqs, t0, t1, amp, att = 0.5, rel = 0.9, bus = MUS) {
  const i0 = Math.floor(t0 * SR), dur = t1 - t0, n = Math.floor((dur + rel) * SR);
  freqs.forEach((f, k) => {
    const pan = (k / (freqs.length - 1) - 0.5) * 0.9, a = amp / Math.sqrt(freqs.length);
    const p1 = rnd() * TAU, p2 = rnd() * TAU, lfo = 0.11 + 0.09 * rnd();
    for (let i = 0; i < n; i++) {
      const t = i / SR, w = TAU * f * t, tail = t - dur;
      const e = Math.min(1, t / att) * (tail > 0 ? Math.exp(-tail / (rel * 0.35)) * Math.min(1, (dur + rel - t) / (rel * 0.15)) : 1);
      const v = (Math.sin(w * 1.0023 + p1) + Math.sin(w * 0.9977 + p2)) * 0.5 + 0.22 * Math.sin(2 * w + p1) + 0.08 * Math.sin(3 * w + p2);
      put(bus, i0 + i, v * e * a * (0.82 + 0.18 * Math.sin(TAU * lfo * t + p1)), pan, 0.6);
    }
  });
}

/* ---------- 控制率表（200 Hz）：车速 / 强度 / 油门 / 爆表量，与画面同源 ---------- */
const CR = 200, CN = Math.ceil(SDUR * CR) + 2, CTL = new Float32Array(CN * 4);
for (let i = 0; i < CN; i++) { const s = surgeState(i / CR); CTL[i * 4] = s.s; CTL[i * 4 + 1] = s.I; CTL[i * 4 + 2] = s.th; CTL[i * 4 + 3] = s.B; }
const ctlAt = (t, ch) => { const f = clamp(t, 0, SDUR) * CR, k = Math.floor(f), u = f - k; return CTL[k * 4 + ch] * (1 - u) + CTL[Math.min(k + 1, CN - 1) * 4 + ch] * u; };

/* ---------- 随车速连续变化的底噪：音高跟着车速走，风声跟着强度走（油门与爆表再添一把） ---------- */
(function speedTone() {
  const i0 = Math.floor(ST.gear * SR), i1 = Math.floor((ST.park + 0.7) * SR);
  let ph = 0;
  const f1 = svf(), f2 = svf();
  for (let i = i0; i < i1; i++) {
    const t = i / SR, s = ctlAt(t, 0), I = ctlAt(t, 1), th = ctlAt(t, 2), B = ctlAt(t, 3);
    const gate = smooth(ST.gear, ST.gear + 1.6, t) * (1 - smooth(ST.park, ST.park + 0.7, t));
    ph += TAU * 55 * Math.pow(2, Math.min(s, 1.7)) / SR;
    const tone = (Math.sin(ph) * 0.7 + Math.sin(2 * ph) * 0.22 + Math.sin(3 * ph) * 0.07) * (1 + 0.1 * Math.sin(TAU * 4.6 * t));
    const aT = gate * (0.028 + 0.07 * Math.min(I, 1.8)) * 0.5;
    put(BUS, i, tone * aT, 0, 0.25);
    const wc = 350 + 1500 * s + 500 * th, aW = gate * (0.11 * Math.pow(s, 1.4) + 0.05 * th + 0.04 * B);
    const l = svfStep(f1, rnd() * 2 - 1, wc, 0.7).bd, r = svfStep(f2, rnd() * 2 - 1, wc, 0.7).bd;
    put(BUS, i, l * aW, -0.85, 0.1);
    put(BUS, i, r * aW, 0.85, 0.1);
  }
})();

/* ---------- 音游感：每过 10 km/h 落一个五声音阶音符，音高随车速上行；减速时每 20 km/h 回一个 ---------- */
(function ticks() {
  const SCALE = [0, 3, 5, 7, 10];
  const note = (k, base) => base * Math.pow(2, (SCALE[k % 5] + 12 * Math.floor(k / 5)) / 12);
  let pv = 0;
  for (let t = ST.gear; t < ST.decelEnd; t += 0.001) {
    const v = speedAt(t);
    for (let k = 1; k <= 15; k++) {
      if (pv < 10 * k && v >= 10 * k) {
        const pan = k % 2 ? -0.35 : 0.35;
        if (k <= 8) pluck(t, note(k, 220), 0.1, 0.2, pan, 0.6, 0.3);
        else { pluck(t, note(k, 110), 0.13, 0.24, pan, 0.6, 0.45); pluck(t, note(k, 220), 0.06, 0.2, -pan, 0.6, 0.5); }
      }
    }
    for (let k = 1; k <= 7; k++) if (pv > 20 * k && v <= 20 * k) pluck(t, note(2 * k, 110), 0.07, 0.26, k % 2 ? 0.35 : -0.35, 0.7, 0.2);
    pv = v;
  }
})();

/* ---------- 巡航段的音乐：96 BPM，一小节一个和弦；歌词段完整，导航段压低，再加速时加密，爆表时最满 ---------- */
(function music() {
  const BEAT = 0.625, BAR = 2.5, T0 = ST.accelEnd;
  const CH = [
    [110.0, 164.81, 246.94, 261.63, 329.63],   // Am9
    [87.31, 130.81, 220.0, 261.63, 329.63],    // Fmaj7
    [130.81, 196.0, 246.94, 329.63, 392.0],    // Cmaj7
    [98.0, 146.83, 246.94, 293.66, 329.63],    // G6
    [110.0, 164.81, 220.0, 261.63, 329.63],    // Am
    [87.31, 130.81, 174.61, 220.0, 261.63],    // F
    [98.0, 146.83, 196.0, 246.94, 293.66]      // G
  ];
  const ARP = [0, 2, 1, 3, 2, 1, 3, 2];
  CH.forEach((f, b) => {
    const t0 = T0 + b * BAR, t1 = t0 + BAR, hot = b >= 5 && t1 > ST.burst;
    pad(f, t0, t1, b < 4 ? 0.085 : 0.1);
    const up = f.slice(1);
    for (let j = 0; j < 8; j++) {
      const t = t0 + j * BEAT / 2, burst = t >= ST.burst, surge = t1 > ST.surge;
      pluck(t, up[ARP[j]] * 2, burst ? 0.1 : surge ? 0.08 : 0.055, 0.26, j % 2 ? 0.3 : -0.3, 0.55, burst ? 0.5 : 0.3, MUS);
      hat(t, 0.012, j % 2 ? 0.4 : -0.4, 0.012);
      if (j % 2) hat(t, surge ? 0.034 : 0.028, 0.25, 0.022);
      if (surge) hat(t + BEAT / 4, burst ? 0.04 : 0.026, -0.25, 0.018);
      if (j % 2 === 0) kick(t, burst ? 0.28 : surge ? 0.24 : 0.2);
      else if (burst) kick(t, 0.16);
      if (burst && j % 4 === 2) snare(t, 0.11);
    }
    if (hot) {                                          // 爆表后琶音翻倍
      for (let j = 0; j < 8; j++) {
        const t = t0 + j * BEAT / 2 + BEAT / 4;
        if (t >= ST.burst) pluck(t, up[ARP[(j + 3) % 8]] * 4, 0.05, 0.18, j % 2 ? -0.5 : 0.5, 0.6, 0.4, MUS);
      }
    }
  });
  pad(CH[0], ST.burstEnd, ST.burstEnd + 2.5, 0.075, 0.4, 1.2);
  pad(CH[1], ST.burstEnd + 2.5, ST.decelEnd - 0.2, 0.055, 0.5, 1.4);
  /* 总线增益：导航段压低，爆表时略抬，驻车前收尽 */
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const g = smooth(T0, T0 + 0.05, t) * (1 - 0.4 * smooth(ST.navIn, ST.navIn + 0.6, t) * (1 - smooth(ST.navOut - 0.4, ST.navOut, t))) * (1 + 0.15 * ctlAt(t, 3)) * (1 - 0.5 * smooth(ST.burstEnd, ST.burstEnd + 2, t));
    BUS.d[0][i] += MUS.d[0][i] * g; BUS.d[1][i] += MUS.d[1][i] * g;
    BUS.s[0][i] += MUS.s[0][i] * g; BUS.s[1][i] += MUS.s[1][i] * g;
  }
})();

/* ---------- 事件音效 ---------- */
whoosh(ST.wake, 0.9, 700, 3200, 0.035, -0.3, 0.3, 0.6);
bell(ST.wake + 0.05, 880, 0.05, 0.9, 0, 0.8);
pluck(ST.aIn, 659.26, 0.03, 0.3, 0, 0.8, 0.2);
thud(ST.brake, 0.3);
whoosh(ST.ready, 0.75, 300, 2600, 0.06, 0, 0, 0.6);
bell(ST.ready + 0.02, 659.26, 0.09, 1.1, -0.2, 0.8);
bell(ST.ready + 0.14, 987.77, 0.08, 1.2, 0.2, 0.8);
click(ST.gear, 0.3);
whoosh(ST.throttle, 0.9, 250, 1400, 0.045, 0, 0, 0.4);
ST.lyric.forEach((t, i) => bell(t, [523.25, 587.33, 659.26][i], 0.045, 0.6, 0, 0.8));
bell(ST.navIn, 659.26, 0.08, 0.5, -0.25, 0.6);
bell(ST.navIn + 0.13, 880, 0.08, 0.6, -0.25, 0.6);
for (let k = 0; ST.lightIn + k < ST.navOut; k++) pluck(ST.lightIn + k, 1174.66, 0.05, 0.06, 0.3, 0.4, 0.15);   // 红绿灯每秒一响
whoosh(ST.surge - 0.2, 1.0, 300, 1800, 0.04, 0, 0, 0.5);
thud(ST.surge + 0.28, 0.24);                             // 一脚到底：推背的那一下
const rise = Math.max(0.3, ST.burst - ST.surge);        // 爆表由急加速触发：上扬只走「踩下去 → 爆表」这一段
whoosh(ST.surge, rise + 0.05, 500, 5200, 0.09, 0, 0, 0.5, 'rise');
for (let i = 0; i < SR * rise; i++) {                    // 上扬的滑音，爆表瞬间收住
  const u = i / (SR * rise), t = ST.surge + u;
  put(BUS, Math.floor(t * SR), Math.sin(TAU * 220 * Math.pow(2, u) * u * 1.5) * u * u * 0.045, 0, 0.4);
}
for (const b of BOLTS) {
  const pan = clamp((b.x - SCX) / SCX, -0.8, 0.8);
  thunder(b.t, 0.34 * b.pow, pan);
  zap(b.t, b.dur + 0.1, 0.06 * b.pow, pan);
}
/* 驾驶模式切换：运动 = 自右向左扫过的气声 + 低频一顿 + 上行三音；节能 = 泄气 + 下行两声钟音 */
for (const s of MODE_SW) {
  if (MODES[s.to].en === 'SPORT') {
    whoosh(s.t, 0.7, 500, 4200, 0.07, 0.65, -0.2, 0.5);
    thud(s.t + 0.02, 0.2);
    pluck(s.t + 0.03, 440, 0.09, 0.22, 0.5, 0.6, 0.4);
    pluck(s.t + 0.1, 659.26, 0.1, 0.26, 0.3, 0.6, 0.5);
    pluck(s.t + 0.17, 880, 0.08, 0.3, 0.1, 0.7, 0.5);
  } else {
    whoosh(s.t, 0.9, 2600, 420, 0.045, 0.65, -0.2, 0.6);
    bell(s.t + 0.03, 587.33, 0.06, 0.7, 0.45, 0.8);
    bell(s.t + 0.16, 440, 0.055, 0.9, 0.2, 0.8);
  }
}
click(ST.park, 0.22);
[130.81, 196.0, 293.66, 329.63, 392.0].forEach((f, i) => pluck(ST.park + 0.05 + i * 0.045, f, 0.07, 1.2, (i - 2) * 0.2, 0.9, 0.15));

/* ---------- 混响（梳状 + 全通）与母带 ---------- */
function reverb(inp, out, spread) {
  const sc = SR / 44100;
  for (const d of [1557, 1617, 1491, 1422, 1277, 1356]) {
    const len = Math.round((d + spread) * sc), buf = new Float32Array(len);
    let idx = 0, store = 0;
    for (let i = 0; i < N; i++) {
      const y = buf[idx];
      store = y * 0.72 + store * 0.28;
      buf[idx] = inp[i] + store * 0.8;
      idx = (idx + 1) % len;
      out[i] += y;
    }
  }
  for (const d of [556, 441, 341, 225]) {
    const len = Math.round((d + spread) * sc), buf = new Float32Array(len);
    let idx = 0;
    for (let i = 0; i < N; i++) {
      const bo = buf[idx], x = out[i];
      out[i] = bo - x;
      buf[idx] = x + bo * 0.5;
      idx = (idx + 1) % len;
    }
  }
}
const wet = [mk(), mk()];
reverb(BUS.s[0], wet[0], 0);
reverb(BUS.s[1], wet[1], 23);
const out = [mk(), mk()];
let peak = 0;
for (let c = 0; c < 2; c++) {
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let v = BUS.d[c][i] + wet[c][i] * 0.05;
    v = Math.tanh(v * 1.6) / 1.6;                        // 轻微软限幅
    v *= smooth(0, 0.02, t) * (1 - smooth(ST.fadeOut, SDUR - 0.05, t));
    out[c][i] = v;
    peak = Math.max(peak, Math.abs(v));
  }
}
const norm = Math.min(1.3, 0.95 / peak);                  // 整体音量克制：约 −17.5 LUFS，峰值不高于 −1 dBFS
const SEC = { 问候: [0, ST.brake], 刹车READY挂档: [ST.brake, ST.throttle], 起步: [ST.throttle, ST.accelEnd], 歌词: [ST.accelEnd, ST.navIn], 导航: [ST.navIn, ST.surge], 再加速: [ST.surge, ST.burst], 爆表: [ST.burst, ST.burstOver], 余韵: [ST.burstOver, ST.burstEnd], 减速: [ST.burstEnd, ST.park], 驻车: [ST.park, SDUR] };
const rms = {};
for (const [k, [a, b]] of Object.entries(SEC)) {
  let s2 = 0, c = 0;
  for (let i = Math.floor(a * SR); i < Math.min(N, Math.floor(b * SR)); i++) { s2 += out[0][i] * out[0][i] + out[1][i] * out[1][i]; c += 2; }
  rms[k] = +(10 * Math.log10(s2 / c * norm * norm + 1e-12)).toFixed(1);
}
const pcm = Buffer.alloc(44 + N * 4);
pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + N * 4, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16);
pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(2, 22); pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 4, 28);
pcm.writeUInt16LE(4, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(N * 4, 40);
let sq = 0;
for (let i = 0; i < N; i++) {
  for (let c = 0; c < 2; c++) {
    const v = out[c][i] * norm;
    sq += v * v * norm * norm;
    pcm.writeInt16LE(Math.round(clamp(v, -1, 1) * 32767), 44 + i * 4 + c * 2);
  }
}
const dest = path.resolve(process.argv[2] || path.join(HERE, '../../out/surge-audio.wav'));
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.writeFileSync(dest, pcm);
console.log(JSON.stringify({ out: dest, seconds: N / SR, samples: N, rawPeak: +peak.toFixed(4), norm: +norm.toFixed(3), rmsDb: +(10 * Math.log10(sq / (N * 2))).toFixed(2), sections: rms }));
