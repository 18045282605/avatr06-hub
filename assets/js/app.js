(function () {
  "use strict";

  var state = {
    entries: [],
    files: [],
    modules: [],
    types: [],
    entriesLoaded: false,
    filesLoaded: false,
    module: "全部",
    query: ""
  };

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function inlineMd(text) {
    return escapeHtml(text)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  }

  function formatBytes(bytes) {
    var n = Number(bytes) || 0;
    if (n < 1024) return n + " B";
    var units = ["KB", "MB", "GB", "TB"];
    var value = n;
    var unit = -1;
    while (value >= 1024 && unit < units.length - 1) {
      value /= 1024;
      unit += 1;
    }
    return parseFloat(value.toFixed(2)) + " " + units[unit];
  }

  function baseOrigin() {
    return /^https?:$/.test(location.protocol) ? location.origin : "";
  }

  function fullUrl(path) {
    return baseOrigin() + path;
  }

  function copyText(text, btn) {
    var done = function () {
      if (!btn) return;
      var original = btn.textContent;
      btn.textContent = "已复制";
      btn.classList.add("done");
      setTimeout(function () {
        btn.textContent = original;
        btn.classList.remove("done");
      }, 1600);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text); done(); });
    } else {
      fallbackCopy(text);
      done();
    }
  }

  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta);
  }

  function loadJSON(path) {
    return fetch(path, { cache: "no-store" }).then(function (res) {
      if (!res.ok) throw new Error(path + " " + res.status);
      return res.json();
    });
  }

  /* ---------- Markdown ---------- */
  function parseTableRow(line) {
    return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map(function (c) { return c.trim(); });
  }

  function renderMarkdown(md) {
    var lines = md.split(/\r?\n/);
    var html = [];
    var i = 0;

    while (i < lines.length) {
      var line = lines[i];

      if (/^\s*```/.test(line)) {
        var buf = [];
        i += 1;
        while (i < lines.length && !/^\s*```/.test(lines[i])) { buf.push(lines[i]); i += 1; }
        i += 1;
        html.push('<pre class="md-pre"><code>' + escapeHtml(buf.join("\n")) + "</code></pre>");
        continue;
      }

      if (!line.trim()) { i += 1; continue; }

      if (/^#{1,6}\s/.test(line)) {
        var level = line.match(/^#+/)[0].length;
        html.push("<h" + level + ">" + inlineMd(line.replace(/^#+\s*/, "")) + "</h" + level + ">");
        i += 1;
        continue;
      }

      if (/^\s*\|.*\|\s*$/.test(line) && i + 1 < lines.length && /^\s*\|[\s:|\-]*-[\s:|\-]*\|\s*$/.test(lines[i + 1])) {
        var header = parseTableRow(line);
        i += 2;
        var rows = [];
        while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) {
          rows.push(parseTableRow(lines[i]));
          i += 1;
        }
        html.push(
          '<div class="md-table"><table><thead><tr>' +
            header.map(function (h) { return "<th>" + inlineMd(h) + "</th>"; }).join("") +
          "</tr></thead><tbody>" +
            rows.map(function (r) {
              return "<tr>" + r.map(function (c) { return "<td>" + inlineMd(c) + "</td>"; }).join("") + "</tr>";
            }).join("") +
          "</tbody></table></div>"
        );
        continue;
      }

      if (/^\s*>\s?/.test(line)) {
        var quote = [];
        while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
          quote.push(lines[i].replace(/^\s*>\s?/, ""));
          i += 1;
        }
        html.push("<blockquote>" + quote.map(function (q) { return inlineMd(q) || "<br>"; }).join("<br>") + "</blockquote>");
        continue;
      }

      if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
        var ordered = /^\s*\d+\.\s+/.test(line);
        var tag = ordered ? "ol" : "ul";
        var items = [];
        while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) {
          var text = lines[i].replace(/^\s*([-*]|\d+\.)\s+/, "");
          var check = "";
          if (/^\[ \]/.test(text)) {
            check = '<span class="md-check"></span>';
            text = text.replace(/^\[ \]\s*/, "");
          } else if (/^\[x\]/i.test(text)) {
            check = '<span class="md-check checked"></span>';
            text = text.replace(/^\[x\]\s*/i, "");
          }
          items.push("<li>" + check + inlineMd(text) + "</li>");
          i += 1;
        }
        html.push("<" + tag + ">" + items.join("") + "</" + tag + ">");
        continue;
      }

      var para = [line];
      i += 1;
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^(#{1,6}\s|\s*```|\s*\|.*\|\s*$|\s*>|\s*([-*]|\d+\.)\s+)/.test(lines[i])
      ) {
        para.push(lines[i]);
        i += 1;
      }
      html.push("<p>" + inlineMd(para.join(" ")) + "</p>");
    }

    return html.join("\n");
  }

  /* ---------- Render ---------- */
  function renderStats(manifest, fallbackUpdated) {
    var counts = (manifest && manifest.counts) || {};
    var values = {
      entries: counts.entries != null ? counts.entries : state.entries.length,
      files: counts.files != null ? counts.files : state.files.length,
      modules: counts.modules != null ? counts.modules : state.modules.length,
      updated: manifest && manifest.updated ? manifest.updated : (fallbackUpdated || "")
    };
    Object.keys(values).forEach(function (key) {
      var el = $('[data-stat="' + key + '"]');
      if (el) el.textContent = values[key];
    });
  }

  function renderChips() {
    var wrap = $("#module-chips");
    if (!wrap) return;
    var chips = [{ label: "全部", count: state.entries.length }].concat(
      state.modules.map(function (m) {
        return { label: m.label, count: m.entry_count };
      })
    );
    wrap.innerHTML = chips.map(function (c) {
      var active = c.label === state.module ? " active" : "";
      return (
        '<button class="chip' + active + '" type="button" data-module="' + escapeHtml(c.label) + '">' +
          escapeHtml(c.label) + '<span class="count">' + c.count + "</span>" +
        "</button>"
      );
    }).join("");
  }

  function filteredEntries() {
    var q = state.query.trim().toLowerCase();
    return state.entries.filter(function (item) {
      if (state.module !== "全部" && item.module_label !== state.module) return false;
      if (!q) return true;
      var haystack = [item.title, item.summary, item.id, item.module_label, item.type_label]
        .concat(item.tags || [])
        .join(" ")
        .toLowerCase();
      return haystack.indexOf(q) !== -1;
    });
  }

  function renderEntries() {
    var list = $("#entry-list");
    var empty = $("#entry-empty");
    if (!list) return;
    var items = filteredEntries();
    list.innerHTML = items.map(function (item) {
      var tags = (item.tags || []).map(function (t) { return "#" + t; }).join(" ");
      var status = item.status && item.status !== "ready"
        ? '<span class="badge type-badge">' + escapeHtml(item.status === "sample" ? "示例" : item.status) + "</span>"
        : "";
      return (
        '<button class="entry-row" type="button" data-entry="' + escapeHtml(item.id) + '">' +
          '<span class="entry-main">' +
            '<span class="entry-top">' +
              '<span class="badge mod-' + escapeHtml(item.module) + '">' + escapeHtml(item.module_label) + "</span>" +
              '<span class="badge type-badge">' + escapeHtml(item.type_label) + "</span>" +
              status +
            "</span>" +
            '<span class="entry-title">' + escapeHtml(item.title) + "</span>" +
            '<span class="entry-summary">' + escapeHtml(item.summary) + "</span>" +
          "</span>" +
          '<span class="entry-side">' +
            '<span class="entry-tags">' + escapeHtml(tags) + "</span>" +
            '<span class="entry-id">' + escapeHtml(item.id) + (item.updated ? " · " + escapeHtml(item.updated) : "") + "</span>" +
          "</span>" +
        "</button>"
      );
    }).join("");
    if (empty) {
      empty.hidden = items.length !== 0;
      if (!state.entriesLoaded) {
        empty.textContent = "数据加载失败，请通过本地服务器或部署后的地址访问。";
      } else if (!state.entries.length) {
        empty.textContent = "还没有条目。";
      } else {
        empty.textContent = "没有匹配的条目。";
      }
    }
  }

  function renderFiles() {
    var list = $("#file-list");
    var empty = $("#file-empty");
    if (!list) return;
    if (!state.files.length) {
      list.innerHTML = "";
      if (empty) {
        empty.hidden = false;
        if (!state.filesLoaded) empty.textContent = "附件数据加载失败，请检查 data/files.json。";
      }
      return;
    }
    if (empty) empty.hidden = true;
    list.innerHTML = state.files.map(function (f) {
      var refs = (f.referenced_by || []).length;
      return (
        '<div class="file-row">' +
          '<span class="file-ext">' + escapeHtml(f.ext || "file") + "</span>" +
          '<span class="file-main">' +
            '<span class="file-name">' + escapeHtml(f.id) + "</span>" +
            '<span class="file-meta">' + formatBytes(f.size_bytes) + " · sha256 " + escapeHtml((f.sha256 || "").slice(0, 10)) + "… · 被 " + refs + " 条引用</span>" +
          "</span>" +
          '<a class="file-open" href="' + escapeHtml(f.url) + '" target="_blank" rel="noopener">打开</a>' +
        "</div>"
      );
    }).join("");
  }

  var endpointDesc = {
    manifest: "字段说明、模块映射与统计（先读）",
    index: "轻量索引，用于列表与搜索",
    entries_jsonl: "全文，一行一条 JSON",
    entries_json: "全文数组",
    files: "附件清单与哈希",
    llms: "面向 AI 的使用说明"
  };

  var defaultEndpoints = {
    manifest: "/data/manifest.json",
    index: "/data/index.json",
    entries_jsonl: "/data/entries.jsonl",
    entries_json: "/data/entries.json",
    files: "/data/files.json",
    llms: "/llms.txt"
  };

  function renderEndpoints(manifest) {
    var wrap = $("#endpoint-list");
    if (!wrap) return;
    var endpoints = Object.assign({}, defaultEndpoints, (manifest && manifest.endpoints) || {});
    wrap.innerHTML = Object.keys(endpoints).map(function (key) {
      var path = endpoints[key];
      return (
        '<div class="endpoint">' +
          '<div class="endpoint-info">' +
            '<span class="endpoint-path">' + escapeHtml(path) + "</span>" +
            '<span class="endpoint-desc">' + escapeHtml(endpointDesc[key] || "") + "</span>" +
          "</div>" +
          '<button class="copy-btn" type="button" data-copy="' + escapeHtml(fullUrl(path)) + '">复制</button>' +
        "</div>"
      );
    }).join("");

    var sample = $("#curl-sample");
    if (sample) {
      sample.textContent = "curl -s " + (baseOrigin() || "https://<your-site>") + "/data/manifest.json";
    }
  }

  /* ---------- Drawer ---------- */
  var drawer = null;
  var lastFocus = null;
  var drawerRequest = 0;

  function openDrawer(entry) {
    drawer = $("#drawer");
    if (!drawer || !entry) return;
    lastFocus = document.activeElement;
    var requestId = ++drawerRequest;

    var meta = $("#drawer-meta");
    if (meta) {
      meta.innerHTML =
        '<span class="badge mod-' + escapeHtml(entry.module) + '">' + escapeHtml(entry.module_label) + "</span>" +
        '<span class="badge type-badge">' + escapeHtml(entry.type_label) + "</span>" +
        '<span class="badge">' + escapeHtml(entry.id) + "</span>" +
        (entry.updated ? '<span class="badge">更新 ' + escapeHtml(entry.updated) + "</span>" : "");
    }
    var title = $("#drawer-title");
    if (title) title.textContent = entry.title;

    var raw = $("#drawer-raw");
    if (raw) raw.setAttribute("href", entry.url);

    var copy = $("#drawer-copy");
    if (copy) {
      copy.onclick = function () { copyText(fullUrl(entry.url), copy); };
    }

    var body = $("#drawer-body");
    if (body) body.innerHTML = '<p class="md-loading">加载中…</p>';

    drawer.hidden = false;
    document.body.style.overflow = "hidden";

    fetch(entry.url, { cache: "no-store" })
      .then(function (res) {
        if (!res.ok) {
          var err = new Error(String(res.status));
          err.status = res.status;
          throw err;
        }
        return res.text();
      })
      .then(function (md) {
        if (requestId !== drawerRequest || !body) return;
        var content = md.replace(/^---[\s\S]*?---\r?\n/, "").trim();
        content = content.replace(/^#\s+.*\r?\n/, "").trim();
        body.innerHTML = renderMarkdown(content);
        body.scrollTop = 0;
      })
      .catch(function (err) {
        if (requestId !== drawerRequest || !body) return;
        body.innerHTML = err && err.status === 404
          ? '<p class="md-loading">正文不存在（404），请打开原始 MD 查看。</p>'
          : '<p class="md-loading">正文加载失败，请打开原始 MD 查看。</p>';
      });

    var close = $("#drawer-close");
    if (close) close.focus();
  }

  function closeDrawer() {
    if (!drawer) return;
    drawerRequest += 1;
    drawer.hidden = true;
    drawer = null;
    document.body.style.overflow = "";
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  /* ---------- Events ---------- */
  function bindEvents() {
    var chips = $("#module-chips");
    if (chips) {
      chips.addEventListener("click", function (e) {
        var btn = e.target.closest(".chip");
        if (!btn) return;
        state.module = btn.getAttribute("data-module") || "全部";
        renderChips();
        renderEntries();
      });
    }

    var search = $("#search");
    if (search) {
      search.addEventListener("input", function () {
        state.query = search.value;
        renderEntries();
      });
    }

    document.addEventListener("click", function (e) {
      var row = e.target.closest("[data-entry]");
      if (row) {
        var id = row.getAttribute("data-entry");
        var entry = state.entries.filter(function (x) { return x.id === id; })[0];
        openDrawer(entry);
        return;
      }
      var copyBtn = e.target.closest("[data-copy]");
      if (copyBtn) {
        copyText(copyBtn.getAttribute("data-copy"), copyBtn);
        return;
      }
      if (e.target.closest("[data-close]")) closeDrawer();
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeDrawer();
    });

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  function onScroll() {
    var nav = $("#nav");
    if (nav) nav.classList.toggle("scrolled", window.scrollY > 24);

    var sections = ["entries", "files", "ai", "write"];
    var current = "";
    sections.forEach(function (id) {
      var el = document.getElementById(id);
      if (el && el.getBoundingClientRect().top <= 160) current = id;
    });
    $$(".nav-links a").forEach(function (a) {
      a.classList.toggle("active", (a.getAttribute("href") || "") === "#" + current);
    });
  }

  /* ---------- Reveal ---------- */
  var revealObserver = null;
  function observeReveals() {
    if (!("IntersectionObserver" in window)) {
      $$(".reveal").forEach(function (el) { el.classList.add("in"); });
      return;
    }
    if (!revealObserver) {
      revealObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            revealObserver.unobserve(entry.target);
          }
        });
      }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
    }
    $$(".reveal:not(.in)").forEach(function (el) { revealObserver.observe(el); });
  }

  function prepareReveals() {
    $$(".hero-inner, .section-head, .entry-list, .ai-layout, .write-card, .dir-tree, .footer-inner").forEach(function (el, i) {
      el.classList.add("reveal");
      el.style.transitionDelay = Math.min(i * 40, 200) + "ms";
    });
    observeReveals();
  }

  /* ---------- Boot ---------- */
  function boot() {
    bindEvents();

    Promise.all([
      loadJSON("data/index.json").catch(function () { return null; }),
      loadJSON("data/files.json").catch(function () { return null; }),
      loadJSON("data/manifest.json").catch(function () { return null; })
    ]).then(function (results) {
      var index = results[0];
      var files = results[1];
      var manifest = results[2];

      state.entries = (index && index.items) || [];
      state.entriesLoaded = !!index;
      state.modules = (index && index.modules) || (manifest && manifest.modules) || [];
      state.types = (index && index.types) || (manifest && manifest.types) || [];
      state.files = (files && files.items) || [];
      state.filesLoaded = !!files;

      var generatedAt = (index && index.generated_at) || (files && files.generated_at) || "";
      renderStats(manifest, generatedAt ? generatedAt.slice(0, 10) : "");
      renderChips();
      renderEntries();
      renderFiles();
      renderEndpoints(manifest);
      prepareReveals();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
