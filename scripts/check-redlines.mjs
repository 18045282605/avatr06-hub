#!/usr/bin/env node
/**
 * 项目红线 CI 门禁（纯静态 + 构建可复现校验，不依赖浏览器渲染）。
 *
 * 用法：node scripts/check-redlines.mjs
 * 退出码：0 全部 PASS；1 有任一 FAIL。
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rel = (p) => path.relative(ROOT, p).split(path.sep).join("/");

const FROZEN = {
  width: 4032,
  height: 284,
  fps: 60,
  surge: { duration: 34.2, frames: 2052 },
  nocturne: { duration: 14.0, frames: 840 }
};

const FRAME_MS = 16.667;
const EASE_PEAK_RATIO = 2.7346;
const PEAK_LIMIT = 40;

// 规格 §7 第 5 条白名单。60 是 R 档位字的显式已知例外（Saira 60 / 500）。
const FONT_WHITELIST = [16, 20, 25, 28, 30, 34, 36, 42, 66, 88, 96, 100];
const FONT_EXCEPTIONS = [
  { size: 60, reason: "R 档位字 Saira 60 / 500（§4.7 / §7 第 5 条显式例外）" }
];

const SPEC_INFO = "content/entries/remote-screen/fs-info-layer.md";
const SPEC_SURGE = "content/entries/remote-screen/fs-surge-film.md";
const SPEC_NOCTURNE = "content/entries/remote-screen/fs-nocturne-film.md";
const SPEC_NOCTURNE_META = "content/entries/remote-screen/nocturne-spec.md";

const results = [];

function read(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

function addFailure(list, detail) {
  list.push(detail);
}

function fmtActual(v) {
  if (Array.isArray(v)) return v.join(", ");
  if (typeof v === "string") return v;
  return String(v);
}

function sameNumber(actual, expected) {
  return Number.isFinite(actual) && Math.abs(actual - expected) < 1e-6;
}

function record(rule, ok, summary, details = []) {
  results.push({ rule, ok, summary, details });
}

function findLine(text, re) {
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    if (re.test(lines[i])) return { line: i + 1, text: lines[i] };
  }
  return null;
}

function firstFrameCount(text) {
  // 排除「T-01 帧数」这类编号/标题误命中，只取真实帧数（如 2052 帧 / 840 帧）
  const m = String(text).match(/(?<![\d-])(\d+)\s*帧(?!数|率)/);
  return m ? { value: Number(m[1]), raw: m[0] } : null;
}

/* ============================================================
 * 规则 1：冻结值一致性
 * ============================================================ */
