(function () {
  const Biji = window.Biji;
  const Storage = window.BijiStorage;

  const ROOT_ID = "biji-root-host";
  const GLOBAL_STYLE_ID = "biji-global-style";

  function ensureGlobalStyle() {
    let style = document.getElementById(GLOBAL_STYLE_ID);
    if (style) return style;
    style = document.createElement("style");
    style.id = GLOBAL_STYLE_ID;
    style.textContent = `
html.biji-fullscreen body > :not(#${ROOT_ID}) { display: none !important; }
html.biji-fullscreen, html.biji-fullscreen body { width: 100% !important; height: 100% !important; overflow: hidden !important; }
`;
    document.documentElement.appendChild(style);
    return style;
  }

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

  function parseTagsInput(text) {
    const raw = String(text || "")
      .split(/[,\s]+/g)
      .map((t) => t.trim())
      .filter(Boolean);
    return Array.from(new Set(raw)).slice(0, 20);
  }

  function defaultWeChatTemplate(html) {
    const safe = Biji.stripDangerousHtml(html);
    const wrapperStyle = [
      "font-size:16px",
      "line-height:1.75",
      "color:#111827",
      "letter-spacing:0.2px",
      "word-break:break-word"
    ].join(";");
    const base = `
<section style="${wrapperStyle}">
${safe}
</section>
`;
    return base
      .replaceAll("<h1>", '<h1 style="font-size:24px;line-height:1.35;margin:22px 0 14px 0;">')
      .replaceAll("<h2>", '<h2 style="font-size:20px;line-height:1.4;margin:20px 0 12px 0;">')
      .replaceAll("<h3>", '<h3 style="font-size:18px;line-height:1.5;margin:18px 0 10px 0;">')
      .replaceAll("<p>", '<p style="margin:10px 0;">')
      .replaceAll("<blockquote>", '<blockquote style="margin:12px 0;padding:8px 12px;border-left:4px solid #60a5fa;background:#eff6ff;">')
      .replaceAll("<code>", '<code style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;background:#f3f4f6;padding:2px 4px;border-radius:4px;">')
      .replaceAll(
        "<pre>",
        '<pre style="margin:12px 0;padding:12px;border-radius:10px;background:#0b1020;color:#e5e7eb;overflow:auto;">'
      );
  }

  function renderMarkdownToHtml(md) {
    const input = String(md || "");
    if (window.BijiMarkdown?.renderToHtml) return window.BijiMarkdown.renderToHtml(input);
    const escaped = Biji.escapeHtml(input);
    return `<pre style="white-space:pre-wrap;margin:0;">${escaped}</pre>`;
  }

  function toNoteRow(note, selectedId) {
    const title = note.title || "未命名笔记";
    const time = Biji.formatTime(note.updatedAt || note.createdAt || 0);
    const tags = note.tags || [];
    const sel = note.id === selectedId ? " data-selected='1'" : "";
    
    const tagHtml = tags.length 
      ? `<div class="card-tags">${tags.map(t => `<span class="card-tag">${Biji.escapeHtml(t)}</span>`).join("")}</div>`
      : "";

    return `
<div class="note-card" data-note-id="${note.id}"${sel}>
  <div class="card-title">${Biji.escapeHtml(title)}</div>
  ${tagHtml}
  <div class="card-meta">
    <span>${Biji.escapeHtml(time)}</span>
  </div>
</div>
`;
  }

  function createRoot() {
    let host = document.getElementById(ROOT_ID);
    if (host) return host;
    host = document.createElement("div");
    host.id = ROOT_ID;
    host.style.all = "initial";
    host.style.position = "fixed";
    host.style.top = "0";
    host.style.right = "0";
    host.style.height = "100vh";
    host.style.zIndex = "2147483647";
    (document.body || document.documentElement).appendChild(host);
    return host;
  }

  function mountShadow(host) {
    const shadow = host.shadowRoot || host.attachShadow({ mode: "open" });
    const codeMirrorCssUrl = chrome.runtime.getURL("vendor/codemirror/codemirror.min.css");
    shadow.innerHTML = `
<style>
  @import url("${codeMirrorCssUrl}");
  :host { all: initial; }
  .wrap { height: 95vh; width: var(--panel-width); position: fixed; top: 2.5vh; right: 20px; transform: translateX(120%); transition: transform 250ms cubic-bezier(0.16, 1, 0.3, 1); border-radius: 12px; overflow: hidden; box-shadow: 0 8px 40px rgba(0,0,0,0.12), 0 0 0 1px rgba(0,0,0,0.04); display: flex; flex-direction: column; }
  .wrap.open { transform: translateX(0); }
  .panel { height: 100%; width: 100%; background: #ffffff; display: flex; flex-direction: column; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #1f2937; }
  @media (prefers-color-scheme: dark) {
    .panel { background: #111827; color: #f3f4f6; box-shadow: 0 8px 40px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.08); }
    .wrap { box-shadow: none; border: 1px solid rgba(255,255,255,0.08); }
  }
  .resize { position: absolute; left: 0; top: 0; width: 6px; height: 100%; cursor: ew-resize; z-index: 10; }
  .topbar { padding: 12px 16px; display: flex; gap: 12px; align-items: center; border-bottom: 1px solid rgba(0,0,0,0.04); flex-shrink: 0; }
  .brand { display: flex; flex-direction: column; gap: 2px; }
  .brand .name { font-weight: 600; font-size: 15px; line-height: 1.2; letter-spacing: -0.01em; color: #111827; }
  .brand .sub { font-size: 11px; color: #6b7280; font-weight: 400; }
  @media (prefers-color-scheme: dark) {
    .topbar { border-bottom-color: rgba(255,255,255,0.06); }
    .brand .name { color: #f9fafb; }
    .brand .sub { color: #9ca3af; }
  }
  .spacer { flex: 1; }
  button { appearance: none; border: none; background: transparent; color: #6b7280; padding: 6px; border-radius: 6px; cursor: pointer; transition: all 0.2s; display: inline-flex; align-items: center; justify-content: center; }
  button:hover { background: rgba(0,0,0,0.04); color: #111827; }
  button.primary { background: #3b82f6; color: white; padding: 6px 12px; font-size: 13px; font-weight: 500; }
  button.primary:hover { background: #2563eb; }
  @media (prefers-color-scheme: dark) {
    button { color: #9ca3af; }
    button:hover { background: rgba(255,255,255,0.08); color: #f3f4f6; }
    button.primary { background: #3b82f6; color: white; }
    button.primary:hover { background: #60a5fa; }
  }
  .layout { flex: 1; min-height: 0; display: flex; overflow: hidden; }
  .sidebar { width: 240px; border-right: 1px solid rgba(0,0,0,0.04); display: flex; flex-direction: column; background: #f9fafb; }
  @media (prefers-color-scheme: dark) {
    .sidebar { background: #0b1120; border-right-color: rgba(255,255,255,0.06); }
  }
  .search-box { padding: 12px 12px 8px 12px; }
  .search { width: 100%; padding: 8px 12px; border-radius: 8px; border: 1px solid rgba(0,0,0,0.06); background: white; font-size: 13px; outline: none; transition: border-color 0.2s, box-shadow 0.2s; }
  .search:focus { border-color: #3b82f6; box-shadow: 0 0 0 2px rgba(59,130,246,0.1); }
  @media (prefers-color-scheme: dark) {
    .search { background: #1f2937; border-color: rgba(255,255,255,0.08); color: #f3f4f6; }
    .search:focus { border-color: #60a5fa; box-shadow: 0 0 0 2px rgba(96,165,250,0.2); }
  }
  .filter-bar { padding: 0 12px 8px 12px; display: flex; gap: 4px; overflow-x: auto; scrollbar-width: none; }
  .filter-bar::-webkit-scrollbar { display: none; }
  .tag-chip { font-size: 11px; padding: 4px 8px; border-radius: 12px; background: rgba(0,0,0,0.04); color: #4b5563; cursor: pointer; white-space: nowrap; border: 1px solid transparent; transition: all 0.2s; }
  .tag-chip:hover { background: rgba(0,0,0,0.08); color: #1f2937; }
  .tag-chip[data-active="1"] { background: #eff6ff; color: #2563eb; border-color: rgba(37,99,235,0.2); }
  @media (prefers-color-scheme: dark) {
    .tag-chip { background: rgba(255,255,255,0.06); color: #9ca3af; }
    .tag-chip:hover { background: rgba(255,255,255,0.1); color: #f3f4f6; }
    .tag-chip[data-active="1"] { background: rgba(37,99,235,0.2); color: #60a5fa; border-color: rgba(96,165,250,0.3); }
  }
  .notes-list { flex: 1; overflow-y: auto; padding: 8px 12px; display: flex; flex-direction: column; gap: 8px; }
  .note-card { padding: 10px; border-radius: 8px; background: white; border: 1px solid rgba(0,0,0,0.04); cursor: pointer; transition: all 0.2s; display: flex; flex-direction: column; gap: 4px; box-shadow: 0 1px 2px rgba(0,0,0,0.02); }
  .note-card:hover { transform: translateY(-1px); box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05), 0 2px 4px -1px rgba(0,0,0,0.03); border-color: rgba(0,0,0,0.08); }
  .note-card[data-selected="1"] { border-color: #3b82f6; box-shadow: 0 0 0 1px #3b82f6; background: #eff6ff; }
  .card-title { font-size: 13px; font-weight: 600; color: #111827; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .card-meta { display: flex; justify-content: space-between; align-items: center; font-size: 11px; color: #9ca3af; }
  .card-tags { display: flex; gap: 4px; overflow: hidden; }
  .card-tag { background: rgba(0,0,0,0.04); padding: 1px 4px; border-radius: 4px; white-space: nowrap; }
  @media (prefers-color-scheme: dark) {
    .note-card { background: #1f2937; border-color: rgba(255,255,255,0.06); }
    .note-card:hover { border-color: rgba(255,255,255,0.12); box-shadow: 0 4px 12px rgba(0,0,0,0.2); }
    .note-card[data-selected="1"] { background: rgba(37,99,235,0.15); border-color: #60a5fa; box-shadow: 0 0 0 1px #60a5fa; }
    .card-title { color: #f3f4f6; }
    .card-tag { background: rgba(255,255,255,0.1); color: #d1d5db; }
  }
  .main-area { flex: 1; display: flex; flex-direction: column; min-width: 0; background: white; }
  @media (prefers-color-scheme: dark) {
    .main-area { background: #111827; }
  }
  .toolbar { padding: 8px 16px; display: flex; align-items: center; gap: 8px; border-bottom: 1px solid rgba(0,0,0,0.04); }
  @media (prefers-color-scheme: dark) {
    .toolbar { border-bottom-color: rgba(255,255,255,0.06); }
  }
  .editor-wrap { flex: 1; display: flex; position: relative; overflow: hidden; }
  .pane { flex: 1; display: flex; flex-direction: column; min-width: 0; }
  .pane.preview-pane { border-left: 1px solid rgba(0,0,0,0.04); background: #f9fafb; }
  @media (prefers-color-scheme: dark) {
    .pane.preview-pane { border-left-color: rgba(255,255,255,0.06); background: #0b1120; }
  }
  .CodeMirror { height: 100%; font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, monospace; font-size: 13px; line-height: 1.6; }
  .preview-content { padding: 24px; overflow-y: auto; height: 100%; font-size: 14px; line-height: 1.7; color: #374151; }
  .preview-content img { max-width: 100%; height: auto; display: block; margin: 12px 0; border-radius: 10px; }
  .preview-content :is(h1,h2,h3) { margin-top: 1.5em; margin-bottom: 0.8em; color: #111827; font-weight: 600; }
  .preview-content p { margin-bottom: 1em; }
  .preview-content code { background: rgba(0,0,0,0.05); padding: 2px 4px; border-radius: 4px; font-family: inherit; font-size: 0.9em; }
  .preview-content pre { background: #1f2937; color: #e5e7eb; padding: 12px; border-radius: 8px; overflow-x: auto; margin-bottom: 1em; }
  @media (prefers-color-scheme: dark) {
    .preview-content { color: #d1d5db; }
    .preview-content :is(h1,h2,h3) { color: #f3f4f6; }
    .preview-content code { background: rgba(255,255,255,0.1); }
  }
  .empty-state { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; color: #9ca3af; gap: 12px; }
  .icon-large { width: 48px; height: 48px; opacity: 0.5; }

</style>
<div class="wrap" part="wrap" style="--panel-width: 500px">
  <div class="panel">
      <div class="resize" id="biji_resize"></div>
      
      <!-- Top Bar -->
      <div class="topbar">
        <div class="brand">
          <div class="name">Biji</div>
          <div class="sub">侧边栏笔记</div>
        </div>
        <div class="spacer"></div>
        <button id="biji_hide" title="关闭侧边栏">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>
      </div>

      <div class="layout">
        <!-- Sidebar: Notes List -->
        <div class="sidebar">
          <div class="search-box">
            <input class="search" id="biji_search" placeholder="搜索笔记..." />
          </div>
          
          <div class="filter-bar">
            <button class="tag-chip" id="biji_new_btn">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="margin-right:2px;position:relative;top:1px;"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              新建
            </button>
            <div id="biji_tagbar" style="display:contents"></div>
          </div>

          <div class="notes-list" id="biji_notes"></div>
          
          <div class="footer" style="padding: 12px; border-top: 1px solid rgba(0,0,0,0.04);">
            <div id="biji_footer_left" style="font-size:11px;color:#9ca3af;"></div>
            <div style="display:flex;gap:4px">
              <button id="biji_import" title="导入">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
              </button>
              <button id="biji_export" title="导出">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>
              </button>
              <input type="file" id="biji_file" style="display:none" multiple />
            </div>
          </div>
        </div>

        <!-- Main: Editor -->
        <div class="main-area">
          <div class="toolbar">
             <input class="search" id="biji_tags" placeholder="添加标签..." style="flex:1;border:none;background:transparent;padding:0;" />
             <div style="width:1px;height:16px;background:rgba(0,0,0,0.1);margin:0 8px;"></div>
             <button id="biji_delete" title="删除笔记">
               <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
             </button>
             <button id="biji_fullscreen" title="全屏写作">
               <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"></path></svg>
             </button>
             <button id="biji_split" title="分屏预览">
               <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><line x1="12" y1="3" x2="12" y2="21"></line></svg>
             </button>
             <button id="biji_copy_wechat" class="primary" title="复制为公众号格式" style="padding:6px 10px;font-size:12px;">
               复制
             </button>
          </div>

          <div class="editor-wrap" id="biji_split_wrap">
             <div class="pane">
               <textarea class="md" id="biji_md" spellcheck="false" placeholder="开始创作..."></textarea>
             </div>
             <div class="pane preview-pane" id="biji_preview_pane">
               <div class="preview-content" id="biji_preview"></div>
             </div>
          </div>
          
          <div style="padding:6px 16px;font-size:11px;color:#9ca3af;border-top:1px solid rgba(0,0,0,0.04);display:flex;justify-content:space-between;">
            <div id="biji_saved"></div>
            <div id="biji_size"></div>
          </div>
        </div>
      </div>
    </div>
  </div>
  <div class="toast" id="biji_toast"></div>
`;
    return shadow;
  }

  function toast(shadow, text) {
    const box = shadow.getElementById("biji_toast");
    if (!box) return;
    const item = document.createElement("div");
    item.className = "toast-item";
    item.textContent = String(text || "");
    box.appendChild(item);
    setTimeout(() => item.remove(), 2400);
  }

  function bindDragResize(shadow, state, setState) {
    const handle = shadow.getElementById("biji_resize");
    if (!handle) return;

    let dragging = false;
    let startX = 0;
    let startWidth = 360;

    const onMove = (ev) => {
      if (!dragging) return;
      const dx = startX - ev.clientX;
      const next = Biji.clamp(startWidth + dx, 280, 1200);
      setState({ width: next });
    };
    const onUp = async () => {
      if (!dragging) return;
      dragging = false;
      document.removeEventListener("mousemove", onMove, true);
      document.removeEventListener("mouseup", onUp, true);
      await Storage.setUiState({ width: state.width });
    };

    handle.addEventListener(
      "mousedown",
      (ev) => {
        if (state.isFullscreen) return;
        dragging = true;
        startX = ev.clientX;
        startWidth = state.width;
        document.addEventListener("mousemove", onMove, true);
        document.addEventListener("mouseup", onUp, true);
        ev.preventDefault();
      },
      true
    );
  }

  async function setupUi(shadow, state, setState) {
    const wrap = shadow.querySelector(".wrap");
    const tagbarEl = shadow.getElementById("biji_tagbar");
    const notesEl = shadow.getElementById("biji_notes");
    const mdEl = shadow.getElementById("biji_md");
    const tagsEl = shadow.getElementById("biji_tags");
    const previewEl = shadow.getElementById("biji_preview");
    const savedEl = shadow.getElementById("biji_saved");
    const sizeEl = shadow.getElementById("biji_size");
    const footerLeft = shadow.getElementById("biji_footer_left");
    const footerRight = shadow.getElementById("biji_footer_right");
    const fileInput = shadow.getElementById("biji_file");
    const previewPane = shadow.getElementById("biji_preview_pane");
    const splitWrap = shadow.getElementById("biji_split_wrap");

    let store = await Storage.ensureAtLeastOneNote();
    let selectedId = store.order[0];
    let sort = "updatedAt";
    let activeTag = "";
    let timeRangeDays = 0;
    let lastSavedAt = 0;
    let dirty = false;
    let lastSavedContent = "";
    let editor = null;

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
        if (sel) {
          doc.replaceSelection(pre + sel + suf, "around");
        } else {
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
        viewportMargin: Infinity,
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
      if (wrapper) wrapper.addEventListener("paste", (ev) => handlePaste(ev), true);
    }
    mdEl.addEventListener("paste", (ev) => handlePaste(ev), true);

    async function setOpen(isOpen) {
      state.isOpen = isOpen;
      wrap?.classList.toggle("open", isOpen);
      if (isOpen && editor) setTimeout(() => editor.refresh(), 220);
      await Storage.setUiState({ isOpen });
    }

    async function applyFullscreen(isFullscreen) {
      ensureGlobalStyle();
      state.isFullscreen = isFullscreen;
      document.documentElement.classList.toggle("biji-fullscreen", isFullscreen);
      const host = document.getElementById(ROOT_ID);
      if (host) {
        host.style.width = isFullscreen ? "100vw" : "";
        host.style.height = isFullscreen ? "100vh" : "";
      }
      setState({ isFullscreen });
      await Storage.setUiState({ isFullscreen });
    }

    function renderShell() {
      wrap.style.setProperty("--panel-width", state.isFullscreen ? "100vw" : `${state.width}px`);
      splitWrap.classList.toggle("single", state.split === false);
      previewPane.style.display = state.split === false ? "none" : "";
      if (editor) editor.refresh();
    }

    function renderList() {
      const q = shadow.getElementById("biji_search")?.value || "";
      let notes = Storage.searchNotes(store, { query: q, tag: activeTag, sort });
      if (timeRangeDays > 0) {
        const since = Date.now() - timeRangeDays * 24 * 60 * 60 * 1000;
        notes = notes.filter((n) => (n.updatedAt || n.createdAt || 0) >= since);
      }
      
      if (notes.length === 0) {
        notesEl.innerHTML = `
          <div class="empty-state">
            <svg class="icon-large" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="12" y1="18" x2="12" y2="12"></line><line x1="9" y1="15" x2="15" y2="15"></line></svg>
            <div style="font-size:13px">没有找到笔记</div>
          </div>
        `;
      } else {
        notesEl.innerHTML = notes.map((n) => toNoteRow(n, selectedId)).join("");
      }
      
      footerLeft.textContent = `共 ${Object.keys(store.notesById).length} 条笔记`;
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
      const html = renderMarkdownToHtml(md);
      previewEl.innerHTML = Biji.stripDangerousHtml(html);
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
      savedEl.textContent = lastSavedAt ? `保存于 ${Biji.formatTime(lastSavedAt)}` : "";
      renderPreview();
    }

    const debouncedPreview = Biji.debounce(renderPreview, 150);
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
        savedEl.textContent = `保存于 ${Biji.formatTime(lastSavedAt)}`;
        renderTagbar();
        renderList();
      } catch (err) {
        if (String(err?.message || err) === "note_too_large") {
          toast(shadow, "笔记超限 (2MB)，保存暂停");
          return;
        }
        toast(shadow, "保存失败");
      }
    }
    const scheduleSave = Biji.debounce(() => {
      saveNow();
    }, 800);

    function markDirty() {
      const cur = getContent();
      dirty = cur !== lastSavedContent;
      if (dirty) savedEl.textContent = "未保存...";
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

    const autosaveInterval = setInterval(() => {
      saveNow();
    }, 30_000);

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

    shadow.getElementById("biji_new_btn")?.addEventListener("click", async () => {
      await saveNow();
      const note = await Storage.createNote({ content: "" });
      store = await Storage.readStore();
      selectedId = note.id;
      renderTagbar();
      renderList();
      loadSelected();
      toast(shadow, "已新建笔记");
    });

    shadow.getElementById("biji_delete")?.addEventListener("click", async () => {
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
      toast(shadow, "已删除");
    });

    shadow.getElementById("biji_hide")?.addEventListener("click", async () => {
      await saveNow();
      await setOpen(false);
    });

    shadow.getElementById("biji_sort")?.addEventListener("click", () => {
      sort = sort === "updatedAt" ? "createdAt" : "updatedAt";
      shadow.getElementById("biji_sort").textContent = sort === "updatedAt" ? "按更新时间" : "按创建时间";
      renderList();
    });

    shadow.getElementById("biji_timerange")?.addEventListener("click", () => {
      const cycle = [0, 1, 7, 30];
      const idx = cycle.indexOf(timeRangeDays);
      timeRangeDays = cycle[(idx + 1) % cycle.length];
      const label = timeRangeDays === 0 ? "时间：全部" : `时间：近${timeRangeDays}天`;
      shadow.getElementById("biji_timerange").textContent = label;
      renderList();
    });

    shadow.getElementById("biji_search")?.addEventListener("input", () => {
      renderList();
    });

    tagbarEl.addEventListener("click", (ev) => {
      const btn = ev.target?.closest?.("[data-tag]");
      if (!btn) return;
      const tag = btn.getAttribute("data-tag") || "";
      activeTag = tag;
      renderTagbar();
      renderList();
    });

    shadow.getElementById("biji_fullscreen")?.addEventListener("click", async () => {
      await applyFullscreen(!state.isFullscreen);
      renderShell();
    });

    shadow.getElementById("biji_split")?.addEventListener("click", async () => {
      state.split = state.split === false ? true : false;
      renderShell();
      await Storage.setUiState({ split: state.split });
    });

    shadow.getElementById("biji_copy_wechat")?.addEventListener("click", async () => {
      const md = getContent();
      const wechatHtml = window.BijiMarkdown?.renderToWechatHtml
        ? window.BijiMarkdown.renderToWechatHtml(md)
        : defaultWeChatTemplate(renderMarkdownToHtml(md));
      try {
        await navigator.clipboard.writeText(wechatHtml);
        toast(shadow, "已复制公众号 HTML（可直接粘贴到公众号编辑器）");
      } catch (err) {
        toast(shadow, `复制失败：${String(err?.message || err)}`);
      }
    });

    shadow.getElementById("biji_export")?.addEventListener("click", async () => {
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
        toast(shadow, "不支持的格式");
      }
    });

    shadow.getElementById("biji_import")?.addEventListener("click", () => {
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
                  toast(shadow, "导入失败：备份中存在超过 2MB 的笔记");
                  throw new Error("note_too_large");
                }
              }
              await Storage.writeStore({ version: 1, notesById: data.notesById, order: data.order });
              store = await Storage.readStore();
              selectedId = store.order[0];
              renderTagbar();
              renderList();
              loadSelected();
              toast(shadow, "已导入 JSON 备份");
              continue;
            }
          } catch (err) {
            if (String(err?.message || err) === "note_too_large") continue;
          }
          toast(shadow, `${name} 不是有效备份文件`);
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
            toast(shadow, `已导入：${name}`);
          } catch (err) {
            if (String(err?.message || err) === "note_too_large") toast(shadow, `导入失败：${name} 超过 2MB`);
            else toast(shadow, `导入失败：${name}`);
          }
          continue;
        }
        toast(shadow, `跳过不支持文件：${name}`);
      }
    });

    const dropZone = shadow.querySelector(".panel");
    dropZone.addEventListener("dragover", (ev) => {
      ev.preventDefault();
    });
    dropZone.addEventListener("drop", (ev) => {
      ev.preventDefault();
      const dt = ev.dataTransfer;
      if (!dt?.files?.length) return;
      fileInput.files = dt.files;
      fileInput.dispatchEvent(new Event("change"));
    });

    renderShell();
    renderTagbar();
    renderList();
    loadSelected();
    await setOpen(!!state.isOpen);
  }

  function createController() {
    let host = null;
    let shadow = null;
    let wrap = null;

    const state = { width: 500, isOpen: false, isFullscreen: false, split: true };
    function setState(patch) {
      if (!patch) return;
      if (typeof patch.width === "number") state.width = patch.width;
      if (typeof patch.isOpen === "boolean") state.isOpen = patch.isOpen;
      if (typeof patch.isFullscreen === "boolean") state.isFullscreen = patch.isFullscreen;
      if (typeof patch.split === "boolean") state.split = patch.split;
      if (wrap) wrap.style.setProperty("--panel-width", state.isFullscreen ? "100vw" : `${state.width}px`);
    }

    let initialized = false;

    async function initIfNeeded() {
      if (initialized) return;
      host = createRoot();
      shadow = mountShadow(host);
      wrap = shadow.querySelector(".wrap");
      ensureGlobalStyle();
      const uiState = await Storage.getUiState();
      state.width = uiState.width;
      state.isOpen = uiState.isOpen;
      state.isFullscreen = uiState.isFullscreen;
      state.split = uiState.split !== false;
      setState(state);
      bindDragResize(shadow, state, setState);
      await setupUi(shadow, state, setState);
      initialized = true;
    }

    async function toggle() {
      await initIfNeeded();
      const isOpen = wrap.classList.contains("open");
      if (isOpen) wrap.classList.remove("open");
      else wrap.classList.add("open");
      await Storage.setUiState({ isOpen: !isOpen });
    }

    async function toggleFullscreen() {
      await initIfNeeded();
      const next = !document.documentElement.classList.contains("biji-fullscreen");
      document.documentElement.classList.toggle("biji-fullscreen", next);
      if (wrap) wrap.classList.add("open");
      await Storage.setUiState({ isFullscreen: next, isOpen: true });
      setState({ isFullscreen: next });
    }

    return { toggle, toggleFullscreen };
  }

  window.BijiUI = createController();
})();
