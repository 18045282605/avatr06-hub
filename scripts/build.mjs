#!/usr/bin/env node
/**
 * 构建脚本：把 content/ 下的 Markdown 条目与附件
 * 聚合为 data/ 下的索引与全文数据，并生成 llms.txt。
 *
 * 用法：node scripts/build.mjs
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ENTRIES_DIR = path.join(ROOT, "content", "entries");
const FILES_DIR = path.join(ROOT, "content", "files");
const DATA_DIR = path.join(ROOT, "data");

const MODULES = [
  ["remote-screen", "远端屏"],
  ["hmi", "HMI 车机软件"],
  ["music", "音乐软件"],
  ["general", "通用"]
];
const MODULE_LABEL = Object.fromEntries(MODULES);
const MODULE_ORDER = new Map(MODULES.map(([token], i) => [token, i]));

const TYPES = [
  ["spec", "规范"],
  ["component", "组件"],
  ["note", "笔记"],
  ["guide", "指南"],
  ["checklist", "清单"],
  ["asset", "素材"],
  ["reference", "参考"],
  ["meta", "索引"]
];
const TYPE_LABEL = Object.fromEntries(TYPES);

function stripQuotes(value) {
  const v = String(value).trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
    return v.slice(1, -1);
  }
  return v;
}

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) return { meta: {}, body: raw.trim() };

  const meta = {};
  for (const line of match[1].split(/\r?\n/)) {
    const idx = line.indexOf(":");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    const value = line.slice(idx + 1).trim();
    if (!key) continue;

    if (value.startsWith("[") && value.endsWith("]")) {
      meta[key] = value
        .slice(1, -1)
        .split(",")
        .map((s) => stripQuotes(s))
        .filter(Boolean);
    } else if (key === "tags" || key === "files") {
      meta[key] = value
        .split(",")
        .map((s) => stripQuotes(s))
        .filter(Boolean);
    } else {
      meta[key] = stripQuotes(value);
    }
  }
  return { meta, body: raw.slice(match[0].length).trim() };
}

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(abs));
    else if (entry.isFile()) out.push(abs);
  }
  return out;
}

function toPosix(rel) {
  return rel.split(path.sep).join("/");
}

function summarize(body) {
  const lines = body.split(/\r?\n/);
  for (const line of lines) {
    const text = line.trim();
    if (!text || text.startsWith("#") || text.startsWith("---") || text.startsWith("```")) continue;
    return text.replace(/[*`>#\-]/g, "").trim().slice(0, 120);
  }
  return "";
}

function sha256File(abs) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash("sha256");
    const stream = fs.createReadStream(abs);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("end", () => resolve(hash.digest("hex")));
    stream.on("error", reject);
  });
}

function collectGitCommitTimes() {
  const times = new Map();
  let out;
  try {
    out = execFileSync(
      "git",
      ["log", "--format=@@%cI", "--name-only", "--relative", "--", "content/files"],
      { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 * 1024 * 1024 }
    );
  } catch {
    return times;
  }
  let stamp = "";
  for (const raw of out.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("@@")) {
      stamp = line.slice(2);
      continue;
    }
    if (stamp && !times.has(line)) times.set(line, new Date(stamp).toISOString());
  }
  return times;
}

function isShallowRepo() {
  try {
    return execFileSync("git", ["rev-parse", "--is-shallow-repository"], { cwd: ROOT, encoding: "utf8" }).trim() === "true";
  } catch {
    return false;
  }
}

function loadPreviousFilesModified() {
  const map = new Map();
  try {
    const prev = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "files.json"), "utf8"));
    for (const item of prev.items || []) map.set(item.id, { sha256: item.sha256, modified: item.modified });
  } catch {
    // 首次构建或旧文件不可读：退回 git log / 文件 mtime
  }
  return map;
}

async function collectFiles() {
  const items = [];
  let totalBytes = 0;
  const gitTimes = collectGitCommitTimes();
  const shallow = isShallowRepo();
  const previous = shallow ? loadPreviousFilesModified() : new Map();

  for (const abs of walk(FILES_DIR)) {
    const rel = toPosix(path.relative(FILES_DIR, abs));
    const stat = fs.statSync(abs);
    const digest = await sha256File(abs);
    totalBytes += stat.size;
    const prev = previous.get(rel);
    const modified =
      shallow && prev && prev.sha256 === digest && prev.modified
        ? prev.modified
        : gitTimes.get(`content/files/${rel}`) || stat.mtime.toISOString();
    items.push({
      id: rel,
      name: path.basename(rel),
      ext: path.extname(rel).replace(".", "").toLowerCase(),
      size_bytes: stat.size,
      sha256: digest,
      modified,
      path: `content/files/${rel}`,
      url: `/content/files/${rel}`,
      referenced_by: []
    });
  }

  items.sort((a, b) => a.id.localeCompare(b.id));
  return { items, totalBytes };
}

function collectEntries() {
  const items = [];
  const seen = new Set();

  for (const abs of walk(ENTRIES_DIR)) {
    if (!abs.endsWith(".md")) continue;
    const relFromEntries = toPosix(path.relative(ENTRIES_DIR, abs));
    const folderToken = relFromEntries.includes("/") ? relFromEntries.split("/")[0] : "general";
    const raw = fs.readFileSync(abs, "utf8");
    const { meta, body } = parseFrontmatter(raw);

    const id = (meta.id || path.basename(abs, ".md")).trim();
    if (!id) throw new Error(`缺少 id：${relFromEntries}`);
    if (seen.has(id)) throw new Error(`重复的 id：${id}（${relFromEntries}）`);
    seen.add(id);

    const moduleToken = MODULE_LABEL[meta.module] ? meta.module : MODULE_LABEL[folderToken] ? folderToken : "general";
    const typeToken = TYPE_LABEL[meta.type] ? meta.type : "note";
    const relPath = `content/entries/${relFromEntries}`;

    items.push({
      id,
      title: meta.title || id,
      module: moduleToken,
      module_label: MODULE_LABEL[moduleToken],
      type: typeToken,
      type_label: TYPE_LABEL[typeToken],
      tags: Array.isArray(meta.tags) ? meta.tags : [],
      summary: meta.summary || summarize(body),
      source: meta.source || "",
      status: meta.status || "draft",
      created: meta.created || "",
      updated: meta.updated || "",
      files: Array.isArray(meta.files) ? meta.files : [],
      path: relPath,
      url: `/${relPath}`,
      chars: body.length,
      body
    });
  }

  items.sort((a, b) => {
    const modDiff = (MODULE_ORDER.get(a.module) ?? 99) - (MODULE_ORDER.get(b.module) ?? 99);
    return modDiff !== 0 ? modDiff : a.id.localeCompare(b.id);
  });
  return items;
}

function moduleStats(entries) {
  return MODULES.map(([token, label]) => ({
    token,
    label,
    entry_count: entries.filter((e) => e.module === token).length
  }));
}

function writeJSON(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + "\n", "utf8");
}

function renderLlmsTxt({ generatedAt, entries, files, modules }) {
  const tags = [...new Set(entries.flatMap((e) => e.tags))].sort();
  const lines = [];
  lines.push("# Avatr 06 车机资料库");
  lines.push("");
  lines.push("> AI 优先的个人资料库：远端屏、HMI 车机软件、音乐软件的规范、素材与知识。");
  lines.push("> 人类页面只是浏览入口，数据全部以静态 JSON 与 Markdown 发布，无需鉴权。");
  lines.push("");
  lines.push(`生成时间：${generatedAt}`);
  lines.push("");
  lines.push("## 端点");
  lines.push("");
  lines.push("- `/data/manifest.json`：字段说明、模块/类型映射、统计与写入流程（建议首先读取）");
  lines.push("- `/data/index.json`：轻量索引，含 id、标题、模块、类型、标签、摘要、路径");
  lines.push("- `/data/entries.jsonl`：全文，一行一条 JSON，适合检索与流式读取");
  lines.push("- `/data/entries.json`：全文数组");
  lines.push("- `/data/files.json`：附件清单，含路径、类型、大小、sha256 与 URL");
  lines.push("- `/content/entries/**/*.md`：原始 Markdown 条目");
  lines.push("- `/content/files/**`：原始附件");
  lines.push("");
  lines.push("## 统计");
  lines.push("");
  lines.push(`- 条目：${entries.length}`);
  lines.push(`- 附件：${files.length}（合计 ${files.reduce((s, f) => s + f.size_bytes, 0)} 字节）`);
  lines.push(`- 标签：${tags.length}`);
  modules.forEach((m) => lines.push(`- ${m.label}：${m.entry_count} 条`));
  lines.push("");
  lines.push("## 条目字段");
  lines.push("");
  lines.push("| 字段 | 说明 |");
  lines.push("| --- | --- |");
  lines.push("| id | 稳定唯一标识，不再修改 |");
  lines.push("| title | 标题 |");
  lines.push("| module | `remote-screen` / `hmi` / `music` / `general` |");
  lines.push("| type | `spec` / `component` / `note` / `guide` / `checklist` / `asset` / `reference` / `meta` |");
  lines.push("| tags | 标签数组 |");
  lines.push("| summary | 一句话摘要 |");
  lines.push("| source | 来源 |");
  lines.push("| status | `ready` / `draft` / `sample` |");
  lines.push("| created / updated | 日期 |");
  lines.push("| files | 关联附件路径数组 |");
  lines.push("| url | 原始 Markdown 地址 |");
  lines.push("| body | 全文（仅 entries.json / entries.jsonl 中提供） |");
  lines.push("");
  lines.push("## 读取流程");
  lines.push("");
  lines.push("1. 读取 `/data/manifest.json` 或本文件，确认端点与统计。");
  lines.push("2. 用 `/data/index.json` 按模块、类型、标签、摘要筛选候选条目。");
  lines.push("3. 需要全文时读取 `/data/entries.jsonl`，或直接 GET 条目 `url` 指向的 Markdown。");
  lines.push("4. 需要附件时读取 `/data/files.json`，按 `url` 直接访问。");
  lines.push("");
  lines.push("## 写入流程");
  lines.push("");
  lines.push("1. 新建 `content/entries/<module>/<id>.md`，使用 frontmatter + Markdown 正文。");
  lines.push("2. 附件放入 `content/files/`，在 frontmatter 的 `files` 字段列出相对路径。");
  lines.push("3. 运行 `node scripts/build.mjs` 重新生成 `data/` 与 `llms.txt`。");
  lines.push("4. 重新部署站点。");
  lines.push("");
  lines.push("## 约束");
  lines.push("");
  lines.push("- id 唯一且稳定，作为引用键。");
  lines.push("- summary 必填，能独立说明内容。");
  lines.push("- 正文使用 Markdown，不写 HTML。");
  lines.push("- 不删除旧附件，迁移时保留并标注版本。");
  lines.push("");
  return lines.join("\n");
}

async function main() {
  if (!fs.existsSync(ENTRIES_DIR)) {
    throw new Error(`内容目录不存在：${ENTRIES_DIR}`);
  }

  const generatedAt = process.env.SOURCE_DATE_EPOCH
    ? new Date(Number(process.env.SOURCE_DATE_EPOCH) * 1000).toISOString()
    : new Date().toISOString();
  const entries = collectEntries();
  const { items: files, totalBytes } = await collectFiles();

  for (const entry of entries) {
    for (const ref of entry.files) {
      const target = files.find((f) => f.path === ref || f.id === ref);
      if (target && !target.referenced_by.includes(entry.id)) target.referenced_by.push(entry.id);
    }
  }

  const modules = moduleStats(entries);
  const tags = [...new Set(entries.flatMap((e) => e.tags))].sort();
  /* updated 由内容派生（取条目 frontmatter 的最大 updated 日期），不跟构建时钟/UTC 跨日漂移；
   * generated_at 仍保留构建时间并由 CI 的 -I 忽略。 */
  const contentDates = entries
    .map((e) => String(e.updated || "").trim())
    .filter((v) => /^\d{4}-\d{2}-\d{2}$/.test(v))
    .sort();
  const updatedDate = contentDates.length ? contentDates[contentDates.length - 1] : generatedAt.slice(0, 10);

  const manifest = {
    schema: "avatr06.manifest/2",
    name: "Avatr 06 车机资料库",
    description:
      "AI 优先的车机个人资料库：远端屏、HMI 车机软件与音乐软件的规范、素材与知识，以 Markdown 与静态 JSON 发布。",
    language: "zh-CN",
    generated_at: generatedAt,
    updated: updatedDate,
    counts: { entries: entries.length, files: files.length, modules: modules.length, tags: tags.length },
    endpoints: {
      manifest: "/data/manifest.json",
      index: "/data/index.json",
      entries_jsonl: "/data/entries.jsonl",
      entries_json: "/data/entries.json",
      files: "/data/files.json",
      llms: "/llms.txt"
    },
    modules,
    types: TYPES.map(([token, label]) => ({ token, label })),
    entry_schema: {
      id: "稳定唯一标识",
      title: "标题",
      module: "remote-screen | hmi | music | general",
      type: "spec | component | note | guide | checklist | asset | reference | meta",
      tags: "标签数组",
      summary: "一句话摘要",
      source: "来源",
      status: "ready | draft | sample",
      created: "创建日期",
      updated: "更新日期",
      files: "关联附件路径数组",
      path: "源文件相对路径",
      url: "原始 Markdown 地址",
      body: "全文，仅 entries.json / entries.jsonl 提供"
    },
    write_workflow: [
      "在 content/entries/<module>/ 新建 <id>.md（frontmatter + Markdown）",
      "附件放入 content/files/，并在 files 字段引用",
      "运行 node scripts/build.mjs",
      "重新部署站点"
    ],
    notes: [
      "所有数据为静态只读文件，更新需要重新构建与部署。",
      "id 唯一且稳定，是跨条目与 AI 引用的键。",
      "附件原样发布，不做压缩或转码。"
    ]
  };

  const fullEntries = {
    schema: "avatr06.entries/2",
    generated_at: generatedAt,
    count: entries.length,
    modules,
    types: manifest.types,
    items: entries
  };

  const indexItems = entries.map((e) => ({
    id: e.id,
    title: e.title,
    module: e.module,
    module_label: e.module_label,
    type: e.type,
    type_label: e.type_label,
    tags: e.tags,
    summary: e.summary,
    source: e.source,
    status: e.status,
    updated: e.updated,
    chars: e.chars,
    path: e.path,
    url: e.url
  }));

  const index = {
    schema: "avatr06.index/2",
    generated_at: generatedAt,
    count: entries.length,
    modules,
    types: manifest.types,
    tags,
    items: indexItems
  };

  const filesData = {
    schema: "avatr06.files/1",
    generated_at: generatedAt,
    count: files.length,
    total_bytes: totalBytes,
    items: files
  };

  writeJSON(path.join(DATA_DIR, "manifest.json"), manifest);
  writeJSON(path.join(DATA_DIR, "index.json"), index);
  writeJSON(path.join(DATA_DIR, "entries.json"), fullEntries);
  fs.writeFileSync(
    path.join(DATA_DIR, "entries.jsonl"),
    entries.map((e) => JSON.stringify(e)).join("\n") + "\n",
    "utf8"
  );
  writeJSON(path.join(DATA_DIR, "files.json"), filesData);

  fs.writeFileSync(
    path.join(ROOT, "llms.txt"),
    renderLlmsTxt({ generatedAt, entries, files, modules }),
    "utf8"
  );

  console.log(
    `构建完成：${entries.length} 条内容，${files.length} 个附件（${(totalBytes / 1024).toFixed(2)} KB），${tags.length} 个标签`
  );
}

main().catch((err) => {
  console.error("构建失败：" + err.message);
  process.exit(1);
});
