#!/usr/bin/env node
/**
 * 逐像素 ΔE 回归工具（SURGE v6 验收 E-03 的工程化实现，泳道 A）
 *
 * 做什么：把「源 PNG 帧序列」与「成片视频抽帧（或已解码帧）」逐像素比对，
 * 输出逐帧 max / p95 / mean ΔE，给出超阈值帧清单与最差 10 帧。
 *
 * 口径来源：content/entries/remote-screen/nocturne-spec.md §2.5 E-03
 *   「视频抽帧与源 PNG 的色差 ΔE 在阈值内」——原文没有数值阈值，
 *   所以本工具的阈值是参数，默认值只是建议值，标注「待确认」。
 *
 * 依赖：零 npm 依赖。PNG 用 node:zlib 自解（8-bit、非隔行、灰度/RGB/RGBA）。
 *      视频抽帧需要 ffmpeg + ffprobe；没有 ffmpeg 时用 --decoded-dir 直接吃现成帧。
 *
 * 用法与退出码见 --help。
 */
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import zlib from "node:zlib";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const VERSION = "0.1.0";

/* 抽样默认值：全片每 10 帧取 1；转场段 1240–1430 全量（SURGE v6 闪电段）。 */
const DEFAULT_STEP = 10;
const DEFAULT_TRANSITION = { start: 1240, end: 1430 };

/* ΔE 公式与建议阈值。E-03 原文无量化阈值，以下只是建议值，不是既有标准。 */
const FORMULAS = {
  de2000: { label: "CIEDE2000", suggestedThreshold: 2.0 },
  de76: { label: "CIE76", suggestedThreshold: 5.0 }
};

/* 直方图宽度：0.01 ΔE 一档，0–100，超过 100 归入最后一档。p95 由此估算。 */
const HIST_BIN = 0.01;
const HIST_BINS = Math.round(100 / HIST_BIN) + 1;

const USAGE = `pixel-diff ${VERSION} — 逐像素 ΔE 回归（E-03）

用法：
  node scripts/verify/pixel-diff.mjs --frames <PNG 目录> (--video <mp4> | --decoded-dir <目录>) [选项]

必填：
  --frames <dir>        源 PNG 帧目录（参考帧）。文件名末段数字视为帧号，如 frame_01240.png
  --video <file>        待检视频。需要 ffmpeg / ffprobe，自动解码抽帧后比对
  --decoded-dir <dir>   已解码帧目录。没有 ffmpeg 时用这个；与 --video 二选一

选项：
  --from <n>            起始帧号，默认 0
  --to <n>              结束帧号，默认取参考帧目录的最大帧号
  --step <n>            抽样步长，默认 ${DEFAULT_STEP}（每 ${DEFAULT_STEP} 帧取 1）
  --transition <a-b>    该区间全量比对，默认 ${DEFAULT_TRANSITION.start}-${DEFAULT_TRANSITION.end}；传 off 关闭
  --formula <name>      de2000（默认）| de76
  --threshold <number>  单帧 max ΔE 阈值；默认 de2000=2.0 / de76=5.0（建议值，待确认）
  --out <base>          报告基名，写出 <base>.json 与 <base>.md；默认 out/pixel-diff/pixel-diff-report
  --keep-decoded        保留从视频解出的临时帧目录（默认跑完删除）
  -h, --help            显示本帮助

退出码：
  0  全部比对帧的 max ΔE ≤ 阈值
  1  存在超阈值帧
  2  参数 / 输入错误（含缺少 ffmpeg、目录不存在、无可比对帧）

示例：
  node scripts/verify/pixel-diff.mjs --frames out/surge-v6-frames \\
    --video content/files/remote-screen/20261214/surge-v6-master-4032x284.mp4 \\
    --out out/pixel-diff/surge-v6
  node scripts/verify/pixel-diff.mjs --frames out/surge-v6-frames --decoded-dir out/surge-v6-mp4-frames

说明：
  ΔE 阈值由 --threshold 指定；默认值仅为建议，E-03 尚无冻结数值，报告中标注「待确认」。
`;

class UsageError extends Error {}
class InputError extends Error {}

/* ----------------------------- 参数解析 ----------------------------- */

function parseTransition(raw) {
  if (/^(off|none|no)$/i.test(raw)) return null;
  const m = raw.match(/^(\d+)-(\d+)$/);
  if (!m) throw new UsageError(`--transition 格式应为 <起始帧>-<结束帧> 或 off，收到：${raw}`);
  const start = Number(m[1]);
  const end = Number(m[2]);
  if (start > end) throw new UsageError(`--transition 起始帧不能大于结束帧：${raw}`);
  return { start, end };
}