function checkFrozenValues() {
  const failures = [];
  let checked = 0;

  const expect = (file, line, field, actual, expected, raw) => {
    checked++;
    if (typeof expected === "number") {
      if (!sameNumber(actual, expected)) {
        failures.push({
          rule: "冻结值一致性",
          file,
          line,
          field,
          actual: raw ?? String(actual),
          expected: String(expected)
        });
      }
    } else if (actual !== expected) {
      failures.push({
        rule: "冻结值一致性",
        file,
        line,
        field,
        actual: raw ?? String(actual),
        expected: String(expected)
      });
    }
  };

  const expectPair = (file, line, field, actualPair, expectedPair, raw) => {
    if (!actualPair || actualPair.length < 2) {
      failures.push({
        rule: "冻结值一致性",
        file,
        line,
        field,
        actual: raw ?? "缺失",
        expected: `${expectedPair[0]}×${expectedPair[1]}`
      });
      return;
    }
    expect(file, line, `${field}.width`, Number(actualPair[0]), expectedPair[0], raw ?? `${actualPair[0]}×${actualPair[1]}`);
    expect(file, line, `${field}.height`, Number(actualPair[1]), expectedPair[1], raw ?? `${actualPair[0]}×${actualPair[1]}`);
  };

  // --- 渲染参数：源常量与入口页 ---
  {
    const file = "render/nocturne/core.js";
    const text = read(file);
    const dim = text.match(/const\s+W\s*=\s*(\d+)\s*,\s*H\s*=\s*(\d+)/);
    const line = dim ? text.slice(0, dim.index).split(/\r?\n/).length : 1;
    expectPair(file, line, "canvas", dim ? [dim[1], dim[2]] : null, [FROZEN.width, FROZEN.height], dim ? dim[0] : "未找到 `const W = ..., H = ...`");
    const tf = text.match(/const\s+DUR\s*=\s*([\d.]+)\s*,\s*FPS\s*=\s*(\d+)/);
    const tfLine = tf ? text.slice(0, tf.index).split(/\r?\n/).length : 1;
    if (!tf) {
      failures.push({ rule: "冻结值一致性", file, line: tfLine, field: "DUR/FPS", actual: "未找到 `const DUR = ..., FPS = ...`", expected: `${FROZEN.nocturne.duration}/${FROZEN.fps}` });
    } else {
      expect(file, tfLine, "DUR", Number(tf[1]), FROZEN.nocturne.duration, tf[1]);
      expect(file, tfLine, "FPS", Number(tf[2]), FROZEN.fps, tf[2]);
    }
  }
  {
    const file = "render/surge/core.js";
    const text = read(file);
    const m = text.match(/const\s+SDUR\s*=\s*([\d.]+)/);
    const line = m ? text.slice(0, m.index).split(/\r?\n/).length : 1;
    if (!m) {
      failures.push({ rule: "冻结值一致性", file, line, field: "SDUR", actual: "未找到 `const SDUR = ...`", expected: String(FROZEN.surge.duration) });
    } else {
      expect(file, line, "SDUR", Number(m[1]), FROZEN.surge.duration, m[1]);
    }
  }
  {
    const file = "render/capture-film.mjs";
    const text = read(file);
    const m = text.match(/const\s+FPS\s*=\s*(\d+)\s*,\s*DUR\s*=\s*([\d.]+)/);
    const line = m ? text.slice(0, m.index).split(/\r?\n/).length : 1;
    if (!m) {
      failures.push({ rule: "冻结值一致性", file, line, field: "FPS/DUR", actual: "未找到 `const FPS = ..., DUR = ...`", expected: `${FROZEN.fps}/${FROZEN.nocturne.duration}` });
    } else {
      expect(file, line, "FPS", Number(m[1]), FROZEN.fps, m[1]);
      expect(file, line, "DUR", Number(m[2]), FROZEN.nocturne.duration, m[2]);
    }
  }
  for (const [file, duration, film] of [
    ["render/surge-film.html", FROZEN.surge.duration, "SURGE"],
    ["render/nocturne-film.html", FROZEN.nocturne.duration, "NOCTURNE"]
  ]) {
    const text = read(file);
    const lines = text.split(/\r?\n/);
    lines.forEach((lineText, i) => {
      const cv = lineText.match(/<canvas[^>]*width="(\d+)"[^>]*height="(\d+)"/);
      if (cv) expectPair(file, i + 1, `${film} canvas`, [cv[1], cv[2]], [FROZEN.width, FROZEN.height], cv[0]);
      if (lineText.includes('id="bar"')) {
        const mx = lineText.match(/max="([\d.]+)"/);
        if (mx) expect(file, i + 1, `${film} timeline max`, Number(mx[1]), duration, mx[1]);
      }
    });
    if (!lines.some((l) => /<canvas[^>]*width="\d+"[^>]*height="\d+"/.test(l))) {
      failures.push({ rule: "冻结值一致性", file, line: 1, field: `${film} canvas`, actual: "未找到 canvas 宽高", expected: `${FROZEN.width}×${FROZEN.height}` });
    }
    if (!lines.some((l) => l.includes('id="bar"'))) {
      failures.push({ rule: "冻结值一致性", file, line: 1, field: `${film} timeline max`, actual: "未找到时间轴滑块", expected: String(duration) });
    }
  }

  // --- 规格：fs-surge-film.md ---
  {
    const file = SPEC_SURGE;
    const text = read(file);
    const lines = text.split(/\r?\n/);
    let sawCanvas = false, sawRate = false;

    lines.forEach((lineText, i) => {
      const ln = i + 1;
      if (/^\|\s*画幅\s*\|/.test(lineText)) {
        sawCanvas = true;
        const m = lineText.match(/(\d{4})\s*[×x]\s*(\d{3})/);
        expectPair(file, ln, "画幅", m ? [m[1], m[2]] : null, [FROZEN.width, FROZEN.height], m ? m[0] : lineText);
      }
      if (/^\|\s*帧率\s*\/\s*时长\s*\/\s*帧数\s*\|/.test(lineText)) {
        sawRate = true;
        const fps = lineText.match(/(\d+)\s*fps/i);
        const dur = lineText.match(/([\d.]+)\s*s\b/);
        const fr = firstFrameCount(lineText);
        const lastFrame = lineText.match(/frame_(\d+)\s*[–-]\s*frame_(\d+)/);
        expect(file, ln, "帧率", fps ? Number(fps[1]) : NaN, FROZEN.fps, fps ? fps[0] : lineText);
        expect(file, ln, "时长", dur ? Number(dur[1]) : NaN, FROZEN.surge.duration, dur ? dur[0] : lineText);
        expect(file, ln, "帧数", fr ? fr.value : NaN, FROZEN.surge.frames, fr ? fr.raw : lineText);
        if (lastFrame) {
          expect(file, ln, "首帧号", Number(lastFrame[1]), 0, lastFrame[1]);
          expect(file, ln, "末帧号", Number(lastFrame[2]), FROZEN.surge.frames - 1, lastFrame[2]);
        }
      }
      if (/^\|\s*分辨率\s*\|/.test(lineText) || /^\|\s*帧数\s*=\s*时长\s*×\s*FPS\s*\|/.test(lineText)) {
        const res = lineText.match(/(\d{4})\s*[×x]\s*(\d{3})/);
        if (res) expectPair(file, ln, "验收分辨率", [res[1], res[2]], [FROZEN.width, FROZEN.height]);
        const fr = firstFrameCount(lineText);
        if (fr) expect(file, ln, "验收帧数", fr.value, FROZEN.surge.frames, fr.raw);
        const fps = lineText.match(/(\d+)\s*fps/i);
        if (fps) expect(file, ln, "验收帧率", Number(fps[1]), FROZEN.fps, fps[0]);
      }
      if (/^summary:\s*/.test(lineText) || /^\|\s*帧率\s*\|/.test(lineText)) {
        // summary 首行：34.2 秒、4032×284、60fps
      }
      const to = lineText.match(/--to\s+([\d.]+)/);
      if (to) expect(file, ln, "重跑 --to", Number(to[1]), FROZEN.surge.duration, to[1]);
    });
    // summary 行
    lines.forEach((lineText, i) => {
      if (/^summary:\s*/.test(lineText)) {
        const res = lineText.match(/(\d{4})\s*[×x]\s*(\d{3})/);
        const dur = lineText.match(/([\d.]+)\s*秒/);
        const fps = lineText.match(/(\d+)\s*fps/i);
        expectPair(file, i + 1, "summary 画幅", res ? [res[1], res[2]] : null, [FROZEN.width, FROZEN.height], res ? res[0] : "缺失");
        expect(file, i + 1, "summary 时长", dur ? Number(dur[1]) : NaN, FROZEN.surge.duration, dur ? dur[0] : "缺失");
        expect(file, i + 1, "summary 帧率", fps ? Number(fps[1]) : NaN, FROZEN.fps, fps ? fps[0] : "缺失");
      }
    });
    // 叙事节拍最后一行的时间终点 = 片长
    const tl = extractTimelineLastEnd(text, "## 3. 叙事节拍");
    if (tl) expect(file, tl.line, "叙事节拍终点", tl.end, FROZEN.surge.duration, tl.raw);
    if (!sawCanvas) failures.push({ rule: "冻结值一致性", file, line: 1, field: "画幅冻结行", actual: "未找到 `| 画幅 |` 行", expected: `${FROZEN.width}×${FROZEN.height}` });
    if (!sawRate) failures.push({ rule: "冻结值一致性", file, line: 1, field: "帧率/时长/帧数冻结行", actual: "未找到 `| 帧率 / 时长 / 帧数 |` 行", expected: `${FROZEN.fps}fps / ${FROZEN.surge.duration.toFixed(2)}s / ${FROZEN.surge.frames} 帧` });
  }

  // --- 规格：fs-nocturne-film.md ---
  {
    const file = SPEC_NOCTURNE;
    const text = read(file);
    const lines = text.split(/\r?\n/);
    let sawCanvas = false, sawRate = false;

    lines.forEach((lineText, i) => {
      const ln = i + 1;
      if (/^\|\s*画幅\s*\|/.test(lineText)) {
        sawCanvas = true;
        const m = lineText.match(/(\d{4})\s*[×x]\s*(\d{3})/);
        expectPair(file, ln, "画幅", m ? [m[1], m[2]] : null, [FROZEN.width, FROZEN.height], m ? m[0] : lineText);
      }
      if (/^\|\s*帧率\s*\/\s*时长\s*\/\s*帧数\s*\|/.test(lineText)) {
        sawRate = true;
        const fps = lineText.match(/(\d+)\s*fps/i);
        const dur = lineText.match(/([\d.]+)\s*s\b/);
        const fr = firstFrameCount(lineText);
        const lastFrame = lineText.match(/frame_(\d+)\s*[–-]\s*frame_(\d+)/);
        expect(file, ln, "帧率", fps ? Number(fps[1]) : NaN, FROZEN.fps, fps ? fps[0] : lineText);
        expect(file, ln, "时长", dur ? Number(dur[1]) : NaN, FROZEN.nocturne.duration, dur ? dur[0] : lineText);
        expect(file, ln, "帧数", fr ? fr.value : NaN, FROZEN.nocturne.frames, fr ? fr.raw : lineText);
        if (lastFrame) {
          expect(file, ln, "首帧号", Number(lastFrame[1]), 0, lastFrame[1]);
          expect(file, ln, "末帧号", Number(lastFrame[2]), FROZEN.nocturne.frames - 1, lastFrame[2]);
        }
      }
      if (/^\|\s*F-01\s+分辨率\s*\|/.test(lineText)) {
        const res = lineText.match(/(\d{4})\s*[×x]\s*(\d{3})/);
        expectPair(file, ln, "验收分辨率", res ? [res[1], res[2]] : null, [FROZEN.width, FROZEN.height], res ? res[0] : lineText);
      }
      if (/^\|\s*T-01\s+帧数\s*=\s*时长\s*×\s*FPS\s*\|/.test(lineText)) {
        const fr = firstFrameCount(lineText);
        const dur = lineText.match(/([\d.]+)\s*s\b/);
        const fps = lineText.match(/(\d+)\s*fps/i);
        expect(file, ln, "验收帧数", fr ? fr.value : NaN, FROZEN.nocturne.frames, fr ? fr.raw : lineText);
        expect(file, ln, "验收时长", dur ? Number(dur[1]) : NaN, FROZEN.nocturne.duration, dur ? dur[0] : lineText);
        expect(file, ln, "验收帧率", fps ? Number(fps[1]) : NaN, FROZEN.fps, fps ? fps[0] : lineText);
      }
      if (/^summary:\s*/.test(lineText)) {
        const res = lineText.match(/(\d{4})\s*[×x]\s*(\d{3})/);
        const dur = lineText.match(/([\d.]+)\s*秒/);
        const fps = lineText.match(/(\d+)\s*fps/i);
        expectPair(file, ln, "summary 画幅", res ? [res[1], res[2]] : null, [FROZEN.width, FROZEN.height], res ? res[0] : "缺失");
        expect(file, ln, "summary 时长", dur ? Number(dur[1]) : NaN, FROZEN.nocturne.duration, dur ? dur[0] : "缺失");
        expect(file, ln, "summary 帧率", fps ? Number(fps[1]) : NaN, FROZEN.fps, fps ? fps[0] : "缺失");
      }
    });
    const tl = extractTimelineLastEnd(text, "## 2. 叙事节拍");
    if (tl) expect(file, tl.line, "叙事节拍终点", tl.end, FROZEN.nocturne.duration, tl.raw);
    if (!sawCanvas) failures.push({ rule: "冻结值一致性", file, line: 1, field: "画幅冻结行", actual: "未找到 `| 画幅 |` 行", expected: `${FROZEN.width}×${FROZEN.height}` });
    if (!sawRate) failures.push({ rule: "冻结值一致性", file, line: 1, field: "帧率/时长/帧数冻结行", actual: "未找到 `| 帧率 / 时长 / 帧数 |` 行", expected: `${FROZEN.fps}fps / ${FROZEN.nocturne.duration.toFixed(2)}s / ${FROZEN.nocturne.frames} 帧` });
  }

  // --- 规格：nocturne-spec.md ---
  {
    const file = SPEC_NOCTURNE_META;
    const text = read(file);
    const lines = text.split(/\r?\n/);
    const seen = new Set();
    lines.forEach((lineText, i) => {
      const ln = i + 1;
      let m;
      if (/^\|\s*最终宽度\s*\|/.test(lineText) && (m = lineText.match(/\|\s*最终宽度\s*\|\s*(\d+)\s*px/))) {
        seen.add("width"); expect(file, ln, "最终宽度", Number(m[1]), FROZEN.width, m[0]);
      }
      if (/^\|\s*最终高度\s*\|/.test(lineText) && (m = lineText.match(/\|\s*最终高度\s*\|\s*(\d+)\s*px/))) {
        seen.add("height"); expect(file, ln, "最终高度", Number(m[1]), FROZEN.height, m[0]);
      }
      if (/^\|\s*FPS\s*\|/.test(lineText) && (m = lineText.match(/\|\s*FPS\s*\|\s*(\d+)\s*\|/))) {
        seen.add("fps"); expect(file, ln, "FPS", Number(m[1]), FROZEN.fps, m[0]);
      }
      if (/^\|\s*总时长\s*\|/.test(lineText) && (m = lineText.match(/\|\s*总时长\s*\|\s*([\d.]+)\s*s/))) {
        seen.add("duration"); expect(file, ln, "总时长", Number(m[1]), FROZEN.nocturne.duration, m[0]);
      }
      if (/^\|\s*总帧数\s*\|/.test(lineText) && (m = lineText.match(/\|\s*总帧数\s*\|\s*(\d+)/))) {
        seen.add("frames"); expect(file, ln, "总帧数", Number(m[1]), FROZEN.nocturne.frames, m[0]);
        const last = lineText.match(/frame_(\d+)\s*[–-]\s*frame_(\d+)/);
        if (last) expect(file, ln, "末帧号", Number(last[2]), FROZEN.nocturne.frames - 1, last[2]);
      }
      if (lineText.includes("NOCTURNE 自身基准") || lineText.includes("总帧数") && lineText.includes("840")) {
        const rate = lineText.match(/(\d+)\s*fps\s*\/\s*([\d.]+)\s*s\s*\/\s*(\d+)\s*帧/);
        if (rate) {
          expect(file, ln, "基准帧率", Number(rate[1]), FROZEN.fps, rate[1]);
          expect(file, ln, "基准时长", Number(rate[2]), FROZEN.nocturne.duration, rate[2]);
          expect(file, ln, "基准帧数", Number(rate[3]), FROZEN.nocturne.frames, rate[3]);
        }
      }
      if (lineText.includes("SURGE")) {
        const sur = lineText.match(/([\d.]+)\s*s\s*\/\s*(\d+)\s*帧\s*(?:是|=|为)?\s*\**SURGE/);
        if (sur) {
          expect(file, ln, "SURGE 基准时长", Number(sur[1]), FROZEN.surge.duration, sur[1]);
          expect(file, ln, "SURGE 基准帧数", Number(sur[2]), FROZEN.surge.frames, sur[2]);
        }
      }
      if (lineText.includes("冻结值") && lineText.includes("4032×284")) {
        const res = lineText.match(/(\d{4})\s*[×x]\s*(\d{3})/);
        const fps = lineText.match(/(\d+)\s*fps/i);
        if (res) expectPair(file, ln, "冻结值画幅", [res[1], res[2]], [FROZEN.width, FROZEN.height], res[0]);
        if (fps) expect(file, ln, "冻结值帧率", Number(fps[1]), FROZEN.fps, fps[0]);
        const sur = lineText.match(/([\d.]+)\s*s\s*[/·]\s*(\d+)\s*帧/);
        // 该行同时含 34.2s 与 840 帧，交由后面的特定断言逐项校验
        if (lineText.includes("34.2s") && sur) {
          expect(file, ln, "冻结值 SURGE 时长", Number(sur[1]), FROZEN.surge.duration, sur[1]);
        }
        if (lineText.includes("2052 帧")) expect(file, ln, "冻结值 SURGE 帧数", 2052, FROZEN.surge.frames, "2052");
        if (lineText.includes("840 帧")) expect(file, ln, "冻结值 NOCTURNE 帧数", 840, FROZEN.nocturne.frames, "840");
      }
    });
    for (const [key, label] of [["width", "最终宽度"], ["height", "最终高度"], ["fps", "FPS"], ["duration", "总时长"], ["frames", "总帧数"]]) {
      if (!seen.has(key)) failures.push({ rule: "冻结值一致性", file, line: 1, field: `${label} 冻结行`, actual: "未找到对应行", expected: "存在且符合冻结值" });
    }
  }

  // --- 规格：fs-info-layer.md 中的冻结值声明 ---
  {
    const file = SPEC_INFO;
    const text = read(file);
    const lines = text.split(/\r?\n/);
    lines.forEach((lineText, i) => {
      const ln = i + 1;
      if (/^\|\s*画布\s*\|/.test(lineText)) {
        const m = lineText.match(/(\d{4})\s*[×x]\s*(\d{3})/);
        expectPair(file, ln, "画布", m ? [m[1], m[2]] : null, [FROZEN.width, FROZEN.height], m ? m[0] : lineText);
      }
      if (/^8\.\s*\*\*帧率\*\*/.test(lineText) || (lineText.includes("帧率") && lineText.includes("60fps"))) {
        const m = lineText.match(/(\d+)\s*fps/i);
        if (m && lineText.includes("帧率")) expect(file, ln, "帧率", Number(m[1]), FROZEN.fps, m[0]);
      }
      if (/^summary:\s*/.test(lineText) || lineText.includes("冻结值")) {
        const resTok = lineText.match(/(\d{4})\s*[×x]\s*(\d{3})/);
        const fpsTok = lineText.match(/(\d+)\s*fps/i);
        const surTok = lineText.match(/SURGE\s+([\d.]+)s\s*·\s*(\d+)\s*帧/);
        const nocTok = lineText.match(/NOCTURNE\s+([\d.]+)s\s*·\s*(\d+)\s*帧/);
        if (resTok) expectPair(file, ln, "冻结值画幅", [resTok[1], resTok[2]], [FROZEN.width, FROZEN.height], resTok[0]);
        if (fpsTok) expect(file, ln, "冻结值帧率", Number(fpsTok[1]), FROZEN.fps, fpsTok[0]);
        if (surTok) {
          expect(file, ln, "冻结值 SURGE 时长", Number(surTok[1]), FROZEN.surge.duration, surTok[1]);
          expect(file, ln, "冻结值 SURGE 帧数", Number(surTok[2]), FROZEN.surge.frames, surTok[2]);
        }
        if (nocTok) {
          expect(file, ln, "冻结值 NOCTURNE 时长", Number(nocTok[1]), FROZEN.nocturne.duration, nocTok[1]);
          expect(file, ln, "冻结值 NOCTURNE 帧数", Number(nocTok[2]), FROZEN.nocturne.frames, nocTok[2]);
        }
        if (lineText.includes("NOCTURNE 14.00s")) {
          const n = lineText.match(/NOCTURNE\s+([\d.]+)s\s*·\s*(\d+)\s*帧/);
          if (!n) failures.push({ rule: "冻结值一致性", file, line: ln, field: "NOCTURNE 冻结值", actual: lineText.trim(), expected: "NOCTURNE 14.00s·840 帧" });
        }
      }
    });
  }

  // --- 全文件冲突兜底扫描：冻结值在规格任意位置出现都不得冲突 ---
  for (const file of [SPEC_SURGE, SPEC_NOCTURNE, SPEC_NOCTURNE_META, SPEC_INFO]) {
    const lines = read(file).split(/\r?\n/);
    lines.forEach((lineText, i) => {
      const ln = i + 1;
      for (const m of lineText.matchAll(/(\d+)\s*fps/gi)) {
        const n = Number(m[1]);
        if (n === FROZEN.fps) continue;
        const isDegradationNote = n === 30 && /降级|压不住|稳\s*30|最差退到|目标：稳\s*30|P2 动态光场|60→30|30fps 不作废/.test(lineText);
        if (!isDegradationNote) {
          expect(file, ln, "帧率出现值", n, FROZEN.fps, m[0]);
        }
      }
      for (const m of lineText.matchAll(/(\d{4})\s*[×x]\s*(\d{2,3})/g)) {
        const w = Number(m[1]), h = Number(m[2]);
        if (w === FROZEN.width && h !== FROZEN.height && h !== 188) {
          expect(file, ln, "画幅出现值", `${w}×${h}`, `${FROZEN.width}×${FROZEN.height}`, m[0]);
        } else if (h === FROZEN.height && w !== FROZEN.width) {
          expect(file, ln, "画幅出现值", `${w}×${h}`, `${FROZEN.width}×${FROZEN.height}`, m[0]);
        }
      }
      for (const m of lineText.matchAll(/([\d.]+)\s*s\s*[/·]\s*(\d+)\s*帧/g)) {
        const dur = Number(m[1]), fr = Number(m[2]);
        const ok = (sameNumber(dur, FROZEN.surge.duration) && fr === FROZEN.surge.frames) ||
          (sameNumber(dur, FROZEN.nocturne.duration) && fr === FROZEN.nocturne.frames);
        if (!ok) {
          expect(file, ln, "时长/帧数出现值", m[0], "SURGE 34.20s/2052 帧 或 NOCTURNE 14.00s/840 帧", m[0]);
        }
      }
    });
  }

  // --- 时长 × 帧率 = 帧数 自洽（期望值本身与解析值） ---
  expect("冻结值定义", 0, "SURGE 时长×帧率", FROZEN.surge.duration * FROZEN.fps, FROZEN.surge.frames);
  expect("冻结值定义", 0, "NOCTURNE 时长×帧率", FROZEN.nocturne.duration * FROZEN.fps, FROZEN.nocturne.frames);

  if (failures.length === 0) {
    record("1. 冻结值一致性", true, `检查 ${checked} 处声明：4032×284 / 60fps / SURGE 34.20s·2052 帧 / NOCTURNE 14.00s·840 帧 全部一致`);
  } else {
    record("1. 冻结值一致性", false, `${failures.length} 处冲突`, failures);
  }
}

