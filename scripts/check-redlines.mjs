#!/usr/bin/env node
/**
 * 项目红线门禁 v2：5 条硬规则，逐项输出 PASS / FAIL / ERROR。
 * 用法：node scripts/check-redlines.mjs
 * 退出码：0 全过；1 存在规则失败；2 解析或输入异常。
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/* ---------------- 集中常量（唯一配置入口） ---------------- */
const CONFIG = Object.freeze({
  paths: Object.freeze({
    info: "content/entries/remote-screen/fs-info-layer.md",
    surge: "content/entries/remote-screen/fs-surge-film.md",
    nocturne: "content/entries/remote-screen/fs-nocturne-film.md",
    surgeCore: "render/surge/core.js",
    nocturneCore: "render/nocturne/core.js",
    surgeHtml: "render/surge-film.html",
    nocturneHtml: "render/nocturne-film.html",
    contentEntries: "content/entries",
    contentFiles: "content/files",
    dataDir: "data",
    llms: "llms.txt",
    migrationTokens: "scripts/redlines/migration-tokens.json"
  }),
  motion: Object.freeze({
    peakRatio: 2.7346, // cubic-bezier(.40, 0, .20, 1) 峰值速度比
    frameMs: 1000 / 60, // 60fps 帧间隔
    displayFrameMs: 16.667,
    peakLimit: 40, // px/帧
    epsilon: 1e-6,
    boundName: "解析上界",
    boundFormula: "位移 ÷ 时长 × 16.667 × 2.7346 ≤ 40（主缓动峰值速度比，解析口径）"
  }),
  migrationTokens: Object.freeze({
    schema: "avatr06.redlines.migration-tokens/1",
    source: "content/entries/remote-screen/fs-info-layer.md",
    allowedKinds: Object.freeze(["move", "overlay"]),
    inlineMarkerRegex: /@rl:[A-Za-z0-9_;.=-]+/g,
    entryHint:
      "将机器元数据写入 scripts/redlines/migration-tokens.json 对应行（move 需正数 dist/dur；overlay 只需正数 dur）"
  }),
  // 冻结值基线：脚本内独立 oracle，集中一处，不从规格反解。
  frozen: Object.freeze({
    width: 4032,
    height: 284,
    fps: 60,
    surge: Object.freeze({ durationSec: 34.2, frames: 2052 }),
    nocturne: Object.freeze({ durationSec: 14.0, frames: 840 }),
    horizonY: 172,
    heroX: 2016,
    bar: Object.freeze({ x0: 40, x1: 404, y0: 218 }),
    speedZone: Object.freeze({ x0: 57, x1: 243, y0: 87, y1: 184 }),
    safeText: Object.freeze({ l: 404, r: 3944 }),
    safeGfx: Object.freeze({ r: 4008 }),
    frozenFonts: Object.freeze([
      Object.freeze({ label: "主角数字（时间）", size: 100, weight: 500, key: "冻结字号 100" }),
      Object.freeze({ label: "READY", size: 56, weight: 500, key: "冻结字号 56" }),
      Object.freeze({ label: "挂档 D", size: 60, weight: 500, key: "冻结字号 60" })
    ])
  }),
  font: Object.freeze({
    whitelist: Object.freeze([16, 20, 25, 28, 30, 34, 36, 42, 66, 88, 96, 100]),
    exceptions: Object.freeze([60]), // R 档位字例外
    headerName: "字号/字重",
    whitelistClauseRegex: /5\.\s*\*\*字号\*\*：只出现\s*([0-9\s/]+?)（/,
    skipCellRegex: /白\s*\d+%|线宽|圆角|采样|阶梯高|px\/s|同\s*T2|原位|不画壳|从\s*48\s*条|方卡|图片裁切/
  }),
  generated: Object.freeze({
    required: Object.freeze([
      "data/manifest.json",
      "data/index.json",
      "data/entries.json",
      "data/entries.jsonl",
      "data/files.json",
      "llms.txt"
    ]),
    // data/ 产物白名单：硬编码封闭集合，集中管理，不随目录扫描放宽。
    dataWhitelist: Object.freeze(["entries.json", "entries.jsonl", "files.json", "index.json", "manifest.json"]),
    schemas: Object.freeze({
      "data/manifest.json": "avatr06.manifest/2",
      "data/index.json": "avatr06.index/2",
      "data/entries.json": "avatr06.entries/2",
      "data/files.json": "avatr06.files/1"
    })
  })
});

/* ---------------- 错误类型（退出码 2） ---------------- */
class GateInputError extends Error {
  constructor(message, location = "") {
    super(message);
    this.name = "GateInputError";
    this.kind = "输入异常";
    this.location = location;
  }
}

class GateParseError extends Error {
  constructor(message, location = "") {
    super(message);
    this.name = "GateParseError";
    this.kind = "解析异常";
    this.location = location;
  }
}

/* ---------------- 基础读取与解析工具 ---------------- */
const fileExists = (rel) => fs.existsSync(path.join(ROOT, rel));

function readSpec(rel) {
  const abs = path.join(ROOT, rel);
  try {
    if (!fs.existsSync(abs)) throw new GateInputError(`规格文件缺失：${rel}`, rel);
    const text = fs.readFileSync(abs, "utf8");
    if (!text.trim()) throw new GateInputError(`规格文件为空：${rel}`, rel);
    return text;
  } catch (err) {
    if (err instanceof GateInputError) throw err;
    throw new GateInputError(`无法读取规格文件 ${rel}：${err.message}`, rel);
  }
}

function specLines(rel) {
  return readSpec(rel).split(/\r?\n/);
}

function readTextOrNull(rel) {
  try {
    return fs.readFileSync(path.join(ROOT, rel), "utf8");
  } catch {
    return null;
  }
}

function parseJsonOrThrow(raw, rel) {
  if (raw === null) throw new GateParseError(`解析失败：${rel} 不存在或不可读`, rel);
  try {
    return JSON.parse(raw);
  } catch (err) {
    throw new GateParseError(`JSON 解析失败：${rel}：${err.message}`, rel);
  }
}

function loadMigrationTokens() {
  const rel = CONFIG.paths.migrationTokens;
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) throw new GateInputError(`门禁 sidecar 缺失：${rel}`, rel);
  let raw;
  try {
    raw = fs.readFileSync(abs, "utf8");
  } catch (err) {
    throw new GateInputError(`无法读取门禁 sidecar ${rel}：${err.message}`, rel);
  }
  const data = parseJsonOrThrow(raw, rel);
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new GateParseError(`sidecar 顶层必须为对象：${rel}`, rel);
  }
  if (data.schema !== CONFIG.migrationTokens.schema) {
    throw new GateParseError(
      `sidecar schema 不一致：期望 ${CONFIG.migrationTokens.schema}，实际 ${String(data.schema)}`,
      rel
    );
  }
  if (data.source !== CONFIG.migrationTokens.source) {
    throw new GateParseError(
      `sidecar source 不一致：期望 ${CONFIG.migrationTokens.source}，实际 ${String(data.source)}`,
      rel
    );
  }
  if (!Array.isArray(data.tokens)) throw new GateParseError("sidecar tokens 必须为数组", rel);
  const isPositive = (v) => typeof v === "number" && Number.isFinite(v) && v > 0;
  const byLine = new Map();
  data.tokens.forEach((entry, idx) => {
    const where = `${rel} tokens[${idx}]`;
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      throw new GateParseError(`${where} 必须为对象`, rel);
    }
    if (!Number.isInteger(entry.line) || entry.line < 1) {
      throw new GateParseError(`${where}.line 必须为正整数`, rel);
    }
    if (byLine.has(entry.line)) throw new GateParseError(`${where}.line 重复：${entry.line}`, rel);
    if (typeof entry.scene !== "string" || !entry.scene.trim()) {
      throw new GateParseError(`${where}.scene 必须为非空字符串`, rel);
    }
    if (typeof entry.element !== "string" || !entry.element.trim()) {
      throw new GateParseError(`${where}.element 必须为非空字符串`, rel);
    }
    if (typeof entry.action !== "string" || !entry.action.trim()) {
      throw new GateParseError(`${where}.action 必须为非空字符串`, rel);
    }
    if (!CONFIG.migrationTokens.allowedKinds.includes(entry.kind)) {
      throw new GateParseError(`${where}.kind 非法：${String(entry.kind)}`, rel);
    }
    if (!isPositive(entry.dur)) throw new GateParseError(`${where}.dur 必须为正数`, rel);
    if (entry.kind === "move") {
      if (!isPositive(entry.dist)) throw new GateParseError(`${where}.dist 必须为正数（move）`, rel);
    } else if (Object.prototype.hasOwnProperty.call(entry, "dist") && entry.dist !== null) {
      throw new GateParseError(`${where}.dist 不应存在（overlay）`, rel);
    }
    byLine.set(entry.line, { ...entry });
  });
  return { rel, tokens: data.tokens, byLine };
}

