(function () {
  const BIJI_NS = "Biji";

  if (window[BIJI_NS]) return;

  function now() {
    return Date.now();
  }

  function uuid() {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
    const buf = new Uint8Array(16);
    globalThis.crypto.getRandomValues(buf);
    buf[6] = (buf[6] & 0x0f) | 0x40;
    buf[8] = (buf[8] & 0x3f) | 0x80;
    const hex = Array.from(buf, (b) => b.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  function debounce(fn, delayMs) {
    let timer = null;
    return function (...args) {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), delayMs);
    };
  }

  function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
  }

  function bytesSize(str) {
    return new Blob([str]).size;
  }

  function formatTime(ts) {
    try {
      const d = new Date(ts);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      const hh = String(d.getHours()).padStart(2, "0");
      const mm = String(d.getMinutes()).padStart(2, "0");
      return `${y}-${m}-${day} ${hh}:${mm}`;
    } catch {
      return "";
    }
  }

  function escapeHtml(text) {
    return String(text)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function stripDangerousHtml(html) {
    const tpl = document.createElement("template");
    tpl.innerHTML = String(html);
    const walker = document.createTreeWalker(tpl.content, NodeFilter.SHOW_ELEMENT);
    const toRemove = [];
    while (walker.nextNode()) {
      const el = walker.currentNode;
      const tag = el.tagName?.toLowerCase?.() || "";
      if (tag === "script" || tag === "iframe" || tag === "object" || tag === "embed") {
        toRemove.push(el);
        continue;
      }
      for (const attr of Array.from(el.attributes || [])) {
        const name = attr.name.toLowerCase();
        const value = String(attr.value || "");
        if (name.startsWith("on")) el.removeAttribute(attr.name);
        if (name === "src" || name === "href") {
          const v = value.trim().toLowerCase();
          if (v.startsWith("javascript:") || v.startsWith("data:text/html")) {
            el.removeAttribute(attr.name);
          }
        }
      }
    }
    for (const el of toRemove) el.remove();
    return tpl.innerHTML;
  }

  window[BIJI_NS] = {
    now,
    uuid,
    debounce,
    clamp,
    bytesSize,
    formatTime,
    escapeHtml,
    stripDangerousHtml
  };
})();
