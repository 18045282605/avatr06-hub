#!/usr/bin/env node
/**
 * 远端屏副屏截图审计（shot-audit）
 *
 * 做什么：把「一张或多张 4032×284 的副屏截图」变成可复算的数字结论：
 *   尺寸 / 四边黑边厚度 / 四角 3×3 均值 / ink 包围盒与占比 /
 *   三条保留区侵入率与越界边 / 与参考图的逐像素 ΔRGB 差异。
 * 输出固定文件名的一份 Markdown 摘要与一份 JSON，按阈值给出 PASS / FAIL。
 *
 * 阈值来源：布局带 y48–236 见 render/surge/core.js「系统带 y0–48、y236–284 不可覆盖」；
 * 其余阈值在文档与仓库里没有冻结数值，默认值均为工具建议值，可用参数覆盖。
 *
 * 依赖：纯 Node ESM + 内置模块；PNG 用 node:zlib 自解（8/16-bit RGB、RGBA），
 *      差异图 PNG 用内置 zlib 自编码，无任何 npm 依赖。
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const VERSION = "0.1.0";

const SIZE_DEFAULT = { width: 4032, height: 284 };

const DEFAULTS = {
  blackLuma: 4,
  inkLuma: 24,
  bandTop: 48,
  bandBottom: 236,
  maxIntrusion: 0,
  crossingMinInk: 0,
  diffPixelDelta: 8,
  maxDiffRatio: 0.01,
  maxDiffDelta: 32,
  diffGain: 16
};

const USAGE = `shot-audit ${VERSION} — 远端屏副屏截图审计

用法：
  node scripts/verify/shot-audit.mjs --input <shot.png> [--input <shot2.png> ...] [选项]

必填：
  --input <file>               待审计 PNG，可重复传入多张（多张时不能用 --ref）

选项：
  --out <base>                 输出基名；写出 <base>.md 与 <base>.json
                               默认 out/shot-audit
  --ref <file>                 可选参考图；与单张 --input 逐像素比 ΔRGB
  --json                       把完整 JSON 报告打印到 stdout（文件仍照样写出）
  --size <WxH>                 期望尺寸，默认 ${SIZE_DEFAULT.width}x${SIZE_DEFAULT.height}；不等直接报错退出
  --black-threshold <n>        黑边判定 luma 上限，默认 ${DEFAULTS.blackLuma}（建议值）
  --ink-threshold <n>          ink 判定 luma 下限，默认 ${DEFAULTS.inkLuma}（建议值）
  --band <top>-<bottom>        内容带，默认 ${DEFAULTS.bandTop}-${DEFAULTS.bandBottom}
  --max-intrusion <ratio>      保留区允许的 ink 占比，默认 ${DEFAULTS.maxIntrusion}（建议值）
  --crossing-min-ink <n>       判定越界所需的单侧 ink 像素下限，默认 ${DEFAULTS.crossingMinInk}
  --region <id=x0,y0,x1,y1>    覆盖保留区矩形，可重复；id 见下
  --diff-pixel-threshold <n>   单像素算「有差异」的 ΔRGB 阈值，默认 ${DEFAULTS.diffPixelDelta}
  --max-diff-ratio <ratio>     允许的差异像素占比，默认 ${DEFAULTS.maxDiffRatio}
  --max-diff-delta <n>         允许的 max ΔRGB，默认 ${DEFAULTS.maxDiffDelta}
  --diff-gain <n>              差异图放大倍数（增益，非空间放大），默认 ${DEFAULTS.diffGain}
  -h, --help                   显示本帮助

保留区 id 与默认矩形（x0,y0,x1,y1，含端点）：
  speed            车速块 BAY（让位判据）  0,60,300,200
  left-instrument  左侧仪表区（参考指标）   0,48,1042,236
  left-bottom      左下条 BAR（让位判据）   40,218,404,236
  left-bottom-wide 左下条宽框（参考指标）   0,200,600,236
  top-band         顶部系统带             0,0,<width-1>,47
  bottom-band      底部系统带             0,237,<width-1>,<height-1>

speed / left-bottom 是让位判据，参与 PASS/FAIL；left-instrument / left-bottom-wide 只给数值，不参与 PASS/FAIL。

输出：
  <base>.md                     Markdown 摘要
  <base>.json                   JSON（含全部逐项数值与阈值）
  <base>-diff-x<gain>.png      仅 --ref 时：ΔRGB × 增益 的差异图（默认 x16）

退出码：
  0  全部检查通过
  1  存在 FAIL 项
  2  参数 / 文件错误（含尺寸不符、PNG 不支持、参考图尺寸不一致）

示例：
  node scripts/verify/shot-audit.mjs --input shot.png --out out/shot-audit
  node scripts/verify/shot-audit.mjs --input shot.png --ref poster.png --json
  node scripts/verify/shot-audit.mjs --input shot.png --region speed=0,48,1208,236

说明：
  所有阈值默认值均为建议值，不是仓库内已冻结的验收标准。
`;

class UsageError extends Error {}
class InputError extends Error {}

/* 管道被下游提前关闭（如 | head）时不打印无意义的 EPIPE 堆栈。 */
process.stdout.on("error", err => {
  if (err.code === "EPIPE") process.exit(0);
  throw err;
});

/* ----------------------------- 参数解析 ----------------------------- */

function parseSize(raw) {
  const m = raw.match(/^(\d+)x(\d+)$/i);
  if (!m) throw new UsageError(`--size 格式应为 <宽>x<高>，收到：${raw}`);
  const width = Number(m[1]);
  const height = Number(m[2]);
  if (!width || !height) throw new UsageError(`--size 宽高必须为正整数，收到：${raw}`);
  return { width, height };
}

