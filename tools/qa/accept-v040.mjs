#!/usr/bin/env node
/**
 * 本地模型 v0.4.0 十张图验收工具（零 npm 依赖，Node 22）
 *
 * 检查项：
 *   1 尺寸与格式   精确 4032×284 / PNG 8-bit RGB / 无 alpha
 *   2 内容 bbox   洞区 [0,0,1042,284) 内 L>40 墨迹 bbox 对照 [220,0,803,277]
 *   3 语音形态 C  中段居中 2493、段 2408–2578、左右接点各 29px，接点列整列连续无断墨
 *   4 对比度      主文字 / 次级文字对底（WCAG p95/p50），默认阈值 6.73:1 / 8.89:1
 *   5 禁区        洞区非预期内容、内容带 y∈[48,236) 带外干净、发丝线到 x=3943、x≥3944 等于底图
 *
 * 输出：<out>/report.html（一页 PASS/FAIL 表 + 失败项坐标）、<out>/report.json（明细）。
 * 依赖：仅 node:zlib（PNG 自解：8-bit、非隔行、灰度/RGB/灰度+Alpha/RGBA/调色板）。
 *
 * 用法与退出码见 --help。
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const VERSION = "0.1.0";

const DEFAULTS = {
  width: 4032,
  height: 284,
  inkLuma: 40,
  expectedBbox: [220, 0, 803, 277],
  bboxScope: "hole",
  bboxTol: 2,
  hole: [0, 0, 1042, 284],
  band: [48, 236],
  voiceCenter: 2493,
  voiceSpan: [2408, 2578],
  voiceJoint: 29,
  voiceTol: 2,
  voiceMinColInk: 2,
  primaryThreshold: 6.73,
  secondaryThreshold: 8.89,
  hairlineY: 172,
  hairlineEnd: 3943,
  rightBoundary: 3944,
  baseTol: 0,
  hairlineDiff: 1,
  maxSamples: 50,
  out: path.join("out", "qa-v040")
};

const USAGE = `accept-v040 ${VERSION} — 本地模型 v0.4.0 十张图验收工具

用法：
  node tools/qa/accept-v040.mjs --input <PNG|目录> [--input ...] [选项]

必填：
  --input <file|dir>          待检 PNG 或目录（目录取顶层 *.png，按文件名排序）；可重复

输入与输出：
  --base <PNG>                底图（4032×284）。提供后校验 x≥3944 与底图逐像素一致、
                              以及 y=172 发丝线右端恰好到 x=3943；不提供则这两项 SKIP
  --out <dir>                 输出目录，默认 ${DEFAULTS.out}（写出 report.html / report.json）

判定参数（默认值即 v0.4.0 验收口径）：
  --ink-luma <n>              墨迹阈值 L>n，默认 ${DEFAULTS.inkLuma}（Rec.709 luma）
  --expected-bbox x0,y0,x1,y1 期望内容 bbox（含端点），默认 ${DEFAULTS.expectedBbox.join(",")}
  --bbox-scope hole|full      bbox 统计域：hole=洞区内（默认），full=整图
  --bbox-tol <n>              期望 bbox 每边容差（px），默认 ${DEFAULTS.bboxTol}；同时用作洞区预期内容外扩量
  --hole x0,y0,x1,y1          洞区（半开），默认 ${DEFAULTS.hole.join(",")}
  --band y0,y1                内容带 y∈[y0,y1)（半开），默认 ${DEFAULTS.band.join(",")}
  --voice-center <n>          语音 C 中段中心，默认 ${DEFAULTS.voiceCenter}
  --voice-span x0,x1          语音 C 中段端点（含端点），默认 ${DEFAULTS.voiceSpan.join(",")}
  --voice-joint <n>           左右接点宽度（各 n 列），默认 ${DEFAULTS.voiceJoint}
  --voice-tol <n>             中段端点 / 中心允许偏差，默认 ${DEFAULTS.voiceTol}
  --voice-min-col-ink <n>     判定为语音列的列内最少墨迹像素，默认 ${DEFAULTS.voiceMinColInk}
  --primary-region x0,y0,x1,y1    主文字区域（含端点）；未给则对比度该项 SKIP
  --secondary-region x0,y0,x1,y1  次级文字区域（含端点）；未给则对比度该项 SKIP
  --primary-threshold <n>     主文字对比度下限，默认 ${DEFAULTS.primaryThreshold}
  --secondary-threshold <n>   次级文字对比度下限，默认 ${DEFAULTS.secondaryThreshold}
  --hairline-y <n>            发丝线所在行，默认 ${DEFAULTS.hairlineY}
  --hairline-end <n>          发丝线应到达的最后一列，默认 ${DEFAULTS.hairlineEnd}
  --right-boundary <n>        右边界：x≥该列必须等于底图，默认 ${DEFAULTS.rightBoundary}
  --hairline-diff <n>         与底图差异达到该值（最大通道差）视为发丝线像素，默认 ${DEFAULTS.hairlineDiff}
  --base-tol <n>              与底图逐通道允许差，默认 ${DEFAULTS.baseTol}（0=逐字节相等）
  --samples <n>               失败坐标最多列出多少个像素，默认 ${DEFAULTS.maxSamples}
  -h, --help                  显示本帮助

退出码：
  0  所有图总判定 PASS
  1  存在 FAIL 或 SKIP（未完成验收）
  2  参数 / 输入错误

示例：
  node tools/qa/accept-v040.mjs --input deliverables/map-lane-284 \\
    --base docs/qa/assets/20261217/base-4032x284.png \\
    --primary-region 3100,60,3700,120 --secondary-region 3100,140,3700,200
`;

class UsageError extends Error {}
class InputError extends Error {}

/* ----------------------------- 参数解析 ----------------------------- */

function parseIntStrict(name, raw, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  if (!/^-?\d+$/.test(String(raw))) {
    throw new UsageError(`--${name} 需要整数，收到：${raw}`);
  }
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new UsageError(`--${name} 需要 ${min}..${max} 的整数，收到：${raw}`);
  }
  return value;
}

function parseNumber(name, raw, { min = 0 } = {}) {
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min) {
    throw new UsageError(`--${name} 需要 ≥ ${min} 的数，收到：${raw}`);
  }
  return value;
}

function parseInts(name, raw, count, opts) {
  const parts = String(raw).split(",");
  if (parts.length !== count) {
    throw new UsageError(`--${name} 需要 ${count} 个逗号分隔整数，收到：${raw}`);
  }
  return parts.map((part) => parseIntStrict(name, part.trim(), opts));
}

function parseRegion(name, raw) {
  const [x0, y0, x1, y1] = parseInts(name, raw, 4, { min: 0 });
  if (x0 > x1 || y0 > y1) {
    throw new UsageError(`--${name} 要求 x0≤x1 且 y0≤y1，收到：${raw}`);
  }
  return [x0, y0, x1, y1];
}

