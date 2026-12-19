#!/usr/bin/env node
/**
 * SURGE 帧序列校验（零依赖，Node 22+，Windows / macOS / Linux 通用）
 *
 * 默认全量验收：
 *   node verify/verify-frames.mjs source/out/surge-v6-frames
 *   node verify/verify-frames.mjs source/out/surge-v6-frames --json verify-result.json
 *
 * 只抽 3 帧做冒烟（不代替全量验收）：
 *   node verify/verify-frames.mjs source/out/surge-v6-frames --from 720 --to 722
 *
 * 冻结值：4032×284 / 60fps / 34.20s / 2052 帧（frame_00000.png–frame_02051.png）。
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FROZEN = Object.freeze({
  width: 4032,
  height: 284,
  fps: 60,
  durationSec: 34.2,
  totalFrames: 2052,
  firstFrame: 0,
  lastFrame: 2051,
  framePattern: /^frame_(\d{5})\.png$/
});
const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function usage() {
  console.log(`用法：
  node verify/verify-frames.mjs <帧目录> [选项]

选项：
  --from <帧号>       起始帧号（含），默认 0
  --to <帧号>         结束帧号（含），默认 2051
  --json <文件>       把校验结果写成 JSON
  --strict-sha       抽样帧 SHA256 不一致时直接判 FAIL（默认只告警，不阻断）
  --samples <文件>    抽样帧 SHA256 对照表，默认 verify/sample-sha256.json
  --help              显示本帮助

示例：
  node verify/verify-frames.mjs source/out/surge-v6-frames --json verify-result.json
  node verify/verify-frames.mjs source/out/surge-v6-frames --from 720 --to 722`);
}

function parseArgs(argv) {
  const out = { from: FROZEN.firstFrame, to: FROZEN.lastFrame, json: null, strictSha: false, samples: path.join(HERE, "sample-sha256.json"), dir: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") { out.help = true; continue; }
    if (a === "--strict-sha") { out.strictSha = true; continue; }
    if (a === "--from" || a === "--to" || a === "--json" || a === "--samples") {
      const v = argv[++i];
      if (v == null || v.startsWith("--")) throw new Error(`参数 ${a} 缺少值`);
      if (a === "--from" || a === "--to") {
        if (!/^\d+$/.test(v)) throw new Error(`${a} 必须是整数：${v}`);
        out[a.slice(2)] = Number(v);
      } else {
        out[a.slice(2)] = v;
      }
      continue;
    }
    if (a.startsWith("-")) throw new Error(`未知参数：${a}`);
    if (out.dir != null) throw new Error(`只能指定一个帧目录：${out.dir} / ${a}`);
    out.dir = a;
  }
  return out;
}

function sha256File(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

function readPngInfo(file) {
  const fd = fs.openSync(file, "r");
  try {
    const stat = fs.fstatSync(fd);
    if (stat.size < 33) return { ok: false, reason: `文件过短（${stat.size} B）` };
    const head = Buffer.alloc(24);
    fs.readSync(fd, head, 0, 24, 0);
    if (!head.subarray(0, 8).equals(PNG_SIG)) return { ok: false, reason: "PNG 签名不匹配" };
    if (head.subarray(12, 16).toString("ascii") !== "IHDR") return { ok: false, reason: "缺少 IHDR" };
    const width = head.readUInt32BE(16);
    const height = head.readUInt32BE(20);
    const tail = Buffer.alloc(12);
    fs.readSync(fd, tail, 0, 12, stat.size - 12);
    if (tail.readUInt32BE(0) !== 0 || tail.subarray(4, 8).toString("ascii") !== "IEND") {
      return { ok: false, width, height, reason: "结尾缺少 IEND（可能被截断）" };
    }
    return { ok: true, width, height, bytes: stat.size };
  } finally {
    fs.closeSync(fd);
  }
}

function formatList(list) {
  return list.length ? list.join(", ") : "无";
}

function main() {
  let opt;
  try {
    opt = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`参数错误：${err.message}`);
    usage();
    process.exit(2);
  }
  if (opt.help) { usage(); return; }
  if (!opt.dir) {
    console.error("缺少 <帧目录>");
    usage();
    process.exit(2);
  }
  if (opt.from < FROZEN.firstFrame || opt.to > FROZEN.lastFrame || opt.from > opt.to) {
    console.error(`帧范围非法：--from ${opt.from} --to ${opt.to}（允许 ${FROZEN.firstFrame}..${FROZEN.lastFrame}）`);
    process.exit(2);
  }

  const framesDir = path.resolve(opt.dir);
  const full = opt.from === FROZEN.firstFrame && opt.to === FROZEN.lastFrame;
  const expectedCount = opt.to - opt.from + 1;
  const errors = [];
  const warnings = [];

  const result = {
    tool: "verify-frames.mjs",
    version: "1.0.0",
    generated_at: new Date().toISOString(),
    frames_dir: framesDir,
    mode: full ? "full" : "partial",
    frozen: {
      width: FROZEN.width,
      height: FROZEN.height,
      fps: FROZEN.fps,
      duration_sec: FROZEN.durationSec,
      total_frames: FROZEN.totalFrames,
      frame_first: "frame_00000.png",
      frame_last: "frame_02051.png"
    },
    range: { from: opt.from, to: opt.to, expected_frames: expectedCount },
    checks: {},
    warnings,
    errors,
    pass: false
  };

  if (!fs.existsSync(framesDir) || !fs.statSync(framesDir).isDirectory()) {
    errors.push(`帧目录不存在或不是目录：${framesDir}`);
    result.checks.directory = { ok: false };
    finish(result, opt, framesDir);
    return;
  }
  result.checks.directory = { ok: true };

  if (!full) {
    warnings.push(`当前为部分范围冒烟（${opt.from}..${opt.to}，${expectedCount} 帧），不能代替全量 2052 帧验收。`);
  }

  const entries = fs.readdirSync(framesDir, { withFileTypes: true });
  const present = new Map();
  const unexpectedEntries = [];
  const extraFrames = [];
  let ignoredOutOfRange = 0;
  for (const ent of entries) {
    const m = ent.isFile() ? FROZEN.framePattern.exec(ent.name) : null;
    if (!m) {
      unexpectedEntries.push(ent.isDirectory() ? `${ent.name}/` : ent.name);
      continue;
    }
    const num = Number(m[1]);
    if (num < opt.from || num > opt.to) {
      if (full) extraFrames.push(ent.name);
      else ignoredOutOfRange++;
      continue;
    }
    present.set(num, ent.name);
  }
  unexpectedEntries.sort();
  extraFrames.sort();

  const missing = [];
  for (let f = opt.from; f <= opt.to; f++) if (!present.has(f)) missing.push(f);
  const missingNames = missing.map((f) => `frame_${String(f).padStart(5, "0")}.png`);
  const namingOk = unexpectedEntries.length === 0 && extraFrames.length === 0;
  result.checks.naming = {
    ok: namingOk,
    pattern: "frame_%05d.png",
    unexpected_entries_count: unexpectedEntries.length,
    unexpected_entries_sample: unexpectedEntries.slice(0, 20),
    extra_frames_count: extraFrames.length,
    extra_frames_sample: extraFrames.slice(0, 20)
  };
  if (unexpectedEntries.length) errors.push(`帧目录存在非预期条目（${unexpectedEntries.length} 个）：${formatList(unexpectedEntries.slice(0, 20))}`);
  if (extraFrames.length) errors.push(`存在超出冻结范围的帧（${extraFrames.length} 个）：${formatList(extraFrames.slice(0, 20))}`);

  result.checks.frame_count = {
    ok: missing.length === 0,
    expected: expectedCount,
    actual: present.size,
    missing_count: missing.length,
    missing_sample: missingNames.slice(0, 20),
    extra_count: extraFrames.length,
    ignored_out_of_range: ignoredOutOfRange
  };
  if (missing.length) errors.push(`缺帧 ${missing.length} 帧：${formatList(missingNames.slice(0, 20))}${missing.length > 20 ? " …" : ""}`);

  const badPng = [];
  let checked = 0;
  for (let f = opt.from; f <= opt.to; f++) {
    const name = present.get(f);
    if (!name) continue;
    checked++;
    let info;
    try {
      info = readPngInfo(path.join(framesDir, name));
    } catch (err) {
      badPng.push({ frame: f, file: name, reason: `读取失败：${err.message}` });
      continue;
    }
    if (!info.ok) {
      badPng.push({ frame: f, file: name, reason: info.reason, width: info.width, height: info.height });
    } else if (info.width !== FROZEN.width || info.height !== FROZEN.height) {
      badPng.push({ frame: f, file: name, reason: "尺寸不符", width: info.width, height: info.height });
    }
  }
  result.checks.png = {
    ok: badPng.length === 0,
    checked,
    expected_width: FROZEN.width,
    expected_height: FROZEN.height,
    bad_count: badPng.length,
    bad_sample: badPng.slice(0, 20)
  };
  if (badPng.length) {
    const sample = badPng.slice(0, 10).map((b) => `${b.file}(${b.width ?? "?"}x${b.height ?? "?"} ${b.reason})`);
    errors.push(`PNG 尺寸/完整性异常 ${badPng.length} 帧：${formatList(sample)}${badPng.length > 10 ? " …" : ""}`);
  }

  const actualDuration = present.size / FROZEN.fps;
  const expectedDuration = expectedCount / FROZEN.fps;
  const durationOk = present.size === expectedCount && Math.abs(actualDuration - expectedDuration) < 1e-9;
  result.checks.duration = {
    ok: durationOk,
    fps: FROZEN.fps,
    formula: "帧数 / 60",
    expected_sec: Number(expectedDuration.toFixed(4)),
    actual_sec: Number(actualDuration.toFixed(4)),
    frozen_total_sec: FROZEN.durationSec
  };
  if (!durationOk) errors.push(`时长不符：实有 ${present.size} 帧 → ${actualDuration.toFixed(2)}s，期望 ${expectedCount} 帧 → ${expectedDuration.toFixed(2)}s`);

  // 抽样帧 SHA256 对照（来自打包机本机渲染结果）
  let sampleData = null;
  try {
    sampleData = JSON.parse(fs.readFileSync(path.resolve(opt.samples), "utf8"));
  } catch (err) {
    warnings.push(`未能读取抽样 SHA 对照表 ${opt.samples}：${err.message}`);
  }
  const sampleChecks = [];
  let sampleMatched = 0, sampleMismatched = 0, sampleAbsent = 0, sampleSkipped = 0;
  if (sampleData && Array.isArray(sampleData.samples)) {
    for (const s of sampleData.samples) {
      const frame = Number(s.frame);
      const file = `frame_${String(frame).padStart(5, "0")}.png`;
      if (frame < opt.from || frame > opt.to) {
        sampleSkipped++;
        sampleChecks.push({ frame, file, status: "SKIP_OUT_OF_RANGE" });
        continue;
      }
      const abs = path.join(framesDir, file);
      if (!fs.existsSync(abs)) {
        sampleAbsent++;
        sampleChecks.push({ frame, file, expected: s.sha256, actual: null, status: "ABSENT" });
        continue;
      }
      const actual = sha256File(abs);
      const expected = String(s.sha256).toLowerCase();
      if (actual === expected) {
        sampleMatched++;
        sampleChecks.push({ frame, file, expected, actual, status: "MATCH" });
      } else {
        sampleMismatched++;
        sampleChecks.push({ frame, file, expected, actual, status: "MISMATCH" });
      }
    }
  }
  result.checks.sample_sha256 = {
    ok: sampleMismatched === 0 && sampleAbsent === 0,
    reference: path.resolve(opt.samples),
    strict: opt.strictSha,
    applicable: sampleMatched + sampleMismatched + sampleAbsent,
    matched: sampleMatched,
    mismatched: sampleMismatched,
    absent: sampleAbsent,
    skipped_out_of_range: sampleSkipped,
    details: sampleChecks
  };
  if (sampleData) {
    if (sampleMismatched > 0) {
      const msg = `抽样帧 SHA256 不一致 ${sampleMismatched} 帧（浏览器/字体/系统渲染差异会导致字节不同；对照帧：${sampleChecks.filter((c) => c.status === "MISMATCH").map((c) => c.frame).join(", ")}）`;
      if (opt.strictSha) errors.push(msg + "；--strict-sha 已启用");
      else warnings.push(msg + "；默认不阻断，如要求逐字节复现请加 --strict-sha");
    }
    if (sampleAbsent > 0) errors.push(`抽样帧缺失 ${sampleAbsent} 帧`);
  }

  finish(result, opt, framesDir);
}

function finish(result, opt, framesDir) {
  result.pass = result.errors.length === 0;

  const c = result.checks;
  console.log("=== SURGE 帧序列校验 ===");
  console.log(`帧目录：${framesDir}`);
  console.log(`模式：${result.mode === "full" ? "全量验收（0..2051）" : `部分范围冒烟（${opt.from}..${opt.to}，不代替全量验收）`}`);
  console.log(`冻结值：${FROZEN.width}×${FROZEN.height} / ${FROZEN.fps}fps / ${FROZEN.durationSec.toFixed(2)}s / ${FROZEN.totalFrames} 帧`);
  if (c.frame_count) {
    console.log(`帧数：${c.frame_count.actual} / ${c.frame_count.expected} ${c.frame_count.ok ? "PASS" : "FAIL"}（缺 ${c.frame_count.missing_count}，超范围 ${c.frame_count.extra_count}）`);
  }
  if (c.naming) {
    console.log(`命名与缺帧：${c.naming.ok ? "PASS" : "FAIL"}（非预期条目 ${c.naming.unexpected_entries_count}）`);
  }
  if (c.png) {
    console.log(`PNG 尺寸与完整性：${c.png.ok ? "PASS" : "FAIL"}（已检 ${c.png.checked} 帧，异常 ${c.png.bad_count}）`);
  }
  if (c.duration) {
    console.log(`时长：${c.duration.actual_sec.toFixed(2)}s（${c.frame_count?.actual ?? "?"} / ${FROZEN.fps}），期望 ${c.duration.expected_sec.toFixed(2)}s ${c.duration.ok ? "PASS" : "FAIL"}`);
  }
  if (c.sample_sha256) {
    const s = c.sample_sha256;
    const state = s.ok ? "PASS" : (s.mismatched > 0 && !s.strict && s.absent === 0 ? "WARN" : "FAIL");
    console.log(`抽样帧 SHA256：${state}（对照 ${s.applicable} 帧：匹配 ${s.matched}，不一致 ${s.mismatched}，缺失 ${s.absent}，范围外跳过 ${s.skipped_out_of_range}）`);
    for (const d of s.details) {
      if (d.status === "MATCH") console.log(`  f${String(d.frame).padStart(4, "0")} ${d.file}  MATCH  ${d.actual.slice(0, 16)}…`);
      else if (d.status === "MISMATCH") console.log(`  f${String(d.frame).padStart(4, "0")} ${d.file}  MISMATCH  expected ${d.expected.slice(0, 16)}… actual ${d.actual.slice(0, 16)}…`);
      else if (d.status === "ABSENT") console.log(`  f${String(d.frame).padStart(4, "0")} ${d.file}  ABSENT`);
    }
  }
  for (const w of result.warnings) console.log(`WARN：${w}`);
  for (const e of result.errors) console.log(`FAIL：${e}`);
  console.log(`RESULT：${result.pass ? "PASS" : "FAIL"}${result.pass && result.warnings.length ? "（含告警）" : ""}`);

  if (opt.json) {
    const out = path.resolve(opt.json);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, JSON.stringify(result, null, 2) + "\n", "utf8");
    console.log(`JSON：${out}`);
  }
  process.exit(result.pass ? 0 : 1);
}

main();