function parseNumberOption(name, raw, { min = -Infinity, max = Infinity } = {}) {
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new UsageError(`--${name} 需要 ${min}–${max} 之间的数值，收到：${raw}`);
  }
  return value;
}

function parseBand(raw) {
  const m = raw.match(/^(\d+)-(\d+)$/);
  if (!m) throw new UsageError(`--band 格式应为 <上沿>-<下沿>，收到：${raw}`);
  const top = Number(m[1]);
  const bottom = Number(m[2]);
  if (top > bottom) throw new UsageError(`--band 上沿不能大于下沿：${raw}`);
  return { top, bottom };
}

function parseRegion(raw, knownIds) {
  const m = raw.match(/^([a-z-]+)=(\d+),(\d+),(\d+),(\d+)$/);
  if (!m) throw new UsageError(`--region 格式应为 <id=x0,y0,x1,y1>，收到：${raw}`);
  const id = m[1];
  if (!knownIds.has(id)) {
    throw new UsageError(`--region 未知 id：${id}（可用：${[...knownIds].join(" / ")}）`);
  }
  const [x0, y0, x1, y1] = m.slice(2).map(Number);
  if (x0 > x1 || y0 > y1) throw new UsageError(`--region ${id} 的 x0/y0 不能大于 x1/y1`);
  return { id, rect: { x0, y0, x1, y1 } };
}

function defaultRegions(size) {
  return [
    {
      id: "speed",
      label: "车速块 BAY",
      kind: "gate",
      rect: { x0: 0, y0: 60, x1: 300, y1: 200 }
    },
    {
      id: "left-instrument",
      label: "左侧仪表区（参考）",
      kind: "reference",
      rect: { x0: 0, y0: 48, x1: 1042, y1: 236 }
    },
    { id: "left-bottom", label: "左下条 BAR", kind: "gate", rect: { x0: 40, y0: 218, x1: 404, y1: 236 } },
    {
      id: "left-bottom-wide",
      label: "左下条宽框（参考）",
      kind: "reference",
      rect: { x0: 0, y0: 200, x1: 600, y1: 236 }
    },
    { id: "top-band", label: "顶部系统带", kind: "gate", rect: { x0: 0, y0: 0, x1: size.width - 1, y1: 47 } },
    {
      id: "bottom-band",
      label: "底部系统带",
      kind: "gate",
      rect: { x0: 0, y0: 237, x1: size.width - 1, y1: size.height - 1 }
    }
  ];
}

function parseArgs(argv) {
  const opts = {
    inputs: [],
    ref: null,
    out: null,
    json: false,
    size: { ...SIZE_DEFAULT },
    blackLuma: DEFAULTS.blackLuma,
    inkLuma: DEFAULTS.inkLuma,
    band: { top: DEFAULTS.bandTop, bottom: DEFAULTS.bandBottom },
    maxIntrusion: DEFAULTS.maxIntrusion,
    crossingMinInk: DEFAULTS.crossingMinInk,
    diffPixelDelta: DEFAULTS.diffPixelDelta,
    maxDiffRatio: DEFAULTS.maxDiffRatio,
    maxDiffDelta: DEFAULTS.maxDiffDelta,
    diffGain: DEFAULTS.diffGain,
    regionOverrides: new Map()
  };

  const takesValue = new Set([
    "input", "ref", "out", "size", "black-threshold", "ink-threshold", "band",
    "max-intrusion", "crossing-min-ink", "region", "diff-pixel-threshold", "max-diff-ratio",
    "max-diff-delta", "diff-gain"
  ]);

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") return { help: true };
    if (!arg.startsWith("--")) throw new UsageError(`无法识别的参数：${arg}`);
    const key = arg.slice(2);
    if (key === "json") {
      opts.json = true;
      continue;
    }
    if (!takesValue.has(key)) throw new UsageError(`未知参数：${arg}`);
    const raw = argv[++i];
    if (raw === undefined) throw new UsageError(`参数 ${arg} 缺少取值`);

    switch (key) {
      case "input":
        opts.inputs.push(raw);
        break;
      case "ref":
        opts.ref = raw;
        break;
      case "out":
        opts.out = raw;
        break;
      case "size":
        opts.size = parseSize(raw);
        break;
      case "black-threshold":
        opts.blackLuma = parseNumberOption("black-threshold", raw, { min: 0, max: 255 });
        break;
      case "ink-threshold":
        opts.inkLuma = parseNumberOption("ink-threshold", raw, { min: 0, max: 255 });
        break;
      case "band":
        opts.band = parseBand(raw);
        break;
      case "max-intrusion":
        opts.maxIntrusion = parseNumberOption("max-intrusion", raw, { min: 0, max: 1 });
        break;
      case "crossing-min-ink":
        opts.crossingMinInk = parseNumberOption("crossing-min-ink", raw, { min: 0, max: 1e9 });
        break;
      case "diff-pixel-threshold":
        opts.diffPixelDelta = parseNumberOption("diff-pixel-threshold", raw, { min: 0, max: 255 });
        break;
      case "max-diff-ratio":
        opts.maxDiffRatio = parseNumberOption("max-diff-ratio", raw, { min: 0, max: 1 });
        break;
      case "max-diff-delta":
        opts.maxDiffDelta = parseNumberOption("max-diff-delta", raw, { min: 0, max: 255 });
        break;
      case "diff-gain":
        opts.diffGain = parseNumberOption("diff-gain", raw, { min: 1, max: 255 });
        break;
      case "region": {
        const ids = new Set(defaultRegions(opts.size).map(region => region.id));
        const parsed = parseRegion(raw, ids);
        opts.regionOverrides.set(parsed.id, parsed.rect);
        break;
      }
    }
  }

  if (!opts.inputs.length) throw new UsageError("缺少 --input（待审计 PNG）");
  if (opts.ref && opts.inputs.length > 1) {
    throw new UsageError("多张 --input 时不能使用 --ref（参考图只能对应单张截图）");
  }
  if (opts.inkLuma <= opts.blackLuma) {
    throw new UsageError(
      `--ink-threshold(${opts.inkLuma}) 必须大于 --black-threshold(${opts.blackLuma})，否则黑边会同时算作 ink`
    );
  }
  if (opts.band.top < 0 || opts.band.bottom >= opts.size.height) {
    throw new UsageError(`--band ${opts.band.top}-${opts.band.bottom} 超出画面高度 ${opts.size.height}`);
  }
  for (const [id, rect] of opts.regionOverrides) {
    if (rect.x1 >= opts.size.width || rect.y1 >= opts.size.height) {
      throw new UsageError(
        `--region ${id} 超出画面 ${opts.size.width}×${opts.size.height}：` +
        `${rect.x0},${rect.y0},${rect.x1},${rect.y1}`
      );
    }
  }
  return opts;
}