function parseIntOption(name, raw, { min = 0 } = {}) {
  if (!/^\d+$/.test(raw)) throw new UsageError(`--${name} 需要非负整数，收到：${raw}`);
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < min) {
    throw new UsageError(`--${name} 需要 ≥ ${min} 的整数，收到：${raw}`);
  }
  return value;
}

function parseArgs(argv) {
  const opts = {
    frames: null,
    video: null,
    decodedDir: null,
    from: 0,
    to: null,
    step: DEFAULT_STEP,
    transition: { ...DEFAULT_TRANSITION },
    formula: "de2000",
    threshold: null,
    out: null,
    keepDecoded: false
  };

  const takesValue = new Set([
    "frames", "video", "decoded-dir", "from", "to", "step", "transition", "formula", "threshold", "out"
  ]);

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") return { help: true };
    if (!arg.startsWith("--")) throw new UsageError(`无法识别的参数：${arg}`);
    const key = arg.slice(2);
    if (key === "keep-decoded") {
      opts.keepDecoded = true;
      continue;
    }
    if (!takesValue.has(key)) throw new UsageError(`未知参数：${arg}`);
    const raw = argv[++i];
    if (raw === undefined) throw new UsageError(`参数 ${arg} 缺少取值`);

    switch (key) {
      case "frames": opts.frames = raw; break;
      case "video": opts.video = raw; break;
      case "decoded-dir": opts.decodedDir = raw; break;
      case "from": opts.from = parseIntOption("from", raw); break;
      case "to": opts.to = parseIntOption("to", raw); break;
      case "step": opts.step = parseIntOption("step", raw, { min: 1 }); break;
      case "transition": opts.transition = parseTransition(raw); break;
      case "formula": opts.formula = raw; break;
      case "threshold": {
        const value = Number(raw);
        if (!Number.isFinite(value) || value <= 0) {
          throw new UsageError(`--threshold 需要正数，收到：${raw}`);
        }
        opts.threshold = value;
        break;
      }
      case "out": opts.out = raw; break;
    }
  }

  if (!opts.frames) throw new UsageError("缺少 --frames（源 PNG 帧目录）");
  if (!opts.video && !opts.decodedDir) {
    throw new UsageError("缺少 --video 或 --decoded-dir（二选一）");
  }
  if (opts.video && opts.decodedDir) {
    throw new UsageError("--video 与 --decoded-dir 只能二选一");
  }
  if (!FORMULAS[opts.formula]) {
    throw new UsageError(`--formula 只支持 ${Object.keys(FORMULAS).join(" / ")}，收到：${opts.formula}`);
  }
  if (opts.to !== null && opts.from > opts.to) {
    throw new UsageError(`--from(${opts.from}) 不能大于 --to(${opts.to})`);
  }
  return opts;
}

/* ----------------------------- 文件与目录 ----------------------------- */

function assertDir(dir, flag) {
  let stat;
  try {
    stat = fs.statSync(dir);
  } catch {
    throw new InputError(`${flag} 路径不存在：${dir}`);
  }
  if (!stat.isDirectory()) throw new InputError(`${flag} 不是目录：${dir}`);
}

/** 目录内 PNG 的「文件名末段数字」作为帧号：frame_01240.png / f_01240.png / 01240.png 均可。 */
function indexPngDir(dir) {
  const map = new Map();
  for (const name of fs.readdirSync(dir)) {
    if (!/\.png$/i.test(name)) continue;
    const m = name.match(/(\d+)(?=\.png$)/i);
    if (!m) continue;
    const index = Number(m[1]);
    if (!map.has(index)) map.set(index, path.join(dir, name));
  }
  return map;
}

function resolveOutBase(raw) {
  let base = path.resolve(raw || path.join("out", "pixel-diff", "pixel-diff-report"));
  if (/\.(json|md)$/i.test(base)) base = base.replace(/\.(json|md)$/i, "");
  if (fs.existsSync(base) && fs.statSync(base).isDirectory()) {
    base = path.join(base, "pixel-diff-report");
  }
  return base;
}

/* ----------------------------- 调度外部命令 ----------------------------- */

function runCommand(cmd, args, { allowFail = false } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", chunk => { stdout += chunk; });
    child.stderr.on("data", chunk => { stderr += chunk; });
    child.on("error", err => {
      if (err.code === "ENOENT") reject(new InputError(`未找到可执行文件：${cmd}`));
      else reject(err);
    });
    child.on("close", code => {
      if (code === 0 || allowFail) resolve({ code, stdout, stderr });
      else reject(new InputError(`${cmd} 退出码 ${code}：${stderr.trim().split("\n").slice(-3).join(" / ")}`));
    });
  });
}