function parseArgs(argv) {
  const opts = {
    inputs: [],
    base: null,
    out: DEFAULTS.out,
    width: DEFAULTS.width,
    height: DEFAULTS.height,
    inkLuma: DEFAULTS.inkLuma,
    expectedBbox: [...DEFAULTS.expectedBbox],
    bboxScope: DEFAULTS.bboxScope,
    bboxTol: DEFAULTS.bboxTol,
    hole: [...DEFAULTS.hole],
    band: [...DEFAULTS.band],
    voiceCenter: DEFAULTS.voiceCenter,
    voiceSpan: [...DEFAULTS.voiceSpan],
    voiceJoint: DEFAULTS.voiceJoint,
    voiceTol: DEFAULTS.voiceTol,
    voiceMinColInk: DEFAULTS.voiceMinColInk,
    primaryRegion: null,
    secondaryRegion: null,
    primaryThreshold: DEFAULTS.primaryThreshold,
    secondaryThreshold: DEFAULTS.secondaryThreshold,
    hairlineY: DEFAULTS.hairlineY,
    hairlineEnd: DEFAULTS.hairlineEnd,
    rightBoundary: DEFAULTS.rightBoundary,
    hairlineDiff: DEFAULTS.hairlineDiff,
    baseTol: DEFAULTS.baseTol,
    maxSamples: DEFAULTS.maxSamples
  };

  const takesValue = new Set([
    "input", "base", "out", "ink-luma", "expected-bbox", "bbox-scope", "bbox-tol", "hole", "band",
    "voice-center", "voice-span", "voice-joint", "voice-tol", "voice-min-col-ink",
    "primary-region", "secondary-region", "primary-threshold", "secondary-threshold",
    "hairline-y", "hairline-end", "right-boundary", "hairline-diff", "base-tol", "samples"
  ]);

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") return { help: true };
    if (!arg.startsWith("--")) throw new UsageError(`无法识别的参数：${arg}`);
    const key = arg.slice(2);
    if (!takesValue.has(key)) throw new UsageError(`未知参数：${arg}`);
    const raw = argv[++i];
    if (raw === undefined) throw new UsageError(`参数 ${arg} 缺少取值`);

    switch (key) {
      case "input": opts.inputs.push(raw); break;
      case "base": opts.base = raw; break;
      case "out": opts.out = raw; break;
      case "ink-luma": opts.inkLuma = parseNumber("ink-luma", raw); break;
      case "expected-bbox": opts.expectedBbox = parseInts("expected-bbox", raw, 4, { min: 0 }); break;
      case "bbox-scope":
        if (raw !== "hole" && raw !== "full") {
          throw new UsageError(`--bbox-scope 只支持 hole / full，收到：${raw}`);
        }
        opts.bboxScope = raw;
        break;
      case "bbox-tol": opts.bboxTol = parseIntStrict("bbox-tol", raw); break;
      case "hole": opts.hole = parseInts("hole", raw, 4, { min: 0 }); break;
      case "band": opts.band = parseInts("band", raw, 2, { min: 0 }); break;
      case "voice-center": opts.voiceCenter = parseIntStrict("voice-center", raw); break;
      case "voice-span": opts.voiceSpan = parseInts("voice-span", raw, 2, { min: 0 }); break;
      case "voice-joint": opts.voiceJoint = parseIntStrict("voice-joint", raw, { min: 1 }); break;
      case "voice-tol": opts.voiceTol = parseIntStrict("voice-tol", raw); break;
      case "voice-min-col-ink": opts.voiceMinColInk = parseIntStrict("voice-min-col-ink", raw, { min: 1 }); break;
      case "primary-region": opts.primaryRegion = parseRegion("primary-region", raw); break;
      case "secondary-region": opts.secondaryRegion = parseRegion("secondary-region", raw); break;
      case "primary-threshold": opts.primaryThreshold = parseNumber("primary-threshold", raw, { min: 1 }); break;
      case "secondary-threshold": opts.secondaryThreshold = parseNumber("secondary-threshold", raw, { min: 1 }); break;
      case "hairline-y": opts.hairlineY = parseIntStrict("hairline-y", raw); break;
      case "hairline-end": opts.hairlineEnd = parseIntStrict("hairline-end", raw); break;
      case "right-boundary": opts.rightBoundary = parseIntStrict("right-boundary", raw); break;
      case "hairline-diff": opts.hairlineDiff = parseIntStrict("hairline-diff", raw, { min: 1, max: 255 }); break;
      case "base-tol": opts.baseTol = parseIntStrict("base-tol", raw, { min: 0, max: 255 }); break;
      case "samples": opts.maxSamples = parseIntStrict("samples", raw); break;
    }
  }

  if (!opts.inputs.length) throw new UsageError("缺少 --input（PNG 或目录）");
  const [vx0, vx1] = opts.voiceSpan;
  if (vx0 >= vx1) throw new UsageError(`--voice-span 要求 x0<x1，收到：${opts.voiceSpan.join(",")}`);
  if (opts.band[0] >= opts.band[1]) throw new UsageError(`--band 要求 y0<y1，收到：${opts.band.join(",")}`);
  const [hx0, hy0, hx1, hy1] = opts.hole;
  if (hx0 >= hx1 || hy0 >= hy1) throw new UsageError(`--hole 要求 x0<x1 且 y0<y1，收到：${opts.hole.join(",")}`);
  if (opts.hairlineY >= opts.height || opts.hairlineY < 0) {
    throw new UsageError(`--hairline-y 超出画面高度：${opts.hairlineY}`);
  }
  return opts;
}

/* ----------------------------- 文件收集 ----------------------------- */

function collectInputs(rawInputs) {
  const files = [];
  for (const raw of rawInputs) {
    let stat;
    try {
      stat = fs.statSync(raw);
    } catch {
      throw new InputError(`--input 路径不存在：${raw}`);
    }
    if (stat.isDirectory()) {
      const names = fs.readdirSync(raw).filter((name) => /\.png$/i.test(name)).sort();
      if (!names.length) throw new InputError(`目录内没有 PNG：${raw}`);
      for (const name of names) files.push(path.join(raw, name));
    } else if (stat.isFile()) {
      files.push(raw);
    } else {
      throw new InputError(`--input 既不是文件也不是目录：${raw}`);
    }
  }
  return files;
}

/* ----------------------------- PNG 解析与解码 ----------------------------- */

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  return pb <= pc ? b : c;
}

const COLOR_TYPES = {
  0: "Gray",
  2: "RGB",
  3: "Palette",
  4: "Gray+Alpha",
  6: "RGBA"
};

function sniffFormat(buf) {
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "PNG";
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "JPEG";
  if (buf.length >= 6 && buf.toString("latin1", 0, 4) === "GIF8") return "GIF";
  if (buf.length >= 12 && buf.toString("latin1", 0, 4) === "RIFF" && buf.toString("latin1", 8, 12) === "WEBP") return "WebP";
  return "unknown";
}

