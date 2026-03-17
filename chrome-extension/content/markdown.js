(function () {
  const api = window.marked;
  if (!api || typeof api.parse !== "function") return;

  api.setOptions({
    gfm: true,
    breaks: true,
    headerIds: false,
    mangle: false
  });

  function renderToHtml(md) {
    try {
      return api.parse(String(md || ""));
    } catch {
      return "";
    }
  }

  function mergeStyle(existing, add) {
    const a = String(existing || "").trim();
    const b = String(add || "").trim();
    if (!a) return b;
    if (!b) return a;
    return a.endsWith(";") ? a + b : a + ";" + b;
  }

  function renderToWechatHtml(md) {
    const Biji = window.Biji;
    const html = renderToHtml(md);
    const safe = Biji?.stripDangerousHtml ? Biji.stripDangerousHtml(html) : html;

    const tpl = document.createElement("template");
    tpl.innerHTML = safe;

    const styleMap = {
      h1: "font-size:24px;line-height:1.35;margin:22px 0 14px 0;font-weight:800;",
      h2: "font-size:20px;line-height:1.4;margin:20px 0 12px 0;font-weight:780;",
      h3: "font-size:18px;line-height:1.5;margin:18px 0 10px 0;font-weight:750;",
      p: "margin:10px 0;",
      blockquote: "margin:12px 0;padding:8px 12px;border-left:4px solid #60a5fa;background:#eff6ff;",
      pre: "margin:12px 0;padding:12px;border-radius:10px;background:#0b1020;color:#e5e7eb;overflow:auto;",
      ul: "margin:10px 0;padding-left:22px;",
      ol: "margin:10px 0;padding-left:22px;",
      li: "margin:6px 0;",
      a: "color:#2563eb;text-decoration:underline;",
      img: "max-width:100%;height:auto;display:block;margin:12px 0;border-radius:10px;",
      hr: "border:none;border-top:1px solid #e5e7eb;margin:16px 0;"
    };

    const walker = document.createTreeWalker(tpl.content, NodeFilter.SHOW_ELEMENT);
    while (walker.nextNode()) {
      const el = walker.currentNode;
      const tag = el.tagName?.toLowerCase?.() || "";
      if (styleMap[tag]) el.setAttribute("style", mergeStyle(el.getAttribute("style"), styleMap[tag]));

      if (tag === "code") {
        const parentTag = el.parentElement?.tagName?.toLowerCase?.() || "";
        if (parentTag !== "pre") {
          el.setAttribute(
            "style",
            mergeStyle(
              el.getAttribute("style"),
              "font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;background:#f3f4f6;padding:2px 4px;border-radius:4px;"
            )
          );
        }
      }

      if (tag === "table") {
        el.setAttribute("style", mergeStyle(el.getAttribute("style"), "width:100%;border-collapse:collapse;margin:12px 0;"));
      }
      if (tag === "th" || tag === "td") {
        el.setAttribute(
          "style",
          mergeStyle(el.getAttribute("style"), "border:1px solid #e5e7eb;padding:6px 8px;font-size:14px;")
        );
      }
    }

    const wrapperStyle = [
      "font-size:16px",
      "line-height:1.75",
      "color:#111827",
      "letter-spacing:0.2px",
      "word-break:break-word"
    ].join(";");

    return `<section style="${wrapperStyle}">${tpl.innerHTML}</section>`;
  }

  window.BijiMarkdown = { renderToHtml, renderToWechatHtml };
})();