async function requireBinary(name) {
  try {
    await runCommand(name, ["-version"], { allowFail: true });
  } catch (err) {
    if (err instanceof InputError) {
      throw new InputError(
        `未找到 ${name}，无法从 --video 抽帧。请安装 ffmpeg，或改用 --decoded-dir 指向已解码帧目录。`
      );
    }
    throw err;
  }
}

async function probeVideo(file) {
  if (!fs.existsSync(file)) throw new InputError(`--video 文件不存在：${file}`);
  const stat = fs.statSync(file);
  if (!stat.isFile()) throw new InputError(`--video 不是文件：${file}`);

  const { stdout } = await runCommand("ffprobe", [
    "-v", "error",
    "-select_streams", "v:0",
    "-count_frames",
    "-show_entries", "stream=nb_read_frames,width,height,codec_name,pix_fmt,avg_frame_rate",
    "-of", "json",
    file
  ]);
  let stream;
  try {
    stream = JSON.parse(stdout).streams?.[0];
  } catch {
    throw new InputError(`ffprobe 输出无法解析：${file}`);
  }
  if (!stream) throw new InputError(`ffprobe 未读到视频流：${file}`);

  const frames = Number(stream.nb_read_frames);
  if (!Number.isFinite(frames) || frames <= 0) {
    throw new InputError(`ffprobe 无法读到帧数（nb_read_frames）：${file}`);
  }
  return {
    frames,
    width: Number(stream.width),
    height: Number(stream.height),
    codec: stream.codec_name || null,
    pixFmt: stream.pix_fmt || null,
    fps: stream.avg_frame_rate || null
  };
}

/**
 * 只导出抽样命中的帧。select 表达式显式列出帧号，输出按序号 00000.png 起，
 * 序号到源帧号的映射由调用方维护；输出数量与计划不一致时直接报错，避免错位。
 */
async function extractFrames(video, indices, dir) {
  if (!indices.length) return;
  if (indices.length > 20000) {
    throw new InputError(`计划抽帧 ${indices.length} 帧过多（上限 20000），请增大 --step 或缩小 --from/--to`);
  }
  const select = indices.map(index => `eq(n\\,${index})`).join("+");
  await runCommand("ffmpeg", [
    "-hide_banner", "-loglevel", "error", "-y",
    "-i", video,
    "-vf", `select=${select}`,
    "-fps_mode", "passthrough",
    "-start_number", "0",
    path.join(dir, "frame_%05d.png")
  ]);
}

/* ----------------------------- PNG 解码 ----------------------------- */

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  return pb <= pc ? b : c;
}

/**
 * 解 PNG：仅支持 8-bit、非隔行、灰度(0)/RGB(2)/灰度+Alpha(4)/RGBA(6)。
 * 渲染产物与 ffmpeg 抽帧都落在这个范围；palette / 16-bit / 隔行直接报错，
 * 不猜格式，避免把「解不出来」当成「没有差异」。
 */
export function decodePng(buf) {
  const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (buf.length < 8 || SIGNATURE.some((byte, i) => buf[i] !== byte)) {
    throw new InputError("不是合法的 PNG 文件");
  }

  let offset = 8;
  let width = 0, height = 0, bitDepth = 0, colorType = 0, interlace = 0;
  const idat = [];

  while (offset + 8 <= buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.toString("latin1", offset + 4, offset + 8);
    const dataStart = offset + 8;
    if (type === "IHDR") {
      width = buf.readUInt32BE(dataStart);
      height = buf.readUInt32BE(dataStart + 4);
      bitDepth = buf[dataStart + 8];
      colorType = buf[dataStart + 9];
      interlace = buf[dataStart + 12];
    } else if (type === "IDAT") {
      idat.push(buf.subarray(dataStart, dataStart + length));
    } else if (type === "IEND") {
      break;
    }
    offset = dataStart + length + 4;
  }

  if (!width || !height) throw new InputError("PNG 缺少有效 IHDR");
  if (bitDepth !== 8) throw new InputError(`暂不支持 ${bitDepth}-bit PNG（仅支持 8-bit）`);
  if (interlace !== 0) throw new InputError("暂不支持隔行 PNG");
  const channels = { 0: 1, 2: 3, 4: 2, 6: 4 }[colorType];
  if (!channels) throw new InputError(`暂不支持 PNG 颜色类型 ${colorType}（palette 请先转 RGB/RGBA）`);
  if (!idat.length) throw new InputError("PNG 缺少 IDAT");

  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const expected = (stride + 1) * height;
  if (raw.length < expected) throw new InputError(`PNG 数据不足：需要 ${expected} 字节，实际 ${raw.length}`);

  const pixels = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const src = y * (stride + 1) + 1;
    const dst = y * stride;
    for (let x = 0; x < stride; x++) {
      const value = raw[src + x];
      const left = x >= channels ? pixels[dst + x - channels] : 0;
      const up = y > 0 ? pixels[dst - stride + x] : 0;
      const upLeft = y > 0 && x >= channels ? pixels[dst - stride + x - channels] : 0;
      let out;
      if (filter === 0) out = value;
      else if (filter === 1) out = value + left;
      else if (filter === 2) out = value + up;
      else if (filter === 3) out = value + ((left + up) >> 1);
      else if (filter === 4) out = value + paeth(left, up, upLeft);
      else throw new InputError(`PNG 行过滤器类型非法：${filter}`);
      pixels[dst + x] = out & 0xff;
    }
  }
  return { width, height, channels, data: pixels };
}