function parsePng(buf) {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (buf.length < 8 || signature.some((b, i) => buf[i] !== b)) {
    throw new InputError("不是合法的 PNG 文件");
  }
  const meta = {
    format: "PNG",
    width: 0,
    height: 0,
    bitDepth: 0,
    colorType: -1,
    colorTypeName: null,
    interlace: 0,
    hasTRNS: false
  };
  const idat = [];
  let plte = null;
  let trns = null;
  let offset = 8;
  while (offset + 8 <= buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.toString("latin1", offset + 4, offset + 8);
    const dataStart = offset + 8;
    const data = buf.subarray(dataStart, dataStart + length);
    if (type === "IHDR") {
      meta.width = buf.readUInt32BE(dataStart);
      meta.height = buf.readUInt32BE(dataStart + 4);
      meta.bitDepth = buf[dataStart + 8];
      meta.colorType = buf[dataStart + 9];
      meta.colorTypeName = COLOR_TYPES[meta.colorType] || `Unknown(${meta.colorType})`;
      meta.interlace = buf[dataStart + 12];
    } else if (type === "PLTE") {
      plte = Buffer.from(data);
    } else if (type === "tRNS") {
      trns = Buffer.from(data);
      meta.hasTRNS = true;
    } else if (type === "IDAT") {
      idat.push(data);
    } else if (type === "IEND") {
      break;
    }
    offset = dataStart + length + 4;
  }
  if (!meta.width || !meta.height) throw new InputError("PNG 缺少有效 IHDR");

  if (meta.bitDepth !== 8) throw new InputError(`暂不支持 ${meta.bitDepth}-bit PNG（仅支持 8-bit）`);
  if (meta.interlace !== 0) throw new InputError("暂不支持隔行 PNG");
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[meta.colorType];
  if (!channels) throw new InputError(`暂不支持 PNG 颜色类型 ${meta.colorType}`);
  if (meta.colorType === 3 && !plte) throw new InputError("Palette PNG 缺少 PLTE");
  if (!idat.length) throw new InputError("PNG 缺少 IDAT");

  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = meta.width * channels;
  const expected = (stride + 1) * meta.height;
  if (raw.length < expected) throw new InputError(`PNG 数据不足：需要 ${expected} 字节，实际 ${raw.length}`);

  const pixels = new Uint8Array(stride * meta.height);
  for (let y = 0; y < meta.height; y++) {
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

  const count = meta.width * meta.height;
  const rgb = new Uint8Array(count * 3);
  if (meta.colorType === 2) {
    rgb.set(pixels);
  } else if (meta.colorType === 6) {
    for (let p = 0, i = 0, j = 0; p < count; p++, i += 4, j += 3) {
      rgb[j] = pixels[i];
      rgb[j + 1] = pixels[i + 1];
      rgb[j + 2] = pixels[i + 2];
    }
  } else if (meta.colorType === 4) {
    for (let p = 0, i = 0, j = 0; p < count; p++, i += 2, j += 3) {
      rgb[j] = pixels[i];
      rgb[j + 1] = pixels[i];
      rgb[j + 2] = pixels[i];
    }
  } else if (meta.colorType === 0) {
    for (let p = 0, j = 0; p < count; p++, j += 3) {
      rgb[j] = pixels[p];
      rgb[j + 1] = pixels[p];
      rgb[j + 2] = pixels[p];
    }
  } else if (meta.colorType === 3) {
    for (let p = 0, j = 0; p < count; p++, j += 3) {
      const idx = pixels[p] * 3;
      rgb[j] = plte[idx] ?? 0;
      rgb[j + 1] = plte[idx + 1] ?? 0;
      rgb[j + 2] = plte[idx + 2] ?? 0;
    }
  }
  return { meta, rgb };
}

function computeLuma(rgb, width, height) {
  const luma = new Float32Array(width * height);
  for (let p = 0, i = 0; p < luma.length; p++, i += 3) {
    luma[p] = 0.2126 * rgb[i] + 0.7152 * rgb[i + 1] + 0.0722 * rgb[i + 2];
  }
  return luma;
}

function loadImage(file) {
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
    throw new InputError(`文件不存在：${file}`);
  }
  const buf = fs.readFileSync(file);
  const format = sniffFormat(buf);
  if (format !== "PNG") {
    return {
      file,
      bytes: buf.length,
      format,
      meta: {
        format,
        width: null,
        height: null,
        bitDepth: null,
        colorType: null,
        colorTypeName: null,
        interlace: null,
        hasTRNS: null
      },
      rgb: null,
      luma: null,
      decodeError: `不是 PNG（检测为 ${format}），无法解析尺寸与像素`
    };
  }
  try {
    const { meta, rgb } = parsePng(buf);
    const luma = computeLuma(rgb, meta.width, meta.height);
    return { file, bytes: buf.length, format, meta, rgb, luma, decodeError: null };
  } catch (err) {
    return {
      file,
      bytes: buf.length,
      format,
      meta: { format: "PNG", width: null, height: null, bitDepth: null, colorType: null, colorTypeName: null, interlace: null, hasTRNS: null },
      rgb: null,
      luma: null,
      decodeError: err.message
    };
  }
}

/* ----------------------------- 通用统计工具 ----------------------------- */

const INK = 40; // 仅默认值说明用；实际阈值从 opts.inkLuma 取

function bboxOf(pixels) {
  if (!pixels.length) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (const p of pixels) {
    if (p.x < x0) x0 = p.x;
    if (p.x > x1) x1 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.y > y1) y1 = p.y;
  }
  return [x0, y0, x1, y1];
}

function scanInkRegion(luma, width, height, region, inkLuma) {
  const [x0, y0, x1, y1] = region;
  const hits = [];
  for (let y = Math.max(0, y0); y < Math.min(height, y1); y++) {
    const row = y * width;
    for (let x = Math.max(0, x0); x < Math.min(width, x1); x++) {
      if (luma[row + x] > inkLuma) hits.push({ x, y, l: round1(luma[row + x]) });
    }
  }
  return hits;
}

function sampleCoords(hits, maxSamples) {
  const list = hits.slice(0, maxSamples).map((p) => ({ x: p.x, y: p.y }));
  return { count: hits.length, samples: list, truncated: hits.length > maxSamples };
}

function round1(v) {
  return Math.round(v * 10) / 10;
}

function round2(v) {
  return Math.round(v * 100) / 100;
}

function round4(v) {
  return Math.round(v * 10000) / 10000;
}

/* ----------------------------- 检查 1：尺寸与格式 ----------------------------- */

function checkFormat(image, opts) {
  const failures = [];
  const meta = image.meta;
  if (image.decodeError) failures.push({ message: image.decodeError, coords: null });
  if (image.format !== "PNG") {
    failures.push({ message: `格式不是 PNG（检测为 ${image.format}）`, coords: null });
  } else if (meta.width != null) {
    if (meta.width !== opts.width || meta.height !== opts.height) {
      failures.push({
        message: `尺寸 ${meta.width}×${meta.height}，要求精确 ${opts.width}×${opts.height}`,
        coords: { bbox: [0, 0, meta.width - 1, meta.height - 1] }
      });
    }
    if (meta.colorType === 4 || meta.colorType === 6 || meta.hasTRNS) {
      failures.push({
        message: `含 alpha（colorType=${meta.colorType} ${meta.colorTypeName}${meta.hasTRNS ? "，含 tRNS" : ""}），要求无 alpha`,
        coords: null
      });
    }
    if (meta.colorType !== 2) {
      failures.push({
        message: `色彩模式 ${meta.colorTypeName}（colorType=${meta.colorType}），要求 8-bit RGB（colorType=2）`,
        coords: null
      });
    }
    if (meta.bitDepth !== 8) {
      failures.push({ message: `位深 ${meta.bitDepth}-bit，要求 8-bit`, coords: null });
    }
    if (meta.interlace !== 0) {
      failures.push({ message: `隔行编码 interlace=${meta.interlace}，要求非隔行`, coords: null });
    }
  }
  const status = failures.length ? "FAIL" : "PASS";
  return {
    id: "1",
    name: "尺寸与格式",
    status,
    failures,
    metrics: {
      format: image.format,
      bytes: image.bytes,
      width: meta.width,
      height: meta.height,
      bitDepth: meta.bitDepth,
      colorType: meta.colorType,
      colorTypeName: meta.colorTypeName,
      hasTRNS: meta.hasTRNS,
      interlace: meta.interlace
    }
  };
}

/* ----------------------------- 检查 2：内容 bbox ----------------------------- */

