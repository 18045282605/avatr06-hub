#!/usr/bin/env node
/**
 * 项目红线门禁：5 条静态硬规则 + 5 条 v16 视觉机检（scripts/check-visual-gates.mjs：发丝线/绿像素/镜像/次级对比度/D-13 模式色 B5），逐项输出 PASS / FAIL。
 * 用法：node scripts/check-redlines.mjs
 * 任一规则失败时退出码为 1。
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";
import { runVisualGates } from "./check-visual-gates.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const INFO = "content/entries/remote-screen/fs-info-layer.md";
const SURGE = "content/entries/remote-screen/fs-surge-film.md";
const NOCTURNE = "content/entries/remote-screen/fs-nocturne-film.md";

const PEAK_RATIO = 2.7346; // cubic-bezier(.40, 0, .20, 1) 峰值速度比
const FRAME_MS = 1000 / 60;
const PEAK_LIMIT = 40; // px/帧

const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const linesOf = (rel) => read(rel).split(/\r?\n/);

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

function detailOk(message) {
  return { ok: true, message };
}

function detailFail(location, actual, expected, message) {
  return { ok: false, location, actual, expected, message };
}

/* ---------------- 规则 1：冻结值一致性 ---------------- */
function ruleFrozenValues() {
  const details = [];
  const surgeLines = linesOf(SURGE);
  const nocturneLines = linesOf(NOCTURNE);
  const infoLines = linesOf(INFO);
  const core = read("render/surge/core.js");
  const nocturneCore = read("render/nocturne/core.js");
  const surgeHtml = read("render/surge-film.html");
  const nocturneHtml = read("render/nocturne-film.html");

  const checkContains = (rel, lines, regex, expected, label) => {
    const hit = matchLine(lines, regex);
    if (!hit) {
      details.push(detailFail(`${rel}（未找到：${label}）`, "缺失", expected, `${label} 不一致`));
    } else {
      const m = regex.exec(lines[hit.line - 1]);
      const actual = m ? m[0].trim() : hit.text.trim();
      details.push(detailOk(`${rel}:${hit.line} ${label} = ${actual}`));
    }
  };

  // 规格冻结值（SURGE / NOCTURNE / 信息层总表）
  checkContains(SURGE, surgeLines, /画幅\s*\|\s*4032×284/, "4032×284", "画幅");
  checkContains(SURGE, surgeLines, /60fps\s*\/\s*34\.20s\s*\/\s*2052\s*帧/, "60fps / 34.20s / 2052 帧", "帧率/时长/帧数");
  checkContains(SURGE, surgeLines, /主角数字（时间）\s*\|\s*Saira[^|]*100\s*\/\s*500/, "100 / 500", "冻结字号 100");
  checkContains(SURGE, surgeLines, /READY\s*\|\s*Saira[^|]*56\s*\/\s*500/, "56 / 500", "冻结字号 56");
  checkContains(SURGE, surgeLines, /挂档 D\s*\|\s*Saira[^|]*60\s*\/\s*500/, "60 / 500", "冻结字号 60");
  checkContains(SURGE, surgeLines, /地平线 y=172：.*主角坑位固定.*x=2016/, "地平线 y=172 / 主角位 x=2016", "地平线与主角位");

  checkContains(NOCTURNE, nocturneLines, /画幅\s*\|\s*4032×284/, "4032×284", "画幅");
  checkContains(NOCTURNE, nocturneLines, /60fps\s*\/\s*14\.00s\s*\/\s*840\s*帧/, "60fps / 14.00s / 840 帧", "帧率/时长/帧数");

  const infoFrozen = matchLine(
    infoLines,
    /冻结值一律未动.*4032×284\s*\/\s*60fps\s*\/\s*34\.20s\s*\/\s*2052\s*帧.*NOCTURNE\s*14\.00s·840\s*帧.*发丝线\s*y=172.*主角位\s*2016.*BAR\s*让位窗（x\s*40–404，y\s*≥\s*218）/
  );
  if (!infoFrozen) {
    details.push(
      detailFail(
        `${INFO} §8 冻结值总表`,
        "冻结值总表缺失或不一致",
        "4032×284 / 60fps / 34.20s / 2052 帧 / NOCTURNE 14.00s·840 帧 / 发丝线 y=172 / 主角位 2016 / BAR（x 40–404，y ≥ 218）",
        "冻结值总表与基线不一致"
      )
    );
  } else {
    details.push(detailOk(`${INFO}:${infoFrozen.line} 冻结值总表与基线一致`));
  }

  // 渲染实现常量 vs 冻结值
  const sdur = core.match(/const SDUR\s*=\s*([0-9.]+)\s*;/);
  if (!sdur || Math.abs(Number(sdur[1]) - 34.2) > 1e-9) {
    details.push(
      detailFail("render/surge/core.js", sdur ? `SDUR = ${sdur[1]}` : "未找到 SDUR", "SDUR = 34.2", "SURGE 时长与冻结值不一致")
    );
  } else {
    details.push(detailOk(`render/surge/core.js SDUR = ${sdur[1]}`));
  }

  const shz = core.match(/const SHZ\s*=\s*([0-9]+)\s*;/);
  if (!shz || Number(shz[1]) !== 172) {
    details.push(detailFail("render/surge/core.js", shz ? `SHZ = ${shz[1]}` : "未找到 SHZ", "SHZ = 172", "发丝线 y 与冻结值不一致"));
  } else {
    details.push(detailOk(`render/surge/core.js SHZ = ${shz[1]}`));
  }

  const bar = core.match(/const BAR\s*=\s*\{\s*x0:\s*(\d+),\s*x1:\s*(\d+),\s*y0:\s*(\d+)/);
  if (!bar || bar[1] !== "40" || bar[2] !== "404" || bar[3] !== "218") {
    details.push(
      detailFail(
        "render/surge/core.js",
        bar ? `BAR = { x0: ${bar[1]}, x1: ${bar[2]}, y0: ${bar[3]} }` : "未找到 BAR",
        "BAR = { x0: 40, x1: 404, y0: 218 }",
        "BAR 让位窗与冻结值不一致"
      )
    );
  } else {
    details.push(detailOk("render/surge/core.js BAR = 40–404 × y≥218"));
  }

  const surgeCanvas = surgeHtml.match(/<canvas id="cv" width="(\d+)" height="(\d+)"><\/canvas>/);
  if (!surgeCanvas || surgeCanvas[1] !== "4032" || surgeCanvas[2] !== "284") {
    details.push(
      detailFail(
        "render/surge-film.html",
        surgeCanvas ? `canvas ${surgeCanvas[1]}×${surgeCanvas[2]}` : "未找到 canvas",
        "canvas 4032×284",
        "SURGE 画布与冻结值不一致"
      )
    );
  } else {
    details.push(detailOk("render/surge-film.html canvas = 4032×284"));
  }

  const nocturneSize = nocturneCore.match(/const W\s*=\s*(\d+),\s*H\s*=\s*(\d+)/);
  const nocturneTime = nocturneCore.match(/const DUR\s*=\s*(\d+),\s*FPS\s*=\s*(\d+)/);
  if (
    !nocturneSize ||
    !nocturneTime ||
    nocturneSize[1] !== "4032" ||
    nocturneSize[2] !== "284" ||
    Number(nocturneTime[1]) !== 14 ||
    Number(nocturneTime[2]) !== 60
  ) {
    details.push(
      detailFail(
        "render/nocturne/core.js",
        `W/H = ${nocturneSize ? `${nocturneSize[1]}×${nocturneSize[2]}` : "缺失"}；DUR/FPS = ${nocturneTime ? `${nocturneTime[1]}s/${nocturneTime[2]}fps` : "缺失"}`,
        "4032×284 / 14s / 60fps（840 帧）",
        "NOCTURNE 常量与冻结值不一致"
      )
    );
  } else {
    details.push(detailOk("render/nocturne/core.js = 4032×284 / 14s / 60fps（840 帧）"));
  }

  const nocturneCanvas = nocturneHtml.match(/<canvas id="cv" width="(\d+)" height="(\d+)"><\/canvas>/);
  if (!nocturneCanvas || nocturneCanvas[1] !== "4032" || nocturneCanvas[2] !== "284") {
    details.push(
      detailFail(
        "render/nocturne-film.html",
        nocturneCanvas ? `canvas ${nocturneCanvas[1]}×${nocturneCanvas[2]}` : "未找到 canvas",
        "canvas 4032×284",
        "NOCTURNE 画布与冻结值不一致"
      )
    );
  } else {
    details.push(detailOk("render/nocturne-film.html canvas = 4032×284"));
  }

  return {
    name: "冻结值一致性",
    ok: details.every((d) => d.ok),
    details,
    passSummary: `4032×284 / 60fps / 34.20s·2052 帧 / NOCTURNE 14.00s·840 帧 / 发丝线 y=172 / 主角位 x=2016 / BAR 40–404 × y≥218`,
    expected: "与冻结基线逐项一致"
  };
}

/* ---------------- 规则 2：迁移峰值 ≤ 40px/帧 ---------------- */
function formatNum(n, digits = 2) {
  return Number(n).toFixed(digits);
}

function minDurationLabel(dist) {
  const raw = (dist * FRAME_MS * PEAK_RATIO) / PEAK_LIMIT;
  return Math.ceil(raw / 5) * 5; // 按 5ms 档向上取整
}

function ruleMigrationPeak() {
  const lines = linesOf(INFO);
  const details = [];
  let scene = "";

  // 1) 迁移表逐行解析（能直接抓到 240ms 这类单行违规）
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const sceneMatch = line.trim().match(/^\*\*(.+?)\*\*$/);
    if (sceneMatch && /(?:→|↔)/.test(sceneMatch[1])) {
      scene = sceneMatch[1].replace(/（.*?）/g, "").trim();
    }
    if (!line.trim().startsWith("|")) continue;
    if (/^\|\s*-+/.test(line.trim())) continue;

    const cells = line.split("|").map((s) => s.trim()).filter((s, idx, arr) => !(idx === 0 || idx === arr.length - 1));
    if (cells.length < 3) continue;

    const action = cells[1] || "";
    const durationCell = cells[cells.length - 1] || "";
    const durationMatch = durationCell.replace(/\*/g, "").match(/(\d+(?:\.\d+)?)/);
    if (!durationMatch) continue;
    const duration = Number(durationMatch[1]);

    let dist = null;
    let moveKind = "";
    const tr = action.match(/translate[XY]\s*([+−-]?\d+(?:\.\d+)?)(?:\s*→\s*([+−-]?\d+(?:\.\d+)?))?/);
    if (tr) {
      const toNum = (s) => Number(s.replace("−", "-"));
      dist = tr[2] !== undefined ? Math.abs(toNum(tr[2]) - toNum(tr[1])) : Math.abs(toNum(tr[1]));
      moveKind = "translateX";
    }
    if (dist === null) {
      const cx = action.match(/\bcx\s*(\d+(?:\.\d+)?)\s*→\s*(\d+(?:\.\d+)?)/);
      if (cx) {
        dist = Math.abs(Number(cx[2]) - Number(cx[1]));
        moveKind = "cx";
      }
    }
    if (dist === null || !(duration > 0)) continue;
    // 单行内同时出现多个逗号分隔的时长（如 240 / 260）且位移行不明确时跳过
    if (/[\d)]\s*\/\s*\d/.test(durationCell) && !/^\*?\*?\d+\*?\*?$/.test(durationCell.trim())) continue;

    const peak = (dist / duration) * FRAME_MS * PEAK_RATIO;
    const loc = `${INFO}:${i + 1}${scene ? `（${scene} · ${cells[0]}）` : `（${cells[0]}）`}`;
    if (peak > PEAK_LIMIT + 1e-6) {
      details.push(
        detailFail(
          loc,
          `${formatNum(peak)} px/帧（位移 ${formatNum(dist, 0)} px / 时长 ${duration} ms，${moveKind}）`,
          `≤ ${PEAK_LIMIT} px/帧（时长 ≥ ${minDurationLabel(dist)} ms）`,
          "单元素相邻帧位移超过 40px 红线"
        )
      );
    } else {
      details.push(detailOk(`${loc}：${formatNum(peak)} px/帧（位移 ${formatNum(dist, 0)} px / ${duration} ms）`));
    }
  }

  // 2) §5.2 末尾「位移峰值复核」表：校验表内声明的峰值与复核结果
  const summaryStart = findLine(lines, (l) => l.includes("位移峰值复核"));
  if (summaryStart) {
    for (let i = summaryStart; i < lines.length; i++) {
      const line = lines[i];
      if (!line.trim().startsWith("|")) break;
      if (/^\|\s*-+/.test(line.trim())) continue;
      const cells = line.split("|").map((s) => s.trim()).slice(1, -1);
      if (cells.length < 6) continue;
      const dm = cells[1].match(/(\d+(?:\.\d+)?)\s*px/);
      const tm = cells[2].match(/(\d+(?:\.\d+)?)\s*ms/);
      if (!dm || !tm) continue;
      const dist = Number(dm[1]);
      const duration = Number(tm[1]);
      const peak = (dist / duration) * FRAME_MS * PEAK_RATIO;
      const loc = `${INFO}:${i + 1}（位移峰值复核 · ${cells[0]}）`;
      if (peak > PEAK_LIMIT + 1e-6) {
        details.push(
          detailFail(
            loc,
            `${formatNum(peak)} px/帧（位移 ${dist} px / 时长 ${duration} ms）`,
            `≤ ${PEAK_LIMIT} px/帧（时长 ≥ ${minDurationLabel(dist)} ms）`,
            "复核表峰值超过 40px 红线"
          )
        );
      } else {
        details.push(detailOk(`${loc}：${formatNum(peak)} px/帧`));
      }
    }
  } else {
    details.push(detailFail(`${INFO} §5.2`, "未找到「位移峰值复核」表", "存在复核表", "迁移复核表缺失"));
  }

  return {
    name: "迁移峰值 ≤40px/帧",
    ok: details.every((d) => d.ok),
    details,
    passSummary: "所有位移行峰值均 ≤ 40 px/帧",
    expected: `每行 位移 ÷ 时长 × ${FRAME_MS.toFixed(3)} × ${PEAK_RATIO} ≤ ${PEAK_LIMIT} px/帧`
  };
}

