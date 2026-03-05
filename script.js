(() => {
  const KEY = "markdown-preview-content";
  const editor  = document.getElementById("editor");
  const preview = document.getElementById("preview");
  const status  = document.getElementById("status");

  function escapeHtml(s) {
    return s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // ── YAML front-matter parser ───────────────────────────────────────────────
  // Handles the opening --- block (key: value pairs only, no nesting needed)
  function parseFrontMatter(src) {
    if (!src.startsWith("---")) return { meta: null, body: src };
    const end = src.indexOf("\n---", 3);
    if (end === -1) return { meta: null, body: src };

    const raw  = src.slice(3, end).trim();
    const body = src.slice(end + 4).trimStart();
    const meta = {};

    raw.split("\n").forEach(line => {
      const colon = line.indexOf(":");
      if (colon === -1) return;
      const key = line.slice(0, colon).trim();
      const val = line.slice(colon + 1).trim();
      if (key) meta[key] = val;
    });

    return { meta: Object.keys(meta).length ? meta : null, body };
  }

  function renderFrontMatter(meta) {
    if (!meta) return "";
    const rows = Object.entries(meta)
      .map(([k, v]) =>
        `<tr><td class="fm-key">${escapeHtml(k)}</td><td>${escapeHtml(v)}</td></tr>`
      ).join("");
    return `<div class="front-matter"><table>${rows}</table></div>`;
  }

  // ── Markdown renderer ──────────────────────────────────────────────────────
  function renderMarkdown(src) {
    let text = escapeHtml(src || "");
    text = text
      .replace(/^######\s+(.*)$/gm, "<h6>$1</h6>")
      .replace(/^#####\s+(.*)$/gm,  "<h5>$1</h5>")
      .replace(/^####\s+(.*)$/gm,   "<h4>$1</h4>")
      .replace(/^###\s+(.*)$/gm,    "<h3>$1</h3>")
      .replace(/^##\s+(.*)$/gm,     "<h2>$1</h2>")
      .replace(/^#\s+(.*)$/gm,      "<h1>$1</h1>")
      .replace(/\*\*(.*?)\*\*/g,    "<strong>$1</strong>")
      .replace(/\*(.*?)\*/g,        "<em>$1</em>")
      .replace(/`([^`]+)`/g,        "<code>$1</code>")
      .replace(/\[(.*?)\]\((https?:\/\/[^\s)]+)\)/g,
               '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');

    text = text.replace(/(^|\n)-\s+(.*)(?=\n|$)/g, "$1<li>$2</li>");
    text = text.replace(/(<li>.*<\/li>)/gs, "<ul>$1</ul>");
    text = text.replace(/\n\n/g, "</p><p>").replace(/\n/g, "<br>");
    return `<p>${text}</p>`;
  }

  // ── Update preview ─────────────────────────────────────────────────────────
  function update() {
    const src = editor.value;
    const { meta, body } = parseFrontMatter(src);
    preview.innerHTML = renderFrontMatter(meta) + renderMarkdown(body);
    localStorage.setItem(KEY, src);
    status.textContent = meta
      ? `Preview updated · front matter: ${Object.keys(meta).length} field(s)`
      : "Preview updated.";
  }

  editor.addEventListener("input", update);

  // ── Clear ──────────────────────────────────────────────────────────────────
  document.getElementById("clearBtn").addEventListener("click", () => {
    editor.value = "";
    update();
  });

  // ── Copy HTML ──────────────────────────────────────────────────────────────
  document.getElementById("copyBtn").addEventListener("click", async () => {
    const html = preview.innerHTML;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(html);
      } else {
        const ta = document.createElement("textarea");
        ta.value = html;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      status.textContent = "Preview HTML copied.";
    } catch {
      status.textContent = "Copy failed in this browser context.";
    }
  });

  // ── Download .md ───────────────────────────────────────────────────────────
  document.getElementById("downloadBtn").addEventListener("click", () => {
    const blob = new Blob([editor.value], { type: "text/markdown;charset=utf-8" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href = url;
    a.download = "document.md";
    a.click();
    URL.revokeObjectURL(url);
    status.textContent = "Markdown downloaded.";
  });

  // ── Export self-contained HTML ─────────────────────────────────────────────
  document.getElementById("exportHtmlBtn").addEventListener("click", () => {
    const { meta, body } = parseFrontMatter(editor.value);
    const title = (meta && meta.title) || "Exported Document";
    const bodyHtml = renderFrontMatter(meta) + renderMarkdown(body);

    const doc = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
  body { max-width: 760px; margin: 2rem auto; padding: 0 1rem;
         font-family: "Segoe UI", sans-serif; line-height: 1.7; color: #1f2937; }
  h1,h2,h3,h4,h5,h6 { margin-top: 1.5em; margin-bottom: .4em; }
  a { color: #2563eb; }
  code { background: #f1f5f9; padding: .1em .4em; border-radius: 3px; font-size: .9em; }
  ul { padding-left: 1.5em; }
  .front-matter { background: #f0f4ff; border: 1px solid #c7d4f0; border-radius: 8px;
                  padding: .6rem 1rem; margin-bottom: 1.5rem; font-size: .85rem; }
  .front-matter table { border-collapse: collapse; width: 100%; }
  .front-matter td { padding: .2rem .4rem; }
  .fm-key { color: #4a6fa5; font-weight: 600; width: 28%; }
</style>
</head>
<body>
${bodyHtml}
</body>
</html>`;

    const blob = new Blob([doc], { type: "text/html;charset=utf-8" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href = url;
    a.download = `${title.toLowerCase().replace(/\s+/g, "-")}.html`;
    a.click();
    URL.revokeObjectURL(url);
    status.textContent = "HTML exported.";
  });

  // ── Boot ───────────────────────────────────────────────────────────────────
  editor.value = localStorage.getItem(KEY) ||
`---
title: My Document
author: You
date: ${new Date().toISOString().split("T")[0]}
---

# Markdown Preview

Type here. Front matter above renders as a metadata card.

**Bold**, *italic*, \`inline code\`, and [links](https://example.com) are all supported.

- List item one
- List item two
`;
  update();
})();