function checkBbox(image, opts) {
  const failures = [];
  const { luma, meta } = image;
  const width = meta.width;
  const height = meta.height;
  const [hx0, hy0, hx1, hy1] = opts.hole;
  const expected = opts.expectedBbox;

  const fullHits = scanInkRegion(luma, width, height, [0, 0, width, height], opts.inkLuma);
  const fullBbox = bboxOf(fullHits);
  const holeHits = scanInkRegion(luma, width, height, [hx0, hy0, hx1, hy1], opts.inkLuma);
  const holeBbox = bboxOf(holeHits);
  const bbox = opts.bboxScope === "full" ? fullBbox : holeBbox;
  const scopeLabel = opts.bboxScope === "full" ? "整图" : "洞区";

  let deltas = null;
  let withinHole = null;
  const edgeContact = { left: 0, right: 0, top: 0, bottom: 0 };

  for (const p of holeHits) {
    if (p.x === hx0) edgeContact.left++;
    if (p.x === hx1 - 1) edgeContact.right++;
    if (p.y === hy0) edgeContact.top++;
    if (p.y === hy1 - 1) edgeContact.bottom++;
  }

  if (!bbox) {
    failures.push({
      message: `${scopeLabel}内 L>${opts.inkLuma} 墨迹为空，无法得到 bbox`,
      coords: null
    });
  } else {
    deltas = [
      bbox[0] - expected[0],
      bbox[1] - expected[1],
      bbox[2] - expected[2],
      bbox[3] - expected[3]
    ];
    withinHole = bbox[0] >= hx0 && bbox[1] >= hy0 && bbox[2] <= hx1 - 1 && bbox[3] <= hy1 - 1;
    const overTol = deltas.some((d) => Math.abs(d) > opts.bboxTol);
    if (!withinHole) {
      failures.push({
        message: `bbox [${bbox.join(",")}] 超出洞边界 [${hx0},${hy0},${hx1},${hy1}]`,
        coords: { bbox }
      });
    }
    if (overTol) {
      failures.push({
        message: `bbox [${bbox.join(",")}] 与期望 [${expected.join(",")}] 偏差 [${deltas.join(",")}]，超出容差 ±${opts.bboxTol}px`,
        coords: { bbox, expected, deltas }
      });
    }
  }

  return {
    id: "2",
    name: "内容 bbox",
    status: failures.length ? "FAIL" : "PASS",
    failures,
    metrics: {
      scope: opts.bboxScope,
      inkLuma: opts.inkLuma,
      expectedBbox: expected,
      bbox,
      deltas,
      bboxTol: opts.bboxTol,
      hole: opts.hole,
      withinHole,
      overflow: {
        beyondExpected: deltas ? deltas.some((d) => Math.abs(d) > opts.bboxTol) : null,
        beyondHole: withinHole === false,
        touchesHoleEdge: {
          left: edgeContact.left > 0,
          right: edgeContact.right > 0,
          top: edgeContact.top > 0,
          bottom: edgeContact.bottom > 0
        }
      },
      holeEdgeContact: edgeContact,
      holeInkBbox: holeBbox,
      fullImageBbox: fullBbox,
      holeInkPx: holeHits.length,
      fullInkPx: fullHits.length
    }
  };
}

/* ----------------------------- 检查 3：语音形态 C 接点 ----------------------------- */

function checkVoice(image, opts) {
  const { luma, meta } = image;
  const width = meta.width;
  const height = meta.height;
  const failures = [];
  const [sx0, sx1] = opts.voiceSpan;
  const joint = opts.voiceJoint;
  const center = opts.voiceCenter;
  const tol = opts.voiceTol;

  const specCenter = (sx0 + sx1) / 2;
  const specConsistent = Math.abs(specCenter - center) <= 0.5;

  // 全图列墨迹计数
  const colCount = new Int32Array(width);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      if (luma[row + x] > opts.inkLuma) colCount[x]++;
    }
  }

  const centerInRange = center >= 0 && center < width;
  const centerColInk = centerInRange ? colCount[center] : 0;

  let actualSpan = null;
  if (centerInRange && centerColInk >= opts.voiceMinColInk) {
    let l = center;
    while (l - 1 >= 0 && colCount[l - 1] >= opts.voiceMinColInk) l--;
    let r = center;
    while (r + 1 < width && colCount[r + 1] >= opts.voiceMinColInk) r++;
    actualSpan = [l, r];
  }
  const actualCenter = actualSpan ? (actualSpan[0] + actualSpan[1]) / 2 : null;

  const geometry = {
    pass: false,
    specCenter,
    specConsistent,
    actualSpan,
    actualCenter,
    deltas: actualSpan ? [actualSpan[0] - sx0, actualSpan[1] - sx1, actualCenter - center] : null,
    tol
  };

  if (!specConsistent) {
    failures.push({
      message: `参数自洽性：中段端点 ${sx0}–${sx1} 的中点为 ${specCenter}，与 --voice-center ${center} 不一致`,
      coords: null
    });
  }
  if (!actualSpan) {
    failures.push({
      message: `中段中心列 x=${center} 的墨迹列像素数 ${centerColInk} < --voice-min-col-ink ${opts.voiceMinColInk}，未检测到语音 C 中段`,
      coords: { bbox: [center, 0, center, height - 1] }
    });
  } else {
    const geoOk = Math.abs(geometry.deltas[0]) <= tol && Math.abs(geometry.deltas[1]) <= tol && Math.abs(geometry.deltas[2]) <= tol;
    geometry.pass = geoOk;
    if (!geoOk) {
      failures.push({
        message: `中段实际 ${actualSpan[0]}–${actualSpan[1]}（中心 ${actualCenter}），期望 ${sx0}–${sx1}（中心 ${center}），偏差超出 ±${tol}px`,
        coords: { bbox: [actualSpan[0], 0, actualSpan[1], height - 1], expectedSpan: [sx0, sx1] }
      });
    }
  }

  // 接点带：中段两端各 joint 列（含端点）
  const leftRange = [sx0, sx0 + joint - 1];
  const rightRange = [sx1 - joint + 1, sx1];

  // 纵向范围：以期望中段列为准（避免实际 span 跑飞时取到全图）
  let yMin = Infinity;
  let yMax = -1;
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = Math.max(0, sx0); x <= Math.min(width - 1, sx1); x++) {
      if (luma[row + x] > opts.inkLuma) {
        if (y < yMin) yMin = y;
        if (y > yMax) yMax = y;
      }
    }
  }
  const hasVerticalExtent = yMax >= yMin;

  function checkJoint(range, label) {
    const missing = [];
    const perColumn = [];
    if (!hasVerticalExtent) {
      return { label, range, yExtent: null, missingCount: 0, columnsWithMissing: 0, missing: [], skipped: true };
    }
    for (let x = range[0]; x <= range[1]; x++) {
      let colMissing = 0;
      for (let y = yMin; y <= yMax; y++) {
        if (!(luma[y * width + x] > opts.inkLuma)) {
          colMissing++;
          missing.push({ x, y });
        }
      }
      perColumn.push({ x, missing: colMissing });
      if (colMissing > 0 && missing.length > opts.maxSamples && perColumn.length > 64) {
        // 继续统计总量，但避免极端情况无限膨胀
      }
    }
    return {
      label,
      range,
      yExtent: [yMin, yMax],
      missingCount: missing.length,
      columnsWithMissing: perColumn.filter((c) => c.missing > 0).length,
      perColumn: perColumn.slice(0, 64),
      missing: missing.slice(0, opts.maxSamples),
      missingTruncated: missing.length > opts.maxSamples
    };
  }

  const left = checkJoint(leftRange, "left");
  const right = checkJoint(rightRange, "right");

  if (!hasVerticalExtent) {
    failures.push({
      message: `期望中段 ${sx0}–${sx1} 内没有任何 L>${opts.inkLuma} 墨迹，无法检查接点连续`,
      coords: { bbox: [sx0, 0, sx1, height - 1] }
    });
  } else {
    for (const jointInfo of [left, right]) {
      if (jointInfo.missingCount > 0) {
        failures.push({
          message: `${jointInfo.label === "left" ? "左" : "右"}接点 [${jointInfo.range[0]}..${jointInfo.range[1]}] 在 y ${yMin}..${yMax} 有 ${jointInfo.missingCount} 处断墨（${jointInfo.columnsWithMissing} 列）`,
          coords: {
            bbox: [jointInfo.range[0], yMin, jointInfo.range[1], yMax],
            missingCount: jointInfo.missingCount,
            pixels: jointInfo.missing
          }
        });
      }
    }
  }

  const jointPass = hasVerticalExtent && left.missingCount === 0 && right.missingCount === 0;
  return {
    id: "3",
    name: "语音形态 C 接点",
    status: failures.length ? "FAIL" : "PASS",
    failures,
    metrics: {
      inkLuma: opts.inkLuma,
      voiceCenter: center,
      voiceSpan: [sx0, sx1],
      voiceJoint: joint,
      voiceTol: tol,
      centerColInk,
      geometry,
      joints: {
        left: { ...left, yExtent: hasVerticalExtent ? [yMin, yMax] : null },
        right: { ...right, yExtent: hasVerticalExtent ? [yMin, yMax] : null },
        pass: jointPass
      }
    }
  };
}