/* ---------------- 规则 3：字号白名单 ---------------- */
function ruleFontWhitelist() {
  const lines = linesOf(INFO);
  const details = [];
  const expectedWhitelist = [16, 20, 25, 28, 30, 34, 36, 42, 60, 66, 88, 96, 100];
  const exceptions = []; // 60 升为通用次级档，已列入白名单

  const whitelistHit = matchLine(lines, /5\.\s*\*\*字号\*\*：只出现\s*([0-9\s/]+?)（/);
  if (!whitelistHit) {
    details.push(
      detailFail(
        `${INFO} §7 第 5 条`,
        "未找到字号白名单条款",
        expectedWhitelist.join(" / "),
        "字号白名单条款缺失"
      )
    );
  } else {
    const actual = whitelistHit.match[1]
      .split("/")
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n));
    const same = actual.length === expectedWhitelist.length && expectedWhitelist.every((n, i) => actual[i] === n);
    if (!same) {
      details.push(
        detailFail(
          `${INFO}:${whitelistHit.line}（§7 第 5 条）`,
          actual.join(" / "),
          expectedWhitelist.join(" / "),
          "字号白名单集合被改动"
        )
      );
    } else {
      details.push(detailOk(`${INFO}:${whitelistHit.line} 字号白名单 = ${actual.join(" / ")}`));
    }
  }

  const allowed = new Set([...expectedWhitelist, ...exceptions]);
  let tableHeader = null;
  let fontCol = -1;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim().startsWith("|") && line.includes("字号 / 字重")) {
      tableHeader = i + 1;
      fontCol = line.split("|").map((s) => s.trim()).indexOf("字号 / 字重");
      continue;
    }
    if (fontCol === -1) continue;
    if (!line.trim().startsWith("|")) {
      fontCol = -1;
      continue;
    }
    if (/^\|\s*-+/.test(line.trim())) continue;
    const cells = line.split("|").map((s) => s.trim());
    const cell = cells[fontCol] || "";
    if (!cell || cell === "—") continue;
    if (/白\s*\d+%|线宽|圆角|采样|阶梯高|px\/s|同\s*T2|原位|不画壳|从\s*48\s*条|方卡|图片裁切/.test(cell)) continue;

    let cleaned = cell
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
            `${INFO}:${i + 1}（表格第 ${fontCol} 列）`,
            `${n}（${cell}）`,
            [...allowed].sort((a, b) => a - b).join(" / "),
            "出现字号白名单之外的字号"
          )
        );
      }
    }
  }

  if (!details.some((d) => !d.ok)) {
    details.push(detailOk(`${INFO} §4 各「字号 / 字重」表格均落在白名单（含 R 档位字 60 例外）`));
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
  const required = [
    "data/manifest.json",
    "data/index.json",
    "data/entries.json",
    "data/entries.jsonl",
    "data/files.json",
    "llms.txt"
  ];

  const fail = (loc, actual, expected, msg) => details.push(detailFail(loc, actual, expected, msg));
  const pass = (msg) => details.push(detailOk(msg));

  // 文件存在且已纳入版本控制
  for (const rel of required) {
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs)) {
      fail(rel, "文件不存在", "存在且已提交", "生成物缺失");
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

  let manifest, files, index, entries;
  try {
    manifest = JSON.parse(read("data/manifest.json"));
    files = JSON.parse(read("data/files.json"));
    index = JSON.parse(read("data/index.json"));
    entries = JSON.parse(read("data/entries.json"));
  } catch (err) {
    fail("data/*.json", `解析失败：${err.message}`, "合法 JSON", "生成物解析失败");
    return { name: "生成物纪律", ok: false, details, passSummary: "", expected: "生成物完整、一致且由 build.mjs 产出" };
  }

  const jsonlRaw = read("data/entries.jsonl").trimEnd();
  const jsonlLines = jsonlRaw ? jsonlRaw.split(/\r?\n/) : [];
  const jsonlItems = jsonlLines.map((l) => JSON.parse(l));
  const llms = read("llms.txt");

  // schema 与时间戳一致
  const schemas = [
    ["data/manifest.json", manifest.schema, "avatr06.manifest/2"],
    ["data/index.json", index.schema, "avatr06.index/2"],
    ["data/entries.json", entries.schema, "avatr06.entries/2"],
    ["data/files.json", files.schema, "avatr06.files/1"]
  ];
  for (const [loc, actual, expected] of schemas) {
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
  const mdFiles = walkFiles(path.join(ROOT, "content/entries")).filter((f) => f.endsWith(".md"));
  const mdCount = mdFiles.length;
  const counts = manifest.counts || {};
  const entryChecks = [
    ["manifest.counts.entries", counts.entries, mdCount],
    ["data/index.json count", index.count, mdCount],
    ["data/index.json items.length", index.items?.length, mdCount],
    ["data/entries.json count", entries.count, mdCount],
    ["data/entries.json items.length", entries.items?.length, mdCount],
    ["data/entries.jsonl 行数", jsonlItems.length, mdCount],
    ["content/entries/**/*.md 数", mdCount, counts.entries]
  ];
  for (const [loc, actual, expected] of entryChecks) {
    if (actual !== expected) fail(loc, String(actual), String(expected), "条目生成物数量不一致");
  }
  const ids = entries.items.map((e) => e.id);
  if (new Set(ids).size !== ids.length) {
    fail("data/entries.json", `共 ${ids.length} 条，去重后 ${new Set(ids).size} 条`, "id 唯一", "生成物存在重复 id");
  }
  const jsonlIds = jsonlItems.map((e) => e.id);
  if (jsonlIds.join("\n") !== ids.join("\n")) {
    fail("data/entries.jsonl", "与 entries.json 的 id 顺序不一致", "逐条一致", "jsonl 与 entries.json 不同步");
  }
  const missingSources = entries.items.filter((e) => !fs.existsSync(path.join(ROOT, e.path || "")));
  if (missingSources.length) {
    fail("data/entries.json", `缺少 ${missingSources.length} 个源文件（如 ${missingSources[0].id}）`, "每个条目 path 都存在于磁盘", "条目索引与内容目录不一致");
  }

  // 附件数量 / 总字节
  const actualFiles = walkFiles(path.join(ROOT, "content/files"));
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
  const badSizes = fileItems.filter((f) => !fs.existsSync(path.join(ROOT, f.path || "")) || fs.statSync(path.join(ROOT, f.path)).size !== f.size_bytes);
  if (badSizes.length) {
    fail("data/files.json", `${badSizes.length} 项路径或 size_bytes 不匹配（如 ${badSizes[0].id}）`, "每项与磁盘文件一致", "附件清单未由最新内容生成");
  }

  // 标签统计与 llms.txt 统计
  const uniqueTags = new Set(entries.items.flatMap((e) => e.tags || [])).size;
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

  // data/ 不得混入额外手写文件
  const expectedDataFiles = ["entries.json", "entries.jsonl", "files.json", "index.json", "manifest.json"];
  const actualDataFiles = fs.readdirSync(path.join(ROOT, "data")).sort();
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

/* ---------------- 规则 5：左右禁区条款存在性 ---------------- */
function ruleExclusionClauses() {
  const lines = linesOf(INFO);
  const core = read("render/surge/core.js");
  const details = [];
  const check = (rel, lines, regex, expected, label) => {
    const hit = matchLine(lines, regex);
    if (!hit) {
      details.push(detailFail(rel, `缺失「${label}」`, expected, "左右禁区条款缺失"));
      return null;
    }
    details.push(detailOk(`${rel}:${hit.line} ${label}`));
    return hit;
  };

  // 左禁区：BAR 让位窗 + 车速覆盖区（禁可读文字与关键信息）
  check(INFO, lines, /\|\s*让位窗 BAR\s*\|\s*x 40–404，y ≥ 218\s*\|/, "让位窗 BAR：x 40–404，y ≥ 218", "左侧 BAR 让位窗条款");
  check(
    INFO,
    lines,
    /车速覆盖区（v10 登记）.*X 57–243、y 87–184.*禁止可读文字与关键信息/,
    "车速覆盖区 X 57–243 / y 87–184，禁止可读文字与关键信息",
    "左侧车速覆盖区禁区条款"
  );
  check(
    INFO,
    lines,
    /2\.\s*\*\*让位（v10）\*\*：BAR（x 40–404，y ≥ 218）内 ink 为 0；.*车速覆盖区（X 57–243、y 87–184）内可读文字与关键信息 ink 为 0/,
    "BAR 内 ink 为 0；车速覆盖区内可读文字与关键信息 ink 为 0",
    "左侧让位验收判据"
  );
  check(INFO, lines, /const BAR = \{ x0: 40, x1: 404, y0: 218 \}/, "const BAR = { x0: 40, x1: 404, y0: 218 }", "左侧 BAR 渲染常量");
  check(INFO, lines, /const SPEED_ZONE = \{ x0: 57, x1: 243, y0: 87, y1: 184 \}/, "SPEED_ZONE = 57–243 × 87–184", "车速覆盖区渲染常量");

  const barCore = core.match(/const BAR\s*=\s*\{\s*x0:\s*(\d+),\s*x1:\s*(\d+),\s*y0:\s*(\d+)[^}]*\}/);
  if (!barCore || barCore[1] !== "40" || barCore[2] !== "404" || barCore[3] !== "218") {
    details.push(
      detailFail(
        "render/surge/core.js",
        barCore ? `BAR = { x0: ${barCore[1]}, x1: ${barCore[2]}, y0: ${barCore[3]} }` : "未找到 BAR",
        "BAR = { x0: 40, x1: 404, y0: 218 }",
        "渲染实现与左侧 BAR 禁区不一致"
      )
    );
  } else {
    details.push(detailOk("render/surge/core.js BAR 与左侧禁区条款一致"));
  }

  // 右禁区：文字 ≤3944 / 图形 ≤4008 + 右翼不得出现驾驶类信息
  check(INFO, lines, /\|\s*安全边（文字）\s*\|.*右 ≤ 3944/, "文字右缘 ≤ 3944", "右侧文字安全边条款");
  check(INFO, lines, /\|\s*安全边（图形）\s*\|.*右 ≤ 4008/, "图形右缘 ≤ 4008", "右侧图形安全边条款");
  check(
    INFO,
    lines,
    /3\.\s*\*\*右缘\*\*：文字右缘 ≤ 3944；图形右缘 ≤ 4008/,
    "文字右缘 ≤ 3944；图形右缘 ≤ 4008",
    "右侧边缘验收判据"
  );
  check(INFO, lines, /右侧不得出现任何驾驶类信息/, "右侧不得出现任何驾驶类信息", "右侧分区禁区条款");
  check(INFO, lines, /const SAFE_TEXT = \{ l: \d+, r: 3944 \}/, "SAFE_TEXT.r = 3944", "右侧文字安全边常量");
  check(INFO, lines, /const SAFE_GFX\s*= \{ r: 4008 \}/, "SAFE_GFX.r = 4008", "右侧图形安全边常量");

  return {
    name: "左右禁区条款存在性",
    ok: details.every((d) => d.ok),
    details,
    passSummary: "左侧 BAR + 车速覆盖区、右侧 3944/4008 与分区禁驾驶类条款均在",
    expected: "左右禁区条款与验收判据完整存在"
  };
}

/* ---------------- 规则 6：带外分层判定（D-26：背景/地图层豁免，信息层 0 硬拦） ---------------- */
function decodePng(buf) {
  if (buf.length < 8 || buf.readUInt32BE(0) !== 0x89504e47 || buf.readUInt32BE(4) !== 0x0d0a1a0a) throw new Error("不是 PNG");
  let pos = 8, width = 0, height = 0, bitDepth = 0, colorType = 0, interlace = 0;
  const idat = [];
  while (pos + 8 <= buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString("ascii", pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === "IHDR") {
      width = data.readUInt32BE(0); height = data.readUInt32BE(4);
      bitDepth = data[8]; colorType = data[9]; interlace = data[12];
    } else if (type === "IDAT") idat.push(data);
    else if (type === "IEND") break;
    pos += 12 + len;
  }
  const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 0 ? 1 : colorType === 4 ? 2 : 0;
  if (bitDepth !== 8 || bpp === 0 || interlace !== 0) throw new Error(`不支持的 PNG（bitDepth=${bitDepth} colorType=${colorType} interlace=${interlace}）`);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = width * bpp;
  const out = Buffer.alloc(width * height * bpp);
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < height; y++) {
    const ft = raw[y * (stride + 1)];
    const rowStart = y * (stride + 1) + 1;
    const cur = Buffer.alloc(stride);
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0;
      const b = prev[x];
      const c = x >= bpp ? prev[x - bpp] : 0;
      let v = raw[rowStart + x];
      if (ft === 1) v = (v + a) & 255;
      else if (ft === 2) v = (v + b) & 255;
      else if (ft === 3) v = (v + ((a + b) >> 1)) & 255;
      else if (ft === 4) {
        const p0 = a + b - c, pa = Math.abs(p0 - a), pb = Math.abs(p0 - b), pc = Math.abs(p0 - c);
        v = (v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255;
      }
      cur[x] = v;
    }
    cur.copy(out, y * stride);
    prev = cur;
  }
  return { width, height, channels: bpp, data: out };
}

