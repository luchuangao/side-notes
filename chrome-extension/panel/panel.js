(function () {
  const Biji = window.Biji;
  const Storage = window.BijiStorage;
  const PANEL_UI_KEY = "biji_panel_ui_v1";
  const mode = document.body?.dataset?.mode || "panel";
  const isFullscreenPage = mode === "fullscreen";

  const app = document.getElementById("app");
  if (!app || !Biji || !Storage) return;

  function sendRuntimeMessage(message) {
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage(message, (response) => {
          const err = chrome.runtime.lastError;
          if (err) resolve({ ok: false, error: String(err.message || err) });
          else resolve(response);
        });
      } catch (err) {
        resolve({ ok: false, error: String(err?.message || err) });
      }
    });
  }

  function getActiveTabId() {
    return new Promise((resolve) => {
      try {
        chrome.tabs.query({ active: true, lastFocusedWindow: true }, (tabs) => {
          const err = chrome.runtime.lastError;
          if (err) {
            resolve(null);
            return;
          }
          resolve(tabs?.[0]?.id ?? null);
        });
      } catch {
        resolve(null);
      }
    });
  }

  function getCurrentTabId() {
    return new Promise((resolve) => {
      try {
        chrome.tabs.getCurrent((tab) => {
          const err = chrome.runtime.lastError;
          if (err) {
            resolve(null);
            return;
          }
          resolve(tab?.id ?? null);
        });
      } catch {
        resolve(null);
      }
    });
  }

  async function readPanelUi() {
    try {
      const { [PANEL_UI_KEY]: ui } = await chrome.storage.local.get([PANEL_UI_KEY]);
      return ui && typeof ui === "object" ? ui : {};
    } catch {
      return {};
    }
  }

  async function writePanelUi(patch) {
    const prev = await readPanelUi();
    const next = { ...prev, ...(patch || {}) };
    await chrome.storage.local.set({ [PANEL_UI_KEY]: next });
  }

  function toast(text) {
    const box = document.getElementById("biji_toast");
    if (!box) return;
    const item = document.createElement("div");
    item.className = "toast-item";
    item.textContent = String(text || "");
    box.appendChild(item);
    setTimeout(() => item.remove(), 2400);
  }

  function parseTagsInput(text) {
    const raw = String(text || "")
      .split(/[,\s]+/g)
      .map((t) => t.trim())
      .filter(Boolean);
    return Array.from(new Set(raw)).slice(0, 20);
  }

  function renderMarkdownToHtml(md) {
    const input = String(md || "");
    if (window.BijiMarkdown?.renderToHtml) return window.BijiMarkdown.renderToHtml(input);
    const escaped = Biji.escapeHtml(input);
    return `<pre style="white-space:pre-wrap;margin:0;">${escaped}</pre>`;
  }

  function toNoteCard(note, selectedId) {
    const title = note.title || "未命名笔记";
    const time = Biji.formatTime(note.updatedAt || note.createdAt || 0);
    const tags = note.tags || [];
    const sel = note.id === selectedId ? " data-selected='1'" : "";
    const first = String(note.content || "")
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)[0];
    const snippet = first && first !== title ? first.slice(0, 140) : "";
    const tagHtml = tags.length
      ? `<div class="card-tags">${tags.slice(0, 6).map((t) => `<span class="card-tag">${Biji.escapeHtml(t)}</span>`).join("")}</div>`
      : "";
    return `
<div class="note-card" data-note-id="${note.id}"${sel}>
  <div class="card-title">${Biji.escapeHtml(title)}</div>
  ${snippet ? `<div class="card-snippet">${Biji.escapeHtml(snippet)}</div>` : ""}
  ${tagHtml}
  <div class="card-meta"><span>${Biji.escapeHtml(time)}</span></div>
</div>`;
  }

  app.innerHTML = `
<div class="app">
  <div class="topbar">
    <button id="biji_toggle_sidebar" class="icon-btn" title="显示/隐藏笔记列表">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <line x1="4" y1="6" x2="20" y2="6"></line>
        <line x1="4" y1="12" x2="20" y2="12"></line>
        <line x1="4" y1="18" x2="20" y2="18"></line>
      </svg>
    </button>
    <div class="brand">
      <div class="name">Biji</div>
      <div class="sub">侧边栏笔记</div>
    </div>
    <div class="spacer"></div>
    <button id="biji_mode_btn" class="icon-btn" title="打开全屏模式">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M8 3H5a2 2 0 0 0-2 2v3"></path>
        <path d="M16 3h3a2 2 0 0 1 2 2v3"></path>
        <path d="M8 21H5a2 2 0 0 1-2-2v-3"></path>
        <path d="M16 21h3a2 2 0 0 0 2-2v-3"></path>
      </svg>
    </button>
    <button id="biji_new" class="primary" title="新建">新建</button>
  </div>

  <div class="layout" id="biji_layout">
    <div class="sidebar" id="biji_sidebar">
      <div class="search-box">
        <input id="biji_search" class="search" placeholder="搜索笔记..." />
      </div>
      <div class="filter-bar" id="biji_tagbar"></div>
      <div class="notes-list" id="biji_notes"></div>
      <div class="sidebar-footer">
        <div id="biji_footer_left"></div>
        <div style="display:flex; gap:6px;">
          <button id="biji_import" title="导入">导入</button>
          <button id="biji_export" title="导出">导出</button>
          <input type="file" id="biji_file" style="display:none" multiple />
        </div>
      </div>
    </div>

    <div class="resize-rail" id="biji_sidebar_resize"></div>

    <div class="main">
      <div class="toolbar">
        <input id="biji_tags" class="tags" placeholder="添加标签（空格/逗号分隔）..." />
        <div class="btn-group">
          <button id="biji_delete" class="icon-btn" title="删除">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
            </svg>
          </button>
          <button id="biji_split" class="icon-btn" title="分屏预览">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2"></rect>
              <line x1="12" y1="3" x2="12" y2="21"></line>
            </svg>
          </button>
          <button id="biji_copy_wechat" class="primary" title="复制公众号 HTML">复制</button>
        </div>
      </div>

      <div class="split" id="biji_split_wrap">
        <div class="pane">
          <div class="editor-host">
            <textarea id="biji_md" class="md" spellcheck="false" placeholder="开始创作..."></textarea>
          </div>
        </div>

        <div class="resize-rail vertical" id="biji_split_resize"></div>

        <div class="pane preview" id="biji_preview_pane">
          <div id="biji_preview" class="preview-content"></div>
        </div>
      </div>

      <div class="statusbar">
        <div id="biji_saved" class="status-left"></div>
        <div id="biji_size"></div>
      </div>
    </div>
  </div>
</div>
<div class="toast" id="biji_toast"></div>
`;

  const tagbarEl = document.getElementById("biji_tagbar");
  const notesEl = document.getElementById("biji_notes");
  const mdEl = document.getElementById("biji_md");
  const tagsEl = document.getElementById("biji_tags");
  const previewEl = document.getElementById("biji_preview");
  const savedEl = document.getElementById("biji_saved");
  const sizeEl = document.getElementById("biji_size");
  const footerLeft = document.getElementById("biji_footer_left");
  const fileInput = document.getElementById("biji_file");
  const previewPane = document.getElementById("biji_preview_pane");
  const splitWrap = document.getElementById("biji_split_wrap");
  const layoutEl = document.getElementById("biji_layout");
  const sidebarEl = document.getElementById("biji_sidebar");
  const sidebarResize = document.getElementById("biji_sidebar_resize");
  const splitResize = document.getElementById("biji_split_resize");
  const modeBtn = document.getElementById("biji_mode_btn");
  const toggleSidebarBtn = document.getElementById("biji_toggle_sidebar");

  let store;
  let selectedId = "";
  let activeTag = "";
  let lastSavedAt = 0;
  let dirty = false;
  let lastSavedContent = "";
  let editor = null;
  let split = true;
  let sidebarCollapsed = false;
  let sidebarWidth = 320;
  let editorWidth = 640;

  function focusEditor() {
    try {
      if (editor) editor.focus();
      else mdEl?.focus?.();
    } catch {}
  }

  function setSavedStatus({ dirty, savedAt }) {
    if (dirty) {
      savedEl.innerHTML = `<span class="status-dot warn"></span><span>未保存</span>`;
      return;
    }
    if (savedAt) {
      savedEl.innerHTML = `<span class="status-dot ok"></span><span>保存于 ${Biji.escapeHtml(Biji.formatTime(savedAt))}</span>`;
      return;
    }
    savedEl.innerHTML = `<span class="status-dot"></span><span>就绪</span>`;
  }

  function applySidebarCollapsed(next) {
    sidebarCollapsed = !!next;
    layoutEl?.classList.toggle("sidebar-collapsed", sidebarCollapsed);
  }

  function applyFullscreenLayoutVars() {
    if (!isFullscreenPage) return;
    if (layoutEl) layoutEl.style.setProperty("--sidebar-width", `${sidebarWidth}px`);
    if (splitWrap) splitWrap.style.setProperty("--editor-width", `${editorWidth}px`);
  }

  function bindResize(handleEl, getInitial, onMove, onEnd) {
    if (!handleEl) return;
    let dragging = false;
    let startX = 0;
    let startValue = 0;

    const move = (ev) => {
      if (!dragging) return;
      const dx = ev.clientX - startX;
      onMove(dx, startValue);
      ev.preventDefault();
    };

    const up = (ev) => {
      if (!dragging) return;
      dragging = false;
      document.removeEventListener("mousemove", move, true);
      document.removeEventListener("mouseup", up, true);
      onEnd?.();
      ev.preventDefault();
    };

    handleEl.addEventListener(
      "mousedown",
      (ev) => {
        dragging = true;
        startX = ev.clientX;
        startValue = getInitial();
        document.addEventListener("mousemove", move, true);
        document.addEventListener("mouseup", up, true);
        ev.preventDefault();
      },
      true
    );
  }

  function getContent() {
    return editor ? editor.getValue() : mdEl.value || "";
  }

  function setContent(value) {
    if (editor) editor.setValue(String(value || ""));
    else mdEl.value = String(value || "");
  }

  function wrapSelection(prefix, suffix) {
    const pre = String(prefix || "");
    const suf = String(suffix || "");
    if (editor) {
      const doc = editor.getDoc();
      const sel = doc.getSelection();
      if (sel) doc.replaceSelection(pre + sel + suf, "around");
      else {
        const cur = doc.getCursor();
        doc.replaceRange(pre + suf, cur);
        doc.setCursor({ line: cur.line, ch: cur.ch + pre.length });
      }
      editor.focus();
      return;
    }
    const start = mdEl.selectionStart ?? 0;
    const end = mdEl.selectionEnd ?? start;
    const selected = mdEl.value.slice(start, end);
    mdEl.setRangeText(pre + selected + suf, start, end, "end");
    if (!selected) mdEl.selectionStart = mdEl.selectionEnd = start + pre.length;
    mdEl.focus();
  }

  function insertLink() {
    const url = prompt("请输入链接 URL", "https://");
    if (!url) return;
    if (editor) {
      const doc = editor.getDoc();
      const sel = doc.getSelection() || "链接文本";
      doc.replaceSelection(`[${sel}](${url})`, "around");
      editor.focus();
      return;
    }
    const start = mdEl.selectionStart ?? 0;
    const end = mdEl.selectionEnd ?? start;
    const sel = mdEl.value.slice(start, end) || "链接文本";
    mdEl.setRangeText(`[${sel}](${url})`, start, end, "end");
    mdEl.focus();
  }

  function fileToDataUrl(blob) {
    return new Promise((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result || ""));
      r.onerror = () => resolve("");
      r.readAsDataURL(blob);
    });
  }

  function compressImageToDataUrl(blob) {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        const max = 1600;
        const w0 = img.width || 1;
        const h0 = img.height || 1;
        const ratio = Math.min(1, max / Math.max(w0, h0));
        const w = Math.max(1, Math.round(w0 * ratio));
        const h = Math.max(1, Math.round(h0 * ratio));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
        URL.revokeObjectURL(url);
        resolve(dataUrl);
      };
      img.onerror = async () => {
        URL.revokeObjectURL(url);
        resolve(await fileToDataUrl(blob));
      };
      img.src = url;
    });
  }

  async function handlePaste(ev) {
    const items = Array.from(ev.clipboardData?.items || []);
    const images = items.filter((it) => String(it.type || "").startsWith("image/"));
    let text = "";
    if (images.length > 0) {
      ev.preventDefault();
      const parts = [];
      for (const it of images) {
        const file = it.getAsFile();
        if (!file) continue;
        const dataUrl = await compressImageToDataUrl(file);
        if (!dataUrl) continue;
        parts.push(`\n\n<img src="${dataUrl}" alt="粘贴图片" />\n\n`);
      }
      if (parts.length === 0) return;
      text = parts.join("");
    } else {
      const html = ev.clipboardData?.getData?.("text/html") || "";
      const plain = ev.clipboardData?.getData?.("text/plain") || "";
      let src = "";
      if (html) {
        const tpl = document.createElement("template");
        tpl.innerHTML = html;
        const img = tpl.content.querySelector("img");
        src = img?.getAttribute("src") || "";
      }
      if (!src && plain) {
        const url = plain.trim();
        if (/^https?:\/\/.+\.(png|jpg|jpeg|gif|webp)(\?.*)?$/i.test(url)) src = url;
      }
      if (src && (src.startsWith("data:image") || /^https?:\/\//i.test(src))) {
        ev.preventDefault();
        text = `\n\n<img src="${src}" alt="粘贴图片" />\n\n`;
      } else {
        return;
      }
    }
    if (editor) {
      const doc = editor.getDoc();
      doc.replaceSelection(text, "around");
      editor.focus();
    } else {
      const start = mdEl.selectionStart ?? mdEl.value.length;
      mdEl.setRangeText(text, start, start, "end");
      mdEl.focus();
    }
    onContentChange();
  }

  if (window.CodeMirror && typeof window.CodeMirror.fromTextArea === "function") {
    editor = window.CodeMirror.fromTextArea(mdEl, {
      mode: "markdown",
      lineNumbers: false,
      lineWrapping: true,
      autofocus: true,
      extraKeys: {
        Enter: "newlineAndIndentContinueMarkdownList",
        "Ctrl-B": () => wrapSelection("**", "**"),
        "Cmd-B": () => wrapSelection("**", "**"),
        "Ctrl-I": () => wrapSelection("*", "*"),
        "Cmd-I": () => wrapSelection("*", "*"),
        "Ctrl-`": () => wrapSelection("`", "`"),
        "Cmd-`": () => wrapSelection("`", "`"),
        "Ctrl-Shift-C": () => wrapSelection("```\\n", "\\n```"),
        "Cmd-Shift-C": () => wrapSelection("```\\n", "\\n```"),
        "Ctrl-K": () => insertLink(),
        "Cmd-K": () => insertLink()
      }
    });
    const wrapper = editor.getWrapperElement();
    if (wrapper) {
      wrapper.style.height = "100%";
      wrapper.style.width = "100%";
      wrapper.addEventListener("mousedown", () => {
        setTimeout(() => focusEditor(), 0);
      });
      wrapper.addEventListener("paste", (ev) => handlePaste(ev), true);
    }
    editor.setSize("100%", "100%");
  }

  mdEl?.addEventListener?.("focus", () => {
    // keep consistent when CodeMirror is not available
  });

  function renderShell() {
    splitWrap.classList.toggle("single", !split);
    previewPane.style.display = split ? "" : "none";
    if (splitResize) splitResize.style.display = split ? "" : "none";
    if (!isFullscreenPage && window.innerWidth < 520) applySidebarCollapsed(true);
    applyFullscreenLayoutVars();
    if (editor) editor.refresh();
  }

  function renderList() {
    const q = String(document.getElementById("biji_search")?.value || "");
    let notes = Storage.searchNotes(store, { query: q, tag: activeTag, sort: "updatedAt" });
    if (notes.length === 0) notesEl.innerHTML = `<div style="color:#9ca3af;font-size:12px;padding:12px;">没有找到笔记</div>`;
    else notesEl.innerHTML = notes.map((n) => toNoteCard(n, selectedId)).join("");
    footerLeft.textContent = `共 ${Object.keys(store.notesById).length} 条`;
  }

  function renderTagbar() {
    const counts = new Map();
    for (const n of Object.values(store.notesById || {})) {
      for (const t of n?.tags || []) counts.set(t, (counts.get(t) || 0) + 1);
    }
    const tags = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 20)
      .map(([t]) => t);
    if (!activeTag || !counts.has(activeTag)) activeTag = "";
    const chips = [
      `<button class="tag-chip" data-tag="" data-active="${activeTag ? 0 : 1}">全部</button>`,
      ...tags.map(
        (t) =>
          `<button class="tag-chip" data-tag="${Biji.escapeHtml(t)}" data-active="${t === activeTag ? 1 : 0}">${Biji.escapeHtml(
            t
          )}</button>`
      )
    ];
    tagbarEl.innerHTML = chips.join("");
  }

  function renderPreview() {
    const md = getContent();
    previewEl.innerHTML = Biji.stripDangerousHtml(renderMarkdownToHtml(md));
    const size = Biji.bytesSize(md);
    sizeEl.textContent = size > 1024 ? `${(size / 1024).toFixed(1)} KB` : `${size} B`;
  }

  function loadSelected() {
    const note = store.notesById[selectedId];
    if (!note) return;
    tagsEl.value = (note.tags || []).join(" ");
    setContent(note.content || "");
    lastSavedContent = getContent();
    dirty = false;
    lastSavedAt = note.updatedAt || note.createdAt || 0;
    setSavedStatus({ dirty: false, savedAt: lastSavedAt });
    renderPreview();
    focusEditor();
  }

  async function saveNow() {
    if (!dirty) return;
    const content = getContent();
    const tags = parseTagsInput(tagsEl.value || "");
    try {
      const updated = await Storage.updateNote(selectedId, { content, tags });
      store.notesById[selectedId] = updated;
      store.order = [selectedId, ...store.order.filter((x) => x !== selectedId)];
      lastSavedAt = updated.updatedAt;
      lastSavedContent = updated.content;
      dirty = false;
      setSavedStatus({ dirty: false, savedAt: lastSavedAt });
      renderTagbar();
      renderList();
    } catch (err) {
      if (String(err?.message || err) === "note_too_large") {
        toast("笔记超限 (2MB)，保存暂停");
        return;
      }
      toast("保存失败");
    }
  }

  const debouncedPreview = Biji.debounce(renderPreview, 150);
  const scheduleSave = Biji.debounce(() => saveNow(), 800);

  function markDirty() {
    const cur = getContent();
    dirty = cur !== lastSavedContent;
    setSavedStatus({ dirty, savedAt: lastSavedAt });
  }

  function onContentChange() {
    markDirty();
    scheduleSave();
    debouncedPreview();
  }

  if (editor) editor.on("change", onContentChange);
  else mdEl.addEventListener("input", onContentChange);

  tagsEl.addEventListener("input", () => {
    dirty = true;
    scheduleSave();
  });

  setInterval(() => saveNow(), 30_000);

  notesEl.addEventListener("click", async (ev) => {
    const btn = ev.target?.closest?.("[data-note-id]");
    const id = btn?.getAttribute?.("data-note-id");
    if (!id) return;
    if (id === selectedId) return;
    await saveNow();
    selectedId = id;
    renderList();
    loadSelected();
  });

  document.getElementById("biji_new")?.addEventListener("click", async () => {
    await saveNow();
    const note = await Storage.createNote({ content: "" });
    store = await Storage.readStore();
    selectedId = note.id;
    renderTagbar();
    renderList();
    loadSelected();
    toast("已新建笔记");
    focusEditor();
  });

  document.getElementById("biji_delete")?.addEventListener("click", async () => {
    const note = store.notesById[selectedId];
    if (!note) return;
    const ok = confirm(`确认删除《${note.title || "未命名"}》？此操作不可撤销。`);
    if (!ok) return;
    await Storage.deleteNote(selectedId);
    store = await Storage.readStore();
    selectedId = store.order[0];
    renderTagbar();
    renderList();
    loadSelected();
    toast("已删除");
  });

  document.getElementById("biji_split")?.addEventListener("click", () => {
    split = !split;
    renderShell();
    writePanelUi({ split });
    focusEditor();
  });

  const editorHost = mdEl?.parentElement;
  editorHost?.addEventListener?.("mousedown", () => {
    // Avoid losing focus when clicking inside padded area.
    setTimeout(() => focusEditor(), 0);
  });
  mdEl?.addEventListener?.("paste", (ev) => handlePaste(ev), true);

  document.getElementById("biji_copy_wechat")?.addEventListener("click", async () => {
    const md = getContent();
    const wechatHtml = window.BijiMarkdown?.renderToWechatHtml
      ? window.BijiMarkdown.renderToWechatHtml(md)
      : md;
    try {
      await navigator.clipboard.writeText(wechatHtml);
      toast("已复制公众号 HTML");
    } catch {
      toast("复制失败");
    }
  });

  function downloadBlob(filename, blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.style.display = "none";
    document.documentElement.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }

  document.getElementById("biji_export")?.addEventListener("click", async () => {
    await saveNow();
    const choice = prompt("导出格式：md / txt / json", "json");
    if (!choice) return;
    const type = choice.trim().toLowerCase();
    const note = store.notesById[selectedId];
    if (!note) return;
    if (type === "md") {
      downloadBlob(`${note.title || "note"}.md`, new Blob([note.content || ""], { type: "text/markdown" }));
    } else if (type === "txt") {
      downloadBlob(`${note.title || "note"}.txt`, new Blob([note.content || ""], { type: "text/plain" }));
    } else if (type === "json") {
      const payload = await Storage.readStore();
      downloadBlob(`biji-backup-${Date.now()}.json`, new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
      chrome.runtime.sendMessage({ type: "BIJI_TOUCH_BACKUP_REMINDER" });
    } else {
      toast("不支持的格式");
    }
  });

  document.getElementById("biji_import")?.addEventListener("click", () => {
    fileInput.value = "";
    fileInput.click();
  });

  fileInput.addEventListener("change", async () => {
    const files = Array.from(fileInput.files || []);
    if (files.length === 0) return;
    for (const f of files) {
      const name = f.name || "";
      const lower = name.toLowerCase();
      const text = await f.text();
      if (lower.endsWith(".json")) {
        try {
          const data = JSON.parse(text);
          if (data && typeof data === "object" && data.notesById && data.order) {
            for (const n of Object.values(data.notesById || {})) {
              const bytes = Biji.bytesSize(String(n?.content || ""));
              if (bytes > Storage.MAX_NOTE_BYTES) {
                toast("导入失败：备份中存在超过 2MB 的笔记");
                throw new Error("note_too_large");
              }
            }
            await Storage.writeStore({ version: 1, notesById: data.notesById, order: data.order });
            store = await Storage.readStore();
            selectedId = store.order[0];
            renderTagbar();
            renderList();
            loadSelected();
            toast("已导入 JSON 备份");
            continue;
          }
        } catch (err) {
          if (String(err?.message || err) === "note_too_large") continue;
        }
        toast(`${name} 不是有效备份文件`);
        continue;
      }
      if (lower.endsWith(".md") || lower.endsWith(".txt")) {
        try {
          const note = await Storage.createNote({ content: text });
          store = await Storage.readStore();
          selectedId = note.id;
          renderTagbar();
          renderList();
          loadSelected();
          toast(`已导入：${name}`);
        } catch (err) {
          if (String(err?.message || err) === "note_too_large") toast(`导入失败：${name} 超过 2MB`);
          else toast(`导入失败：${name}`);
        }
        continue;
      }
      toast(`跳过不支持文件：${name}`);
    }
  });

  document.getElementById("biji_search")?.addEventListener("input", renderList);
  tagbarEl.addEventListener("click", (ev) => {
    const btn = ev.target?.closest?.("[data-tag]");
    if (!btn) return;
    activeTag = btn.getAttribute("data-tag") || "";
    renderTagbar();
    renderList();
  });

  document.getElementById("biji_toggle_sidebar")?.addEventListener("click", async () => {
    applySidebarCollapsed(!sidebarCollapsed);
    await writePanelUi({ sidebarCollapsed });
  });

  (async () => {
    const ui = await readPanelUi();
    split = ui.split !== false;
    sidebarCollapsed = !!ui.sidebarCollapsed;
    if (typeof ui.sidebarWidth === "number") sidebarWidth = ui.sidebarWidth;
    if (typeof ui.editorWidth === "number") editorWidth = ui.editorWidth;
    store = await Storage.ensureAtLeastOneNote();
    selectedId = store.order[0];
    applySidebarCollapsed(sidebarCollapsed);
    renderShell();
    renderTagbar();
    renderList();
    loadSelected();
  })();

  chrome.storage.onChanged.addListener(async (changes, area) => {
    if (area !== "local") return;
    if (!changes || !changes[Storage.STORE_KEY]) return;
    const wasDirty = dirty;
    store = await Storage.readStore();
    if (!store.notesById[selectedId]) selectedId = store.order[0] || "";
    renderTagbar();
    renderList();
    if (!wasDirty) loadSelected();
    else debouncedPreview();
  });

  if (isFullscreenPage) {
    applyFullscreenLayoutVars();
    bindResize(
      sidebarResize,
      () => sidebarWidth,
      (dx, start) => {
        const next = Biji.clamp(start + dx, 260, 420);
        sidebarWidth = next;
        applyFullscreenLayoutVars();
      },
      () => writePanelUi({ sidebarWidth })
    );
    bindResize(
      splitResize,
      () => editorWidth,
      (dx, start) => {
        const wrapWidth = splitWrap?.getBoundingClientRect?.().width || 0;
        const max = wrapWidth > 0 ? Math.max(520, wrapWidth - 420) : 980;
        const next = Biji.clamp(start + dx, 520, max);
        editorWidth = next;
        applyFullscreenLayoutVars();
      },
      () => writePanelUi({ editorWidth })
    );
  }

  if (isFullscreenPage) {
    applySidebarCollapsed(false);
    if (modeBtn) {
      modeBtn.title = "返回侧边栏";
      modeBtn.innerHTML =
        '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"></path></svg>';
      modeBtn.addEventListener("click", async () => {
        const fullscreenTabId = await getCurrentTabId();
        const res = await sendRuntimeMessage({ type: "BIJI_EXIT_FULLSCREEN", payload: { fullscreenTabId } });
        if (!res?.ok) toast(`返回侧边栏失败：${res?.error || "unknown"}`);
      });
    }

    const topbar = document.querySelector(".topbar");
    if (topbar) {
      const enterBtn = document.createElement("button");
      enterBtn.className = "icon-btn";
      enterBtn.title = "进入/退出浏览器全屏";
      enterBtn.innerHTML =
        '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3"></path><path d="M16 3h3a2 2 0 0 1 2 2v3"></path><path d="M8 21H5a2 2 0 0 1-2-2v-3"></path><path d="M16 21h3a2 2 0 0 0 2-2v-3"></path></svg>';
      enterBtn.addEventListener("click", async () => {
        try {
          if (document.fullscreenElement) await document.exitFullscreen();
          else await document.documentElement.requestFullscreen();
        } catch {}
      });

      topbar.insertBefore(enterBtn, modeBtn);
    }

    window.addEventListener("keydown", async (ev) => {
      if (ev.key === "Escape" && !document.fullscreenElement) {
        const fullscreenTabId = await getCurrentTabId();
        const res = await sendRuntimeMessage({ type: "BIJI_EXIT_FULLSCREEN", payload: { fullscreenTabId } });
        if (!res?.ok) toast(`返回侧边栏失败：${res?.error || "unknown"}`);
      }
    });
  } else {
    modeBtn?.addEventListener("click", async () => {
      const originTabId = await getActiveTabId();
      const res = await sendRuntimeMessage({ type: "BIJI_OPEN_FULLSCREEN", payload: { originTabId } });
      if (!res?.ok) toast(`打开全屏失败：${res?.error || "unknown"}`);
    });
  }
})();
