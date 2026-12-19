#!/usr/bin/env node
/* 诊断用：用与 check-visual-gates 相同的 Chrome 启动参数渲染 surge-film t=12s，输出 PNG 与字体/版本指标 */
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import http from "node:http";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SERVE = path.join(ROOT, "render");
const OUT = path.resolve(process.argv[2] || path.join(ROOT, "ci-render-env"));
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2" };

function findChrome() {
  const cands = [process.env.CHROME_PATH, "/opt/google/chrome/chrome", "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/local/bin/google-chrome", "/usr/local/bin/chromium"].filter(Boolean);
  for (const c of cands) if (fs.existsSync(c)) return c;
  throw new Error("no chrome");
}
function serve(dir) {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
      const file = path.join(dir, p);
      if (!file.startsWith(dir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end("nf"); return; }
      res.writeHead(200, { "content-type": MIME[path.extname(file)] || "application/octet-stream", "cache-control": "no-store" });
      fs.createReadStream(file).pipe(res);
    });
    srv.listen(0, "127.0.0.1", () => resolve({ srv, port: srv.address().port }));
  });
}
async function launch() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "render-env-"));
  const bin = findChrome();
  const args = ["--headless=new", "--disable-gpu", "--no-sandbox", "--no-first-run", "--no-default-browser-check", "--hide-scrollbars", "--force-device-scale-factor=1", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--window-size=4032,400", "about:blank"];
  const proc = spawn(bin, args, { stdio: "ignore" });
  const pf = path.join(profile, "DevToolsActivePort");
  for (let i = 0; i < 200 && !fs.existsSync(pf); i++) await new Promise(r => setTimeout(r, 100));
  if (!fs.existsSync(pf)) { proc.kill(); throw new Error("Chrome 未启动"); }
  await new Promise(r => setTimeout(r, 300));
  return { proc, profile, bin, args, port: parseInt(fs.readFileSync(pf, "utf8").split("\n")[0], 10) };
}
async function connect(port) {
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = list.find(t => t.type === "page");
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0; const pending = new Map();
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (!m.id || !pending.has(m.id)) return; const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  const evalJs = async (expression, awaitPromise = false) => {
    const r = await send("Runtime.evaluate", { expression, awaitPromise, returnByValue: true });
    if (r.exceptionDetails) throw new Error("页面异常：" + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    return r.result.value;
  };
  return { send, evalJs, close: () => ws.close() };
}
const metricExpr = `(function(){
  window.__frame(12.0);
  const d = cv.getContext('2d').getImageData(0, 0, 4032, 284).data;
  const arr = [];
  for (let y = 126; y < 152; y++) for (let x = 3110; x < 3420; x++) {
    const i = (y * 4032 + x) * 4;
    arr.push(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]);
  }
  arr.sort((a, b) => a - b);
  const q = p => arr[Math.min(arr.length - 1, Math.floor((arr.length - 1) * p))];
  const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const p99 = q(0.99), p10 = q(0.10);
  return {
    p99, p10, cr: (lin(p99) + 0.05) / (lin(p10) + 0.05),
    ua: navigator.userAgent, dpr: devicePixelRatio,
    fonts: {
      notoSC: document.fonts.check('400 20px "Noto Sans SC"'),
      notoCJKSC: document.fonts.check('400 20px "Noto Sans CJK SC"'),
      sourceHan: document.fonts.check('400 20px "Source Han Sans CN"'),
      yahei: document.fonts.check('400 20px "Microsoft YaHei"'),
      sans: document.fonts.check('400 20px sans-serif'),
      saira: document.fonts.check('400 20px "SairaWide"')
    },
    widths: (() => {
      const c = document.createElement('canvas').getContext('2d');
      const o = {};
      for (const [k, f] of [['cjk400_36_notoSC', '400 36px "Noto Sans SC"'], ['cjk400_36_sans', '400 36px sans-serif'], ['cjk400_20_notoSC', '400 20px "Noto Sans SC"'], ['saira36', '400 36px "SairaWide"']]) { c.font = f; o[k] = +c.measureText('林屿夜航雾屿').width.toFixed(2); }
      return o;
    })(),
    png: cv.toDataURL('image/png')
  };
})()`;
const main = async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await serve(SERVE);
  const chrome = await launch();
  const cdp = await connect(chrome.port);
  try {
    const bv = await cdp.send("Browser.getVersion");
    await cdp.send("Page.enable");
    await cdp.send("Page.navigate", { url: `http://127.0.0.1:${srv.port}/surge-film.html` });
    for (let i = 0; i < 300; i++) { if (await cdp.evalJs('typeof window.__init === "function"')) break; await new Promise(r => setTimeout(r, 100)); }
    await cdp.evalJs("window.__init()", true);
    const r = await cdp.evalJs(metricExpr);
    fs.writeFileSync(path.join(OUT, "surge-film@12.png"), Buffer.from(r.png.split(",")[1], "base64"));
    delete r.png;
    const env = {
      node: process.version,
      chromePath: chrome.bin,
      chromeArgs: chrome.args,
      browser: bv.product,
      protocolVersion: bv.protocolVersion,
      userAgent: bv.userAgent,
      jsVersion: bv.jsVersion,
      metrics: r
    };
    fs.writeFileSync(path.join(OUT, "env.json"), JSON.stringify(env, null, 2));
    console.log(JSON.stringify(env, null, 2));
  } finally { cdp.close(); chrome.proc.kill(); srv.srv.close(); }
};
main().catch(e => { console.error(e); process.exit(1); });