/* ----------------------------- 文件与输出路径 ----------------------------- */

function assertFile(file, flag) {
  let stat;
  try {
    stat = fs.statSync(file);
  } catch {
    throw new InputError(`${flag} 文件不存在：${file}`);
  }
  if (!stat.isFile()) throw new InputError(`${flag} 不是文件：${file}`);
}

function resolveOutBase(raw) {
  let base = path.resolve(raw || path.join("out", "shot-audit"));
  if (/\.(json|md)$/i.test(base)) base = base.replace(/\.(json|md)$/i, "");
  if (fs.existsSync(base) && fs.statSync(base).isDirectory()) {
    base = path.join(base, "shot-audit");
  }
  return base;
}

/* ----------------------------- PNG 解码 ----------------------------- */

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  return pb <= pc ? b : c;
}

/**
 * 解 PNG：仅支持 8-bit / 16-bit、非隔行、RGB(2) / RGBA(6)。
 * 统一输出 8-bit RGB（16-bit 取高字节降位，alpha 忽略）。
 * palette / 灰度 / 隔行等一律明确报错，不猜格式、不静默错算。
 */
export function decodePng(buf, label = "PNG") {
  if (buf.length < 8 || PNG_SIGNATURE.some((byte, i) => buf[i] !== byte)) {
    throw new InputError(`${label} 不是合法的 PNG 文件`);
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let compression = 0;
  let filterMethod = 0;
  let interlace = 0;
  let hasIhdr = false;
  const idat = [];

  while (offset + 8 <= buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.toString("latin1", offset + 4, offset + 8);
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > buf.length) throw new InputError(`${label} 的 PNG 分块越界（${type}）`);

    if (type === "IHDR") {
      if (length < 13) throw new InputError(`${label} 的 IHDR 长度异常：${length}`);
      width = buf.readUInt32BE(dataStart);
      height = buf.readUInt32BE(dataStart + 4);
      bitDepth = buf[dataStart + 8];
      colorType = buf[dataStart + 9];
      compression = buf[dataStart + 10];
      filterMethod = buf[dataStart + 11];
      interlace = buf[dataStart + 12];
      hasIhdr = true;
    } else if (type === "IDAT") {
      idat.push(buf.subarray(dataStart, dataEnd));
    } else if (type === "IEND") {
      break;
    }
    offset = dataEnd + 4;
  }

  if (!hasIhdr || !width || !height) throw new InputError(`${label} 缺少有效 IHDR`);
  if (bitDepth !== 8 && bitDepth !== 16) {
    throw new InputError(`${label} 为 ${bitDepth}-bit PNG，仅支持 8-bit / 16-bit`);
  }
  if (colorType !== 2 && colorType !== 6) {
    const names = { 0: "灰度", 3: "调色板", 4: "灰度+Alpha" };
    throw new InputError(
      `${label} 为颜色类型 ${colorType}（${names[colorType] || "未知"}），仅支持 RGB(2) / RGBA(6)`
    );
  }
  if (compression !== 0 || filterMethod !== 0) {
    throw new InputError(`${label} 使用了不支持的 PNG 压缩/过滤方法（${compression}/${filterMethod}）`);
  }
  if (interlace !== 0) throw new InputError(`${label} 是隔行 PNG，暂不支持；请另存为非隔行`);
  if (!idat.length) throw new InputError(`${label} 缺少 IDAT`);

  let raw;
  try {
    raw = zlib.inflateSync(Buffer.concat(idat));
  } catch (err) {
    throw new InputError(`${label} 的 IDAT 解压失败：${err.message}`);
  }

  const channels = colorType === 6 ? 4 : 3;
  const bytesPerSample = bitDepth / 8;
  const bpp = channels * bytesPerSample;
  const rowBytes = width * bpp;
  const expected = (rowBytes + 1) * height;
  if (raw.length < expected) {
    throw new InputError(`${label} 的像素数据不足：需要 ${expected} 字节，实际 ${raw.length}`);
  }

  const pixels = new Uint8Array(rowBytes * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (rowBytes + 1)];
    const src = y * (rowBytes + 1) + 1;
    const dst = y * rowBytes;
    for (let x = 0; x < rowBytes; x++) {
      const value = raw[src + x];
      const left = x >= bpp ? pixels[dst + x - bpp] : 0;
      const up = y > 0 ? pixels[dst - rowBytes + x] : 0;
      const upLeft = y > 0 && x >= bpp ? pixels[dst - rowBytes + x - bpp] : 0;
      let out;
      if (filter === 0) out = value;
      else if (filter === 1) out = value + left;
      else if (filter === 2) out = value + up;
      else if (filter === 3) out = value + ((left + up) >> 1);
      else if (filter === 4) out = value + paeth(left, up, upLeft);
      else throw new InputError(`${label} 的 PNG 行过滤器类型非法：${filter}`);
      pixels[dst + x] = out & 0xff;
    }
  }

  const rgb = new Uint8Array(width * height * 3);
  for (let p = 0, src = 0, dst = 0; p < width * height; p++, src += bpp, dst += 3) {
    rgb[dst] = pixels[src];
    rgb[dst + 1] = pixels[src + bytesPerSample];
    rgb[dst + 2] = pixels[src + bytesPerSample * 2];
  }

  return { width, height, bitDepth, colorType, rgb };
}

