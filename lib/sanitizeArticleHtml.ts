import "server-only";

/** Minimal allowlist HTML sanitiser for article bodies produced by the CRM
 *  rich editor (/dashboard/articles). Only admins can write articles, so this
 *  is defense-in-depth rather than the primary trust boundary: it strips tags
 *  / attributes the editor should never emit (scripts, event handlers, javascript: URLs).
 *
 *  Kept dependency-free on purpose — no DOM or DOMPurify at the edge. The
 *  editor's tag set is small enough to allowlist by hand. */

const ALLOWED_TAGS = new Set([
  "h1", "h2", "h3", "h4", "h5", "h6",
  "p", "br", "hr",
  "strong", "b", "em", "i", "u", "s", "strike", "del", "mark", "sub", "sup",
  "ul", "ol", "li",
  "blockquote",
  "a",
  "figure", "figcaption", "img",
  "span", "div",
]);

// Attributes allowed per tag. "*" means allowed on any tag.
const ALLOWED_ATTR: Record<string, Set<string>> = {
  a: new Set(["href", "target", "rel", "class"]),
  img: new Set(["src", "alt", "width", "height", "loading"]),
  figure: new Set(["class", "style"]),
  figcaption: new Set(["class"]),
  p: new Set(["class", "style"]),
  div: new Set(["class", "style"]),
  span: new Set(["class", "style"]),
  "*": new Set(["class"]),
};

const SAFE_URL = /^(https?:|mailto:|tel:|\/|#)/i;
const SAFE_STYLE = /^((max-width|width|height|text-align|font-size)\s*:\s*[^;]+;?\s*)+$/i;

function allowed(tag: string, attr: string) {
  const perTag = ALLOWED_ATTR[tag];
  if (perTag && perTag.has(attr)) return true;
  return ALLOWED_ATTR["*"]!.has(attr);
}

/** Unwrap headings whose contents include block-level children (contentEditable
 *  sometimes nests <p>/<div> inside a stale <h1>; without this the <p> inherits
 *  heading colour/size via descendant selectors like `.prose-healthila h1 p`). */
function unnestHeadings(html: string): string {
  const BLOCK_RE = /<(p|div|ul|ol|blockquote|figure|hr|h[1-6])\b/i;
  // Run multiple passes to handle nested cases.
  for (let i = 0; i < 4; i++) {
    const next = html.replace(/<(h[1-6])\b[^>]*>([\s\S]*?)<\/\1>/gi, (full, _tag, inner) => {
      return BLOCK_RE.test(inner) ? inner : full;
    });
    if (next === html) break;
    html = next;
  }
  return html;
}

/** Demote <h1> in body to <h2>: the article's own title is the page's H1, so
 *  body H1s (from ChatGPT or Word paste) compete with it and look oversized. */
function demoteH1(html: string): string {
  return html.replace(/<(\/?)h1(\b[^>]*)>/gi, "<$1h2$2>");
}

/** Tag-level allowlist sanitiser. Strips disallowed tags, voids all attrs
 *  except allowlisted ones, forces safe href/src, and rewrites <a> to open
 *  external links safely. */
export function sanitizeArticleHtml(html: string): string {
  if (!html) return "";
  // Strip comments entirely.
  html = html.replace(/<!--[\s\S]*?-->/g, "");
  html = unnestHeadings(html);
  html = demoteH1(html);

  // Walk tags. We rebuild attributes manually for allowlist discipline.
  return html.replace(/<\/?([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>/g, (full, rawTag: string, rawAttrs: string) => {
    const tag = rawTag.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) return "";
    const closing = full.startsWith("</");
    const selfClose = full.endsWith("/>");
    if (closing) return `</${tag}>`;

    const attrs: string[] = [];
    // Parse attrs: name, name="value", name='value'.
    const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'<>`]+)))?/g;
    let m: RegExpExecArray | null;
    let hasHref = false;
    let hasExternal = false;
    while ((m = re.exec(rawAttrs)) !== null) {
      const name = m[1]!.toLowerCase();
      const value = m[2] ?? m[3] ?? m[4] ?? "";
      if (name.startsWith("on")) continue;
      if (!allowed(tag, name)) continue;

      if (name === "href" || name === "src") {
        if (!SAFE_URL.test(value.trim())) continue;
        if (name === "href") {
          hasHref = true;
          if (/^https?:/i.test(value.trim())) hasExternal = true;
        }
      }
      if (name === "style") {
        if (!SAFE_STYLE.test(value.trim())) continue;
      }
      if (name === "target" && value !== "_blank") continue;

      attrs.push(`${name}="${esc(value)}"`);
    }
    // Force rel on external links.
    if (tag === "a" && hasHref && hasExternal && !attrs.some((a) => a.startsWith("rel="))) {
      attrs.push('rel="noopener noreferrer"');
    }
    const close = selfClose && (tag === "br" || tag === "hr" || tag === "img") ? "/" : "";
    return `<${tag}${attrs.length ? " " + attrs.join(" ") : ""}${close}>`;
  });
}

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