function findLine(lines, predicate) {
  for (let i = 0; i < lines.length; i++) {
    if (predicate(lines[i], i)) return i + 1;
  }
  return null;
}

function matchLine(lines, regex) {
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(regex);
    if (m) return { line: i + 1, match: m, text: lines[i] };
  }
  return null;
}

const isTableRow = (line) => /^\s*\|.*\|\s*$/.test(line);
const isTableSeparator = (line) => /^\s*\|(?:\s*:?-+:?\s*\|)+\s*$/.test(line);
const splitTableRow = (line) =>
  line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((s) => s.trim());

const stripMd = (s) => String(s || "").replace(/[*`]/g, "").trim();
const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function formatNum(n, digits = 2) {
  return Number(n).toFixed(digits);
}

function detailOk(message) {
  return { ok: true, message };
}

function detailFail(location, actual, expected, message) {
  return { ok: false, location, actual, expected, message };
}

function minDurationLabel(dist) {
  const raw = (dist * CONFIG.motion.frameMs * CONFIG.motion.peakRatio) / CONFIG.motion.peakLimit;
  return Math.ceil(raw / 5) * 5; // 按 5ms 档向上取整
}

function peakBound(dist, duration) {
  // 明确口径：主缓动解析上界 = 位移 ÷ 时长 × 帧间隔 × 峰值速度比（非逐帧实测）。
  return (dist / duration) * CONFIG.motion.frameMs * CONFIG.motion.peakRatio;
}

function formatBound(dist, duration, digits = 2) {
  return `${formatNum(peakBound(dist, duration), digits)} px/帧（${CONFIG.motion.boundName}：位移 ${formatNum(dist, 0)} px / 时长 ${duration} ms）`;
}

/* ---------------- 规则 1：冻结值一致性 ---------------- */
function ruleFrozenValues() {
  const details = [];
  const p = CONFIG.paths;
  const f = CONFIG.frozen;
  const surgeLines = specLines(p.surge);
  const nocturneLines = specLines(p.nocturne);
  const infoLines = specLines(p.info);
  const core = readTextOrNull(p.surgeCore) || "";
  const nocturneCore = readTextOrNull(p.nocturneCore) || "";
  const surgeHtml = readTextOrNull(p.surgeHtml) || "";
  const nocturneHtml = readTextOrNull(p.nocturneHtml) || "";

  const canvasLabel = `${f.width}×${f.height}`;
  const surgeTimingLabel = `${f.fps}fps / ${f.surge.durationSec.toFixed(2)}s / ${f.surge.frames} 帧`;
  const nocturneTimingLabel = `${f.fps}fps / ${f.nocturne.durationSec.toFixed(2)}s / ${f.nocturne.frames} 帧`;

  const failSpec = (rel, actual, expected, message) => {
    details.push(detailFail(rel, actual, expected, message));
  };

  // SURGE 画幅
  let hit = matchLine(surgeLines, /^\|\s*画幅\s*\|[^|]*?(\d+)\s*×\s*(\d+)/);
  if (!hit || Number(hit.match[1]) !== f.width || Number(hit.match[2]) !== f.height) {
    failSpec(`${p.surge} 画幅`, hit ? `${hit.match[1]}×${hit.match[2]}` : "未找到画幅行", canvasLabel, "画幅与冻结基线不一致");
  } else {
    details.push(detailOk(`${p.surge}:${hit.line} 画幅 = ${hit.match[1]}×${hit.match[2]}`));
  }

  // SURGE 帧率 / 时长 / 帧数
  hit = matchLine(surgeLines, /^\|\s*帧率\s*\/\s*时长\s*\/\s*帧数\s*\|[^|]*?(\d+)fps\s*\/\s*(\d+(?:\.\d+)?)s\s*\/\s*(\d+)\s*帧/);
  if (
    !hit ||
    Number(hit.match[1]) !== f.fps ||
    Math.abs(Number(hit.match[2]) - f.surge.durationSec) > 1e-9 ||
    Number(hit.match[3]) !== f.surge.frames
  ) {
    failSpec(
      `${p.surge} 帧率/时长/帧数`,
      hit ? `${hit.match[1]}fps / ${hit.match[2]}s / ${hit.match[3]} 帧` : "未找到帧率/时长/帧数行",
      surgeTimingLabel,
      "SURGE 帧率/时长/帧数与冻结基线不一致"
    );
  } else {
    details.push(detailOk(`${p.surge}:${hit.line} 帧率/时长/帧数 = ${hit.match[1]}fps / ${hit.match[2]}s / ${hit.match[3]} 帧`));
  }

  // SURGE 冻结字号
  for (const font of f.frozenFonts) {
    const lineHit = matchLine(surgeLines, new RegExp(`^\\|[^|]*${escapeRegex(font.label)}[^|]*\\|[^|]*?(\\d+)\\s*\\/\\s*(\\d+)`));
    if (!lineHit || Number(lineHit.match[1]) !== font.size || Number(lineHit.match[2]) !== font.weight) {
      failSpec(
        `${p.surge} ${font.key}`,
        lineHit ? `${lineHit.match[1]} / ${lineHit.match[2]}` : "未找到冻结字号行",
        `${font.size} / ${font.weight}`,
        `${font.key} 与冻结基线不一致`
      );
    } else {
      details.push(detailOk(`${p.surge}:${lineHit.line} ${font.key} = ${lineHit.match[1]} / ${lineHit.match[2]}`));
    }
  }

  // SURGE 地平线与主角位
  hit = matchLine(surgeLines, /地平线\s*y=(\d+).*主角坑位固定.*x=(\d+)/);
  if (!hit || Number(hit.match[1]) !== f.horizonY || Number(hit.match[2]) !== f.heroX) {
    failSpec(
      `${p.surge} 地平线与主角位`,
      hit ? `y=${hit.match[1]} / x=${hit.match[2]}` : "未找到地平线与主角位说明",
      `地平线 y=${f.horizonY} / 主角位 x=${f.heroX}`,
      "地平线与主角位与冻结基线不一致"
    );
  } else {
    details.push(detailOk(`${p.surge}:${hit.line} 地平线与主角位 = 地平线 y=${hit.match[1]} / 主角位 x=${hit.match[2]}`));
  }

  // NOCTURNE 画幅
  hit = matchLine(nocturneLines, /^\|\s*画幅\s*\|[^|]*?(\d+)\s*×\s*(\d+)/);
  if (!hit || Number(hit.match[1]) !== f.width || Number(hit.match[2]) !== f.height) {
    failSpec(`${p.nocturne} 画幅`, hit ? `${hit.match[1]}×${hit.match[2]}` : "未找到画幅行", canvasLabel, "画幅与冻结基线不一致");
  } else {
    details.push(detailOk(`${p.nocturne}:${hit.line} 画幅 = ${hit.match[1]}×${hit.match[2]}`));
  }

  // NOCTURNE 帧率 / 时长 / 帧数
  hit = matchLine(nocturneLines, /^\|\s*帧率\s*\/\s*时长\s*\/\s*帧数\s*\|[^|]*?(\d+)fps\s*\/\s*(\d+(?:\.\d+)?)s\s*\/\s*(\d+)\s*帧/);
  if (
    !hit ||
    Number(hit.match[1]) !== f.fps ||
    Math.abs(Number(hit.match[2]) - f.nocturne.durationSec) > 1e-9 ||
    Number(hit.match[3]) !== f.nocturne.frames
  ) {
    failSpec(
      `${p.nocturne} 帧率/时长/帧数`,
      hit ? `${hit.match[1]}fps / ${hit.match[2]}s / ${hit.match[3]} 帧` : "未找到帧率/时长/帧数行",
      nocturneTimingLabel,
      "NOCTURNE 帧率/时长/帧数与冻结基线不一致"
    );
  } else {
    details.push(detailOk(`${p.nocturne}:${hit.line} 帧率/时长/帧数 = ${hit.match[1]}fps / ${hit.match[2]}s / ${hit.match[3]} 帧`));
  }

  // 信息层冻结值总表
  const infoFrozenIdx = infoLines.findIndex((line) => line.includes("冻结值一律未动"));
  const expectedParts = [
    canvasLabel,
    `${f.fps}fps`,
    `${f.surge.durationSec.toFixed(2)}s`,
    `${f.surge.frames} 帧`,
    `NOCTURNE ${f.nocturne.durationSec.toFixed(2)}s·${f.nocturne.frames} 帧`,
    `发丝线 y=${f.horizonY}`,
    `主角位 ${f.heroX}`,
    `BAR 让位窗（x ${f.bar.x0}–${f.bar.x1}，y ≥ ${f.bar.y0}）`
  ];
  if (infoFrozenIdx === -1 || !expectedParts.every((part) => infoLines[infoFrozenIdx].includes(part))) {
    details.push(
      detailFail(
        `${p.info} §8 冻结值总表`,
        infoFrozenIdx === -1 ? "未找到冻结值总表" : "冻结值总表缺少必要项",
        `${canvasLabel} / ${surgeTimingLabel} / NOCTURNE ${f.nocturne.durationSec.toFixed(2)}s·${f.nocturne.frames} 帧 / 发丝线 y=${f.horizonY} / 主角位 ${f.heroX} / BAR（x ${f.bar.x0}–${f.bar.x1}，y ≥ ${f.bar.y0}）`,
        "冻结值总表与基线不一致"
      )
    );
  } else {
    details.push(detailOk(`${p.info}:${infoFrozenIdx + 1} 冻结值总表与基线一致`));
  }

  // 渲染实现常量 vs 冻结值
  const sdur = core.match(/const SDUR\s*=\s*([0-9.]+)\s*;/);
  if (!sdur || Math.abs(Number(sdur[1]) - f.surge.durationSec) > 1e-9) {
    details.push(
      detailFail(
        p.surgeCore,
        sdur ? `SDUR = ${sdur[1]}` : "未找到 SDUR",
        `SDUR = ${f.surge.durationSec}`,
        "SURGE 时长与冻结值不一致"
      )
    );
  } else {
    details.push(detailOk(`${p.surgeCore} SDUR = ${sdur[1]}`));
  }

  const shz = core.match(/const SHZ\s*=\s*([0-9]+)\s*;/);
  if (!shz || Number(shz[1]) !== f.horizonY) {
    details.push(
      detailFail(p.surgeCore, shz ? `SHZ = ${shz[1]}` : "未找到 SHZ", `SHZ = ${f.horizonY}`, "发丝线 y 与冻结值不一致")
    );
  } else {
    details.push(detailOk(`${p.surgeCore} SHZ = ${shz[1]}`));
  }

  const bar = core.match(/const BAR\s*=\s*\{\s*x0:\s*(\d+),\s*x1:\s*(\d+),\s*y0:\s*(\d+)/);
  if (!bar || Number(bar[1]) !== f.bar.x0 || Number(bar[2]) !== f.bar.x1 || Number(bar[3]) !== f.bar.y0) {
    details.push(
      detailFail(
        p.surgeCore,
        bar ? `BAR = { x0: ${bar[1]}, x1: ${bar[2]}, y0: ${bar[3]} }` : "未找到 BAR",
        `BAR = { x0: ${f.bar.x0}, x1: ${f.bar.x1}, y0: ${f.bar.y0} }`,
        "BAR 让位窗与冻结值不一致"
      )
    );
  } else {
    details.push(detailOk(`${p.surgeCore} BAR = ${f.bar.x0}–${f.bar.x1} × y≥${f.bar.y0}`));
  }

  const surgeCanvas = surgeHtml.match(/<canvas id="cv" width="(\d+)" height="(\d+)"><\/canvas>/);
  if (!surgeCanvas || Number(surgeCanvas[1]) !== f.width || Number(surgeCanvas[2]) !== f.height) {
    details.push(
      detailFail(
        p.surgeHtml,
        surgeCanvas ? `canvas ${surgeCanvas[1]}×${surgeCanvas[2]}` : "未找到 canvas",
        `canvas ${canvasLabel}`,
        "SURGE 画布与冻结值不一致"
      )
    );
  } else {
    details.push(detailOk(`${p.surgeHtml} canvas = ${canvasLabel}`));
  }

  const nocturneSize = nocturneCore.match(/const W\s*=\s*(\d+),\s*H\s*=\s*(\d+)/);
  const nocturneTime = nocturneCore.match(/const DUR\s*=\s*(\d+),\s*FPS\s*=\s*(\d+)/);
  if (
    !nocturneSize ||
    !nocturneTime ||
    Number(nocturneSize[1]) !== f.width ||
    Number(nocturneSize[2]) !== f.height ||
    Number(nocturneTime[1]) !== f.nocturne.durationSec ||
    Number(nocturneTime[2]) !== f.fps
  ) {
    details.push(
      detailFail(
        p.nocturneCore,
        `W/H = ${nocturneSize ? `${nocturneSize[1]}×${nocturneSize[2]}` : "缺失"}；DUR/FPS = ${
          nocturneTime ? `${nocturneTime[1]}s/${nocturneTime[2]}fps` : "缺失"
        }`,
        `${canvasLabel} / ${f.nocturne.durationSec}s / ${f.fps}fps（${f.nocturne.frames} 帧）`,
        "NOCTURNE 常量与冻结值不一致"
      )
    );
  } else {
    details.push(
      detailOk(`${p.nocturneCore} = ${canvasLabel} / ${nocturneTime[1]}s / ${nocturneTime[2]}fps（${f.nocturne.frames} 帧）`)
    );
  }

  const nocturneCanvas = nocturneHtml.match(/<canvas id="cv" width="(\d+)" height="(\d+)"><\/canvas>/);
  if (!nocturneCanvas || Number(nocturneCanvas[1]) !== f.width || Number(nocturneCanvas[2]) !== f.height) {
    details.push(
      detailFail(
        p.nocturneHtml,
        nocturneCanvas ? `canvas ${nocturneCanvas[1]}×${nocturneCanvas[2]}` : "未找到 canvas",
        `canvas ${canvasLabel}`,
        "NOCTURNE 画布与冻结值不一致"
      )
    );
  } else {
    details.push(detailOk(`${p.nocturneHtml} canvas = ${canvasLabel}`));
  }

  return {
    name: "冻结值一致性",
    ok: details.every((d) => d.ok),
    details,
    passSummary: `${canvasLabel} / ${f.fps}fps / ${f.surge.durationSec.toFixed(2)}s·${f.surge.frames} 帧 / NOCTURNE ${f.nocturne.durationSec.toFixed(2)}s·${f.nocturne.frames} 帧 / 发丝线 y=${f.horizonY} / 主角位 x=${f.heroX} / BAR ${f.bar.x0}–${f.bar.x1} × y≥${f.bar.y0}`,
    expected: "与冻结基线逐项一致"
  };
}

/* ---------------- 规则 2：迁移峰值 ≤ 40px/帧 ---------------- */
function parseLegacyMotion(action) {
  const tr = action.match(/translate([XY])\s*([+−-]?\d+(?:\.\d+)?)(?:\s*→\s*([+−-]?\d+(?:\.\d+)?))?/);
  if (tr) {
    const toNum = (s) => Number(s.replace("−", "-"));
    const dist = tr[3] !== undefined ? Math.abs(toNum(tr[3]) - toNum(tr[2])) : Math.abs(toNum(tr[2]));
    return { dist, kind: `translate${tr[1]}` };
  }
  const cx = action.match(/\bcx\s*(\d+(?:\.\d+)?)\s*→\s*(\d+(?:\.\d+)?)/);
  if (cx) {
    return { dist: Math.abs(Number(cx[2]) - Number(cx[1])), kind: "cx" };
  }
  return null;
}

function parseDurationCellStrict(cell) {
  const cleaned = stripMd(cell);
  if (!/^\d+(?:\.\d+)?$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return n > 0 ? n : null;
}

function hasDisplacementSemantics(action) {
  if (/不位移|不动位|不动(?:、|，|）|$)/.test(action)) return false;
  return /translate[XY]|\bcx\s*\d|位移|上移|下移|左移|右移|归中|落位|移动|离去|缩到\s*\d+|中心\s*\(|左\s*\(\s*\d+\s*,\s*\d+\s*\)\s*→|右\s*\(\s*\d+\s*,\s*\d+\s*\)\s*→|骑线|→[^|]*（\s*\d+\s*\/\s*\d+\s*）/.test(
    action
  );
}

function findInfoMigrationSection(lines) {
  const start = lines.findIndex((line) => /^###\s+5\.2(?:\s|$)/.test(line.trim()));
  if (start === -1) return null;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    if (/^#{1,3}\s+/.test(lines[i].trim())) {
      end = i;
      break;
    }
  }
  return { start, end };
}

function ruleMigrationPeak() {
  const rel = CONFIG.paths.info;
  const lines = specLines(rel);
  const details = [];
  const { peakLimit, epsilon, boundName, boundFormula } = CONFIG.motion;
  const { entryHint } = CONFIG.migrationTokens;
  const sidecar = loadMigrationTokens();
  const consumedSidecarLines = new Set();
  const section = findInfoMigrationSection(lines);

  if (!section) {
    details.push(
      detailFail(`${rel}（§5.2）`, "未找到 §5.2 迁移逐条小节", "存在 §5.2 小节及其迁移表 / 复核表", "§5.2 结构缺失")
    );
    return {
      name: "迁移峰值 ≤40px/帧",
      ok: false,
      details,
      passSummary: "",
      expected: `每行 ${boundFormula}`
    };
  }

  let scene = "";
  let migrationTables = 0;
  let reviewTables = 0;
  let parsedMoveRows = 0;
  let parsedOverlayRows = 0;
  let parsedReviewRows = 0;

  const sceneAtLine = (idx) => {
    for (let i = idx; i >= section.start; i--) {
      const m = lines[i].trim().match(/^\*\*(.+?)\*\*$/);
      if (m && /(?:→|↔)/.test(m[1])) return m[1].replace(/（.*?）/g, "").trim();
    }
    return "";
  };

  let i = section.start + 1;
  while (i < section.end) {
    if (lines[i].trim().startsWith("|") && !isTableRow(lines[i])) {
      details.push(
        detailFail(
          `${rel}:${i + 1}（§5.2 表格行）`,
          lines[i].trim() || "空行",
          "完整 Markdown 表格行（以 | 开头并以 | 结尾）",
          "§5.2 表格行结构无法解析（默认拒绝）"
        )
      );
      i += 1;
      continue;
    }
    if (!isTableRow(lines[i]) || !isTableSeparator(lines[i + 1] || "")) {
      i += 1;
      continue;
    }
    const headerCells = splitTableRow(lines[i]);
    const headerNorm = headerCells.map((c) => stripMd(c).replace(/\s+/g, " "));
    let j = i + 2;
    while (j < section.end && isTableRow(lines[j])) j += 1;

    const elemCol = headerNorm.findIndex((c) => c.startsWith("元素"));
    const actionCol = headerNorm.findIndex((c) => c === "动作");
    const startCol = headerNorm.findIndex((c) => c === "起");
    const durCol = headerNorm.findIndex((c) => c === "时长");
    const distCol = headerNorm.findIndex((c) => c === "位移");
    const peakCol = headerNorm.findIndex((c) => c.includes("峰值"));

    const isMigration = elemCol !== -1 && actionCol !== -1 && startCol !== -1 && durCol !== -1;
    const isReview = elemCol !== -1 && distCol !== -1 && durCol !== -1 && peakCol !== -1 && actionCol === -1;

    if (!isMigration && !isReview) {
      details.push(
        detailFail(
          `${rel}:${i + 1}（§5.2 表头）`,
          headerCells.join(" | ") || "空表头",
          "迁移表（元素/动作/起/时长）或复核表（元素/迁移/位移/时长/峰值 px/帧）",
          "§5.2 表头结构无法识别"
        )
      );
      i = j;
      continue;
    }

    if (isMigration) {
      migrationTables += 1;
      for (let k = i + 2; k < j; k++) {
        if (isTableSeparator(lines[k])) continue;
        const cells = splitTableRow(lines[k]);
        if (cells.length !== headerCells.length) {
          details.push(
            detailFail(
              `${rel}:${k + 1}（迁移表行）`,
              `列数 ${cells.length}`,
              `列数 ${headerCells.length}`,
              "迁移表行结构无法解析"
            )
          );
          continue;
        }
        const element = cells[elemCol];
        const action = cells[actionCol];
        const durationCell = cells[durCol];
        const currentScene = sceneAtLine(k) || scene;
        scene = currentScene;
        const loc = `${rel}:${k + 1}${currentScene ? `（${currentScene} · ${element}）` : `（${element}）`}`;

        const inlineMarkers = action.match(CONFIG.migrationTokens.inlineMarkerRegex) || [];
        if (inlineMarkers.length > 0) {
          details.push(
            detailFail(
              loc,
              `公开规格正文含机器 token：${inlineMarkers.join(", ")}`,
              "公开 Markdown 不含 @rl token（机器元数据放受控 sidecar）",
              "机器 token 泄漏到公开规格正文"
            )
          );
          continue;
        }

        const sidecarEntry = sidecar.byLine.get(k + 1);
        if (sidecarEntry) {
          consumedSidecarLines.add(k + 1);
          const sidecarLoc = `${sidecar.rel}:${k + 1}`;
          if (sidecarEntry.scene !== currentScene) {
            details.push(
              detailFail(
                sidecarLoc,
                `sidecar scene「${sidecarEntry.scene}」vs 规格「${currentScene}」`,
                "sidecar 与规格行场景一致",
                "sidecar 条目与规格行不一致"
              )
            );
            continue;
          }
          if (sidecarEntry.element !== element || sidecarEntry.action !== action) {
            details.push(
              detailFail(
                sidecarLoc,
                `sidecar element/action「${sidecarEntry.element} / ${sidecarEntry.action}」vs 规格「${element} / ${action}」`,
                "sidecar 与规格行的元素/动作逐字一致",
                "sidecar 条目与规格行不一致"
              )
            );
            continue;
          }
          const rowTotal = parseDurationCellStrict(durationCell);
          if (rowTotal !== null && sidecarEntry.dur > rowTotal + epsilon) {
            details.push(
              detailFail(
                loc,
                `sidecar dur=${sidecarEntry.dur} ms > 行时长 ${rowTotal} ms`,
                "sidecar 位移时长不得超过该行时长",
                "sidecar 条目与行时长不一致"
              )
            );
            continue;
          }
          if (sidecarEntry.kind === "overlay") {
            parsedOverlayRows += 1;
            details.push(
              detailOk(
                `${loc}：在途叠加（${boundName}不单独计算；随在途迁移行受 ≤${peakLimit} px/帧约束，sidecar dur=${sidecarEntry.dur} ms）`
              )
            );
            continue;
          }
          const peak = peakBound(sidecarEntry.dist, sidecarEntry.dur);
          if (peak > peakLimit + epsilon) {
            details.push(
              detailFail(
                loc,
                formatBound(sidecarEntry.dist, sidecarEntry.dur),
                `≤ ${peakLimit} px/帧（时长 ≥ ${minDurationLabel(sidecarEntry.dist)} ms，${boundName}）`,
                "单元素相邻帧位移超过 40px 红线（sidecar）"
              )
            );
          } else {
            parsedMoveRows += 1;
            details.push(detailOk(`${loc}：${formatBound(sidecarEntry.dist, sidecarEntry.dur)}（sidecar）`));
          }
          continue;
        }

        const legacy = parseLegacyMotion(action);
        if (legacy) {
          const duration = parseDurationCellStrict(durationCell);
          if (duration === null) {
            details.push(
              detailFail(loc, `时长列「${durationCell}」`, "单一正数毫秒时长", "位移行时长无法解析")
            );
            continue;
          }
          const peak = peakBound(legacy.dist, duration);
          if (peak > peakLimit + epsilon) {
            details.push(
              detailFail(
                loc,
                `${formatBound(legacy.dist, duration)}（${legacy.kind}）`,
                `≤ ${peakLimit} px/帧（时长 ≥ ${minDurationLabel(legacy.dist)} ms，${boundName}）`,
                "单元素相邻帧位移超过 40px 红线"
              )
            );
          } else {
            parsedMoveRows += 1;
            details.push(detailOk(`${loc}：${formatBound(legacy.dist, duration)}`));
          }
          continue;
        }

        if (hasDisplacementSemantics(action)) {
          details.push(
            detailFail(
              loc,
              `包含位移语义但无法解析，且 sidecar 无对应条目：${action}`,
              `可解析的位移写法或 ${entryHint}`,
              "位移行无法解析（默认拒绝，不再静默跳过）"
            )
          );
        }
      }
    } else {
      reviewTables += 1;
      const reviewHeader = headerCells.map((c) => stripMd(c).replace(/\s+/g, " "));
      const distIdx = reviewHeader.findIndex((c) => c === "位移");
      const durIdx = reviewHeader.findIndex((c) => c === "时长");
      const peakIdx = reviewHeader.findIndex((c) => c.includes("峰值"));
      for (let k = i + 2; k < j; k++) {
        if (isTableSeparator(lines[k])) continue;
        const cells = splitTableRow(lines[k]);
        if (cells.length !== headerCells.length) {
          details.push(
            detailFail(
              `${rel}:${k + 1}（位移峰值复核表行）`,
              `列数 ${cells.length}`,
              `列数 ${headerCells.length}`,
              "复核表行结构无法解析"
            )
          );
          continue;
        }
        const name = cells[0];
        const distRaw = stripMd(cells[distIdx]);
        const durRaw = stripMd(cells[durIdx]);
        const peakRaw = stripMd(cells[peakIdx]);
        const dm = distRaw.match(/^(\d+(?:\.\d+)?)\s*px$/);
        const tm = durRaw.match(/^(\d+(?:\.\d+)?)\s*ms$/);
        const pm = peakRaw.match(/^(\d+(?:\.\d+)?)/);
        if (!dm || !tm || !(Number(tm[1]) > 0) || !pm) {
          details.push(
            detailFail(
              `${rel}:${k + 1}（位移峰值复核 · ${name}）`,
              `位移「${cells[distIdx]}」/ 时长「${cells[durIdx]}」/ 峰值「${cells[peakIdx]}」`,
              "位移 N px / 时长 N ms / 峰值 N px/帧 均可解析",
              "复核表行无法解析（默认拒绝）"
            )
          );
          continue;
        }
        const dist = Number(dm[1]);
        const duration = Number(tm[1]);
        const declared = Number(pm[1]);
        const peak = peakBound(dist, duration);
        const loc = `${rel}:${k + 1}（位移峰值复核 · ${name}）`;
        if (peak > peakLimit + epsilon) {
          details.push(
            detailFail(
              loc,
              `${formatNum(peak)} px/帧（位移 ${dist} px / 时长 ${duration} ms）`,
              `≤ ${peakLimit} px/帧（时长 ≥ ${minDurationLabel(dist)} ms，${boundName}）`,
              "复核表峰值超过 40px 红线"
            )
          );
        } else if (Math.abs(declared - peak) > 0.02) {
          details.push(
            detailFail(
              loc,
              `声明峰值 ${declared} px/帧，${boundName}复算 ${formatNum(peak)} px/帧`,
              "声明峰值与解析上界一致（误差 ≤ 0.02）",
              "复核表声明峰值与公式复算不一致"
            )
          );
        } else {
          parsedReviewRows += 1;
          details.push(detailOk(`${loc}：${formatNum(peak)} px/帧（声明 ${declared}）`));
        }
      }
    }

    i = j;
  }

  if (migrationTables === 0) {
    details.push(
      detailFail(`${rel}（§5.2）`, "未找到迁移表表头", "至少 1 张「元素/动作/起/时长」迁移表", "迁移表结构缺失")
    );
  }
  if (reviewTables === 0) {
    details.push(
      detailFail(`${rel} §5.2`, "未找到「位移峰值复核」表", "存在复核表", "迁移复核表缺失")
    );
  }
  if (reviewsHaveNoRows(reviewTables, parsedReviewRows, details)) {
    // 错误已在辅助函数中记录
  }
  if (migrationTables > 0 && parsedMoveRows === 0 && parsedOverlayRows === 0) {
    details.push(
      detailFail(`${rel}（§5.2）`, "未解析到任何位移行", "至少 1 条可解析位移行", "位移行全部不可解析或缺失")
    );
  }
  for (const entry of sidecar.tokens) {
    if (!consumedSidecarLines.has(entry.line)) {
      details.push(
        detailFail(
          `${sidecar.rel}:${entry.line}`,
          `sidecar 条目未匹配到 §5.2 迁移表行（${entry.element}）`,
          "每条 sidecar token 对应一条 §5.2 迁移表行",
          "sidecar 存在孤儿或错位条目"
        )
      );
    }
  }

  return {
    name: "迁移峰值 ≤40px/帧",
    ok: details.every((d) => d.ok),
    details,
    passSummary: `所有位移行${boundName}均 ≤ ${peakLimit} px/帧（解析 ${parsedMoveRows} 条位移行 + ${parsedOverlayRows} 条在途叠加，sidecar ${sidecar.tokens.length} 条，复核表 ${parsedReviewRows} 行）`,
    expected: `每行 ${boundFormula}`
  };
}

function reviewsHaveNoRows(reviewTables, parsedReviewRows, details) {
  if (reviewTables > 0 && parsedReviewRows === 0) {
    details.push(
      detailFail(`${CONFIG.paths.info} §5.2`, "复核表无任何可解析数据行", "至少 1 行可解析复核行", "复核表为空或全部无法解析")
    );
    return true;
  }
  return false;
}

/* ---------------- 规则 3：字号白名单 ---------------- */
function normalizeFontHeader(cell) {
  return stripMd(cell)
    .replace(/／/g, "/")
    .replace(/\s+/g, "");
}

function ruleFontWhitelist() {
  const rel = CONFIG.paths.info;
  const lines = specLines(rel);
  const details = [];
  const expectedWhitelist = [...CONFIG.font.whitelist];
  const allowed = new Set([...expectedWhitelist, ...CONFIG.font.exceptions]);

  const whitelistHit = matchLine(lines, CONFIG.font.whitelistClauseRegex);
  if (!whitelistHit) {
    details.push(
      detailFail(`${rel} §7 第 5 条`, "未找到字号白名单条款", expectedWhitelist.join(" / "), "字号白名单条款缺失")
    );
  } else {
    const actual = whitelistHit.match[1]
      .split("/")
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n));
    const same =
      actual.length === expectedWhitelist.length && expectedWhitelist.every((n, idx) => actual[idx] === n);
    if (!same) {
      details.push(
        detailFail(
          `${rel}:${whitelistHit.line}（§7 第 5 条）`,
          actual.join(" / "),
          expectedWhitelist.join(" / "),
          "字号白名单集合被改动"
        )
      );
    } else {
      details.push(detailOk(`${rel}:${whitelistHit.line} 字号白名单 = ${actual.join(" / ")}`));
    }
  }

  let tablesScanned = 0;
  let rowsScanned = 0;

  for (let i = 0; i < lines.length; i++) {
    if (!isTableRow(lines[i]) || !isTableSeparator(lines[i + 1] || "")) continue;
    const headerCells = splitTableRow(lines[i]);
    const fontCol = headerCells.findIndex((c) => normalizeFontHeader(c) === CONFIG.font.headerName);
    let j = i + 2;
    while (j < lines.length && isTableRow(lines[j])) j += 1;

    if (fontCol !== -1) {
      tablesScanned += 1;
      for (let k = i + 2; k < j; k++) {
        if (isTableSeparator(lines[k])) continue;
        const cells = splitTableRow(lines[k]);
        if (cells.length !== headerCells.length) {
          details.push(
            detailFail(
              `${rel}:${k + 1}（字号表行）`,
              `列数 ${cells.length}`,
              `列数 ${headerCells.length}`,
              "字号表格行结构无法解析"
            )
          );
          continue;
        }
        const cell = cells[fontCol] || "";
        if (!cell || cell === "—") continue;
        if (CONFIG.font.skipCellRegex.test(cell)) continue;
        rowsScanned += 1;

        const cleaned = cell
          .replace(/wdth\s*\d+/g, " ")
          .replace(/\br\d+/g, " ")
          .replace(/§\d+/g, " ")
          .replace(/\d+(?:\.\d+)?\s*ms/g, " ")
          .replace(/\d+(?:\.\d+)?\s*%/g, " ")
          .replace(/[+.]?\d*\.\d+\s*em/g, " ")
          .replace(/\b(?:300|400|500|600|700|800|900)\b/g, " ");

        const candidates = new Set();
        for (const m of cleaned.matchAll(/(\d{2,3})\s*\/\s*(?:\d{2,3})/g)) candidates.add(Number(m[1]));
        for (const m of cleaned.matchAll(/\b(\d{2,3})\b/g)) {
          const n = Number(m[1]);
          if (n >= 10 && n <= 120) candidates.add(n);
        }
        for (const n of candidates) {
          if (!allowed.has(n)) {
            details.push(
              detailFail(
                `${rel}:${k + 1}（表格第 ${fontCol + 1} 列）`,
                `${n}（${cell}）`,
                [...allowed].sort((a, b) => a - b).join(" / "),
                "出现字号白名单之外的字号"
              )
            );
          }
        }
      }
    }
    i = j - 1;
  }

  if (tablesScanned === 0) {
    details.push(
      detailFail(`${rel} §4`, "未扫描到任何「字号 / 字重」表", "至少扫描到 1 张「字号 / 字重」表", "字号表格缺失或表头不可识别")
    );
  } else if (rowsScanned === 0) {
    details.push(
      detailFail(`${rel} §4`, `扫描到 ${tablesScanned} 张字号表但无数据行`, "至少 1 行字号数据", "字号表格为空")
    );
  } else if (!details.some((d) => !d.ok)) {
    details.push(
      detailOk(
        `${rel} 已实际扫描 ${tablesScanned} 张「字号 / 字重」表 / ${rowsScanned} 行，字号均落在白名单（含 R 档位字 60 例外）`
      )
    );
  }

  return {
    name: "字号白名单",
    ok: details.every((d) => d.ok),
    details,
    passSummary: `白名单 ${expectedWhitelist.join(" / ")}（R 档位字 60 例外）`,
    expected: "规格表格中的字号只出现白名单档位"
  };
}

/* ---------------- 规则 4：生成物纪律 ---------------- */
function walkFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name.startsWith(".")) continue;
    const abs = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walkFiles(abs));
    else if (ent.isFile()) out.push(abs);
  }
  return out;
}

function ruleGeneratedArtifacts() {
  const details = [];
  const p = CONFIG.paths;
  const required = CONFIG.generated.required;

  const fail = (loc, actual, expected, msg) => details.push(detailFail(loc, actual, expected, msg));
  const pass = (msg) => details.push(detailOk(msg));

  // 文件存在且已纳入版本控制
  let missingRequired = false;
  for (const rel of required) {
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs)) {
      fail(rel, "文件不存在", "存在且已提交", "生成物缺失");
      missingRequired = true;
      continue;
    }
    let tracked = false;
    try {
      const out = execFileSync("git", ["ls-files", "--error-unmatch", "--", rel], {
        cwd: ROOT,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"]
      });
      tracked = out.trim().length > 0;
    } catch {
      tracked = false;
    }
    if (!tracked) fail(rel, "未纳入 git", "已纳入 git 跟踪", "生成物未提交");
  }

  if (missingRequired) {
    return {
      name: "生成物纪律",
      ok: false,
      details,
      passSummary: "",
      expected: "data/ 与 llms.txt 均由 scripts/build.mjs 生成并保持同步"
    };
  }

  const manifest = parseJsonOrThrow(readTextOrNull("data/manifest.json"), "data/manifest.json");
  const files = parseJsonOrThrow(readTextOrNull("data/files.json"), "data/files.json");
  const index = parseJsonOrThrow(readTextOrNull("data/index.json"), "data/index.json");
  const entries = parseJsonOrThrow(readTextOrNull("data/entries.json"), "data/entries.json");

  const jsonlRaw = (readTextOrNull("data/entries.jsonl") || "").trimEnd();
  const jsonlLines = jsonlRaw ? jsonlRaw.split(/\r?\n/) : [];
  const jsonlItems = jsonlLines.map((line, idx) => {
    try {
      return JSON.parse(line);
    } catch (err) {
      throw new GateParseError(`JSONL 解析失败：data/entries.jsonl:${idx + 1}：${err.message}`, "data/entries.jsonl");
    }
  });
  const llms = readTextOrNull(p.llms) || "";

  // schema 与时间戳一致
  const schemaEntries = [
    ["data/manifest.json", manifest.schema],
    ["data/index.json", index.schema],
    ["data/entries.json", entries.schema],
    ["data/files.json", files.schema]
  ];
  for (const [loc, actual] of schemaEntries) {
    const expected = CONFIG.generated.schemas[loc];
    if (actual !== expected) fail(loc, String(actual), expected, "生成物 schema 不一致");
  }
  const stamps = {
    manifest: manifest.generated_at,
    index: index.generated_at,
    entries: entries.generated_at,
    files: files.generated_at
  };
  const stampValues = Object.values(stamps);
  const isoOk = stampValues.every((s) => typeof s === "string" && !Number.isNaN(Date.parse(s)));
  if (!isoOk || new Set(stampValues).size !== 1) {
    fail(
      "data/*.json generated_at",
      JSON.stringify(stamps),
      "四份 JSON 为同一个合法 ISO 时间戳",
      "生成时间戳不一致，疑似手工拼接"
    );
  } else {
    pass(`generated_at 一致：${stamps.manifest}`);
  }
  const llmsStamp = llms.match(/^生成时间：(.+)$/m);
  if (!llmsStamp || llmsStamp[1].trim() !== stamps.manifest) {
    fail("llms.txt 生成时间", llmsStamp ? llmsStamp[1].trim() : "缺失", stamps.manifest, "llms.txt 与 manifest 生成时间不一致");
  } else {
    pass("llms.txt 生成时间与 manifest 一致");
  }

  // 条目数量 / 唯一 id / 源文件存在
  const mdFiles = walkFiles(path.join(ROOT, p.contentEntries)).filter((f) => f.endsWith(".md"));
  const mdCount = mdFiles.length;
  const counts = manifest.counts || {};
  const entryChecks = [
    ["manifest.counts.entries", counts.entries, mdCount],
    ["data/index.json count", index.count, mdCount],
    ["data/index.json items.length", index.items?.length, mdCount],
    ["data/entries.json count", entries.count, mdCount],
    ["data/entries.json items.length", entries.items?.length, mdCount],
    ["data/entries.jsonl 行数", jsonlItems.length, mdCount],
    [`${p.contentEntries}/**/*.md 数`, mdCount, counts.entries]
  ];
  for (const [loc, actual, expected] of entryChecks) {
    if (actual !== expected) fail(loc, String(actual), String(expected), "条目生成物数量不一致");
  }
  const ids = (entries.items || []).map((e) => e.id);
  if (new Set(ids).size !== ids.length) {
    fail("data/entries.json", `共 ${ids.length} 条，去重后 ${new Set(ids).size} 条`, "id 唯一", "生成物存在重复 id");
  }
  const jsonlIds = jsonlItems.map((e) => e.id);
  if (jsonlIds.join("\n") !== ids.join("\n")) {
    fail("data/entries.jsonl", "与 entries.json 的 id 顺序不一致", "逐条一致", "jsonl 与 entries.json 不同步");
  }
  const missingSources = (entries.items || []).filter((e) => !fs.existsSync(path.join(ROOT, e.path || "")));
  if (missingSources.length) {
    fail(
      "data/entries.json",
      `缺少 ${missingSources.length} 个源文件（如 ${missingSources[0].id}）`,
      "每个条目 path 都存在于磁盘",
      "条目索引与内容目录不一致"
    );
  }

  // 附件数量 / 总字节
  const actualFiles = walkFiles(path.join(ROOT, p.contentFiles));
  const actualTotal = actualFiles.reduce((s, f) => s + fs.statSync(f).size, 0);
  const fileItems = files.items || [];
  const sumSize = fileItems.reduce((s, f) => s + Number(f.size_bytes || 0), 0);
  const fileChecks = [
    ["manifest.counts.files", counts.files, actualFiles.length],
    ["data/files.json count", files.count, actualFiles.length],
    ["data/files.json items.length", fileItems.length, actualFiles.length],
    ["data/files.json total_bytes", files.total_bytes, actualTotal],
    ["data/files.json items.size_bytes 合计", sumSize, actualTotal]
  ];
  for (const [loc, actual, expected] of fileChecks) {
    if (actual !== expected) fail(loc, String(actual), String(expected), "附件生成物与 content/files 不一致");
  }
  const badSizes = fileItems.filter(
    (f) => !fs.existsSync(path.join(ROOT, f.path || "")) || fs.statSync(path.join(ROOT, f.path)).size !== f.size_bytes
  );
  if (badSizes.length) {
    fail(
      "data/files.json",
      `${badSizes.length} 项路径或 size_bytes 不匹配（如 ${badSizes[0].id}）`,
      "每项与磁盘文件一致",
      "附件清单未由最新内容生成"
    );
  }

  // 标签统计与 llms.txt 统计
  const uniqueTags = new Set((entries.items || []).flatMap((e) => e.tags || [])).size;
  if (counts.tags !== uniqueTags) {
    fail("manifest.counts.tags", String(counts.tags), String(uniqueTags), "标签统计不一致");
  }
  if ((index.tags || []).length !== uniqueTags) {
    fail("data/index.json tags.length", String((index.tags || []).length), String(uniqueTags), "索引标签与条目标签不一致");
  }
  const llmsStats = [
    ["条目", `- 条目：${counts.entries}`],
    ["附件", `- 附件：${counts.files}（合计 ${files.total_bytes} 字节）`],
    ["标签", `- 标签：${counts.tags}`]
  ];
  for (const [label, expectedLine] of llmsStats) {
    if (!llms.includes(expectedLine)) {
      fail("llms.txt 统计", `缺少或不匹配「${label}」行`, expectedLine, "llms.txt 与 manifest 统计不一致");
    }
  }

  // data/ 不得混入额外手写文件（白名单为硬编码封闭集合）
  const expectedDataFiles = [...CONFIG.generated.dataWhitelist].sort();
  const actualDataFiles = readdirSafe(path.join(ROOT, p.dataDir));
  if (actualDataFiles.join(",") !== expectedDataFiles.join(",")) {
    fail("data/", actualDataFiles.join(", "), expectedDataFiles.join(", "), "data/ 存在非生成物文件");
  }

  if (!details.some((d) => !d.ok)) {
    pass(
      `条目 ${counts.entries} / 附件 ${counts.files}（${files.total_bytes} 字节）/ 标签 ${counts.tags}；data/*.json、data/entries.jsonl、llms.txt 与内容目录一致且已跟踪`
    );
  }

  return {
    name: "生成物纪律",
    ok: details.every((d) => d.ok),
    details,
    passSummary: "生成物齐全、已提交、统计与内容源一致，未混入手写文件",
    expected: "data/ 与 llms.txt 均由 scripts/build.mjs 生成并保持同步"
  };
}

function readdirSafe(dir) {
  try {
    return fs.readdirSync(dir).sort();
  } catch {
    return [];
  }
}

/* ---------------- 规则 5：左右禁区条款存在性 ---------------- */
function ruleExclusionClauses() {
  const rel = CONFIG.paths.info;
  const lines = specLines(rel);
  const core = readTextOrNull(CONFIG.paths.surgeCore) || "";
  const details = [];
  const f = CONFIG.frozen;
  const bar = f.bar;
  const sz = f.speedZone;
  const st = f.safeText;
  const sg = f.safeGfx;

  const check = (targetRel, targetLines, regex, expected, label) => {
    const hit = matchLine(targetLines, regex);
    if (!hit) {
      details.push(detailFail(targetRel, `缺失「${label}」`, expected, "左右禁区条款缺失"));
      return null;
    }
    details.push(detailOk(`${targetRel}:${hit.line} ${label}`));
    return hit;
  };

  // 左禁区：BAR 让位窗 + 车速覆盖区（禁可读文字与关键信息）
  check(
    rel,
    lines,
    new RegExp(`\\|\\s*让位窗 BAR\\s*\\|\\s*x ${bar.x0}–${bar.x1}，y ≥ ${bar.y0}\\s*\\|`),
    `让位窗 BAR：x ${bar.x0}–${bar.x1}，y ≥ ${bar.y0}`,
    "左侧 BAR 让位窗条款"
  );
  check(
    rel,
    lines,
    new RegExp(
      `车速覆盖区（v10 登记）.*X ${sz.x0}–${sz.x1}、y ${sz.y0}–${sz.y1}.*禁止可读文字与关键信息`
    ),
    `车速覆盖区 X ${sz.x0}–${sz.x1} / y ${sz.y0}–${sz.y1}，禁止可读文字与关键信息`,
    "左侧车速覆盖区禁区条款"
  );
  check(
    rel,
    lines,
    new RegExp(
      `2\\.\\s*\\*\\*让位（v10）\\*\\*：BAR（x ${bar.x0}–${bar.x1}，y ≥ ${bar.y0}）内 ink 为 0；.*车速覆盖区（X ${sz.x0}–${sz.x1}、y ${sz.y0}–${sz.y1}）内可读文字与关键信息 ink 为 0`
    ),
    `BAR 内 ink 为 0；车速覆盖区内可读文字与关键信息 ink 为 0`,
    "左侧让位验收判据"
  );
  check(
    rel,
    lines,
    new RegExp(`const BAR = \\{ x0: ${bar.x0}, x1: ${bar.x1}, y0: ${bar.y0} \\}`),
    `const BAR = { x0: ${bar.x0}, x1: ${bar.x1}, y0: ${bar.y0} }`,
    "左侧 BAR 渲染常量"
  );
  check(
    rel,
    lines,
    new RegExp(`const SPEED_ZONE = \\{ x0: ${sz.x0}, x1: ${sz.x1}, y0: ${sz.y0}, y1: ${sz.y1} \\}`),
    `SPEED_ZONE = ${sz.x0}–${sz.x1} × ${sz.y0}–${sz.y1}`,
    "车速覆盖区渲染常量"
  );

  const barCore = core.match(/const BAR\s*=\s*\{\s*x0:\s*(\d+),\s*x1:\s*(\d+),\s*y0:\s*(\d+)[^}]*\}/);
  if (!barCore || Number(barCore[1]) !== bar.x0 || Number(barCore[2]) !== bar.x1 || Number(barCore[3]) !== bar.y0) {
    details.push(
      detailFail(
        CONFIG.paths.surgeCore,
        barCore ? `BAR = { x0: ${barCore[1]}, x1: ${barCore[2]}, y0: ${barCore[3]} }` : "未找到 BAR",
        `BAR = { x0: ${bar.x0}, x1: ${bar.x1}, y0: ${bar.y0} }`,
        "渲染实现与左侧 BAR 禁区不一致"
      )
    );
  } else {
    details.push(detailOk(`${CONFIG.paths.surgeCore} BAR 与左侧禁区条款一致`));
  }

  // 右禁区：文字 ≤3944 / 图形 ≤4008 + 右翼不得出现驾驶类信息
  check(
    rel,
    lines,
    new RegExp(`\\|\\s*安全边（文字）\\s*\\|.*右 ≤ ${st.r}`),
    `文字右缘 ≤ ${st.r}`,
    "右侧文字安全边条款"
  );
  check(
    rel,
    lines,
    new RegExp(`\\|\\s*安全边（图形）\\s*\\|.*右 ≤ ${sg.r}`),
    `图形右缘 ≤ ${sg.r}`,
    "右侧图形安全边条款"
  );
  check(
    rel,
    lines,
    new RegExp(`3\\.\\s*\\*\\*右缘\\*\\*：文字右缘 ≤ ${st.r}；图形右缘 ≤ ${sg.r}`),
    `文字右缘 ≤ ${st.r}；图形右缘 ≤ ${sg.r}`,
    "右侧边缘验收判据"
  );
  check(rel, lines, /右侧不得出现任何驾驶类信息/, "右侧不得出现任何驾驶类信息", "右侧分区禁区条款");
  check(
    rel,
    lines,
    new RegExp(`const SAFE_TEXT = \\{ l: ${st.l}, r: ${st.r} \\}`),
    `SAFE_TEXT.r = ${st.r}`,
    "右侧文字安全边常量"
  );
  check(
    rel,
    lines,
    new RegExp(`const SAFE_GFX\\s*= \\{ r: ${sg.r} \\}`),
    `SAFE_GFX.r = ${sg.r}`,
    "右侧图形安全边常量"
  );

  return {
    name: "左右禁区条款存在性",
    ok: details.every((d) => d.ok),
    details,
    passSummary: `左侧 BAR（${bar.x0}–${bar.x1} × y≥${bar.y0}）+ 车速覆盖区（${sz.x0}–${sz.x1} × ${sz.y0}–${sz.y1}）、右侧 ${st.r}/${sg.r} 与分区禁驾驶类条款均在`,
    expected: "左右禁区条款与验收判据完整存在"
  };
}

/* ---------------- 执行 ---------------- */
const RULES = [
  ["冻结值一致性", ruleFrozenValues],
  ["迁移峰值 ≤40px/帧", ruleMigrationPeak],
  ["字号白名单", ruleFontWhitelist],
  ["生成物纪律", ruleGeneratedArtifacts],
  ["左右禁区条款存在性", ruleExclusionClauses]
];

const results = RULES.map(([name, fn]) => {
  try {
    return fn();
  } catch (err) {
    const known = err instanceof GateInputError || err instanceof GateParseError;
    return {
      name,
      ok: false,
      error: {
        kind: known ? err.kind : "未预期异常",
        message: err && err.message ? err.message : String(err),
        location: known ? err.location : ""
      },
      details: [],
      passSummary: "",
      expected: "规则可正常读取并解析输入"
    };
  }
});

console.log("红线门禁检查");
console.log("=".repeat(60));
let failed = 0;
let errored = 0;
results.forEach((r, idx) => {
  if (r.error) {
    errored += 1;
    console.log(`[ERROR] ${idx + 1}. ${r.name}`);
    console.log(`  错误: ${r.error.kind}：${r.error.message}`);
    if (r.error.location) console.log(`  位置: ${r.error.location}`);
    console.log(`  期望值: ${r.expected}`);
    console.log("");
    return;
  }
  const tag = r.ok ? "PASS" : "FAIL";
  if (!r.ok) failed += 1;
  console.log(`[${tag}] ${idx + 1}. ${r.name}`);
  if (r.ok) {
    console.log(`  位置: 见下方通过项`);
    console.log(`  实际值: ${r.passSummary}`);
    console.log(`  期望值: ${r.expected}`);
    for (const d of r.details) {
      if (d.ok) console.log(`  · ${d.message}`);
    }
  } else {
    console.log(`  期望值: ${r.expected}`);
    for (const d of r.details) {
      if (!d.ok) {
        console.log(`  位置: ${d.location}`);
        console.log(`  实际值: ${d.actual}`);
        console.log(`  期望值: ${d.expected}`);
        console.log(`  说明: ${d.message}`);
      }
    }
  }
  console.log("");
});

const passed = results.length - failed - errored;
console.log("=".repeat(60));
console.log(`结果: ${passed} PASS / ${failed} FAIL / ${errored} ERROR`);
process.exit(errored > 0 ? 2 : failed > 0 ? 1 : 0);