/* ----------------------------- PNG 编码 ----------------------------- */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "latin1");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

/** 8-bit RGB 编码，无过滤（filter 0），供差异图输出。 */
export function encodePng(width, height, rgb) {
  const stride = width * 3;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    Buffer.from(rgb.buffer, rgb.byteOffset + y * stride, stride).copy(raw, y * (stride + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from(PNG_SIGNATURE),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    pngChunk("IEND", Buffer.alloc(0))
  ]);
}

/* ----------------------------- 像素统计 ----------------------------- */

function computeLuma(img) {
  const { width, height, rgb } = img;
  const luma = new Float32Array(width * height);
  for (let p = 0, i = 0; p < luma.length; p++, i += 3) {
    luma[p] = 0.2126 * rgb[i] + 0.7152 * rgb[i + 1] + 0.0722 * rgb[i + 2];
  }
  return luma;
}

function scanEdges(luma, width, height, blackLuma) {
  const isBlack = value => value <= blackLuma;

  let top = 0;
  for (; top < height; top++) {
    let black = true;
    const row = top * width;
    for (let x = 0; x < width; x++) {
      if (!isBlack(luma[row + x])) {
        black = false;
        break;
      }
    }
    if (!black) break;
  }

  let bottom = 0;
  for (; bottom < height; bottom++) {
    const y = height - 1 - bottom;
    let black = true;
    const row = y * width;
    for (let x = 0; x < width; x++) {
      if (!isBlack(luma[row + x])) {
        black = false;
        break;
      }
    }
    if (!black) break;
  }

  let left = 0;
  for (; left < width; left++) {
    let black = true;
    for (let y = 0; y < height; y++) {
      if (!isBlack(luma[y * width + left])) {
        black = false;
        break;
      }
    }
    if (!black) break;
  }

  let right = 0;
  for (; right < width; right++) {
    const x = width - 1 - right;
    let black = true;
    for (let y = 0; y < height; y++) {
      if (!isBlack(luma[y * width + x])) {
        black = false;
        break;
      }
    }
    if (!black) break;
  }

  return { top, bottom, left, right };
}

function cornerMean(luma, width, height, originX, originY) {
  let sum = 0;
  let count = 0;
  for (let y = originY; y < originY + 3; y++) {
    for (let x = originX; x < originX + 3; x++) {
      if (x >= 0 && x < width && y >= 0 && y < height) {
        sum += luma[y * width + x];
        count++;
      }
    }
  }
  return count ? round2(sum / count) : null;
}

function scanCorners(luma, width, height) {
  return {
    topLeft: cornerMean(luma, width, height, 0, 0),
    topRight: cornerMean(luma, width, height, width - 3, 0),
    bottomLeft: cornerMean(luma, width, height, 0, height - 3),
    bottomRight: cornerMean(luma, width, height, width - 3, height - 3)
  };
}