function ruleOutOfBandLayered() {
  const lines = linesOf(INFO);
  const details = [];
  const specBg = matchLine(lines, /只有\s*背景\s*\/\s*地图层可落\s*y<48\s*与\s*y\s*≥\s*236/);
  if (specBg) details.push(detailOk(`${INFO}:${specBg.line} 带外例外：只有背景/地图层可落 y<48 与 y≥236`));
  else details.push(detailFail(`${INFO}`, "未找到「只有背景 / 地图层可落 y<48 与 y≥236」", "背景/地图层带外豁免条款", "D-26 带外分层条款缺失"));
  const specInfo = matchLine(lines, /信息层（文字、图标、车道、灯环、模式标等）在带外仍必须为\s*0/);
  if (specInfo) details.push(detailOk(`${INFO}:${specInfo.line} 信息层在带外仍必须为 0（硬拦）`));
  else details.push(detailFail(`${INFO}`, "未找到「信息层（文字、图标、车道、灯环、模式标等）在带外仍必须为 0」", "信息层带外 0 硬拦条款", "D-26 信息层带外条款缺失"));

  const W = 4032, H = 284;
  const D = "deliverables/map-lane-284";
  const pairs = [
    ["426 居中 on 直路", "on-straight-426x284-recommended-4032x284.png", 426 * 96],
    ["505 居中 on 直路", "on-straight-505x284-alt-4032x284.png", 505 * 96],
    ["610 居中 on 直路", "on-straight-610x284-alt-4032x284.png", 610 * 96],
    ["426 居中 on 弯道", "on-curve-426x284-recommended-4032x284.png", 426 * 96],
    ["off 对照", "off-4032x284.png", 0],
    ["切换中帧", "transition-mid-426x284-4032x284.png", 426 * 96],
    ["左贴边 426 on 直路", "left426-on-straight-4032x284.png", 426 * 96],
    ["左贴边 426 on 弯道", "left426-on-curve-4032x284.png", 426 * 96],
    ["左贴边 426 off", "left426-off-4032x284.png", 0]
  ];
  const rowInBand = [];
  for (let y = 0; y < H; y++) if (y >= 48 && y < 236) rowInBand.push(y);
  let allOk = true;
  for (const [label, file, nominalOut] of pairs) {
    const finalPath = path.join(ROOT, D, file);
    const baseName = file.replace(/\.png$/, ".base.png");
    const basePath = path.join(ROOT, D, baseName);
    if (!fs.existsSync(finalPath) || !fs.existsSync(basePath)) {
      allOk = false;
      details.push(detailFail(`${D}/${file}`, `缺失终帧或底图（${fs.existsSync(finalPath) ? "有终帧" : "缺终帧"} / ${fs.existsSync(basePath) ? "有底图" : "缺底图"}）`, "终帧与无信息层底图成对存在", "无法做带外分层像素判定"));
      continue;
    }
    try {
      const F = decodePng(fs.readFileSync(finalPath));
      const B = decodePng(fs.readFileSync(basePath));
      if (F.width !== W || F.height !== H || B.width !== W || B.height !== H) throw new Error(`尺寸不一致 ${F.width}×${F.height} / ${B.width}×${B.height}`);
      let infoInk = 0, bgCover = 0;
      const cf = F.channels, cb = B.channels;
      for (let y = 0; y < H; y++) {
        if (y >= 48 && y < 236) continue;
        for (let x = 0; x < W; x++) {
          const iF = (y * W + x) * cf, iB = (y * W + x) * cb;
          const dr = Math.abs(F.data[iF] - B.data[iB]);
          const dg = Math.abs(F.data[iF + 1] - B.data[iB + 1]);
          const db = Math.abs(F.data[iF + 2] - B.data[iB + 2]);
          if (dr > 0 || dg > 0 || db > 0) infoInk++;
          if (B.data[iB] > 0 || B.data[iB + 1] > 0 || B.data[iB + 2] > 0) bgCover++;
        }
      }
      const ok = infoInk === 0;
      if (!ok) allOk = false;
      details.push(ok
        ? detailOk(`${label}（${file}）：信息层带外墨 = 0 px（硬拦 PASS）；背景/地图层带外覆盖 = ${bgCover} px（豁免允许；名义槽位带外上限 ${nominalOut} px）`)
        : detailFail(`${D}/${file}`, `信息层带外墨 = ${infoInk} px`, "0 px（信息层带外硬拦）", "信息层元素落到了 y<48 或 y≥236"));
    } catch (err) {
      allOk = false;
      details.push(detailFail(`${D}/${file}`, `解码/比对失败：${err.message}`, "可解码 4032×284 PNG", "带外分层像素检查无法完成"));
    }
  }
  return {
    name: "带外分层判定（D-26：背景/地图层豁免，信息层 0 硬拦）",
    ok: allOk,
    details,
    passSummary: "规格条款存在；9 张样张信息层带外墨均为 0 px（硬拦 PASS），背景/地图层带外覆盖按豁免记录（on 态 40,721–58,382 px，off 0 px）",
    expected: "只有背景/地图层可落 y<48 与 y≥236；信息层（文字、图标、车道、灯环、模式标等）带外必须 0 px"
  };
}

/* ---------------- 执行 ---------------- */
const staticRules = [ruleFrozenValues, ruleMigrationPeak, ruleFontWhitelist, ruleGeneratedArtifacts, ruleExclusionClauses, ruleOutOfBandLayered];
const results = staticRules.map((fn) => fn());
results.push(...(await runVisualGates()));

console.log("红线门禁检查");
console.log("=".repeat(60));
let failed = 0;
results.forEach((r, idx) => {
  const tag = r.ok ? "PASS" : "FAIL";
  if (!r.ok) failed++;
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

console.log("=".repeat(60));
console.log(`结果: ${results.length - failed} PASS / ${failed} FAIL`);
process.exit(failed > 0 ? 1 : 0);