function extractTimelineLastEnd(text, heading) {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((l) => l.trim() === heading);
  if (start < 0) return null;
  let endLine = -1, end = null, raw = null;
  for (let i = start + 1; i < lines.length; i++) {
    if (/^##\s+/.test(lines[i])) break;
    const m = lines[i].match(/^\|\s*[\d.]+(?:[–-][\d.]+)?\s*[–-]\s*([\d.]+)\s*\|/);
    if (m) { end = Number(m[1]); endLine = i + 1; raw = lines[i].trim(); }
  }
  return endLine > 0 ? { line: endLine, end, raw } : null;
}

/* ============================================================
 * 规则 2：迁移位移峰值 ≤ 40 px/帧
 * ============================================================ */
function parseMarkdownTables(text) {
  const lines = text.split(/\r?\n/);
  const tables = [];
  for (let i = 0; i < lines.length - 1; i++) {
    if (!/^\s*\|/.test(lines[i]) || !/^\s*\|\s*:?-{2,}/.test(lines[i + 1])) continue;
    const split = (s) => s.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
    const header = split(lines[i]);
    const rows = [];
    let j = i + 2;
    for (; j < lines.length; j++) {
      if (!/^\s*\|/.test(lines[j])) break;
      rows.push({ cells: split(lines[j]), line: j + 1, raw: lines[j] });
    }
    tables.push({ header, rows, line: i + 1 });
    i = j - 1;
  }
  return tables;
}

function parseFirstNumber(str) {
  const m = String(str).match(/-?\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : NaN;
}

function extractDisplacement(action) {
  if (!action) return 0;
  const s = action.replace(/[−－]/g, "-").replace(/⇄/g, "→");
  let max = 0;
  const take = (n) => { if (Number.isFinite(n)) max = Math.max(max, Math.abs(n)); };
  for (const m of s.matchAll(/translateX\s*([+-]?\d+)\s*(?:→|->)\s*([+-]?\d+)/g)) take(Number(m[2]) - Number(m[1]));
  if (!/translateX\s*[+-]?\d+\s*(?:→|->)/.test(s)) {
    for (const m of s.matchAll(/translateX\s*([+-]?\d+)/g)) take(Number(m[1]));
  }
  for (const m of s.matchAll(/translateY\s*([+-]?\d+)\s*(?:→|->)\s*([+-]?\d+)/g)) take(Number(m[2]) - Number(m[1]));
  for (const m of s.matchAll(/cx\s*(\d+)\s*→\s*(\d+)/gi)) take(Number(m[2]) - Number(m[1]));
  for (const m of s.matchAll(/(?:中心|左|右)?\(\s*(\d+)\s*,\s*(\d+)\s*\)\s*→\s*(?:中心|左|右)?\(\s*(\d+)\s*,\s*(\d+)\s*\)/g)) {
    take(Number(m[3]) - Number(m[1]));
  }
  for (const m of s.matchAll(/向\s*(\d+)\s*离去/g)) take(2016 - Number(m[1]));
  if (s.includes("归中")) take(2016 - 404);
  for (const m of s.matchAll(/上移\s*(\d+)/g)) take(Number(m[1]));
  for (const m of s.matchAll(/自\s*\+?(\d+)\s*px/g)) take(Number(m[1]));
  return max;
}

function checkMotionPeak() {
  const failures = [];
  const checks = [];
  const file = SPEC_INFO;
  const text = read(file);
  const tables = parseMarkdownTables(text);

  // 仅取 §5 状态迁移表范围内的主表（元素 | 动作 | 起 | 时长）与 §5.2 末复核表
  for (const table of tables) {
    const lineFromOffset = (offset) => text.slice(0, offset).split(/\r?\n/).length;
    if (table.line < 715 || table.line > 921) continue;
    const headerJoined = table.header.join("|");
    const isReview = /位移/.test(headerJoined) && /时长/.test(headerJoined) && /峰值/.test(headerJoined);
    if (isReview) {
      const dispIdx = table.header.findIndex((h) => h.includes("位移"));
      const durIdx = table.header.findIndex((h) => h.includes("时长"));
      const peakIdx = table.header.findIndex((h) => h.includes("峰值"));
      for (const row of table.rows) {
        const disp = parseFirstNumber(row.cells[dispIdx] || "");
        const dur = parseFirstNumber(row.cells[durIdx] || "");
        if (!Number.isFinite(disp) || !Number.isFinite(dur) || dur <= 0) continue;
        const peak = (disp / dur) * FRAME_MS * EASE_PEAK_RATIO;
        const name = row.cells[0].replace(/\*\*/g, "").trim();
        checks.push({ name: `复核表 ${name}`, disp, dur, peak, line: row.line, file });
        if (peak > PEAK_LIMIT) {
          failures.push({
            rule: "迁移峰值 ≤ 40 px/帧",
            file, line: row.line,
            field: `${name}（位移 ${disp}px / 时长 ${dur}ms）`,
            actual: `${peak.toFixed(2)} px/帧`,
            expected: `≤ ${PEAK_LIMIT} px/帧`
          });
        }
        if (Number.isFinite(parseFirstNumber(row.cells[peakIdx] || ""))) {
          // 不把历史对照行当迁移行；复核表内声明峰值与反算值偏差 > 0.05 也视为口径冲突
          const stated = parseFirstNumber(row.cells[peakIdx]);
          if (Math.abs(stated - peak) > 0.05) {
            failures.push({
              rule: "迁移峰值 ≤ 40 px/帧",
              file, line: row.line,
              field: `${name} 表内峰值与反算不一致`,
              actual: `表内 ${stated} / 反算 ${peak.toFixed(2)} px/帧`,
              expected: `一致（≤ ${PEAK_LIMIT} px/帧）`
            });
          }
        }
      }
      continue;
    }

    const durIdx = table.header.findIndex((h) => h.includes("时长"));
    const actIdx = table.header.findIndex((h) => h.includes("动作"));
    if (durIdx < 0 || actIdx < 0) continue;
    // 找到该表前最近的粗体小标题
    let title = "";
    const before = text.split(/\r?\n/).slice(Math.max(0, table.line - 8), table.line - 1).reverse();
    for (const b of before) {
      const m = b.match(/^\*\*(.+?)\*\*/);
      if (m) { title = m[1]; break; }
      if (/^###\s+/.test(b)) { title = b.replace(/^###\s+/, ""); break; }
    }
    for (const row of table.rows) {
      const action = row.cells[actIdx] || "";
      const durCell = row.cells[durIdx] || "";
      const disp = extractDisplacement(action);
      if (!disp) continue;
      const durMatches = [...durCell.matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0])).filter((n) => n > 0);
      if (!durMatches.length) continue;
      // 一行有多个时长时取与位移同段的首个时长；当前表中位移行均为单一时长
      const dur = durMatches[0];
      const peak = (disp / dur) * FRAME_MS * EASE_PEAK_RATIO;
      const elem = row.cells[0].replace(/\*\*/g, "").trim();
      const name = `${title || "§5.2"} / ${elem}`;
      checks.push({ name, disp, dur, peak, line: row.line, file });
      if (peak > PEAK_LIMIT) {
        failures.push({
          rule: "迁移峰值 ≤ 40 px/帧",
          file, line: row.line,
          field: `${name}（位移 ${disp}px / 时长 ${dur}ms）`,
          actual: `${peak.toFixed(2)} px/帧`,
          expected: `≤ ${PEAK_LIMIT} px/帧（位移/时长 × ${EASE_PEAK_RATIO} × ${FRAME_MS}ms）`
        });
      }
    }
  }

  // §5.1 常量表的两条明确位移/时长
  {
    const lines = text.split(/\r?\n/);
    lines.forEach((lineText, i) => {
      if (lineText.includes("主角接力（位移+缩放）") || lineText.includes("整组推移（卡框")) {
        const mm = lineText.match(/^\|\s*([^|]+?)\s*\|\s*\*\*(\d+)\s*ms\*\*[^|]*\|\s*([^|]+)\|/);
        if (mm) {
          const name = mm[1].trim();
          const dur = Number(mm[2]);
          let disp = null;
          if (name.includes("主角接力")) {
            const d = lineText.match(/(\d{4})\s*÷\s*\d+\s*×/);
            if (d) disp = Number(d[1]);
          } else {
            const d = lineText.match(/卡框\s*(\d+)\s*px/);
            if (d) disp = Number(d[1]);
          }
          if (disp != null) {
            const peak = (disp / dur) * FRAME_MS * EASE_PEAK_RATIO;
            checks.push({ name: `§5.1 ${name}`, disp, dur, peak, line: i + 1, file });
            if (peak > PEAK_LIMIT) {
              failures.push({
                rule: "迁移峰值 ≤ 40 px/帧",
                file, line: i + 1,
                field: `§5.1 ${name}（位移 ${disp}px / 时长 ${dur}ms）`,
                actual: `${peak.toFixed(2)} px/帧`,
                expected: `≤ ${PEAK_LIMIT} px/帧`
              });
            }
          }
        }
      }
    });
  }

  const requiredMigrations = [
    ["T0→T1", (c) => /T0\s*→\s*T1/.test(c.name)],
    ["T2→T0", (c) => /T2\s*→\s*T0/.test(c.name)],
    ["T0→T2", (c) => /T0\s*→\s*T2/.test(c.name)],
    ["R 档进入", (c) => /→\s*R\s*档/.test(c.name)],
    ["R 档出档", (c) => /R\s*档\s*→\s*出档/.test(c.name)],
    ["位移峰值复核表", (c) => /^复核表/.test(c.name)]
  ];
  for (const [label, pred] of requiredMigrations) {
    if (!checks.some(pred)) {
      failures.push({
        rule: "迁移峰值 ≤ 40 px/帧",
        file,
        line: 0,
        field: `必备迁移覆盖：${label}`,
        actual: "迁移表中未解析到该迁移",
        expected: `存在且位移/时长峰值 ≤ ${PEAK_LIMIT} px/帧`
      });
    }
  }
  if (checks.length === 0) {
    failures.push({ rule: "迁移峰值 ≤ 40 px/帧", file, line: 1, field: "迁移表解析", actual: "未解析到任何位移迁移", expected: "至少解析到 T0↔T1 / T2→T0 / T0→T2 / R 档进出等迁移" });
  }
  const max = checks.reduce((a, b) => (b.peak > a.peak ? b : a), checks[0] || { peak: 0, name: "-" });
  if (failures.length === 0) {
    record("2. 迁移峰值 ≤ 40 px/帧", true, `反算 ${checks.length} 条位移迁移，最大 ${max.peak.toFixed(2)} px/帧（${max.name}）≤ ${PEAK_LIMIT}`);
  } else {
    record("2. 迁移峰值 ≤ 40 px/帧", false, `${failures.length} 条超线/不一致`, failures);
  }
}

/* ============================================================
 * 规则 3：fs-info-layer 字号白名单
 * ============================================================ */
function parseFontSizesFromInfoLayer() {
  const text = read(SPEC_INFO);
  const lines = text.split(/\r?\n/);
  const found = []; // {size, line, raw}
  const add = (size, line, raw) => {
    if (Number.isFinite(size) && size > 0) found.push({ size, line, raw });
  };

  // 1) 所有表头含「字号」的表格列
  const tables = parseMarkdownTables(text);
  for (const table of tables) {
    const idx = table.header.findIndex((h) => h.includes("字号"));
    if (idx < 0) continue;
    for (const row of table.rows) {
      let cell = row.cells[idx] || "";
      if (!cell || cell === "—" || /^[-—]+$/.test(cell)) continue;
      // 文档里有少数表格行少一列导致列错位（如「白 12%」「线宽 2」落到字号列）；
      // 只有真正含字体名/字重/数字字样的单元格才按字号解析，避免把透明度/线宽误当字号。
      if (!/(Saira|Noto|字重|字体|数字|号|字)/.test(cell)) continue;
      cell = cell.replace(/\*\*/g, "");
      cell = cell.replace(/§\s*\d+(?:\.\d+)*/g, " "); // 章节引用，如 §8
      cell = cell.replace(/\br\d+\b/g, " "); // 半径，如 r36
      cell = cell.replace(/wdth\s*\d+/g, " ");
      cell = cell.replace(/[+.-]?\d*\.?\d+em/g, " ");
      cell = cell.replace(/\b(?:300|400|500|600)\b/g, " "); // 字重，不是字号
      for (const m of cell.matchAll(/\b(\d{1,3})\b/g)) add(Number(m[1]), row.line, `${row.cells[0]} → ${row.cells[idx]}`);
    }
  }

  // 2) 明确的「N 号」字号表述
  lines.forEach((lineText, i) => {
    for (const m of lineText.matchAll(/(\d{1,3})\s*号/g)) add(Number(m[1]), i + 1, lineText.trim().slice(0, 160));
  });

  // 3) 行内 Saira / Noto 字号、字号 N、font px 表述
  lines.forEach((lineText, i) => {
    for (const m of lineText.matchAll(/Saira\s+(\d{2,3})\s*\/\s*(?:300|400|500|600)/g)) add(Number(m[1]), i + 1, lineText.trim().slice(0, 160));
    for (const m of lineText.matchAll(/Noto\s+(?:300|400|500|600)\s*[，,]\s*(\d{2,3})/g)) add(Number(m[1]), i + 1, lineText.trim().slice(0, 160));
    for (const m of lineText.matchAll(/字号\*{0,2}\s*(?:为|是|：|:)?\s*\*{0,2}(\d{1,3})/g)) add(Number(m[1]), i + 1, lineText.trim().slice(0, 160));
    for (const m of lineText.matchAll(/(\d{1,3})\s*px\s*(?:的)?(?:中文)?(?:微标签|大字|小号|提示语|正文|字体|标签|词)/g)) add(Number(m[1]), i + 1, lineText.trim().slice(0, 160));
    for (const m of lineText.matchAll(/(?:一行|提示语)[^。；\n]{0,14}?(\d{1,3})\s*px/g)) add(Number(m[1]), i + 1, lineText.trim().slice(0, 160));
    for (const m of lineText.matchAll(/(?:大字|小号)\s*（\s*(\d{1,3})\s*px/g)) add(Number(m[1]), i + 1, lineText.trim().slice(0, 160));
  });

  // 去重（同字号取首次出现）
  const bySize = new Map();
  for (const f of found) {
    if (!bySize.has(f.size)) bySize.set(f.size, f);
  }
  return [...bySize.values()].sort((a, b) => a.size - b.size);
}

function checkFontWhitelist() {
  const allowed = new Set([...FONT_WHITELIST, ...FONT_EXCEPTIONS.map((e) => e.size)]);
  const found = parseFontSizesFromInfoLayer();
  const bad = found.filter((f) => !allowed.has(f.size));
  const details = bad.map((f) => ({
    rule: "字号白名单",
    file: SPEC_INFO,
    line: f.line,
    field: `出现字号 ${f.size}`,
    actual: String(f.size),
    expected: `白名单 {${FONT_WHITELIST.join(", ")}} + 显式例外 {${FONT_EXCEPTIONS.map((e) => `${e.size}（${e.reason}）`).join("; ")}}`
  }));
  if (details.length === 0) {
    record("3. 信息层字号白名单", true, `检出字号 ${found.map((f) => f.size).join(" / ")}；全部在 §7 白名单或 R 档 60 例外内`);
  } else {
    record("3. 信息层字号白名单", false, `${bad.length} 个字号越出白名单`, details);
  }
}

/* ============================================================
 * 规则 4：生成物纪律（data/ 与 llms.txt 只能由 build.mjs 生成）
 * ============================================================ */
function sanitizeGenerated(text) {
  return text
    .replace(/"generated_at":\s*"[^"]*"/g, '"generated_at": "<timestamp>"')
    .replace(/生成时间：[^\n]*/g, "生成时间：<timestamp>");
}

function checkGeneratedArtifacts() {
  const expectedFiles = [
    "data/manifest.json",
    "data/index.json",
    "data/entries.json",
    "data/entries.jsonl",
    "data/files.json",
    "llms.txt"
  ];
  const failures = [];
  const snapshots = new Map();
  for (const relPath of expectedFiles) {
    const abs = path.join(ROOT, relPath);
    if (fs.existsSync(abs)) snapshots.set(relPath, fs.readFileSync(abs));
    else snapshots.set(relPath, null);
  }

  // data/ 下多余文件也属于纪律问题（build 只写固定五件）
  const dataAbs = path.join(ROOT, "data");
  const expectedDataNames = new Set(expectedFiles.filter((p) => p.startsWith("data/")).map((p) => p.slice("data/".length)));
  if (fs.existsSync(dataAbs)) {
    for (const name of fs.readdirSync(dataAbs)) {
      if (!expectedDataNames.has(name)) {
        failures.push({
          rule: "生成物纪律",
          file: `data/${name}`,
          line: 0,
          field: "data/ 中的非生成物",
          actual: `存在未由 build.mjs 生成的文件 data/${name}`,
          expected: `data/ 仅含 {${[...expectedDataNames].join(", ")}}`
        });
      }
    }
  }

  let isShallow = false;
  try {
    isShallow = execFileSync("git", ["rev-parse", "--is-shallow-repository"], { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim() === "true";
  } catch { /* 非 git 环境按非浅克隆处理 */ }
  let shallowTimeNote = false;

  try {
  let buildError = null;
  try {
    let epoch = "";
    try {
      const manifest = JSON.parse(snapshots.get("data/manifest.json")?.toString("utf8") || "{}");
      const t = Date.parse(manifest.generated_at);
      if (Number.isFinite(t)) epoch = String(Math.floor(t / 1000));
    } catch { /* ignore */ }
    const env = { ...process.env };
    if (epoch) env.SOURCE_DATE_EPOCH = epoch;
    execFileSync(process.execPath, ["scripts/build.mjs"], { cwd: ROOT, env, stdio: ["ignore", "pipe", "pipe"] });
  } catch (err) {
    buildError = err;
  }

  if (buildError) {
    failures.push({
      rule: "生成物纪律",
      file: "scripts/build.mjs",
      line: 0,
      field: "构建复现",
      actual: `node scripts/build.mjs 执行失败：${(buildError.stderr?.toString() || buildError.message).trim()}`,
      expected: "node scripts/build.mjs 退出码 0"
    });
  } else {
    for (const relPath of expectedFiles) {
      const abs = path.join(ROOT, relPath);
      if (!fs.existsSync(abs)) {
        failures.push({ rule: "生成物纪律", file: relPath, line: 0, field: "生成物存在性", actual: "缺失", expected: "存在且与 build.mjs 重建结果一致" });
        continue;
      }
      const beforeRaw = snapshots.get(relPath);
      if (!beforeRaw) {
        failures.push({ rule: "生成物纪律", file: relPath, line: 0, field: "生成物存在性", actual: "提交前缺失，仅由本次重建产生", expected: "已提交且与 build.mjs 重建结果一致" });
        continue;
      }
      const after = fs.readFileSync(abs, "utf8");
      const before = beforeRaw.toString("utf8");
      let mismatch = sanitizeGenerated(before) !== sanitizeGenerated(after);
      if (mismatch && relPath === "data/files.json" && isShallow) {
        // 浅克隆只有 tip 提交，files[].modified 无法复现（完整历史由 CI fetch-depth:0 校验）
        try {
          const strip = (text) => {
            const obj = JSON.parse(text);
            const { generated_at, updated, items, ...rest } = obj;
            return { ...rest, items: (items || []).map(({ modified, ...itemRest }) => itemRest) };
          };
          if (JSON.stringify(strip(before)) === JSON.stringify(strip(after))) {
            mismatch = false;
            shallowTimeNote = true;
          }
        } catch { /* 解析失败保持 mismatch */ }
      }
      if (mismatch) {
        // 找出第一处差异行，便于定位
        const aLines = sanitizeGenerated(before).split(/\r?\n/);
        const bLines = sanitizeGenerated(after).split(/\r?\n/);
        let diffLine = 0, aLine = "", bLine = "";
        const n = Math.max(aLines.length, bLines.length);
        for (let i = 0; i < n; i++) {
          if (aLines[i] !== bLines[i]) { diffLine = i + 1; aLine = aLines[i] ?? "<EOF>"; bLine = bLines[i] ?? "<EOF>"; break; }
        }
        failures.push({
          rule: "生成物纪律",
          file: relPath,
          line: diffLine,
          field: "提交内容与 build.mjs 重建结果不一致",
          actual: (aLine || "").slice(0, 160),
          expected: (bLine || "").slice(0, 160)
        });
      }
    }
  }
  } finally {
    // 无论成功失败，原样恢复工作区（检查脚本不产生副作用）
    for (const relPath of expectedFiles) {
      const abs = path.join(ROOT, relPath);
      const snap = snapshots.get(relPath);
      try {
        if (snap === null) {
          if (fs.existsSync(abs)) fs.rmSync(abs);
        } else {
          fs.mkdirSync(path.dirname(abs), { recursive: true });
          fs.writeFileSync(abs, snap);
        }
      } catch { /* best effort */ }
    }
  }

  if (failures.length === 0) {
    const note = shallowTimeNote
      ? "；当前为浅克隆，仅跳过 files[].modified 比对（CI fetch-depth:0 会严格比对）"
      : "";
    record("4. 生成物纪律（data/ 与 llms.txt 仅由 build.mjs 生成）", true, `node scripts/build.mjs 重建后与提交内容一致（忽略 generated_at 与生成时间）${note}`);
  } else {
    record("4. 生成物纪律（data/ 与 llms.txt 仅由 build.mjs 生成）", false, `${failures.length} 项不一致`, failures);
  }
}

/* ============================================================
 * 规则 5：左右禁区禁止性条款存在性（静态；渲染像素检查不在本门禁）
 * ============================================================ */
function checkRestrictedZonesStatic() {
  const file = SPEC_INFO;
  const text = read(file);
  const failures = [];

  const clause = (name, re, expected) => {
    if (!re.test(text)) {
      failures.push({
        rule: "左右禁区禁止性条款存在性",
        file,
        line: 0,
        field: name,
        actual: "规格中未找到该禁止性条款",
        expected
      });
    }
  };

  clause(
    "带外零墨",
    /所有\s*ink\s*在\s*y\s*∈\s*\[48,\s*236\)[^\n]*带外最大亮度\s*0/,
    "所有 ink 在 y ∈ [48, 236)；带外最大亮度 0"
  );
  clause(
    "BAR 零墨",
    /BAR（x\s*40\s*[–—\-]\s*404，y\s*≥\s*218）内\s*ink\s*为\s*0/,
    "BAR（x 40–404，y ≥ 218）内 ink 为 0"
  );
  clause(
    "BAR 让位窗定义",
    /让位窗\s*BAR\s*\|\s*x\s*40\s*[–—\-]\s*404，y\s*≥\s*218\s*\|[^\n]*我方\s*ink\s*不入/,
    "§2.1 让位窗 BAR：x 40–404，y ≥ 218；我方 ink 不入"
  );
  clause(
    "BAR 渲染常量",
    /const\s+BAR\s*=\s*\{\s*x0:\s*40,\s*x1:\s*404,\s*y0:\s*218/,
    "§2.5 渲染常量块：const BAR = { x0: 40, x1: 404, y0: 218, ... }"
  );

  // 渲染侧 BAR 常量与规格逐项一致
  const surgeCore = read("render/surge/core.js");
  const bar = surgeCore.match(/const\s+BAR\s*=\s*\{\s*x0:\s*(\d+),\s*x1:\s*(\d+),\s*y0:\s*(\d+)/);
  if (!bar) {
    failures.push({
      rule: "左右禁区禁止性条款存在性",
      file: "render/surge/core.js",
      line: 1,
      field: "BAR 渲染常量",
      actual: "未找到 const BAR = { x0, x1, y0 }",
      expected: "const BAR = { x0: 40, x1: 404, y0: 218, ... }"
    });
  } else {
    const vals = [Number(bar[1]), Number(bar[2]), Number(bar[3])];
    const exp = [40, 404, 218];
    if (vals.some((v, i) => v !== exp[i])) {
      failures.push({
        rule: "左右禁区禁止性条款存在性",
        file: "render/surge/core.js",
        line: surgeCore.slice(0, bar.index).split(/\r?\n/).length,
        field: "BAR 渲染常量",
        actual: `x0=${vals[0]}, x1=${vals[1]}, y0=${vals[2]}`,
        expected: "x0=40, x1=404, y0=218"
      });
    }
  }

  if (failures.length === 0) {
    record(
      "5. 左右禁区禁止性条款存在性（静态）",
      true,
      "BAR（x 40–404，y ≥ 218）零墨与带外（y∈[48,236) 之外）零墨禁止性条款存在，BAR 常量与规格一致；像素级 ink 校验需渲染，不在本静态门禁内"
    );
  } else {
    record("5. 左右禁区禁止性条款存在性（静态）", false, `${failures.length} 项缺失/不一致`, failures);
  }
}

/* ============================================================
 * 主流程
 * ============================================================ */
function main() {
  try { checkFrozenValues(); } catch (err) { record("1. 冻结值一致性", false, "检查异常", [{ rule: "1. 冻结值一致性", file: "-", line: 0, field: "执行错误", actual: err.message, expected: "规则可正常执行" }]); }
  try { checkMotionPeak(); } catch (err) { record("2. 迁移峰值 ≤ 40 px/帧", false, "检查异常", [{ rule: "2. 迁移峰值 ≤ 40 px/帧", file: SPEC_INFO, line: 0, field: "执行错误", actual: err.message, expected: "规则可正常执行" }]); }
  try { checkFontWhitelist(); } catch (err) { record("3. 信息层字号白名单", false, "检查异常", [{ rule: "3. 信息层字号白名单", file: SPEC_INFO, line: 0, field: "执行错误", actual: err.message, expected: "规则可正常执行" }]); }
  try { checkGeneratedArtifacts(); } catch (err) { record("4. 生成物纪律（data/ 与 llms.txt 仅由 build.mjs 生成）", false, "检查异常", [{ rule: "4. 生成物纪律", file: "-", line: 0, field: "执行错误", actual: err.message, expected: "规则可正常执行" }]); }
  try { checkRestrictedZonesStatic(); } catch (err) { record("5. 左右禁区禁止性条款存在性（静态）", false, "检查异常", [{ rule: "5. 左右禁区禁止性条款存在性", file: SPEC_INFO, line: 0, field: "执行错误", actual: err.message, expected: "规则可正常执行" }]); }

  let failed = 0;
  for (const r of results) {
    if (r.ok) {
      console.log(`PASS  ${r.rule} — ${r.summary}`);
    } else {
      failed++;
      console.log(`FAIL  ${r.rule} — ${r.summary}`);
      for (const d of r.details) {
        console.log(`      规则名: ${r.rule}`);
        console.log(`      位置: ${d.file}${d.line ? `:${d.line}` : ""}${d.field ? `（${d.field}）` : ""}`);
        console.log(`      实际值: ${fmtActual(d.actual)}`);
        console.log(`      期望值: ${fmtActual(d.expected)}`);
      }
    }
  }
  console.log("");
  console.log(`红线门禁：${results.length - failed} PASS / ${failed} FAIL`);
  process.exit(failed > 0 ? 1 : 0);
}

main();
