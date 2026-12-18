#!/usr/bin/env node
/**
 * 本地模型 v0.4.0 十张图验收工具（零 npm 依赖，Node 22）
 *
 * 裁决后口径（2026-12-18）：
 *   A 洞区 bbox   窗口 x∈[0,899], y∈[0,283]；墨迹阈值 夜 L8>40 / 日 L8<200；
 *               基准为同主题底图同阈值同窗口实测 bbox；|bbox-base_bbox|<=2（每边）；
 *               间隔带 x∈[806,918] 墨迹须为 0；不再判整洞 bbox。
 *   B 对比度     主 >= 7.0、次 >= 4.5（日夜同一套）；6.73/8.89 仅登记为设计名义值；
 *               回归判据 CR_out >= CR_base - 0.2；实心点 <3 取实心最低值并标 declared，
 *               不得用补足点判 FAIL；实心最低 <TH 且底图同点 <TH 且降幅 <=0.2 → 存量缺陷，
 *               登记不计 FAIL，附最小改法。
 *   C 极性       polarity = night ? +1 : -1；元素 Δ = polarity*(L - L_bg_local) >= 16；
 *               洞区 Δ >= 30，落成固定阈值 40/200；洞区背景取 x∈[806,918] 中位。
 *
 * 其他检查：
 *   1 尺寸与格式   精确 4032×284 / PNG 8-bit RGB / 无 alpha
 *   3 语音形态 C   --voice-ref（同主题质感 T）下按横向波形+外侧 29px 渐变校验；
 *               未给 --voice-ref 时保留旧竖向墨迹列模式。
 *   5 禁区         内容带外干净、发丝线到 x=3943、x≥3944 等于底图（极性感知）。
 *
 * 输出：<out>/report.html（一页 PASS/FAIL 表 + 失败项坐标 + 存量缺陷清单）、<out>/report.json（明细）。
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const VERSION = "0.2.0";

const DEFAULTS = {
  width: 4032,
  height: 284,
  theme: "night",
  holeWindow: [0, 0, 899, 283],
  gapX: [806, 918],
  holeInkThreshold: { night: 40, day: 200 },
  holeDelta: 30,
  inkDelta: 16,
  band: [48, 236],
  bboxTol: 2,
  voiceCenter: 2493,
  voiceSpan: [2408, 2578],
  voiceJoint: 29,
  voiceTol: 2,
  voiceChangedSpan: [2380, 2606],
  voiceYBand: { night: [167, 183], day: [167, 177] },
  voiceMinColInk: 2,
  primaryThreshold: 7.0,
  secondaryThreshold: 4.5,
  designNominal: { primary: 6.73, secondary: 8.89 },
  regressionTol: 0.2,
  solidMin: 3,
  elements: path.join(SCRIPT_DIR, "v040-elements.json"),
  hairlineY: 172,
  hairlineEnd: 3943,
  rightBoundary: 3944,
  baseTol: 0,
  hairlineDiff: 1,
  maxSamples: 50,
  out: path.join("out", "qa-v040")
};

const USAGE = `accept-v040 ${VERSION} — 本地模型 v0.4.0 十张图验收工具（2026-12-18 裁决口径）

用法：
  node tools/qa/accept-v040.mjs --theme night|day --input <PNG|目录> [--input ...] [选项]

必填：
  --theme night|day           主题：决定极性（夜 +1 / 日 -1）、洞区墨迹阈值（夜 L8>40 / 日 L8<200）、语音 y 带
  --input <file|dir>          待检 PNG 或目录（目录取顶层 *.png，按文件名排序）；可重复

输入与输出：
  --base <PNG>                同主题底图（放开）。用于 A 洞区 bbox 基准、B 对比度回归基线、x≥3944 逐像素比对
  --voice-ref <PNG>           同主题语音参照底图（质感 T）。提供后 check3 以与参照的差异校验横向波形与外侧 29px 渐变；
                              输入与参照逐像素一致时视为无语音层（PASS / applicable=false）
  --elements <json>           对比度元素测点配置，默认 tools/qa/v040-elements.json
  --out <dir>                 输出目录，默认 ${DEFAULTS.out}（写出 report.html / report.json）

判定参数（默认值即裁决口径）：
  --hole-window x0,y0,x1,y1   A 洞区统计窗口（含端点），默认 ${DEFAULTS.holeWindow.join(",")}
  --gap-x x0,x1               A 间隔带 x 范围（含端点，全高），墨迹须为 0，默认 ${DEFAULTS.gapX.join(",")}
  --hole-ink-threshold <n>    覆盖洞区固定墨迹阈值（默认 夜 40 / 日 200）
  --hole-delta <n>            洞区 Δ 名义阈值（登记用），默认 ${DEFAULTS.holeDelta}
  --bbox-tol <n>              |bbox - base_bbox| 每边容差，默认 ${DEFAULTS.bboxTol}
  --ink-delta <n>             元素 Δ = polarity*(L - L_bg_local) >= n，默认 ${DEFAULTS.inkDelta}
  --primary-threshold <n>     主文字对比度下限，默认 ${DEFAULTS.primaryThreshold}
  --secondary-threshold <n>   次级/附加文字对比度下限，默认 ${DEFAULTS.secondaryThreshold}
  --regression-tol <n>        CR_out >= CR_base - n，默认 ${DEFAULTS.regressionTol}
  --solid-min <n>             实心点最少个数，默认 ${DEFAULTS.solidMin}；不足标 declared 且不用补足点判 FAIL
  --band y0,y1                内容带 y∈[y0,y1)（半开），默认 ${DEFAULTS.band.join(",")}
  --voice-center <n>          语音 C 中段中心，默认 ${DEFAULTS.voiceCenter}
  --voice-span x0,x1          语音 C 中段端点（含端点），默认 ${DEFAULTS.voiceSpan.join(",")}
  --voice-joint <n>           左右接点宽度（各 n 列），默认 ${DEFAULTS.voiceJoint}
  --voice-changed-span x0,x1  横向波形实际改动列期望范围（含端点），默认 ${DEFAULTS.voiceChangedSpan.join(",")}
  --voice-tol <n>             中心 / 端点允许偏差，默认 ${DEFAULTS.voiceTol}
  --voice-min-col-ink <n>     旧模式：判定为语音列的列内最少墨迹像素，默认 ${DEFAULTS.voiceMinColInk}
  --hairline-y <n>            发丝线所在行，默认 ${DEFAULTS.hairlineY}
  --hairline-end <n>          发丝线应到达的最后一列，默认 ${DEFAULTS.hairlineEnd}
  --right-boundary <n>        右边界：x≥该列必须等于底图，默认 ${DEFAULTS.rightBoundary}
  --hairline-diff <n>         与底图差异达到该值（最大通道差）视为发丝线像素，默认 ${DEFAULTS.hairlineDiff}
  --base-tol <n>              与底图逐通道允许差，默认 ${DEFAULTS.baseTol}（0=逐字节相等）
  --samples <n>               失败坐标最多列出多少个像素，默认 ${DEFAULTS.maxSamples}
  -h, --help                  显示本帮助

退出码：
  0  所有图总判定 PASS（存量缺陷登记不计 FAIL）
  1  存在 FAIL 或 SKIP（未完成验收）
  2  参数 / 输入错误

示例：
  node tools/qa/accept-v040.mjs --theme day --input out/day --base out/日_放开_4032x284.png \\
    --voice-ref out/日_质感_4032x284.png --out out/qa-day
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

function parseArgs(argv) {
  const opts = {
    inputs: [],
    base: null,
    theme: DEFAULTS.theme,
    out: DEFAULTS.out,
    elements: DEFAULTS.elements,
    voiceRef: null,
    width: DEFAULTS.width,
    height: DEFAULTS.height,
    holeWindow: [...DEFAULTS.holeWindow],
    gapX: [...DEFAULTS.gapX],
    holeInkThreshold: null,
    holeDelta: DEFAULTS.holeDelta,
    inkDelta: DEFAULTS.inkDelta,
    band: [...DEFAULTS.band],
    bboxTol: DEFAULTS.bboxTol,
    voiceCenter: DEFAULTS.voiceCenter,
    voiceSpan: [...DEFAULTS.voiceSpan],
    voiceJoint: DEFAULTS.voiceJoint,
    voiceTol: DEFAULTS.voiceTol,
    voiceChangedSpan: [...DEFAULTS.voiceChangedSpan],
    voiceMinColInk: DEFAULTS.voiceMinColInk,
    primaryThreshold: DEFAULTS.primaryThreshold,
    secondaryThreshold: DEFAULTS.secondaryThreshold,
    designNominal: { ...DEFAULTS.designNominal },
    regressionTol: DEFAULTS.regressionTol,
    solidMin: DEFAULTS.solidMin,
    hairlineY: DEFAULTS.hairlineY,
    hairlineEnd: DEFAULTS.hairlineEnd,
    rightBoundary: DEFAULTS.rightBoundary,
    hairlineDiff: DEFAULTS.hairlineDiff,
    baseTol: DEFAULTS.baseTol,
    maxSamples: DEFAULTS.maxSamples
  };

  const takesValue = new Set([
    "input", "base", "theme", "out", "elements", "voice-ref", "hole-window", "gap-x",
    "hole-ink-threshold", "hole-delta", "ink-delta", "band", "bbox-tol",
    "voice-center", "voice-span", "voice-joint", "voice-tol", "voice-changed-span", "voice-min-col-ink",
    "primary-threshold", "secondary-threshold", "regression-tol", "solid-min",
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
      case "theme":
        if (raw !== "night" && raw !== "day") throw new UsageError(`--theme 只支持 night / day，收到：${raw}`);
        opts.theme = raw;
        break;
      case "out": opts.out = raw; break;
      case "elements": opts.elements = raw; break;
      case "voice-ref": opts.voiceRef = raw; break;
      case "hole-window": opts.holeWindow = parseInts("hole-window", raw, 4, { min: 0 }); break;
      case "gap-x": opts.gapX = parseInts("gap-x", raw, 2, { min: 0 }); break;
      case "hole-ink-threshold": opts.holeInkThreshold = parseIntStrict("hole-ink-threshold", raw, { min: 0, max: 255 }); break;
      case "hole-delta": opts.holeDelta = parseIntStrict("hole-delta", raw); break;
      case "ink-delta": opts.inkDelta = parseIntStrict("ink-delta", raw); break;
      case "band": opts.band = parseInts("band", raw, 2, { min: 0 }); break;
      case "bbox-tol": opts.bboxTol = parseIntStrict("bbox-tol", raw); break;
      case "voice-center": opts.voiceCenter = parseIntStrict("voice-center", raw); break;
      case "voice-span": opts.voiceSpan = parseInts("voice-span", raw, 2, { min: 0 }); break;
      case "voice-joint": opts.voiceJoint = parseIntStrict("voice-joint", raw, { min: 1 }); break;
      case "voice-tol": opts.voiceTol = parseIntStrict("voice-tol", raw); break;
      case "voice-changed-span": opts.voiceChangedSpan = parseInts("voice-changed-span", raw, 2, { min: 0 }); break;
      case "voice-min-col-ink": opts.voiceMinColInk = parseIntStrict("voice-min-col-ink", raw, { min: 1 }); break;
      case "primary-threshold": opts.primaryThreshold = parseNumber("primary-threshold", raw, { min: 1 }); break;
      case "secondary-threshold": opts.secondaryThreshold = parseNumber("secondary-threshold", raw, { min: 1 }); break;
      case "regression-tol": opts.regressionTol = parseNumber("regression-tol", raw, { min: 0 }); break;
      case "solid-min": opts.solidMin = parseIntStrict("solid-min", raw, { min: 1 }); break;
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
  const [vc0, vc1] = opts.voiceChangedSpan;
  if (vc0 >= vc1) throw new UsageError(`--voice-changed-span 要求 x0<x1，收到：${opts.voiceChangedSpan.join(",")}`);
  if (opts.band[0] >= opts.band[1]) throw new UsageError(`--band 要求 y0<y1，收到：${opts.band.join(",")}`);
  const [w0, w1, w2, w3] = opts.holeWindow;
  if (w0 > w2 || w1 > w3) throw new UsageError(`--hole-window 要求 x0≤x1 且 y0≤y1，收到：${opts.holeWindow.join(",")}`);
  if (opts.gapX[0] > opts.gapX[1]) throw new UsageError(`--gap-x 要求 x0≤x1，收到：${opts.gapX.join(",")}`);
  if (opts.hairlineY >= opts.height || opts.hairlineY < 0) {
    throw new UsageError(`--hairline-y 超出画面高度：${opts.hairlineY}`);
  }
  opts.polarity = opts.theme === "night" ? 1 : -1;
  opts.holeInkThreshold = opts.holeInkThreshold ?? DEFAULTS.holeInkThreshold[opts.theme];
  opts.voiceYBand = [...DEFAULTS.voiceYBand[opts.theme]];
  return opts;
}

/* ----------------------------- 极性 / 墨迹判定 ----------------------------- */