/* ----------------------------- 检查 4：对比度 ----------------------------- */

const SRGB_TO_LINEAR = new Float64Array(256);
for (let i = 0; i < 256; i++) {
  const v = i / 255;
  SRGB_TO_LINEAR[i] = v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function regionContrast(image, region, threshold) {
  const { rgb, meta } = image;
  const width = meta.width;
  const [x0, y0, x1, y1] = region;
  if (x1 >= width || y1 >= meta.height) {
    return {
      region,
      threshold,
      status: "FAIL",
      failure: {
        message: `区域 [${region.join(",")}] 超出图像 ${width}×${meta.height}`,
        coords: { bbox: region }
      }
    };
  }
  const values = [];
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = (y * width + x) * 3;
      const r = SRGB_TO_LINEAR[rgb[i]];
      const g = SRGB_TO_LINEAR[rgb[i + 1]];
      const b = SRGB_TO_LINEAR[rgb[i + 2]];
      values.push(0.2126 * r + 0.7152 * g + 0.0722 * b);
    }
  }
  values.sort((a, b) => a - b);
  const p50 = values[Math.floor(values.length * 0.5)];
  const p95 = values[Math.floor(values.length * 0.95)];
  const contrast = (p95 + 0.05) / (p50 + 0.05);
  const pass = contrast >= threshold;
  return {
    region,
    threshold,
    status: pass ? "PASS" : "FAIL",
    failure: pass
      ? null
      : {
          message: `对比度 ${round2(contrast)}:1 < 阈值 ${threshold}:1（区域 [${region.join(",")}]）`,
          coords: { bbox: region }
        },
    metrics: {
      region,
      pixels: values.length,
      p50: round4(p50),
      p95: round4(p95),
      contrast: round2(contrast),
      threshold,
      pass
    }
  };
}

function checkContrast(image, opts) {
  const failures = [];
  const items = [
    { key: "primary", label: "主文字", region: opts.primaryRegion, threshold: opts.primaryThreshold },
    { key: "secondary", label: "次级文字", region: opts.secondaryRegion, threshold: opts.secondaryThreshold }
  ];
  const results = {};
  const statuses = [];
  for (const item of items) {
    if (!item.region) {
      results[item.key] = {
        label: item.label,
        status: "SKIP",
        reason: `未提供 --${item.key}-region`,
        threshold: item.threshold,
        metrics: null
      };
      statuses.push("SKIP");
      continue;
    }
    const res = regionContrast(image, item.region, item.threshold);
    if (res.failure) {
      failures.push({ ...res.failure, key: item.key });
    }
    results[item.key] = {
      label: item.label,
      status: res.status,
      threshold: res.threshold,
      metrics: res.metrics || { region: item.region }
    };
    statuses.push(res.status);
  }
  const status = statuses.includes("FAIL") ? "FAIL" : statuses.includes("SKIP") ? "SKIP" : "PASS";
  return {
    id: "4",
    name: "对比度",
    status,
    failures,
    metrics: {
      method: "WCAG 相对亮度 p95(文字) / p50(底)",
      primary: results.primary,
      secondary: results.secondary
    }
  };
}

/* ----------------------------- 检查 5：禁区 ----------------------------- */