/* ----------------------------- 色彩与 ΔE ----------------------------- */

const SRGB_TO_LINEAR = new Float64Array(256);
for (let i = 0; i < 256; i++) {
  const v = i / 255;
  SRGB_TO_LINEAR[i] = v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

const WHITE = [0.95047, 1.0, 1.08883]; // D65
const LAB_EPS = 216 / 24389;
const LAB_KAPPA = 24389 / 27;

function labF(t) {
  return t > LAB_EPS ? Math.cbrt(t) : (LAB_KAPPA * t + 16) / 116;
}

/** sRGB 8-bit → CIE Lab(D65)，写入调用方传入的 Float32Array，避免每帧重复分配。 */
export function toLab(img, L, A, B) {
  const { width, height, channels, data } = img;
  const count = width * height;
  const gray = channels <= 2;
  for (let p = 0, i = 0; p < count; p++, i += channels) {
    const r = SRGB_TO_LINEAR[data[i]];
    const g = gray ? r : SRGB_TO_LINEAR[data[i + 1]];
    const b = gray ? r : SRGB_TO_LINEAR[data[i + 2]];
    const x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / WHITE[0];
    const y = (0.2126729 * r + 0.7151522 * g + 0.0721750 * b) / WHITE[1];
    const z = (0.0193339 * r + 0.1191920 * g + 0.9503041 * b) / WHITE[2];
    const fx = labF(x), fy = labF(y), fz = labF(z);
    L[p] = 116 * fy - 16;
    A[p] = 500 * (fx - fy);
    B[p] = 200 * (fy - fz);
  }
  return { L, A, B };
}

export function deltaE76(L1, a1, b1, L2, a2, b2) {
  const dL = L2 - L1, da = a2 - a1, db = b2 - b1;
  return Math.sqrt(dL * dL + da * da + db * db);
}

const RAD = Math.PI / 180;
const POW25_7 = Math.pow(25, 7);

/** CIEDE2000（Sharma 实现口径）。 */
export function deltaE2000(L1, a1, b1, L2, a2, b2) {
  const C1 = Math.hypot(a1, b1);
  const C2 = Math.hypot(a2, b2);
  const cBar = (C1 + C2) / 2;
  const cBar7 = Math.pow(cBar, 7);
  const G = 0.5 * (1 - Math.sqrt(cBar7 / (cBar7 + POW25_7)));

  const a1p = (1 + G) * a1;
  const a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1);
  const C2p = Math.hypot(a2p, b2);

  const h1p = (b1 === 0 && a1p === 0) ? 0 : (Math.atan2(b1, a1p) / RAD + 360) % 360;
  const h2p = (b2 === 0 && a2p === 0) ? 0 : (Math.atan2(b2, a2p) / RAD + 360) % 360;

  const dLp = L2 - L1;
  const dCp = C2p - C1p;

  let dhp = 0;
  if (C1p * C2p !== 0) {
    const diff = h2p - h1p;
    if (Math.abs(diff) <= 180) dhp = diff;
    else if (diff > 180) dhp = diff - 360;
    else dhp = diff + 360;
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp * RAD) / 2);

  const LBar = (L1 + L2) / 2;
  const CBarP = (C1p + C2p) / 2;

  let hBarP;
  if (C1p * C2p === 0) {
    hBarP = h1p + h2p;
  } else if (Math.abs(h1p - h2p) <= 180) {
    hBarP = (h1p + h2p) / 2;
  } else if (h1p + h2p < 360) {
    hBarP = (h1p + h2p + 360) / 2;
  } else {
    hBarP = (h1p + h2p - 360) / 2;
  }

  const T = 1
    - 0.17 * Math.cos((hBarP - 30) * RAD)
    + 0.24 * Math.cos(2 * hBarP * RAD)
    + 0.32 * Math.cos((3 * hBarP + 6) * RAD)
    - 0.20 * Math.cos((4 * hBarP - 63) * RAD);

  const dTheta = 30 * Math.exp(-Math.pow((hBarP - 275) / 25, 2));
  const CBarP7 = Math.pow(CBarP, 7);
  const RC = 2 * Math.sqrt(CBarP7 / (CBarP7 + POW25_7));
  const SL = 1 + (0.015 * Math.pow(LBar - 50, 2)) / Math.sqrt(20 + Math.pow(LBar - 50, 2));
  const SC = 1 + 0.045 * CBarP;
  const SH = 1 + 0.015 * CBarP * T;
  const RT = -Math.sin(2 * dTheta * RAD) * RC;

  const tL = dLp / SL;
  const tC = dCp / SC;
  const tH = dHp / SH;
  return Math.sqrt(tL * tL + tC * tC + tH * tH + RT * tC * tH);
}