// C: polarity = night ? +1 : -1；洞区固定阈值 夜 L8>40 / 日 L8<200
function isInkLuma(l, opts) {
  return opts.polarity > 0 ? l > opts.holeInkThreshold : l < opts.holeInkThreshold;
}

// C: 元素 Δ = polarity*(L - L_bg_local) >= inkDelta (默认 16)
function deltaFromBg(l, bgLocal, opts) {
  return opts.polarity * (l - bgLocal);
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

const INK = 40; // 旧函数保留说明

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

function round3(v) {
  return Math.round(v * 1000) / 1000;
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

/* ----------------------------- 检查 2：洞区 bbox（A 裁决） ----------------------------- */

function medianOf(arr) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function inkHitsInBox(luma, width, height, box, opts) {
  const [x0, y0, x1, y1] = box;
  const hits = [];
  for (let y = Math.max(0, y0); y <= Math.min(height - 1, y1); y++) {
    const row = y * width;
    for (let x = Math.max(0, x0); x <= Math.min(width - 1, x1); x++) {
      if (isInkLuma(luma[row + x], opts)) hits.push({ x, y, l: round1(luma[row + x]) });
    }
  }
  return hits;
}

function checkBbox(image, baseImage, opts) {
  const { luma, meta } = image;
  const width = meta.width;
  const height = meta.height;
  const failures = [];
  const windowBox = opts.holeWindow; // inclusive x∈[0,899], y∈[0,283]
  const gapXs = opts.gapX;

  const hits = inkHitsInBox(luma, width, height, windowBox, opts);
  const bbox = bboxOf(hits);
  const outGapHits = inkHitsInBox(luma, width, height, [gapXs[0], 0, gapXs[1], height - 1], opts);

  // 洞区背景：x∈[806,918] 全列中位 L8
  const bgVals = [];
  for (let y = 0; y < height; y++) {
    for (let x = gapXs[0]; x <= gapXs[1]; x++) bgVals.push(luma[y * width + x]);
  }
  const holeBgMedian = medianOf(bgVals);

  const metrics = {
    rule: "A 裁决：窗口 [0,0,899,283]，|bbox-base_bbox|<=2（每边），gap x806–918 墨迹 0",
    theme: opts.theme,
    polarity: opts.polarity,
    inkThresholdRule: opts.polarity > 0 ? `L8 > ${opts.holeInkThreshold}` : `L8 < ${opts.holeInkThreshold}`,
    fixedThreshold: opts.holeInkThreshold,
    holeBgMedianLuma: round1(holeBgMedian),
    holeDelta: opts.holeDelta,
    derivedThresholdFromBg: round1(holeBgMedian + opts.polarity * opts.holeDelta),
    window: windowBox,
    bbox,
    bboxPx: hits.length,
    gapX: gapXs,
    gapInkPx: outGapHits.length,
    gapInkBbox: bboxOf(outGapHits),
    gapInkSamples: outGapHits.slice(0, opts.maxSamples)
  };

  if (!baseImage) {
    return {
      id: "2",
      name: "洞区 bbox（对底图基准）",
      status: "SKIP",
      reason: "未提供 --base，无法取得同主题底图同阈值同窗口 bbox 基准",
      failures: [],
      metrics
    };
  }

  const baseHits = inkHitsInBox(baseImage.luma, width, height, windowBox, opts);
  const baseBbox = bboxOf(baseHits);
  const baseGapHits = inkHitsInBox(baseImage.luma, width, height, [gapXs[0], 0, gapXs[1], height - 1], opts);
  metrics.baseBbox = baseBbox;
  metrics.baseBboxPx = baseHits.length;
  metrics.baseGapInkPx = baseGapHits.length;
  metrics.bboxTol = opts.bboxTol;

  if (!bbox) {
    failures.push({
      message: `窗口 [${windowBox.join(",")}] 内 ${metrics.inkThresholdRule} 墨迹为空，无法得到 bbox`,
      coords: { window: windowBox }
    });
    metrics.deltas = null;
  } else if (!baseBbox) {
    failures.push({
      message: `底图在窗口 [${windowBox.join(",")}] 内墨迹为空，无法作为 bbox 基准`,
      coords: { window: windowBox }
    });
    metrics.deltas = null;
  } else {
    const deltas = [bbox[0] - baseBbox[0], bbox[1] - baseBbox[1], bbox[2] - baseBbox[2], bbox[3] - baseBbox[3]];
    metrics.deltas = deltas;
    if (deltas.some((d) => Math.abs(d) > opts.bboxTol)) {
      failures.push({
        message: `bbox [${bbox.join(",")}] 对底图基准 [${baseBbox.join(",")}] 偏差 [${deltas.join(",")}]，超出容差 ±${opts.bboxTol}px`,
        coords: { bbox, baseBbox, deltas, window: windowBox }
      });
    }
  }

  if (outGapHits.length) {
    failures.push({
      message: `间隔带 x∈[${gapXs[0]},${gapXs[1]}] 有 ${outGapHits.length} 个墨迹像素（要求为 0）`,
      coords: { bbox: bboxOf(outGapHits), count: outGapHits.length, pixels: outGapHits.slice(0, opts.maxSamples) }
    });
  }

  return {
    id: "2",
    name: "洞区 bbox（对底图基准）",
    status: failures.length ? "FAIL" : "PASS",
    failures,
    metrics
  };
}

/* ----------------------------- 检查 3：语音形态 C 接点 ----------------------------- */

function checkVoice(image, opts) {
  if (opts.voiceRefImage) return checkVoiceAgainstRef(image, opts);
  return checkVoiceLegacy(image, opts);
}

function checkVoiceLegacy(image, opts) {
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
      if (isInkLuma(luma[row + x], opts)) colCount[x]++;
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
      if (isInkLuma(luma[row + x], opts)) {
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
        if (!isInkLuma(luma[y * width + x], opts)) {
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
      message: `期望中段 ${sx0}–${sx1} 内没有任何墨迹（阈值 ${opts.theme === "night" ? "L8>" + opts.holeInkThreshold : "L8<" + opts.holeInkThreshold}），无法检查接点连续`,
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
      inkThreshold: opts.holeInkThreshold,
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

/* ----------------------------- 检查 3：语音形态 C（--voice-ref 波形模式） ----------------------------- */

function checkVoiceAgainstRef(image, opts) {
  const ref = opts.voiceRefImage;
  const width = image.meta.width;
  const height = image.meta.height;
  if (ref.meta.width !== width || ref.meta.height !== height) {
    throw new InputError(`--voice-ref 尺寸 ${ref.meta.width}×${ref.meta.height} 与待检图 ${width}×${height} 不一致`);
  }
  const [sx0, sx1] = opts.voiceSpan;
  const joint = opts.voiceJoint;
  const center = opts.voiceCenter;
  const tol = opts.voiceTol;
  const [ec0, ec1] = opts.voiceChangedSpan;
  const [yLo, yHi] = opts.voiceYBand;
  const allowedX0 = sx0 - joint + 1; // 2379
  const allowedX1 = sx1 + joint - 1; // 2607
  const failures = [];

  const rgb = image.rgb;
  const rrgb = ref.rgb;
  const diffRow = Array.from({ length: width }, () => []);
  let diffCount = 0;
  let gx0 = Infinity, gy0 = Infinity, gx1 = -1, gy1 = -1;
  let outsideCount = 0;
  const outsideSamples = [];
  let outsideBbox = null;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 3;
      const d = Math.max(Math.abs(rgb[i] - rrgb[i]), Math.abs(rgb[i + 1] - rrgb[i + 1]), Math.abs(rgb[i + 2] - rrgb[i + 2]));
      if (d === 0) continue;
      diffCount++;
      diffRow[x].push(y);
      if (x < gx0) gx0 = x; if (x > gx1) gx1 = x;
      if (y < gy0) gy0 = y; if (y > gy1) gy1 = y;
      const inside = x >= allowedX0 && x <= allowedX1 && y >= yLo && y <= yHi;
      if (!inside) {
        outsideCount++;
        if (outsideCount <= opts.maxSamples) outsideSamples.push({ x, y, diff: d });
        if (!outsideBbox) outsideBbox = [x, y, x, y];
        else {
          if (x < outsideBbox[0]) outsideBbox[0] = x;
          if (y < outsideBbox[1]) outsideBbox[1] = y;
          if (x > outsideBbox[2]) outsideBbox[2] = x;
          if (y > outsideBbox[3]) outsideBbox[3] = y;
        }
      }
    }
  }

  if (diffCount === 0) {
    return {
      id: "3",
      name: "语音形态 C 接点（波形，对质感 T）",
      status: "PASS",
      failures: [],
      metrics: {
        applicable: false,
        reason: "输入与 --voice-ref 逐像素一致（该图为无语音层的质感图）",
        voiceCenter: center,
        voiceSpan: [sx0, sx1],
        voiceJoint: joint
      }
    };
  }

  const changedCols = [];
  for (let x = 0; x < width; x++) if (diffRow[x].length) changedCols.push(x);
  const actualSpan = [changedCols[0], changedCols[changedCols.length - 1]];
  const actualCenter = (actualSpan[0] + actualSpan[1]) / 2;
  const spanDeltas = [actualSpan[0] - ec0, actualSpan[1] - ec1, actualCenter - center];
  const geometryOk = Math.abs(spanDeltas[0]) <= tol && Math.abs(spanDeltas[1]) <= tol && Math.abs(spanDeltas[2]) <= tol;
  if (!geometryOk) {
    failures.push({
      message: `语音改动列实际 ${actualSpan[0]}–${actualSpan[1]}（中心 ${actualCenter}），期望 ${ec0}–${ec1}（中心 ${center}），偏差超出 ±${tol}px`,
      coords: { bbox: [actualSpan[0], gy0, actualSpan[1], gy1], expectedSpan: [ec0, ec1], deltas: spanDeltas }
    });
  }

  // 接点连续 / 断墨：逐列改动行必须连续；实际改动列区间内不得有空列
  let emptyCols = 0;
  const emptyColSamples = [];
  let nonContigCols = 0;
  const nonContigSamples = [];
  for (let x = actualSpan[0]; x <= actualSpan[1]; x++) {
    const rows = diffRow[x];
    if (!rows.length) {
      emptyCols++;
      if (emptyColSamples.length < opts.maxSamples) emptyColSamples.push(x);
      continue;
    }
    let gaps = 0;
    for (let k = 1; k < rows.length; k++) if (rows[k] !== rows[k - 1] + 1) gaps++;
    if (gaps > 0) {
      nonContigCols++;
      if (nonContigSamples.length < opts.maxSamples) nonContigSamples.push({ x, gaps });
    }
  }
  if (emptyCols) {
    failures.push({
      message: `语音改动列区间 [${actualSpan[0]},${actualSpan[1]}] 内有 ${emptyCols} 个空列（断墨/缺列）`,
      coords: { count: emptyCols, columns: emptyColSamples }
    });
  }
  if (nonContigCols) {
    failures.push({
      message: `语音有 ${nonContigCols} 列的改动行不连续（断墨），区间外/内列间隙示例：${nonContigSamples.slice(0, 8).map((s) => `${s.x}(gap=${s.gaps})`).join(" ")}`,
      coords: { count: nonContigCols, columns: nonContigSamples }
    });
  }
  if (outsideCount) {
    failures.push({
      message: `语音允许区 x∈[${allowedX0},${allowedX1}] × y∈[${yLo},${yHi}] 之外有 ${outsideCount} 个改动像素`,
      coords: { bbox: outsideBbox, count: outsideCount, pixels: outsideSamples }
    });
  }

  // 核心段 / 接点几何均按实际改动列核对
  const coreCols = [];
  for (let x = sx0; x <= sx1; x++) if (diffRow[x].length) coreCols.push(x);
  const coreComplete = coreCols.length === sx1 - sx0 + 1;

  return {
    id: "3",
    name: "语音形态 C 接点（波形，对质感 T）",
    status: failures.length ? "FAIL" : "PASS",
    failures,
    metrics: {
      applicable: true,
      method: "对 --voice-ref 逐像素差分；改动列=有差异的列；逐列改动行须连续（无断墨）",
      inkPredicate: "any-channel diff > 0",
      voiceCenter: center,
      voiceSpan: [sx0, sx1],
      jointPx: joint,
      nominalFadeLeft: [sx0 - joint, sx0],
      nominalFadeRight: [sx1, sx1 + joint],
      expectedChangedSpan: [ec0, ec1],
      actualChangedSpan: actualSpan,
      actualCenter,
      spanDeltas,
      tolerance: tol,
      changedCols: changedCols.length,
      diffPx: diffCount,
      diffBbox: [gx0, gy0, gx1, gy1],
      coreColsChanged: coreCols.length,
      coreComplete,
      emptyCols,
      emptyColSamples,
      nonContigCols,
      nonContigSamples,
      allowedRegion: [allowedX0, yLo, allowedX1, yHi],
      outsideDiffPx: outsideCount,
      outsideBbox
    }
  };
}

/* ----------------------------- 检查 4：对比度（B 裁决 · 实心点测点） ----------------------------- */

const SRGB_TO_LINEAR = new Float64Array(256);
for (let i = 0; i < 256; i++) {
  const v = i / 255;
  SRGB_TO_LINEAR[i] = v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function rgbLuminance([r, g, b]) {
  return 0.2126 * SRGB_TO_LINEAR[r] + 0.7152 * SRGB_TO_LINEAR[g] + 0.0722 * SRGB_TO_LINEAR[b];
}

function contrastRatio(a, b) {
  const ya = rgbLuminance(a);
  const yb = rgbLuminance(b);
  return (Math.max(ya, yb) + 0.05) / (Math.min(ya, yb) + 0.05);
}

function luma8([r, g, b]) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function medianPatchRGB(img, x, y, rad) {
  const arr = [[], [], []];
  const w = img.meta.width;
  const h = img.meta.height;
  for (let dy = -rad; dy <= rad; dy++) {
    for (let dx = -rad; dx <= rad; dx++) {
      const px = Math.max(0, Math.min(w - 1, x + dx));
      const py = Math.max(0, Math.min(h - 1, y + dy));
      const i = (py * w + px) * 3;
      arr[0].push(img.rgb[i]);
      arr[1].push(img.rgb[i + 1]);
      arr[2].push(img.rgb[i + 2]);
    }
  }
  return arr.map((a) => {
    a.sort((p, q) => p - q);
    return a[a.length >> 1];
  });
}

function medianPatchLuma(img, x, y, rad) {
  const w = img.meta.width;
  const h = img.meta.height;
  const vals = [];
  for (let dy = -rad; dy <= rad; dy++) {
    for (let dx = -rad; dx <= rad; dx++) {
      const px = Math.max(0, Math.min(w - 1, x + dx));
      const py = Math.max(0, Math.min(h - 1, y + dy));
      vals.push(img.luma[py * w + px]);
    }
  }
  vals.sort((a, b) => a - b);
  return vals[vals.length >> 1];
}

function computeMinFixInk(inkRGB, bgRGB, polarity, threshold) {
  // 通用最小改法：沿当前墨色通道方向压暗/提亮，找到刚好达到 threshold 的最小改动
  for (let step = 1; step <= 99; step++) {
    const s = step / 100;
    const cand = inkRGB.map((v) => {
      const nv = polarity > 0
        ? Math.round(v + (255 - v) * s) // 夜：提亮
        : Math.round(v * (1 - s)); // 日：压暗
      return Math.max(0, Math.min(255, nv));
    });
    if (contrastRatio(cand, bgRGB) >= threshold) {
      return { suggestedInkRGB: cand, suggestedCR: round2(contrastRatio(cand, bgRGB)), method: "沿墨色方向最小步进至达标" };
    }
  }
  return { suggestedInkRGB: polarity > 0 ? [255, 255, 255] : [0, 0, 0], suggestedCR: round2(contrastRatio(polarity > 0 ? [255, 255, 255] : [0, 0, 0], bgRGB)), method: "极限值" };
}

function checkContrast(image, baseImage, opts) {
  const cfg = opts.elementsConfig;
  const themeCfg = cfg?.themes?.[opts.theme];
  if (!themeCfg || !Array.isArray(themeCfg.elements)) {
    return {
      id: "4",
      name: "对比度（实心点，主≥7.0 / 次≥4.5）",
      status: "SKIP",
      reason: `元素配置 ${opts.elements} 中缺少 ${opts.theme} 主题元素`,
      failures: [],
      metrics: null
    };
  }
  if (!baseImage) {
    return {
      id: "4",
      name: "对比度（实心点，主≥7.0 / 次≥4.5）",
      status: "SKIP",
      reason: "未提供 --base，无法计算 CR_base 与回归判据",
      failures: [],
      metrics: null
    };
  }

  const failures = [];
  const elements = [];
  const stockDefects = [];
  const declared = [];
  const regressionFailures = [];

  for (const el of themeCfg.elements) {
    const category = el.category === "primary" ? "primary" : "secondary";
    const threshold = category === "primary" ? opts.primaryThreshold : opts.secondaryThreshold;
    const pts = el.points.map((p) => {
      const outInk = medianPatchRGB(image, p.x, p.y, 1);
      const outBg = medianPatchRGB(image, p.bgX, p.bgY, 2);
      const baseInk = medianPatchRGB(baseImage, p.x, p.y, 1);
      const baseBg = medianPatchRGB(baseImage, p.bgX, p.bgY, 2);
      const crOut = contrastRatio(outInk, outBg);
      const crBase = contrastRatio(baseInk, baseBg);
      const lBgLocal = medianPatchLuma(image, p.bgX, p.bgY, 2);
      const delta = opts.polarity * (luma8(outInk) - lBgLocal);
      return {
        x: p.x, y: p.y, bg: [p.bgX, p.bgY], kind: p.kind,
        inkRGB: outInk, bgRGB: outBg, baseInkRGB: baseInk, baseBgRGB: baseBg,
        crOut: round3(crOut), crBase: round3(crBase), drop: round3(crBase - crOut),
        delta: round1(delta), deltaOk: delta >= opts.inkDelta
      };
    });

    const solidPts = pts.filter((p) => p.kind === "solid" && p.deltaOk);
    const fallbackPts = pts.filter((p) => p.kind !== "solid" || !p.deltaOk);
    const solidCount = solidPts.length;
    const isDeclared = solidCount < opts.solidMin;

    let judged = null;
    let status = "PASS";
    let elementFailures = [];
    let fix = null;
    let stockDefect = false;

    if (!solidCount) {
      status = "FAIL";
      elementFailures.push({
        message: `${el.label}：无满足 Δ≥${opts.inkDelta} 的实心点，无法判定（回退点不参与判 FAIL）`,
        coords: { element: el.label, bbox: el.bbox || null, fallbackCount: fallbackPts.length }
      });
    } else {
      judged = solidPts.reduce((a, b) => (a.crOut <= b.crOut ? a : b));
      const regViol = solidPts.filter((p) => p.crOut < p.crBase - opts.regressionTol - 1e-9);
      for (const p of regViol) {
        elementFailures.push({
          message: `${el.label}：回归不达标，(${p.x},${p.y}) CR_out=${p.crOut} < CR_base-${opts.regressionTol}=${round3(p.crBase - opts.regressionTol)}（降幅 ${p.drop}）`,
          coords: { element: el.label, x: p.x, y: p.y, crOut: p.crOut, crBase: p.crBase, drop: p.drop }
        });
      }
      if (regViol.length) {
        regressionFailures.push({ element: el.label, points: regViol.map((p) => ({ x: p.x, y: p.y, crOut: p.crOut, crBase: p.crBase, drop: p.drop })) });
      }
      const thresholdFail = judged.crOut < threshold - 1e-9;
      if (thresholdFail) {
        const baseAlsoFail = judged.crBase < threshold - 1e-9;
        const dropOk = judged.drop <= opts.regressionTol + 1e-9;
        if (baseAlsoFail && dropOk) {
          stockDefect = true;
          status = "STOCK_DEFECT";
          const suggested = el.suggestedInk && Array.isArray(el.suggestedInk)
            ? { suggestedInkRGB: el.suggestedInk, suggestedCR: round2(contrastRatio(el.suggestedInk, judged.bgRGB)), method: "视觉裁决建议值" }
            : computeMinFixInk(judged.inkRGB, judged.bgRGB, opts.polarity, threshold);
          fix = {
            element: el.label,
            elementName: el.name,
            bbox: el.bbox || null,
            currentInkRGB: judged.inkRGB,
            currentBgRGB: judged.bgRGB,
            currentCR: judged.crOut,
            baseCR: judged.crBase,
            threshold,
            drop: judged.drop,
            worstPoint: [judged.x, judged.y],
            ...suggested,
            note: el.note || "底图同点已低于门槛，本轮降幅 ≤0.2，登记存量缺陷不计 FAIL"
          };
        } else {
          elementFailures.push({
            message: `${el.label}：实心最低 ${judged.crOut}:1 < 门槛 ${threshold}:1（(${judged.x},${judged.y})；base=${judged.crBase}，降幅 ${judged.drop}；非存量缺陷）`,
            coords: { element: el.label, bbox: el.bbox || null, x: judged.x, y: judged.y, crOut: judged.crOut, crBase: judged.crBase, drop: judged.drop, threshold }
          });
        }
      }
      if (elementFailures.length) status = "FAIL";
    }

    if (isDeclared && status !== "FAIL") {
      declared.push({
        element: el.label,
        elementName: el.name,
        solidCount,
        solidMinCR: judged ? judged.crOut : null,
        baseCR: judged ? judged.crBase : null,
        threshold,
        status,
        worstPoint: judged ? [judged.x, judged.y] : null
      });
    }
    if (stockDefect && fix) stockDefects.push(fix);
    failures.push(...elementFailures);

    elements.push({
      name: el.name,
      label: el.label,
      category,
      threshold,
      status,
      declared: isDeclared,
      solidCount,
      fallbackCount: fallbackPts.length,
      judgedPoint: judged ? { x: judged.x, y: judged.y, inkRGB: judged.inkRGB, bgRGB: judged.bgRGB, delta: judged.delta } : null,
      crOut: judged ? judged.crOut : null,
      crBase: judged ? judged.crBase : null,
      drop: judged ? judged.drop : null,
      bbox: el.bbox || null,
      deltaRule: `polarity*(L-L_bg_local)>=${opts.inkDelta}`,
      solidPoints: solidPts.map((p) => ({ x: p.x, y: p.y, crOut: p.crOut, crBase: p.crBase, drop: p.drop, delta: p.delta })),
      fallbackIgnored: fallbackPts.map((p) => ({ x: p.x, y: p.y, crOut: p.crOut, crBase: p.crBase, delta: p.delta, kind: p.kind })),
      fix,
      failures: elementFailures
    });
  }

  const status = failures.length ? "FAIL" : "PASS";
  return {
    id: "4",
    name: "对比度（实心点，主≥7.0 / 次≥4.5）",
    status,
    failures,
    metrics: {
      method: "元素测点 3×3 前景中位 / 5×5 背景中位 + WCAG 相对亮度；只采用实心点（Δ 判定）；补足点不判 FAIL",
      theme: opts.theme,
      polarity: opts.polarity,
      thresholds: { primary: opts.primaryThreshold, secondary: opts.secondaryThreshold },
      designNominal: opts.designNominal,
      designNominalNote: "6.73 / 8.89 仅登记为设计名义值，不作门槛",
      regressionRule: `CR_out >= CR_base - ${opts.regressionTol}`,
      regressionTol: opts.regressionTol,
      solidMin: opts.solidMin,
      inkDelta: opts.inkDelta,
      elementCount: themeCfg.elements.length,
      evaluatedCount: elements.length,
      declaredCount: declared.length,
      stockDefectCount: stockDefects.length,
      elements,
      declared,
      stockDefects
    }
  };
}

/* ----------------------------- 检查 5：禁区（极性感知） ----------------------------- */

function localHairlineBgMedianLuma(luma, width, height, x, y) {
  const vals = [];
  for (const dy of [-3, -2, 3, 4]) {
    const yy = y + dy;
    if (yy >= 0 && yy < height) vals.push(luma[yy * width + x]);
  }
  return medianOf(vals);
}

function checkForbidden(image, baseImage, opts) {
  const { luma, meta, rgb } = image;
  const width = meta.width;
  const height = meta.height;
  const [band0, band1] = opts.band;
  const failures = [];
  const subStatuses = [];
  const bandX0 = 1042; // 洞区右边界：内容带外检查域 x≥1042

  // 5a 内容带外干净（极性感知墨迹阈值）
  const bandHits = [];
  for (let y = 0; y < height; y++) {
    if (y >= band0 && y < band1) continue;
    const row = y * width;
    for (let x = bandX0; x < width; x++) {
      if (isInkLuma(luma[row + x], opts)) bandHits.push({ x, y, l: round1(luma[row + x]) });
    }
  }
  const bandSub = {
    name: "内容带外干净",
    status: bandHits.length ? "FAIL" : "PASS",
    metrics: {
      theme: opts.theme,
      polarity: opts.polarity,
      inkThresholdRule: opts.polarity > 0 ? `L8 > ${opts.holeInkThreshold}` : `L8 < ${opts.holeInkThreshold}`,
      band: [band0, band1],
      domain: `x∈[${bandX0},${width})，y<${band0} 或 y≥${band1}`,
      inkPx: bandHits.length,
      bbox: bboxOf(bandHits),
      samples: bandHits.slice(0, opts.maxSamples),
      truncated: bandHits.length > opts.maxSamples
    }
  };
  if (bandHits.length) {
    failures.push({
      message: `内容带外（x≥${bandX0}，y<${band0} 或 y≥${band1}）有 ${bandHits.length} 个墨迹像素（阈值：${bandSub.metrics.inkThresholdRule}）`,
      coords: { bbox: bboxOf(bandHits), count: bandHits.length, pixels: bandHits.slice(0, opts.maxSamples) }
    });
  }
  subStatuses.push(bandSub.status);

  // 5b 发丝线到 x=3943（用局部 Δ 判定线体存在；底图自带线时不要求右邻无差异）
  const end = opts.hairlineEnd;
  const y = opts.hairlineY;
  const endL = luma[y * width + end];
  const endBg = localHairlineBgMedianLuma(luma, width, height, end, y);
  const endDelta = deltaFromBg(endL, endBg, opts);
  const nextL = luma[y * width + end + 1];
  const nextBg = localHairlineBgMedianLuma(luma, width, height, end + 1, y);
  const nextDelta = deltaFromBg(nextL, nextBg, opts);
  const endIsLine = endDelta >= opts.inkDelta;

  let rightmostDiff = null;
  let baseEndIsLine = null;
  let baseEndDelta = null;
  if (baseImage) {
    const bL = baseImage.luma[y * width + end];
    const bBg = localHairlineBgMedianLuma(baseImage.luma, width, height, end, y);
    baseEndDelta = deltaFromBg(bL, bBg, opts);
    baseEndIsLine = baseEndDelta >= opts.inkDelta;
    const row = y * width;
    for (let x = width - 1; x >= 0; x--) {
      const i = (row + x) * 3;
      let diff = 0;
      for (let c = 0; c < 3; c++) diff = Math.max(diff, Math.abs(rgb[i + c] - baseImage.rgb[i + c]));
      if (diff >= opts.hairlineDiff) { rightmostDiff = x; break; }
    }
  }
  let hairPass = endIsLine;
  if (baseImage && baseEndIsLine === false) {
    hairPass = endIsLine && rightmostDiff === end && nextDelta < opts.inkDelta;
  }
  const hairSub = {
    name: "发丝线到 x=3943",
    status: hairPass ? "PASS" : "FAIL",
    metrics: {
      hairlineY: y,
      hairlineEnd: end,
      inkDelta: opts.inkDelta,
      lumaAtEnd: round1(endL),
      localBgMedianLumaAtEnd: round1(endBg),
      deltaAtEnd: round1(endDelta),
      endIsLine,
      lumaAtNext: round1(nextL),
      deltaAtNext: round1(nextDelta),
      baseEndIsLine,
      baseDeltaAtEnd: baseEndDelta == null ? null : round1(baseEndDelta),
      rightmostDiffCol: rightmostDiff,
      hairlineDiffThreshold: opts.hairlineDiff,
      note: baseEndIsLine ? "底图在 x3943 已是线体：仅要求本图 x3943 为线体，右侧延续由 x≥3944=底图兜底" : "底图 x3943 无线：要求本图线体恰好止于 3943"
    }
  };
  if (!hairPass) {
    failures.push({
      message: `发丝线右端异常：y=${y} x=${end} Δ=${round1(endDelta)}（需 ≥${opts.inkDelta}），rightmostDiff=${rightmostDiff}，nextΔ=${round1(nextDelta)}`,
      coords: { x: end, y, expectedX: end, deltaAtEnd: round1(endDelta), rightmostDiff, baseEndIsLine }
    });
  }
  subStatuses.push(hairSub.status);

  // 5c x≥3944 等于底图
  let rightSub;
  if (!baseImage) {
    rightSub = {
      name: "x≥3944 等于底图",
      status: "SKIP",
      metrics: { rightBoundary: opts.rightBoundary, reason: "未提供 --base" }
    };
    subStatuses.push("SKIP");
  } else {
    const diffHits = [];
    let maxDiff = 0;
    for (let yy = 0; yy < height; yy++) {
      for (let x = opts.rightBoundary; x < width; x++) {
        const i = (yy * width + x) * 3;
        let diff = 0;
        for (let c = 0; c < 3; c++) diff = Math.max(diff, Math.abs(rgb[i + c] - baseImage.rgb[i + c]));
        if (diff > maxDiff) maxDiff = diff;
        if (diff > opts.baseTol) diffHits.push({ x, y: yy, diff });
      }
    }
    const rightPass = diffHits.length === 0;
    rightSub = {
      name: "x≥3944 等于底图",
      status: rightPass ? "PASS" : "FAIL",
      metrics: {
        rightBoundary: opts.rightBoundary,
        baseTol: opts.baseTol,
        diffPx: diffHits.length,
        maxChannelDiff: maxDiff,
        diffBbox: bboxOf(diffHits),
        samples: diffHits.slice(0, opts.maxSamples),
        truncated: diffHits.length > opts.maxSamples
      }
    };
    if (!rightPass) {
      failures.push({
        message: `x≥${opts.rightBoundary} 有 ${diffHits.length} 个像素不等于底图（最大通道差 ${maxDiff} > 容差 ${opts.baseTol}）`,
        coords: { bbox: bboxOf(diffHits), count: diffHits.length, pixels: diffHits.slice(0, opts.maxSamples) }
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
      note: "A 裁决：不再判整洞 bbox；洞区窗口与间隔带检查见 check 2",
      bandOutside: bandSub,
      hairline: hairSub,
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
    checks.bbox = checkBbox(image, baseImage, opts);
    checks.voice = checkVoice(image, opts);
    checks.contrast = checkContrast(image, baseImage, opts);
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

function renderStockAndDeclared(report) {
  const stocks = report.stockDefects || [];
  const declared = report.declared || [];
  const stockRows = stocks.map((d) => `<tr>
    <td>${escapeHtml(d.element)}</td>
    <td><code>${d.bbox ? "[" + d.bbox.join(",") + "]" : "—"}</code></td>
    <td><code>(${d.currentInkRGB ? d.currentInkRGB.join(",") : "?"})</code> / <code>(${d.currentBgRGB ? d.currentBgRGB.join(",") : "?"})</code></td>
    <td>${d.currentCR}:1 / ${d.baseCR}:1（降幅 ${d.drop}）</td>
    <td>${d.threshold}:1</td>
    <td><strong>压到 (${d.suggestedInkRGB.join(",")})</strong> → CR ${d.suggestedCR}:1（${escapeHtml(d.note || "")}）</td>
    <td>${d.images ? d.images.length : 0} 张</td>
  </tr>`).join("");
  const declaredRows = declared.map((d) => `<tr>
    <td>${escapeHtml(d.element)}</td>
    <td>${d.solidCount}</td>
    <td>${d.solidMinCR}:1</td>
    <td>${d.baseCR}:1</td>
    <td>${d.threshold}:1</td>
    <td>${escapeHtml(d.status)}</td>
    <td>${d.images ? d.images.length : 0} 张</td>
  </tr>`).join("");
  const th = report.thresholds || { primary: 7.0, secondary: 4.5 };
  return `<div class="card">
    <h2 style="margin-top:0">裁决口径摘要</h2>
    <p class="note">theme=<code>${escapeHtml(report.theme || "")}</code> · polarity=<code>${report.polarity}</code> · 对比度门槛 主 ≥ <code>${th.primary}</code> / 次 ≥ <code>${th.secondary}</code> · 设计名义值 6.73 / 8.89 <strong>仅登记，不作门槛</strong> · 回归 CR_out ≥ CR_base − 0.2</p>
    <h3>存量缺陷清单（登记不计 FAIL）</h3>
    ${stocks.length ? `<table><thead><tr><th>元素</th><th>bbox</th><th>当前墨/底 RGB</th><th>当前 CR / 底图 CR</th><th>门槛</th><th>最小改法</th><th>出现</th></tr></thead><tbody>${stockRows}</tbody></table>` : "<p class=\"note\">无</p>"}
    <h3>实心点 &lt;3（declared，不用补足点判 FAIL）</h3>
    ${declared.length ? `<table><thead><tr><th>元素</th><th>实心点</th><th>实心最低 CR</th><th>底图 CR</th><th>门槛</th><th>状态</th><th>出现</th></tr></thead><tbody>${declaredRows}</tbody></table>` : "<p class=\"note\">无</p>"}
  </div>`;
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
        <th>图</th><th>1 尺寸与格式</th><th>2 洞区 bbox</th><th>3 语音 C 接点</th><th>4 对比度</th><th>5 禁区</th><th>总判定</th>
      </tr></thead>
      <tbody>
        ${summaryRows || "<tr><td colspan=\"7\">没有输入图</td></tr>"}
      </tbody>
    </table>
    <p class="note">PASS = 通过；FAIL = 不通过；SKIP = 条件不足未验（例如未给 --base 或 --primary-region）；INCOMPLETE = 无 FAIL 但有 SKIP。退出码 0 仅当全部图总判定 PASS。</p>
  </div>

  ${renderStockAndDeclared(report)}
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
  if (report.stockDefects && report.stockDefects.length) {
    console.log("\n存量缺陷（登记不计 FAIL）:");
    for (const d of report.stockDefects) {
      console.log("  - [" + d.element + "] bbox=" + (d.bbox ? "[" + d.bbox.join(",") + "]" : "—") + " 当前(" + d.currentInkRGB.join(",") + ") 底(" + d.currentBgRGB.join(",") + ") CR=" + d.currentCR + ":1 < 门槛 " + d.threshold + ":1；底图同点 CR=" + d.baseCR + ":1，降幅 " + d.drop + "；建议压到 (" + d.suggestedInkRGB.join(",") + ")（CR " + d.suggestedCR + ":1）；出现于 " + d.images.length + " 张");
    }
  }
  if (report.declared && report.declared.length) {
    console.log("\n实心点 <3（declared，不用补足点判 FAIL）:");
    for (const d of report.declared) {
      console.log("  - [" + d.element + "] 实心点 " + d.solidCount + " 个，实心最低 CR=" + d.solidMinCR + ":1，底图 " + d.baseCR + ":1，门槛 " + d.threshold + ":1 → " + d.status + "；出现于 " + d.images.length + " 张");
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
  let voiceRefImage = null;
  try {
    files = collectInputs(opts.inputs);
    if (opts.base) {
      baseImage = loadImage(opts.base);
      if (!baseImage.rgb) throw new InputError(`--base 无法解码：${baseImage.decodeError || opts.base}`);
    }
    try {
      opts.elementsConfig = JSON.parse(fs.readFileSync(opts.elements, "utf8"));
    } catch (err) {
      throw new InputError(`--elements 读取/解析失败：${opts.elements}（${err.message}）`);
    }
    if (opts.voiceRef) {
      voiceRefImage = loadImage(opts.voiceRef);
      if (!voiceRefImage.rgb) throw new InputError(`--voice-ref 无法解码：${voiceRefImage.decodeError || opts.voiceRef}`);
    }
  } catch (err) {
    if (err instanceof InputError) {
      console.error(`输入错误：${err.message}`);
      process.exit(2);
    }
    throw err;
  }

  opts.voiceRefImage = voiceRefImage;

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
    theme: opts.theme,
    polarity: opts.polarity,
    holeWindow: opts.holeWindow,
    gapX: opts.gapX,
    holeInkThreshold: opts.holeInkThreshold,
    holeDelta: opts.holeDelta,
    inkDelta: opts.inkDelta,
    band: opts.band,
    bboxTol: opts.bboxTol,
    voiceCenter: opts.voiceCenter,
    voiceSpan: opts.voiceSpan,
    voiceJoint: opts.voiceJoint,
    voiceChangedSpan: opts.voiceChangedSpan,
    voiceYBand: opts.voiceYBand,
    voiceTol: opts.voiceTol,
    voiceMinColInk: opts.voiceMinColInk,
    primaryThreshold: opts.primaryThreshold,
    secondaryThreshold: opts.secondaryThreshold,
    designNominal: opts.designNominal,
    designNominalNote: "6.73 / 8.89 仅登记为设计名义值，不作门槛",
    regressionTol: opts.regressionTol,
    solidMin: opts.solidMin,
    elements: opts.elements,
    hairlineY: opts.hairlineY,
    hairlineEnd: opts.hairlineEnd,
    rightBoundary: opts.rightBoundary,
    hairlineDiff: opts.hairlineDiff,
    baseTol: opts.baseTol,
    maxSamples: opts.maxSamples
  };

  const stockMap = new Map();
  const declaredMap = new Map();
  for (const img of images) {
    const m = img.checks.contrast && img.checks.contrast.metrics;
    if (!m) continue;
    for (const sd of m.stockDefects || []) {
      const key = [opts.theme, sd.elementName, JSON.stringify(sd.bbox)].join("|");
      if (!stockMap.has(key)) stockMap.set(key, { ...sd, images: [], occurrences: 0 });
      const e = stockMap.get(key);
      e.occurrences++;
      if (!e.images.includes(path.basename(img.file))) e.images.push(path.basename(img.file));
    }
    for (const d of m.declared || []) {
      const key = [opts.theme, d.elementName, d.status].join("|");
      if (!declaredMap.has(key)) declaredMap.set(key, { ...d, images: [], occurrences: 0 });
      const e = declaredMap.get(key);
      e.occurrences++;
      if (!e.images.includes(path.basename(img.file))) e.images.push(path.basename(img.file));
    }
  }
  const stockDefects = [...stockMap.values()];
  const declared = [...declaredMap.values()];

  const report = {
    tool: "accept-v040",
    version: VERSION,
    generatedAt: new Date().toISOString(),
    base: opts.base,
    voiceRef: opts.voiceRef,
    theme: opts.theme,
    polarity: opts.polarity,
    thresholds: { primary: opts.primaryThreshold, secondary: opts.secondaryThreshold },
    designNominal: opts.designNominal,
    params,
    summary: {
      images: images.length,
      pass: images.filter((img) => img.overall === "PASS").length,
      fail: images.filter((img) => img.overall === "FAIL").length,
      incomplete: images.filter((img) => img.overall === "INCOMPLETE").length
    },
    stockDefects,
    declared,
    images
  };

  const outputPaths = writeReports(report, opts.out);
  printSummary(report, outputPaths);
  process.exit(images.every((img) => img.overall === "PASS") ? 0 : 1);
}

main();