function checkForbidden(image, baseImage, opts) {
  const { luma, meta, rgb } = image;
  const width = meta.width;
  const height = meta.height;
  const [hx0, hy0, hx1, hy1] = opts.hole;
  const [band0, band1] = opts.band;
  const failures = [];
  const subStatuses = [];

  // 5a 洞区非预期内容：洞区墨迹减去期望 bbox（外扩 bboxTol）
  const [ex0, ey0, ex1, ey1] = opts.expectedBbox;
  const allow = [ex0 - opts.bboxTol, ey0 - opts.bboxTol, ex1 + opts.bboxTol, ey1 + opts.bboxTol];
  const holeHits = scanInkRegion(luma, width, height, [hx0, hy0, hx1, hy1], opts.inkLuma);
  const unexpected = holeHits.filter((p) => p.x < allow[0] || p.x > allow[2] || p.y < allow[1] || p.y > allow[3]);
  const unexpectedBbox = bboxOf(unexpected);
  const holeSub = {
    name: "洞区非预期内容",
    status: unexpected.length ? "FAIL" : "PASS",
    metrics: {
      hole: opts.hole,
      allowedBbox: allow,
      inkPxInHole: holeHits.length,
      unexpectedPx: unexpected.length,
      unexpectedBbox,
      unexpectedSamples: unexpected.slice(0, opts.maxSamples),
      unexpectedTruncated: unexpected.length > opts.maxSamples
    }
  };
  if (unexpected.length) {
    failures.push({
      message: `洞区 [${hx0},${hy0},${hx1},${hy1}) 内期望内容 [${opts.expectedBbox.join(",")}]±${opts.bboxTol} 之外有 ${unexpected.length} 个 L>${opts.inkLuma} 像素`,
      coords: {
        bbox: unexpectedBbox,
        count: unexpected.length,
        pixels: unexpected.slice(0, opts.maxSamples)
      }
    });
  }
  subStatuses.push(holeSub.status);

  // 5b 内容带外干净（只查洞外 x≥hole.x1，洞内 SR 内容可跨系统带）
  const bandHits = [];
  for (let y = 0; y < height; y++) {
    if (y >= band0 && y < band1) continue;
    const row = y * width;
    for (let x = hx1; x < width; x++) {
      if (luma[row + x] > opts.inkLuma) bandHits.push({ x, y, l: round1(luma[row + x]) });
    }
  }
  const bandBbox = bboxOf(bandHits);
  const bandSub = {
    name: "内容带外干净",
    status: bandHits.length ? "FAIL" : "PASS",
    metrics: {
      band: [band0, band1],
      domain: `x∈[${hx1},${width})，y<${band0} 或 y≥${band1}`,
      inkPx: bandHits.length,
      bbox: bandBbox,
      samples: bandHits.slice(0, opts.maxSamples),
      truncated: bandHits.length > opts.maxSamples
    }
  };
  if (bandHits.length) {
    failures.push({
      message: `内容带外（x≥${hx1}，y<${band0} 或 y≥${band1}）有 ${bandHits.length} 个 L>${opts.inkLuma} 像素`,
      coords: { bbox: bandBbox, count: bandHits.length, pixels: bandHits.slice(0, opts.maxSamples) }
    });
  }
  subStatuses.push(bandSub.status);

  // 5c/5d 底图相关
  const hasBase = Boolean(baseImage);
  let hairlineSub;
  let rightSub;
  if (!hasBase) {
    const lEnd = luma[opts.hairlineY * width + Math.min(width - 1, opts.hairlineEnd)];
    const lNext = luma[opts.hairlineY * width + Math.min(width - 1, opts.hairlineEnd + 1)];
    const rightInk = scanInkRegion(luma, width, height, [opts.rightBoundary, 0, width, height], opts.inkLuma);
    hairlineSub = {
      name: "发丝线到 x=3943",
      status: "SKIP",
      reason: "未提供 --base，无法区分发丝线与底图",
      metrics: {
        hairlineY: opts.hairlineY,
        hairlineEnd: opts.hairlineEnd,
        lumaAtEnd: round1(lEnd),
        lumaAtNext: round1(lNext)
      }
    };
    rightSub = {
      name: "x≥3944 等于底图",
      status: "SKIP",
      reason: "未提供 --base，无法做逐像素相等比较",
      metrics: {
        rightBoundary: opts.rightBoundary,
        inkPxRight: rightInk.length,
        inkBboxRight: bboxOf(rightInk)
      }
    };
    subStatuses.push("SKIP", "SKIP");
  } else {
    const bMeta = baseImage.meta;
    if (bMeta.width !== width || bMeta.height !== height) {
      throw new InputError(`底图尺寸 ${bMeta.width}×${bMeta.height} 与待检图 ${width}×${height} 不一致`);
    }
    const bRgb = baseImage.rgb;
    // 5c 发丝线右端
    let rightmostDiff = -1;
    const row = opts.hairlineY * width;
    for (let x = width - 1; x >= 0; x--) {
      const i = (row + x) * 3;
      let diff = 0;
      for (let c = 0; c < 3; c++) diff = Math.max(diff, Math.abs(rgb[i + c] - bRgb[i + c]));
      if (diff >= opts.hairlineDiff) {
        rightmostDiff = x;
        break;
      }
    }
    const diffAtEnd = maxChannelDiff(rgb, bRgb, opts.hairlineY * width + opts.hairlineEnd);
    const diffAtNext = maxChannelDiff(rgb, bRgb, opts.hairlineY * width + opts.hairlineEnd + 1);
    const hairPass = rightmostDiff === opts.hairlineEnd && diffAtEnd >= opts.hairlineDiff && diffAtNext < opts.hairlineDiff;
    hairlineSub = {
      name: "发丝线到 x=3943",
      status: hairPass ? "PASS" : "FAIL",
      metrics: {
        hairlineY: opts.hairlineY,
        hairlineEnd: opts.hairlineEnd,
        hairlineDiffThreshold: opts.hairlineDiff,
        rightmostDiffCol: rightmostDiff,
        diffAtEnd,
        diffAtNext
      }
    };
    if (!hairPass) {
      failures.push({
        message: `发丝线右端异常：y=${opts.hairlineY} 最右差异列 ${rightmostDiff}（期望 ${opts.hairlineEnd}），端点差异 ${diffAtEnd}、右邻差异 ${diffAtNext}（阈值 ${opts.hairlineDiff}）`,
        coords: { x: rightmostDiff, y: opts.hairlineY, expectedX: opts.hairlineEnd }
      });
    }
    subStatuses.push(hairlineSub.status);

    // 5d x≥3944 等于底图
    const diffHits = [];
    let maxDiff = 0;
    for (let y = 0; y < height; y++) {
      for (let x = opts.rightBoundary; x < width; x++) {
        const i = (y * width + x) * 3;
        let diff = 0;
        for (let c = 0; c < 3; c++) diff = Math.max(diff, Math.abs(rgb[i + c] - bRgb[i + c]));
        if (diff > maxDiff) maxDiff = diff;
        if (diff > opts.baseTol) {
          diffHits.push({ x, y, diff });
        }
      }
    }
    const rightBbox = bboxOf(diffHits);
    const rightPass = diffHits.length === 0;
    rightSub = {
      name: "x≥3944 等于底图",
      status: rightPass ? "PASS" : "FAIL",
      metrics: {
        rightBoundary: opts.rightBoundary,
        baseTol: opts.baseTol,
        diffPx: diffHits.length,
        maxChannelDiff: maxDiff,
        diffBbox: rightBbox,
        samples: diffHits.slice(0, opts.maxSamples),
        truncated: diffHits.length > opts.maxSamples
      }
    };
    if (!rightPass) {
      failures.push({
        message: `x≥${opts.rightBoundary} 有 ${diffHits.length} 个像素不等于底图（最大通道差 ${maxDiff} > 容差 ${opts.baseTol}）`,
        coords: { bbox: rightBbox, count: diffHits.length, pixels: diffHits.slice(0, opts.maxSamples) }
      });
    }
    subStatuses.push(rightSub.status);
  }

  const status = subStatuses.includes("FAIL") ? "FAIL" : subStatuses.includes("SKIP") ? "SKIP" : "PASS";
  return {
    id: "5",
    name: "禁区",
    status,
    failures,
    metrics: {
      holeUnexpected: holeSub,
      bandOutside: bandSub,
      hairline: hairlineSub,
      rightEqualsBase: rightSub
    }
  };
}

function maxChannelDiff(rgbA, rgbB, p) {
  const i = p * 3;
  return Math.max(
    Math.abs(rgbA[i] - rgbB[i]),
    Math.abs(rgbA[i + 1] - rgbB[i + 1]),
    Math.abs(rgbA[i + 2] - rgbB[i + 2])
  );
}

/* ----------------------------- 汇总与报告 ----------------------------- */