/* ----------------------------- 逐帧比对 ----------------------------- */

const bufferPool = new Map();
function getBuffers(key, count) {
  let entry = bufferPool.get(key);
  if (!entry || entry.count !== count) {
    entry = { count, L: new Float32Array(count), A: new Float32Array(count), B: new Float32Array(count) };
    bufferPool.set(key, entry);
  }
  return entry;
}

function percentileFromHistogram(hist, total, q) {
  if (total <= 0) return 0;
  const target = Math.ceil(total * q);
  let acc = 0;
  for (let i = 0; i < hist.length; i++) {
    acc += hist[i];
    if (acc >= target) return i * HIST_BIN;
  }
  return (hist.length - 1) * HIST_BIN;
}

function compareFrame(index, refPath, decodedPath, formula, globalHist) {
  const ref = decodePng(fs.readFileSync(refPath));
  const decoded = decodePng(fs.readFileSync(decodedPath));
  if (ref.width !== decoded.width || ref.height !== decoded.height) {
    throw new InputError(
      `帧 ${index} 尺寸不一致：参考 ${ref.width}×${ref.height}，解码 ${decoded.width}×${decoded.height}`
    );
  }

  const count = ref.width * ref.height;
  const refBuf = getBuffers("ref", count);
  const decBuf = getBuffers("dec", count);
  toLab(ref, refBuf.L, refBuf.A, refBuf.B);
  toLab(decoded, decBuf.L, decBuf.A, decBuf.B);

  const hist = new Int32Array(HIST_BINS);
  let max = 0;
  let sum = 0;
  const de = formula === "de76" ? deltaE76 : deltaE2000;

  for (let p = 0; p < count; p++) {
    const delta = de(refBuf.L[p], refBuf.A[p], refBuf.B[p], decBuf.L[p], decBuf.A[p], decBuf.B[p]);
    if (delta > max) max = delta;
    sum += delta;
    const bin = delta >= 99.99 ? HIST_BINS - 1 : (delta * 100) | 0;
    hist[bin]++;
    globalHist[bin]++;
  }

  const p95 = percentileFromHistogram(hist, count, 0.95);
  return {
    index,
    maxDeltaE: round4(max),
    p95DeltaE: round4(p95),
    meanDeltaE: round4(sum / count),
    width: ref.width,
    height: ref.height
  };
}

function round4(value) {
  return Math.round(value * 10000) / 10000;
}

/* ----------------------------- 抽样 ----------------------------- */

function buildPlan(from, to, step, transition) {
  const set = new Set();
  for (let i = from; i <= to; i += step) set.add(i);
  if (transition) {
    const start = Math.max(from, transition.start);
    const end = Math.min(to, transition.end);
    for (let i = start; i <= end; i++) set.add(i);
  }
  return [...set].sort((a, b) => a - b);
}

/* ----------------------------- 报告 ----------------------------- */