function scanInk(luma, width, height, inkLuma) {
  let count = 0;
  let minX = width;
  let maxX = -1;
  let minY = height;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      if (luma[row + x] > inkLuma) {
        count++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const bbox = count ? { minX, maxX, minY, maxY } : null;
  return {
    count,
    ratio: count / (width * height),
    bbox
  };
}

function rowInkCount(luma, width, y, x0, x1, inkLuma) {
  let count = 0;
  for (let x = x0; x <= x1; x++) if (luma[y * width + x] > inkLuma) count++;
  return count;
}

function columnInkCount(luma, width, x, y0, y1, inkLuma) {
  let count = 0;
  for (let y = y0; y <= y1; y++) if (luma[y * width + x] > inkLuma) count++;
  return count;
}

/**
 * 保留区统计：
 *  - inkRatio / maxLuma 覆盖整个矩形；
 *  - 四边各看「内侧 1px 线」和「外侧 1px 线」的 ink 数；
 *  - crossed = 内外两侧同时有 ink（内容跨过该边界）；贴画面外沿的一侧记 null。
 */
function scanRegion(luma, width, height, region, inkLuma, crossingMinInk) {
  const x0 = Math.max(0, region.rect.x0);
  const y0 = Math.max(0, region.rect.y0);
  const x1 = Math.min(width - 1, region.rect.x1);
  const y1 = Math.min(height - 1, region.rect.y1);

  const side = (insideCount, outsideCount) => ({
    insideInk: insideCount,
    outsideInk: outsideCount,
    crossed: outsideCount !== null && insideCount > crossingMinInk && outsideCount > crossingMinInk
  });
  const emptySides = () => ({
    left: side(0, null),
    right: side(0, null),
    top: side(0, null),
    bottom: side(0, null)
  });

  if (x0 > x1 || y0 > y1) {
    return {
      id: region.id,
      label: region.label,
      rect: { ...region.rect },
      effectiveRect: { x0, y0, x1, y1 },
      area: 0,
      inkCount: 0,
      inkRatio: 0,
      maxLuma: 0,
      crossedSides: [],
      sides: emptySides()
    };
  }

  let inkCount = 0;
  let maxLuma = 0;
  for (let y = y0; y <= y1; y++) {
    const row = y * width;
    for (let x = x0; x <= x1; x++) {
      const value = luma[row + x];
      if (value > maxLuma) maxLuma = value;
      if (value > inkLuma) inkCount++;
    }
  }

  const leftInside = columnInkCount(luma, width, x0, y0, y1, inkLuma);
  const leftOutside = x0 > 0 ? columnInkCount(luma, width, x0 - 1, y0, y1, inkLuma) : null;
  const rightInside = columnInkCount(luma, width, x1, y0, y1, inkLuma);
  const rightOutside = x1 < width - 1 ? columnInkCount(luma, width, x1 + 1, y0, y1, inkLuma) : null;
  const topInside = rowInkCount(luma, width, y0, x0, x1, inkLuma);
  const topOutside = y0 > 0 ? rowInkCount(luma, width, y0 - 1, x0, x1, inkLuma) : null;
  const bottomInside = rowInkCount(luma, width, y1, x0, x1, inkLuma);
  const bottomOutside = y1 < height - 1 ? rowInkCount(luma, width, y1 + 1, x0, x1, inkLuma) : null;

  const sides = {
    left: side(leftInside, leftOutside),
    right: side(rightInside, rightOutside),
    top: side(topInside, topOutside),
    bottom: side(bottomInside, bottomOutside)
  };
  const crossedSides = Object.entries(sides).filter(([, value]) => value.crossed).map(([name]) => name);
  const area = (x1 - x0 + 1) * (y1 - y0 + 1);

  return {
    id: region.id,
    label: region.label,
    rect: { ...region.rect },
    effectiveRect: { x0, y0, x1, y1 },
    area,
    inkCount,
    inkRatio: inkCount / area,
    maxLuma: round2(maxLuma),
    crossedSides,
    sides
  };
}

/**
 * ΔRGB 口径：单像素取三通道绝对差的最大值。
 * 差异图为「增益放大」的伪彩图（R = min(255, ΔRGB × gain)），不是空间放大。
 */
function diffImages(a, b, width, height, pixelDelta, gain) {
  const total = width * height;
  const image = new Uint8Array(total * 3);
  let maxDelta = 0;
  let sum = 0;
  let diffCount = 0;

  for (let p = 0, i = 0; p < total; p++, i += 3) {
    const dr = Math.abs(a.rgb[i] - b.rgb[i]);
    const dg = Math.abs(a.rgb[i + 1] - b.rgb[i + 1]);
    const db = Math.abs(a.rgb[i + 2] - b.rgb[i + 2]);
    const delta = dr > dg ? (dr > db ? dr : db) : (dg > db ? dg : db);
    if (delta > maxDelta) maxDelta = delta;
    sum += delta;
    if (delta > pixelDelta) diffCount++;
    image[i] = Math.min(255, Math.round(delta * gain));
    image[i + 1] = 0;
    image[i + 2] = 0;
  }

  return {
    maxDelta,
    meanDelta: round4(sum / total),
    diffPixelCount: diffCount,
    diffPixelRatio: diffCount / total,
    image
  };
}

/* ----------------------------- 报告 ----------------------------- */

function round2(value) {
  return Math.round(value * 100) / 100;
}

function round4(value) {
  return Math.round(value * 10000) / 10000;
}

function pct(value, digits = 3) {
  return `${(value * 100).toFixed(digits)}%`;
}

function thresholdRecord(value, source, note) {
  return { value, source, note };
}

function buildThresholds(opts) {
  const note = "默认值为建议值，可用参数覆盖；不是仓库内已冻结的验收标准。";
  const isDefault = (key, value) => value === DEFAULTS[key] ? "default-suggestion" : "user";
  return {
    note,
    blackLuma: thresholdRecord(
      opts.blackLuma,
      isDefault("blackLuma", opts.blackLuma),
      "luma ≤ 该值的整行/整列视为黑边"
    ),
    inkLuma: thresholdRecord(
      opts.inkLuma,
      isDefault("inkLuma", opts.inkLuma),
      "luma > 该值的像素视为 ink"
    ),
    band: {
      value: { top: opts.band.top, bottom: opts.band.bottom },
      source: opts.band.top === DEFAULTS.bandTop && opts.band.bottom === DEFAULTS.bandBottom
        ? "default-suggestion"
        : "user",
      note: "内容带上下沿；来自 render/surge/core.js 的系统带边界 y48 / y236"
    },
    maxIntrusion: thresholdRecord(
      opts.maxIntrusion,
      isDefault("maxIntrusion", opts.maxIntrusion),
      "保留区允许的 ink 占比上限"
    ),
    crossingMinInk: thresholdRecord(
      opts.crossingMinInk,
      isDefault("crossingMinInk", opts.crossingMinInk),
      "四边越界判定所需的单侧 ink 像素下限"
    ),
    diffPixelDelta: thresholdRecord(
      opts.diffPixelDelta,
      isDefault("diffPixelDelta", opts.diffPixelDelta),
      "单像素 ΔRGB 超过该值才算差异像素"
    ),
    maxDiffRatio: thresholdRecord(
      opts.maxDiffRatio,
      isDefault("maxDiffRatio", opts.maxDiffRatio),
      "允许的差异像素占比上限"
    ),
    maxDiffDelta: thresholdRecord(
      opts.maxDiffDelta,
      isDefault("maxDiffDelta", opts.maxDiffDelta),
      "允许的 max ΔRGB 上限"
    ),
    diffGain: thresholdRecord(
      opts.diffGain,
      isDefault("diffGain", opts.diffGain),
      "差异图亮度增益（非空间放大）"
    )
  };
}

function auditImage(file, img, opts, ref) {
  const { width, height } = img;
  if (width !== opts.size.width || height !== opts.size.height) {
    throw new InputError(
      `尺寸不符：${path.basename(file)} 实际 ${width}×${height}，期望 ${opts.size.width}×${opts.size.height}`
    );
  }
  const luma = computeLuma(img);
  const failures = [];

  const edges = scanEdges(luma, width, height, opts.blackLuma);
  const corners = scanCorners(luma, width, height);
  const edgesPass = edges.top === 0 && edges.bottom === 0 && edges.left === 0 && edges.right === 0;
  if (!edgesPass) {
    const bad = Object.entries(edges)
      .filter(([, thickness]) => thickness > 0)
      .map(([name, thickness]) => `${name}=${thickness}px`);
    failures.push(`四边黑边厚度 > 0：${bad.join(" / ")}`);
  }

  const ink = scanInk(luma, width, height, opts.inkLuma);
  const bandInside = Boolean(
    ink.bbox && ink.bbox.minY >= opts.band.top && ink.bbox.maxY <= opts.band.bottom
  );
  if (!ink.bbox) {
    failures.push(`ink 包围盒为空（luma > ${opts.inkLuma} 的像素为 0）`);
  } else if (!bandInside) {
    failures.push(
      `ink 包围盒超出内容带 y${opts.band.top}–${opts.band.bottom}：` +
      `y ${ink.bbox.minY}–${ink.bbox.maxY}`
    );
  }

  const regions = opts.regions.map(region => {
    const stats = scanRegion(luma, width, height, region, opts.inkLuma, opts.crossingMinInk);
    const gate = region.kind !== "reference";
    const pass = gate
      ? stats.inkRatio <= opts.maxIntrusion && stats.crossedSides.length === 0
      : null;
    if (gate && stats.inkRatio > opts.maxIntrusion) {
      failures.push(
        `${stats.label}（${stats.id}）侵入率 ${pct(stats.inkRatio)} > ${pct(opts.maxIntrusion)}`
      );
    }
    if (gate && stats.crossedSides.length) {
      failures.push(
        `${stats.label}（${stats.id}）内容越过边界：${stats.crossedSides.join(" / ")}`
      );
    }
    return { ...stats, kind: region.kind || "gate", gate, pass };
  });

  let diff = null;
  if (ref) {
    if (ref.width !== width || ref.height !== height) {
      throw new InputError(
        `参考图尺寸不一致：参考 ${ref.width}×${ref.height}，截图 ${width}×${height}；必须同尺寸才能逐像素比`
      );
    }
    const stats = diffImages(img, ref, width, height, opts.diffPixelDelta, opts.diffGain);
    const pass = stats.diffPixelRatio <= opts.maxDiffRatio && stats.maxDelta <= opts.maxDiffDelta;
    if (stats.diffPixelRatio > opts.maxDiffRatio) {
      failures.push(
        `差异像素占比 ${pct(stats.diffPixelRatio)} > ${pct(opts.maxDiffRatio)}`
      );
    }
    if (stats.maxDelta > opts.maxDiffDelta) {
      failures.push(`max ΔRGB ${stats.maxDelta} > ${opts.maxDiffDelta}`);
    }
    diff = {
      ref: path.resolve(opts.ref),
      pixelThreshold: opts.diffPixelDelta,
      maxDelta: stats.maxDelta,
      meanDelta: stats.meanDelta,
      diffPixelCount: stats.diffPixelCount,
      diffPixelRatio: stats.diffPixelRatio,
      gain: opts.diffGain,
      pass,
      image: stats.image
    };
  }

  return {
    file: path.resolve(file),
    fileName: path.basename(file),
    width,
    height,
    sizeOk: true,
    edges: { ...edges, pass: edgesPass },
    corners,
    ink: {
      threshold: opts.inkLuma,
      count: ink.count,
      ratio: ink.ratio,
      bbox: ink.bbox,
      band: {
        top: opts.band.top,
        bottom: opts.band.bottom,
        inside: bandInside
      },
      pass: Boolean(ink.bbox) && bandInside
    },
    reserved: regions,
    diff,
    status: failures.length ? "fail" : "pass",
    failures
  };
}

function buildMarkdown(report) {
  const lines = [];
  const verdict = report.status === "pass" ? "PASS" : "FAIL";
  lines.push("# 远端屏副屏截图审计", "");
  lines.push("| 项 | 值 |", "| --- | --- |");
  lines.push(`| 结论 | **${verdict}** |`);
  lines.push(`| 生成时间 | ${report.generatedAt} |`);
  lines.push(`| 工具 | shot-audit ${report.version} |`);
  lines.push(`| 期望尺寸 | ${report.expected.width}×${report.expected.height} |`);
  lines.push(`| 审计张数 | ${report.images.length} |`);
  lines.push("");

  lines.push("## 总表", "");
  lines.push("| 截图 | 尺寸 | 黑边 | ink 带 | 保留区 | 参考差 | 结论 |");
  lines.push("| --- | --- | --- | --- | --- | --- | --- |");
  for (const image of report.images) {
    const reservedPass = image.reserved.filter(region => region.gate).every(region => region.pass);
    const diffCell = image.diff ? (image.diff.pass ? "PASS" : "FAIL") : "—";
    lines.push(
      `| ${image.fileName} | ${image.width}×${image.height} | ${image.edges.pass ? "PASS" : "FAIL"} | ` +
      `${image.ink.pass ? "PASS" : "FAIL"} | ${reservedPass ? "PASS" : "FAIL"} | ${diffCell} | ` +
      `**${image.status === "pass" ? "PASS" : "FAIL"}** |`
    );
  }
  lines.push("");

  for (const image of report.images) {
    lines.push(`## ${image.fileName}`, "");
    lines.push(`- 路径：\`${image.file}\``);
    lines.push(`- 尺寸：${image.width}×${image.height}（${image.sizeOk ? "符合" : "不符合"}）`);
    lines.push(`- 结论：**${image.status === "pass" ? "PASS" : "FAIL"}**`);
    if (image.failures.length) {
      lines.push("");
      lines.push("失败项：", "");
      for (const failure of image.failures) lines.push(`- ${failure}`);
    }
    lines.push("");

    lines.push("### 1. 尺寸", "");
    lines.push("| 实际 | 期望 | 结论 |", "| --- | --- | --- |");
    lines.push(
      `| ${image.width}×${image.height} | ${report.expected.width}×${report.expected.height} | ` +
      `${image.sizeOk ? "PASS" : "FAIL"} |`
    );
    lines.push("");

    lines.push("### 2. 四边黑边", "");
    lines.push(`判定：整行/整列所有像素 luma ≤ ${report.thresholds.blackLuma.value} 视为黑。`, "");
    lines.push("| 边 | 连续黑像素厚度 | 结论 |", "| --- | --- | --- |");
    for (const [name, label] of [["top", "上"], ["bottom", "下"], ["left", "左"], ["right", "右"]]) {
      lines.push(`| ${label} | ${image.edges[name]} px | ${image.edges[name] === 0 ? "PASS" : "FAIL"} |`);
    }
    lines.push("");
    lines.push("四角 3×3 区域平均 luma：", "");
    lines.push("| 左上 | 右上 | 左下 | 右下 |", "| --- | --- | --- | --- |");
    lines.push(
      `| ${image.corners.topLeft} | ${image.corners.topRight} | ` +
      `${image.corners.bottomLeft} | ${image.corners.bottomRight} |`
    );
    lines.push("");

    lines.push("### 3. 内容带 ink 包围盒", "");
    lines.push(`判定：luma > ${image.ink.threshold} 视为 ink。`, "");
    lines.push("| 项 | 值 |", "| --- | --- |");
    lines.push(`| ink 像素数 | ${image.ink.count} |`);
    lines.push(`| ink 占全图 | ${pct(image.ink.ratio)} |`);
    if (image.ink.bbox) {
      const b = image.ink.bbox;
      lines.push(`| min / max x | ${b.minX} / ${b.maxX} |`);
      lines.push(`| min / max y | ${b.minY} / ${b.maxY} |`);
    } else {
      lines.push("| bbox | 无 ink |");
    }
    lines.push(
      `| 是否落在 y${image.ink.band.top}–${image.ink.band.bottom} | ` +
      `${image.ink.band.inside ? "是" : "否"} |`
    );
    lines.push("");

    lines.push("### 4. 保留区与参考指标", "");
    lines.push(
      "判定：`gate` 区域 ink 占比 ≤ " + pct(report.thresholds.maxIntrusion.value) +
      "，且四边均无「内外两侧 ink 均 > " + report.thresholds.crossingMinInk.value + "px」的越界。" +
      "`reference` 区域只给数值，不参与 PASS/FAIL。", ""
    );
    lines.push("| 区域 | 类型 | 矩形 (x0,y0,x1,y1) | ink 像素 | ink 占比 | 最大 luma | 越界边 | 结论 |");
    lines.push("| --- | --- | --- | --- | --- | --- | --- | --- |");
    for (const region of image.reserved) {
      const rect = region.rect;
      const conclusion = region.gate ? (region.pass ? "PASS" : "FAIL") : "参考";
      lines.push(
        `| ${region.label} | ${region.gate ? "gate" : "reference"} | ` +
        `${rect.x0},${rect.y0},${rect.x1},${rect.y1} | ${region.inkCount} | ` +
        `${pct(region.inkRatio)} | ${region.maxLuma} | ` +
        `${region.crossedSides.length ? region.crossedSides.join(" / ") : "无"} | ` +
        `${conclusion} |`
      );
    }
    lines.push("");

    if (image.diff) {
      const d = image.diff;
      lines.push("### 5. 与参考图差异", "");
      lines.push(`参考图：\`${d.ref}\``, "");
      lines.push("| 项 | 值 |", "| --- | --- |");
      lines.push(`| max ΔRGB | ${d.maxDelta} |`);
      lines.push(`| mean ΔRGB | ${d.meanDelta} |`);
      lines.push(`| 差异像素数 / 占比 | ${d.diffPixelCount} / ${pct(d.diffPixelRatio)} |`);
      lines.push(`| 差异像素判定阈值 | ΔRGB > ${d.pixelThreshold} |`);
      lines.push(`| 差异图增益 | ×${d.gain}（伪彩，非空间放大） |`);
      lines.push(`| 结论 | ${d.pass ? "PASS" : "FAIL"} |`);
      lines.push("");
      lines.push(`差异图：\`${report.outputs.diff}\``);
      lines.push("");
    }
  }

  lines.push("## 阈值与口径", "");
  lines.push(`> ${report.thresholds.note}`, "");
  lines.push("| 阈值 | 值 | 来源 | 说明 |", "| --- | --- | --- | --- |");
  const t = report.thresholds;
  const rows = [
    ["blackLuma", t.blackLuma, "黑边 luma 上限"],
    ["inkLuma", t.inkLuma, "ink luma 下限"],
    ["band", { value: `${t.band.value.top}-${t.band.value.bottom}`, source: t.band.source }, t.band.note],
    ["maxIntrusion", t.maxIntrusion, "保留区 ink 占比上限"],
    ["crossingMinInk", t.crossingMinInk, "四边越界判定的单侧 ink 下限"],
    ["diffPixelDelta", t.diffPixelDelta, "差异像素 ΔRGB 阈值"],
    ["maxDiffRatio", t.maxDiffRatio, "差异像素占比上限"],
    ["maxDiffDelta", t.maxDiffDelta, "max ΔRGB 上限"],
    ["diffGain", t.diffGain, "差异图增益"]
  ];
  for (const [name, record, note] of rows) {
    const value = typeof record === "object" && "value" in record ? record.value : record;
    const source = typeof record === "object" && "source" in record ? record.source : "—";
    lines.push(`| ${name} | ${value} | ${source} | ${note} |`);
  }
  lines.push("");

  lines.push("## 口径说明", "");
  for (const note of report.notes) lines.push(`- ${note}`);
  lines.push("");
  return lines.join("\n");
}

/* ----------------------------- 主流程 ----------------------------- */

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    process.stdout.write(USAGE);
    return 0;
  }

  const started = Date.now();
  const regions = defaultRegions(opts.size).map(region => {
    const override = opts.regionOverrides.get(region.id);
    return override ? { ...region, rect: override } : region;
  });
  opts.regions = regions;

  for (const file of opts.inputs) assertFile(file, "--input");
  if (opts.ref) assertFile(opts.ref, "--ref");

  const base = resolveOutBase(opts.out);
  const ref = opts.ref ? decodePng(fs.readFileSync(opts.ref), path.basename(opts.ref)) : null;
  const images = [];

  for (const file of opts.inputs) {
    const img = decodePng(fs.readFileSync(file), path.basename(file));
    const result = auditImage(file, img, opts, ref);
    let diffPath = null;
    if (result.diff) {
      diffPath = `${base}-diff-x${opts.diffGain}.png`;
      fs.mkdirSync(path.dirname(diffPath), { recursive: true });
      fs.writeFileSync(diffPath, encodePng(img.width, img.height, result.diff.image));
      delete result.diff.image;
      result.diff.output = diffPath;
    }
    images.push(result);
  }

  const status = images.every(image => image.status === "pass") ? "pass" : "fail";
  const report = {
    tool: "shot-audit",
    version: VERSION,
    generatedAt: new Date().toISOString(),
    status,
    expected: { ...opts.size },
    inputs: opts.inputs.map(file => path.resolve(file)),
    ref: opts.ref ? path.resolve(opts.ref) : null,
    thresholds: buildThresholds(opts),
    regions: regions.map(region => ({
      id: region.id,
      label: region.label,
      kind: region.kind,
      rect: region.rect
    })),
    images,
    outputs: {
      json: `${base}.json`,
      markdown: `${base}.md`,
      diff: opts.ref ? `${base}-diff-x${opts.diffGain}.png` : null
    },
    notes: [
      "四边黑边：从画面外沿向内逐行/逐列扫描，整行或整列所有像素 luma ≤ blackLuma 才算 1px 黑边；遇到任一非黑像素即停止。",
      "四角 3×3 均值：取角落 3×3 共 9 像素的 luma 算术平均，仅作数值参考，不单独判 FAIL。",
      "ink：luma > inkLuma 的像素；包围盒 y 必须落在内容带内，超出即 FAIL。",
      "保留区越界：对矩形四边各取内侧 1px 线与外侧 1px 线，两侧 ink 数均 > crossingMinInk 记该边 crossed；贴画面外沿的一侧不参与判定。",
      "区域分两类：gate 参与 PASS/FAIL；reference 只给数值，不参与判定。speed 是 BAY 让位判据（x≤300, y60–200），left-bottom 是 BAR 让位判据（x40–404, y218–236）；left-instrument（x0–1042, y48–236）与 left-bottom-wide（x0–600, y200–236）是参考指标。",
      "speed 的 BAY 口径出处：content/entries/remote-screen/fs-surge-film.md §2（原文第 37 行）；§4 是视觉语言，不是让位窗定义。",
      "ΔRGB = max(|ΔR|, |ΔG|, |ΔB|)；差异图是 ΔRGB × 增益的伪彩图（红通道），不是空间 16× 放大。",
      "PNG 仅支持 8/16-bit、非隔行、RGB/RGBA；16-bit 取高字节降到 8-bit，alpha 忽略，不读 ICC 色彩配置。",
      `所有阈值默认值均为建议值，可用参数覆盖；本次运行见 thresholds 与 command。`
    ],
    command: [process.execPath, ...process.argv.slice(1)],
    elapsedMs: Date.now() - started
  };

  fs.mkdirSync(path.dirname(base), { recursive: true });
  fs.writeFileSync(`${base}.json`, JSON.stringify(report, null, 2) + "\n", "utf8");
  fs.writeFileSync(`${base}.md`, buildMarkdown(report), "utf8");

  if (opts.json) {
    process.stdout.write(JSON.stringify(report, null, 2) + "\n");
  } else {
    const verdict = status === "pass" ? "PASS" : "FAIL";
    process.stdout.write(
      `${verdict}  images=${images.length}  ` +
      `edge=${images.every(image => image.edges.pass) ? "ok" : "bad"}  ` +
      `ink=${images.every(image => image.ink.pass) ? "ok" : "bad"}  ` +
      `reserved=${images.every(image => image.reserved.filter(region => region.gate).every(region => region.pass)) ? "ok" : "bad"}` +
      `${opts.ref ? `  diff=${images[0].diff.pass ? "ok" : "bad"}` : ""}\n`
    );
    for (const image of images) {
      process.stdout.write(
        `  ${image.fileName}: ${image.width}×${image.height}  ink ${pct(image.ink.ratio)}  ` +
        `edges ${image.edges.top}/${image.edges.bottom}/${image.edges.left}/${image.edges.right}  ` +
        `${image.status.toUpperCase()}\n`
      );
    }
    process.stdout.write(`JSON ${report.outputs.json}\nMD   ${report.outputs.markdown}\n`);
    if (report.outputs.diff) process.stdout.write(`DIFF ${report.outputs.diff}\n`);
  }

  return status === "pass" ? 0 : 1;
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