function evaluateImage(image, baseImage, opts) {
  const checks = {};
  if (!image.luma) {
    checks.format = checkFormat(image, opts);
    const skip = (id, name) => ({
      id,
      name,
      status: "SKIP",
      failures: [],
      metrics: { reason: image.decodeError || "无法解码像素" }
    });
    checks.bbox = skip("2", "内容 bbox");
    checks.voice = skip("3", "语音形态 C 接点");
    checks.contrast = skip("4", "对比度");
    checks.forbidden = skip("5", "禁区");
  } else {
    checks.format = checkFormat(image, opts);
    checks.bbox = checkBbox(image, opts);
    checks.voice = checkVoice(image, opts);
    checks.contrast = checkContrast(image, opts);
    checks.forbidden = checkForbidden(image, baseImage, opts);
  }
  const order = ["format", "bbox", "voice", "contrast", "forbidden"];
  const statuses = order.map((key) => checks[key].status);
  const overall = statuses.includes("FAIL") ? "FAIL" : statuses.includes("SKIP") ? "INCOMPLETE" : "PASS";
  return {
    file: image.file,
    bytes: image.bytes,
    format: image.format,
    meta: image.meta,
    overall,
    checks,
    failures: order.flatMap((key) =>
      checks[key].failures.map((failure) => ({
        check: `${checks[key].id} ${checks[key].name}`,
        message: failure.message,
        coords: failure.coords
      }))
    )
  };
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function statusBadge(status) {
  return `<span class="badge ${status.toLowerCase()}">${escapeHtml(status)}</span>`;
}

function formatCoords(coords) {
  if (coords == null) return "—";
  if (Array.isArray(coords)) return `[${coords.join(", ")}]`;
  if (typeof coords === "object") {
    const parts = [];
    if (coords.bbox) parts.push(`bbox=[${coords.bbox.join(",")}]`);
    if (coords.expected) parts.push(`expected=[${coords.expected.join(",")}]`);
    if (coords.deltas) parts.push(`deltas=[${coords.deltas.join(",")}]`);
    if (coords.count != null) parts.push(`count=${coords.count}`);
    if (coords.expectedSpan) parts.push(`expectedSpan=[${coords.expectedSpan.join(",")}]`);
    if (coords.pixels) {
      const listed = coords.pixels.slice(0, 12).map((p) =>
        typeof p.x === "number" ? `(${p.x},${p.y})` : JSON.stringify(p)
      );
      parts.push(`pixels=[${listed.join(" ")}${coords.pixels.length > 12 ? " …" : ""}]`);
    }
    if (coords.x != null) parts.push(`x=${coords.x}`);
    if (coords.y != null) parts.push(`y=${coords.y}`);
    if (coords.expectedX != null) parts.push(`expectedX=${coords.expectedX}`);
    return parts.join("；");
  }
  return String(coords);
}

function renderMetricsHtml(metrics, depth = 0) {
  if (metrics == null) return "";
  if (typeof metrics !== "object" || Array.isArray(metrics)) {
    return `<code>${escapeHtml(JSON.stringify(metrics))}</code>`;
  }
  // 简洁的键值 + 嵌套
  const rows = [];
  for (const [key, value] of Object.entries(metrics)) {
    if (value == null) continue;
    if (typeof value === "object" && !Array.isArray(value)) {
      const summary = renderMetricsHtml(value, depth + 1);
      rows.push(`<tr><th>${escapeHtml(key)}</th><td>${summary}</td></tr>`);
    } else if (Array.isArray(value) && value.some((v) => v && typeof v === "object")) {
      const summary = `<code>${escapeHtml(JSON.stringify(value).slice(0, 800))}</code>`;
      rows.push(`<tr><th>${escapeHtml(key)}</th><td>${summary}</td></tr>`);
    } else {
      const text = typeof value === "string"
        ? value
        : JSON.stringify(value);
      rows.push(`<tr><th>${escapeHtml(key)}</th><td><code>${escapeHtml(text)}</code></td></tr>`);
    }
  }
  if (!rows.length) return "—";
  return `<table class="kv">${rows.join("")}</table>`;
}

function renderHtml(report) {
  const order = ["format", "bbox", "voice", "contrast", "forbidden"];
  const summaryRows = report.images.map((img, idx) => {
    const cells = order.map((key) => {
      const check = img.checks[key];
      return `<td>${statusBadge(check.status)}<div class="sub">${escapeHtml(check.id)} ${escapeHtml(check.name)}</div></td>`;
    }).join("");
    return `<tr>
      <td class="file"><a href="#img-${idx}">${escapeHtml(path.basename(img.file))}</a><div class="sub">${escapeHtml(img.file)}</div></td>
      ${cells}
      <td>${statusBadge(img.overall)}</td>
    </tr>`;
  }).join("\n");

  const detailSections = report.images.map((img, idx) => {
    const checkBlocks = order.map((key) => {
      const check = img.checks[key];
      const failures = check.failures.length
        ? `<div class="failures"><strong>失败项：</strong><ul>${check.failures.map((f) =>
            `<li>${escapeHtml(f.message)}<div class="coords">坐标：${escapeHtml(formatCoords(f.coords))}</div></li>`
          ).join("")}</ul></div>`
        : "";
      const reason = check.reason
        ? `<p class="skip-reason">${escapeHtml(check.reason)}</p>`
        : "";
      return `<div class="check ${check.status.toLowerCase()}">
        <h4>${escapeHtml(check.id)} ${escapeHtml(check.name)} ${statusBadge(check.status)}</h4>
        ${reason}
        ${failures}
        <details${key === "contrast" || check.status === "FAIL" ? " open" : ""}>
          <summary>明细指标</summary>
          ${renderMetricsHtml(check.metrics)}
        </details>
      </div>`;
    }).join("\n");

    return `<section class="image" id="img-${idx}">
      <h3>${escapeHtml(path.basename(img.file))} ${statusBadge(img.overall)}</h3>
      <p class="meta">${escapeHtml(img.file)} · ${img.bytes} B · ${img.meta.width ?? "?"}×${img.meta.height ?? "?"} · ${escapeHtml(img.meta.colorTypeName ?? img.format)}</p>
      ${checkBlocks}
    </section>`;
  }).join("\n");

  const paramRows = Object.entries(report.params).map(([k, v]) =>
    `<tr><th>${escapeHtml(k)}</th><td><code>${escapeHtml(JSON.stringify(v))}</code></td></tr>`
  ).join("");
  const baseRow = `<tr><th>base</th><td><code>${escapeHtml(report.base ?? "（未提供，底图相关项 SKIP）")}</code></td></tr>`;

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>v0.4.0 验收报告 · ${escapeHtml(report.generatedAt)}</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 24px; font: 13px/1.5 -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; color: #1f2328; background: #f6f8fa; }
  h1 { margin: 0 0 4px; font-size: 22px; }
  h2 { margin: 28px 0 10px; font-size: 17px; border-bottom: 1px solid #d0d7de; padding-bottom: 6px; }
  h3 { margin: 0 0 4px; font-size: 15px; word-break: break-all; }
  h4 { margin: 0 0 6px; font-size: 13px; }
  .sub { color: #57606a; font-size: 11px; }
  .meta { color: #57606a; margin: 0 0 10px; word-break: break-all; }
  .wrap { max-width: 1500px; margin: 0 auto; }
  .card { background: #fff; border: 1px solid #d0d7de; border-radius: 8px; padding: 16px 18px; margin: 14px 0; }
  table { border-collapse: collapse; width: 100%; }
  th, td { border: 1px solid #d0d7de; padding: 6px 8px; text-align: left; vertical-align: top; }
  thead th { background: #f0f3f6; font-weight: 600; }
  td.file { max-width: 260px; word-break: break-all; }
  .badge { display: inline-block; padding: 1px 7px; border-radius: 999px; font-size: 11px; font-weight: 700; letter-spacing: .02em; }
  .badge.pass { background: #dafbe1; color: #1a7f37; }
  .badge.fail { background: #ffebe9; color: #cf222e; }
  .badge.skip { background: #fff8c5; color: #9a6700; }
  .badge.incomplete { background: #fff8c5; color: #9a6700; }
  .image { background: #fff; border: 1px solid #d0d7de; border-radius: 8px; padding: 14px 16px; margin: 14px 0; }
  .check { border-top: 1px dashed #d0d7de; padding: 10px 0; }
  .check.fail h4 { color: #cf222e; }
  .failures { background: #ffebe9; border: 1px solid #ffc1bc; border-radius: 6px; padding: 8px 10px; margin: 6px 0 8px; }
  .failures ul { margin: 4px 0 0 18px; padding: 0; }
  .failures li { margin: 4px 0; }
  .coords { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 11.5px; color: #82071e; word-break: break-all; }
  .skip-reason { color: #9a6700; margin: 4px 0 8px; }
  details summary { cursor: pointer; color: #57606a; font-size: 12px; }
  table.kv { margin: 6px 0 0; font-size: 11.5px; }
  table.kv th { width: 220px; background: #f6f8fa; font-weight: 600; }
  table.kv table.kv th { width: 150px; }
  code { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 11.5px; word-break: break-all; }
  .note { color: #57606a; font-size: 12px; }
  @media print { body { background: #fff; padding: 0; } .card, .image { break-inside: avoid; } details { display: block; } }
</style>
</head>
<body>
<div class="wrap">
  <h1>本地模型 v0.4.0 十张图 · 验收报告</h1>
  <p class="note">工具 accept-v040 ${escapeHtml(report.version)} · 生成时间 ${escapeHtml(report.generatedAt)} · 入库 <code>report.json</code>（完整明细与坐标）</p>

  <div class="card">
    <h2 style="margin-top:0">总览</h2>
    <table>
      <thead><tr>
        <th>图</th><th>1 尺寸与格式</th><th>2 内容 bbox</th><th>3 语音 C 接点</th><th>4 对比度</th><th>5 禁区</th><th>总判定</th>
      </tr></thead>
      <tbody>
        ${summaryRows || "<tr><td colspan=\"7\">没有输入图</td></tr>"}
      </tbody>
    </table>
    <p class="note">PASS = 通过；FAIL = 不通过；SKIP = 条件不足未验（例如未给 --base 或 --primary-region）；INCOMPLETE = 无 FAIL 但有 SKIP。退出码 0 仅当全部图总判定 PASS。</p>
  </div>

  <div class="card">
    <h2 style="margin-top:0">参数</h2>
    <table class="kv">${paramRows}${baseRow}</table>
  </div>

  <h2>逐图明细与失败项坐标</h2>
  ${detailSections || "<p>没有输入图</p>"}
</div>
</body>
</html>`;
}

function writeReports(report, outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const jsonPath = path.join(outDir, "report.json");
  const htmlPath = path.join(outDir, "report.html");
  fs.writeFileSync(jsonPath, `${JSON.stringify(report, null, 2)}\n`);
  fs.writeFileSync(htmlPath, renderHtml(report));
  return { jsonPath, htmlPath };
}

function printSummary(report, outputPaths) {
  const order = ["format", "bbox", "voice", "contrast", "forbidden"];
  const header = ["文件", "1格式", "2bbox", "3语音C", "4对比", "5禁区", "总判定"];
  const rows = report.images.map((img) => [
    path.basename(img.file),
    ...order.map((key) => img.checks[key].status),
    img.overall
  ]);
  const widths = header.map((h, i) => Math.max(h.length * 2, ...rows.map((r) => String(r[i]).length)));
  const pad = (v, i) => {
    const s = String(v);
    // 粗略对齐：中文按 2 列
    const w = [...s].reduce((n, ch) => n + (ch.charCodeAt(0) > 255 ? 2 : 1), 0);
    return s + " ".repeat(Math.max(1, widths[i] - w + 1));
  };
  console.log(header.map(pad).join(""));
  for (const row of rows) console.log(row.map(pad).join(""));
  const failed = report.images.filter((img) => img.overall !== "PASS");
  for (const img of failed) {
    console.log(`\n[${img.overall}] ${img.file}`);
    for (const f of img.failures) {
      console.log(`  - ${f.check}: ${f.message}`);
      console.log(`    坐标: ${formatCoords(f.coords)}`);
    }
  }
  console.log(`\nJSON: ${outputPaths.jsonPath}`);
  console.log(`HTML: ${outputPaths.htmlPath}`);
}

/* ----------------------------- 主流程 ----------------------------- */

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    if (err instanceof UsageError) {
      console.error(`参数错误：${err.message}\n`);
      console.error(USAGE);
      process.exit(2);
    }
    throw err;
  }
  if (opts.help) {
    console.log(USAGE);
    return;
  }

  let files;
  let baseImage = null;
  try {
    files = collectInputs(opts.inputs);
    if (opts.base) {
      baseImage = loadImage(opts.base);
      if (!baseImage.rgb) throw new InputError(`--base 无法解码：${baseImage.decodeError || opts.base}`);
    }
  } catch (err) {
    if (err instanceof InputError) {
      console.error(`输入错误：${err.message}`);
      process.exit(2);
    }
    throw err;
  }

  const images = [];
  for (const file of files) {
    const image = loadImage(file);
    let result;
    try {
      result = evaluateImage(image, baseImage, opts);
    } catch (err) {
      if (err instanceof InputError) {
        result = {
          file,
          bytes: image.bytes,
          format: image.format,
          meta: image.meta,
          overall: "FAIL",
          checks: {
            format: { id: "1", name: "尺寸与格式", status: "FAIL", failures: [{ check: "1", message: err.message, coords: null }], metrics: {} },
            bbox: { id: "2", name: "内容 bbox", status: "SKIP", failures: [], metrics: {} },
            voice: { id: "3", name: "语音形态 C 接点", status: "SKIP", failures: [], metrics: {} },
            contrast: { id: "4", name: "对比度", status: "SKIP", failures: [], metrics: {} },
            forbidden: { id: "5", name: "禁区", status: "SKIP", failures: [], metrics: {} }
          },
          failures: [{ check: "1 尺寸与格式", message: err.message, coords: null }]
        };
      } else {
        throw err;
      }
    }
    images.push(result);
  }

  const params = {
    width: opts.width,
    height: opts.height,
    inkLuma: opts.inkLuma,
    expectedBbox: opts.expectedBbox,
    bboxScope: opts.bboxScope,
    bboxTol: opts.bboxTol,
    hole: opts.hole,
    band: opts.band,
    voiceCenter: opts.voiceCenter,
    voiceSpan: opts.voiceSpan,
    voiceJoint: opts.voiceJoint,
    voiceTol: opts.voiceTol,
    voiceMinColInk: opts.voiceMinColInk,
    primaryRegion: opts.primaryRegion,
    secondaryRegion: opts.secondaryRegion,
    primaryThreshold: opts.primaryThreshold,
    secondaryThreshold: opts.secondaryThreshold,
    hairlineY: opts.hairlineY,
    hairlineEnd: opts.hairlineEnd,
    rightBoundary: opts.rightBoundary,
    hairlineDiff: opts.hairlineDiff,
    baseTol: opts.baseTol,
    maxSamples: opts.maxSamples
  };

  const report = {
    tool: "accept-v040",
    version: VERSION,
    generatedAt: new Date().toISOString(),
    base: opts.base,
    params,
    summary: {
      images: images.length,
      pass: images.filter((img) => img.overall === "PASS").length,
      fail: images.filter((img) => img.overall === "FAIL").length,
      incomplete: images.filter((img) => img.overall === "INCOMPLETE").length
    },
    images
  };

  const outputPaths = writeReports(report, opts.out);
  printSummary(report, outputPaths);
  process.exit(images.every((img) => img.overall === "PASS") ? 0 : 1);
}

main();