function buildMarkdown(report) {
  const { summary, sampling, inputs, deltaE, warnings } = report;
  const lines = [];
  const verdict = report.status === "pass" ? "PASS" : "FAIL";

  lines.push("# 逐像素 ΔE 回归报告（E-03）", "");
  lines.push("| 项 | 值 |", "| --- | --- |");
  lines.push(`| 结论 | **${verdict}** |`);
  lines.push(`| 生成时间 | ${report.generatedAt} |`);
  lines.push(`| 工具 | pixel-diff ${report.version} |`);
  lines.push(`| 参考帧目录 | \`${inputs.framesDir}\` |`);
  lines.push(
    inputs.source === "video"
      ? `| 比对来源 | 视频 \`${inputs.video}\`（ffmpeg 抽帧） |`
      : `| 比对来源 | 已解码帧目录 \`${inputs.decodedDir}\` |`
  );
  lines.push(`| ΔE 公式 | ${deltaE.label}（\`${deltaE.formula}\`） |`);
  lines.push(`| 阈值 | ${deltaE.threshold}（${thresholdLabel(deltaE)}） |`);
  lines.push(`| 比较帧数 | ${summary.framesCompared} |`);
  lines.push(`| 超阈值帧 | ${summary.framesOverThreshold} |`);
  lines.push(
    `| 全局 max / p95 / mean | ${summary.globalMaxDeltaE} / ${summary.globalP95DeltaE} / ${summary.globalMeanDeltaE} |`
  );
  lines.push("");

  if (inputs.videoInfo) {
    const info = inputs.videoInfo;
    lines.push("## 视频信息", "");
    lines.push("| 项 | 值 |", "| --- | --- |");
    lines.push(`| 帧数 | ${info.frames} |`);
    lines.push(`| 尺寸 | ${info.width}×${info.height} |`);
    lines.push(`| 编码 / 像素格式 | ${info.codec || "未知"} / ${info.pixFmt || "未知"} |`);
    lines.push(`| 帧率 | ${info.fps || "未知"} |`);
    lines.push("");
  }

  lines.push("## 抽样口径", "");
  lines.push(`- 范围：f${sampling.from}–f${sampling.to}`);
  lines.push(`- 步长：每 ${sampling.step} 帧取 1`);
  lines.push(
    sampling.transition
      ? `- 转场段全量：f${sampling.transition[0]}–f${sampling.transition[1]}`
      : "- 转场段全量：已关闭"
  );
  lines.push(`- 计划帧数：${sampling.planned}，实际比对：${sampling.compared}`);
  lines.push(
    `- 参考目录帧数：${inputs.refFrameCount}；解码帧数：${inputs.decodedFrameCount}`
  );
  lines.push("");

  lines.push("## 超阈值帧", "");
  if (!report.overThresholdFrames.length) {
    lines.push("无。", "");
  } else {
    lines.push("| 帧号 | max ΔE | p95 | mean |", "| --- | --- | --- | --- |");
    for (const frame of report.overThresholdFrames.slice(0, 50)) {
      lines.push(`| f${frame.index} | ${frame.maxDeltaE} | ${frame.p95DeltaE} | ${frame.meanDeltaE} |`);
    }
    if (report.overThresholdFrames.length > 50) {
      lines.push("", `> 仅列前 50 帧，共 ${report.overThresholdFrames.length} 帧，完整清单见 JSON。`);
    }
    lines.push("");
  }

  lines.push("## 最差 10 帧（按 max ΔE）", "");
  if (!report.worstFrames.length) {
    lines.push("无。", "");
  } else {
    lines.push("| 帧号 | max ΔE | p95 | mean |", "| --- | --- | --- | --- |");
    for (const frame of report.worstFrames) {
      lines.push(`| f${frame.index} | ${frame.maxDeltaE} | ${frame.p95DeltaE} | ${frame.meanDeltaE} |`);
    }
    lines.push("");
  }

  lines.push("## 缺失与告警", "");
  const notes = [...warnings];
  if (sampling.refMissingCount) {
    notes.push(`参考帧目录缺少计划帧 ${sampling.refMissingCount} 帧：${formatIndexList(sampling.refMissing)}`);
  }
  if (sampling.decodedMissingCount) {
    notes.push(`解码结果缺少计划帧 ${sampling.decodedMissingCount} 帧：${formatIndexList(sampling.decodedMissing)}`);
  }
  if (!notes.length) lines.push("无。");
  else for (const note of notes) lines.push(`- ${note}`);
  lines.push("");

  lines.push("## 口径说明", "");
  for (const note of report.notes) lines.push(`- ${note}`);
  lines.push("");

  return lines.join("\n");
}

function thresholdLabel(deltaE) {
  return deltaE.thresholdStatus === "user-provided"
    ? "用户指定"
    : "工具建议值，待确认";
}

function formatIndexList(list) {
  const shown = list.slice(0, 30).map(i => `f${i}`).join("、");
  return list.length > 30 ? `${shown} 等` : shown;
}

/* ----------------------------- 主流程 ----------------------------- */

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    process.stdout.write(USAGE);
    return 0;
  }

  const started = Date.now();
  const warnings = [];

  assertDir(opts.frames, "--frames");
  const refMap = indexPngDir(opts.frames);
  if (!refMap.size) throw new InputError(`--frames 目录中没有可用 PNG：${opts.frames}`);

  const refMax = Math.max(...refMap.keys());
  const to = opts.to === null ? refMax : opts.to;
  if (opts.from > to) throw new InputError(`--from(${opts.from}) 不能大于 --to(${to})`);
  warnings.push(
    `抽样范围：f${opts.from}–f${to}；` +
    (opts.transition ? `转场段 f${opts.transition.start}–${opts.transition.end} 全量` : "转场段全量已关闭")
  );
  const plan = buildPlan(opts.from, to, opts.step, opts.transition);

  let decodedMap;
  let decodedDirLabel = null;
  let videoInfo = null;
  let tempDir = null;
  let decodedFrameCount = 0;

  try {
    if (opts.video) {
      await requireBinary("ffmpeg");
      await requireBinary("ffprobe");
      videoInfo = await probeVideo(opts.video);

      const decodePlan = plan.filter(index => index < videoInfo.frames && refMap.has(index));
      tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "pixel-diff-"));
      await extractFrames(opts.video, decodePlan, tempDir);

      const rawMap = indexPngDir(tempDir);
      if (rawMap.size !== decodePlan.length) {
        throw new InputError(
          `ffmpeg 输出 ${rawMap.size} 帧，与计划 ${decodePlan.length} 帧不一致；无法安全对应帧号，已中止`
        );
      }
      decodedMap = new Map();
      decodePlan.forEach((sourceIndex, ordinal) => {
        const file = rawMap.get(ordinal);
        if (file) decodedMap.set(sourceIndex, file);
      });
      decodedFrameCount = decodedMap.size;
      decodedDirLabel = tempDir;
      if (plan.some(index => index >= videoInfo.frames)) {
        warnings.push(`视频共 ${videoInfo.frames} 帧，超出部分（f${videoInfo.frames} 起）标记为缺失`);
      }
    } else {
      assertDir(opts.decodedDir, "--decoded-dir");
      decodedMap = indexPngDir(opts.decodedDir);
      if (!decodedMap.size) throw new InputError(`--decoded-dir 目录中没有可用 PNG：${opts.decodedDir}`);
      decodedFrameCount = decodedMap.size;
      decodedDirLabel = opts.decodedDir;
    }

    const refMissing = [];
    const decodedMissing = [];
    const pairs = [];
    for (const index of plan) {
      const refPath = refMap.get(index);
      const decodedPath = decodedMap.get(index);
      if (!refPath) {
        refMissing.push(index);
        continue;
      }
      if (!decodedPath) {
        decodedMissing.push(index);
        continue;
      }
      pairs.push({ index, refPath, decodedPath });
    }

    if (!pairs.length) {
      throw new InputError("没有可比较的帧：参考目录与解码结果没有共同帧号（检查帧命名与 --from/--to/--step）");
    }

    const formula = opts.formula;
    const thresholdInfo = opts.threshold === null
      ? { value: FORMULAS[formula].suggestedThreshold, status: "suggested-unconfirmed" }
      : { value: opts.threshold, status: "user-provided" };

    const globalHist = new Int32Array(HIST_BINS);
    const frames = [];
    let totalSum = 0;
    let totalPixels = 0;
    let globalMax = 0;

    process.stderr.write(
      `比对 ${pairs.length} 帧（${FORMULAS[formula].label}，阈值 ${thresholdInfo.value}）...\n`
    );
    let done = 0;
    for (const pair of pairs) {
      const result = compareFrame(pair.index, pair.refPath, pair.decodedPath, formula, globalHist);
      frames.push(result);
      totalSum += result.meanDeltaE * result.width * result.height;
      totalPixels += result.width * result.height;
      if (result.maxDeltaE > globalMax) globalMax = result.maxDeltaE;
      done++;
      process.stderr.write(
        `[${done}/${pairs.length}] f${result.index} max ${result.maxDeltaE} p95 ${result.p95DeltaE} mean ${result.meanDeltaE}\n`
      );
    }

    const overThresholdFrames = frames
      .filter(frame => frame.maxDeltaE > thresholdInfo.value)
      .sort((a, b) => a.index - b.index);

    const worstFrames = [...frames]
      .sort((a, b) => b.maxDeltaE - a.maxDeltaE || a.index - b.index)
      .slice(0, 10);

    const status = overThresholdFrames.length ? "fail" : "pass";
    const outputBase = resolveOutBase(opts.out);
    const report = {
      tool: "pixel-diff",
      version: VERSION,
      generatedAt: new Date().toISOString(),
      status,
      acceptance: {
        id: "E-03",
        requirement: "视频抽帧与源 PNG 的色差 ΔE 在阈值内",
        source: "content/entries/remote-screen/nocturne-spec.md §2.5",
        thresholdFrozen: false
      },
      inputs: {
        framesDir: path.resolve(opts.frames),
        source: opts.video ? "video" : "decoded-dir",
        video: opts.video ? path.resolve(opts.video) : null,
        decodedDir: opts.video ? null : path.resolve(decodedDirLabel),
        refFrameCount: refMap.size,
        decodedFrameCount,
        videoInfo
      },
      sampling: {
        from: opts.from,
        to,
        step: opts.step,
        transition: opts.transition ? [opts.transition.start, opts.transition.end] : null,
        planned: plan.length,
        compared: pairs.length,
        refMissingCount: refMissing.length,
        refMissing: refMissing.slice(0, 50),
        decodedMissingCount: decodedMissing.length,
        decodedMissing: decodedMissing.slice(0, 50)
      },
      deltaE: {
        formula,
        label: FORMULAS[formula].label,
        threshold: thresholdInfo.value,
        thresholdStatus: thresholdInfo.status,
        thresholdNote: thresholdInfo.status === "user-provided"
          ? "阈值由 --threshold 指定；E-03 原文没有量化数值，该值仍需主控确认。"
          : "E-03 原文只写「ΔE 在阈值内」，没有给出数值；该默认值为工具建议值，待主控确认，不代表既有标准。"
      },
      summary: {
        framesCompared: pairs.length,
        framesOverThreshold: overThresholdFrames.length,
        globalMaxDeltaE: round4(globalMax),
        globalP95DeltaE: round4(percentileFromHistogram(globalHist, totalPixels, 0.95)),
        globalMeanDeltaE: round4(totalPixels ? totalSum / totalPixels : 0)
      },
      overThresholdFrames: overThresholdFrames.map(({ index, maxDeltaE, p95DeltaE, meanDeltaE }) => ({
        index, maxDeltaE, p95DeltaE, meanDeltaE
      })),
      worstFrames,
      frames,
      warnings,
      notes: [
        "E-03（nocturne-spec §2.5）只写「ΔE 在阈值内」，未冻结数值；阈值因此是参数，默认值标注「待确认」。",
        `ΔE 公式：${FORMULAS[formula].label}；参考帧与解码帧均先转 CIE Lab(D65) 再计算。`,
        "p95 由 0.01 宽度 ΔE 直方图估算（取所在档下界）；均值与 max 为逐像素精确值。",
        "比对前会校验两侧尺寸一致；尺寸不一致直接报错，不做缩放。",
        "PNG 仅解 8-bit、非隔行、灰度/RGB/RGBA；忽略 alpha 通道。",
        "抽样默认：全片每 10 帧取 1，转场段 f1240–f1430 全量；可用 --from/--to/--step/--transition 覆盖。"
      ],
      command: [process.execPath, ...process.argv.slice(1)],
      elapsedMs: Date.now() - started
    };

    if (opts.keepDecoded && tempDir) {
      warnings.push(`已保留解码临时目录：${tempDir}`);
    }

    const jsonPath = `${outputBase}.json`;
    const mdPath = `${outputBase}.md`;
    fs.mkdirSync(path.dirname(outputBase), { recursive: true });
    fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2) + "\n", "utf8");
    fs.writeFileSync(mdPath, buildMarkdown(report), "utf8");

    const verdict = status === "pass" ? "PASS" : "FAIL";
    process.stdout.write(
      `${verdict}  frames=${pairs.length}  over=${overThresholdFrames.length}  max=${report.summary.globalMaxDeltaE}  ` +
      `mean=${report.summary.globalMeanDeltaE}  formula=${formula}  threshold=${thresholdInfo.value}` +
      `${thresholdInfo.status === "suggested-unconfirmed" ? " (suggested, unconfirmed)" : ""}\n`
    );
    process.stdout.write(`JSON ${jsonPath}\n`);
    process.stdout.write(`MD   ${mdPath}\n`);

    return status === "pass" ? 0 : 1;
  } finally {
    if (tempDir && !opts.keepDecoded) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main()
    .then(code => { process.exitCode = code; })
    .catch(err => {
      process.stderr.write(`ERROR ${err.message}\n`);
      if (err instanceof UsageError) process.stderr.write("运行 --help 查看用法。\n");
      process.exitCode = 2;
    });
}
