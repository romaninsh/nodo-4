// The description's HTML: the editor's schema, kept close to what Odoo writes, and the
// round-trip guard. Spec: agents/chunks/02-form/ux-review.md, fix 1 (never lose Odoo's
// formatting): checklists (ul.o_checklist, li.o_checked), nested lists (li.oe-nested), inline
// styles on span / font, u / s / strike / mark, headings, blockquote, hr, tables, links, images.
// Every element keeps its own attributes (class, style, id, data-*) as they were.
import { Extension, Mark, Node, getSchema, type AnyExtension } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import Paragraph from "@tiptap/extension-paragraph";
import ListItem from "@tiptap/extension-list-item";
import { DOMParser as PMDOMParser, DOMSerializer, type Schema } from "@tiptap/pm/model";

const DROP = new Set(["data-last-history-commits", "data-nodo-implicit"]);
const BLOCK = new Set([
  "p", "div", "ul", "ol", "li", "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "pre", "hr",
  "table", "thead", "tbody", "tfoot", "tr", "td", "th", "section", "article", "header", "footer", "figure",
]);
const isBlock = (n: ChildNode) => n.nodeType === 1 && BLOCK.has(n.nodeName.toLowerCase());
const hasBlockChild = (el: HTMLElement) => [...el.childNodes].some(isBlock);

function attrsOf(el: HTMLElement, skip: string[] = []): Record<string, string> | null {
  const out: Record<string, string> = {};
  for (const a of [...el.attributes]) if (!DROP.has(a.name) && !skip.includes(a.name)) out[a.name] = a.value;
  return Object.keys(out).length ? out : null;
}

// Every node and mark keeps the element's own attributes.
const SKIP: Record<string, string[]> = { link: ["href", "target", "rel", "class"], image: ["src", "alt", "title"] };
const KEEP_TYPES = [
  "paragraph", "heading", "bulletList", "orderedList", "listItem", "blockquote", "horizontalRule", "hardBreak",
  "divLine", "divBlock", "table", "tableSection", "tableRow", "tableCell",
  "link", "image", "bold", "italic", "underline", "strike", "span", "font", "mark", "sub", "sup", "small",
];
const KeepAttrs = Extension.create({
  name: "keepAttrs",
  addGlobalAttributes() {
    return KEEP_TYPES.map((type) => ({
      types: [type],
      attributes: {
        htmlAttrs: {
          default: null,
          keepOnSplit: false, // a new list item gets no id or o_checked of its own
          parseHTML: (el: HTMLElement) => attrsOf(el, SKIP[type]),
          renderHTML: (a: Record<string, unknown>) => (a.htmlAttrs as Record<string, string> | null) ?? {},
        },
      },
    }));
  },
});

// A paragraph the parser made around loose text (Odoo writes <li>text</li>, <td>text</td>, and
// text between blocks): written back without the <p>.
const OdooParagraph = Paragraph.extend({
  addAttributes() {
    return {
      implicit: {
        default: false,
        keepOnSplit: false,
        parseHTML: (el: HTMLElement) => el.hasAttribute("data-nodo-implicit"),
        renderHTML: (a: Record<string, unknown>) => (a.implicit ? { "data-nodo-implicit": "" } : {}),
      },
    };
  },
});

// Odoo's <li> may hold only a nested list (li.oe-nested).
const OdooListItem = ListItem.extend({ content: "block+" });

// Odoo writes one <div> per line, and <div> containers around blocks.
const DivLine = Node.create({
  name: "divLine",
  group: "block",
  content: "inline*",
  parseHTML: () => [{ tag: "div", getAttrs: (el) => (hasBlockChild(el as HTMLElement) ? false : null) }],
  renderHTML: ({ HTMLAttributes }) => ["div", HTMLAttributes, 0],
});
const DivBlock = Node.create({
  name: "divBlock",
  group: "block",
  content: "block+",
  parseHTML: () => [{ tag: "div", getAttrs: (el) => (hasBlockChild(el as HTMLElement) ? null : false) }],
  renderHTML: ({ HTMLAttributes }) => ["div", HTMLAttributes, 0],
});

// Tables, kept as written (no table editing yet).
const tagAttr = (fallback: string) => ({
  tag: { default: fallback, parseHTML: (el: HTMLElement) => el.tagName.toLowerCase(), renderHTML: () => ({}) },
});
const Table = Node.create({
  name: "table",
  group: "block",
  content: "tableSection+",
  parseHTML: () => [{ tag: "table" }],
  renderHTML: ({ HTMLAttributes }) => ["table", HTMLAttributes, 0],
});
const TableSection = Node.create({
  name: "tableSection",
  content: "tableRow+",
  addAttributes: () => tagAttr("tbody"),
  parseHTML: () => [{ tag: "thead" }, { tag: "tbody" }, { tag: "tfoot" }],
  renderHTML: ({ node, HTMLAttributes }) => [node.attrs.tag, HTMLAttributes, 0],
});
const TableRow = Node.create({
  name: "tableRow",
  content: "tableCell+",
  parseHTML: () => [{ tag: "tr" }],
  renderHTML: ({ HTMLAttributes }) => ["tr", HTMLAttributes, 0],
});
const TableCell = Node.create({
  name: "tableCell",
  content: "block+",
  addAttributes: () => tagAttr("td"),
  parseHTML: () => [{ tag: "td" }, { tag: "th" }],
  renderHTML: ({ node, HTMLAttributes }) => [node.attrs.tag, HTMLAttributes, 0],
});

// Inline marks by tag, each remembering its tag (b or strong, s or strike…). span and font
// may nest in themselves (Odoo puts a size span around a colour span).
function tagMark(name: string, tags: string[], keys?: Record<string, string>, nests = false) {
  return Mark.create({
    name,
    excludes: nests ? "" : undefined,
    addAttributes: () => tagAttr(tags[0]!),
    parseHTML: () => tags.map((tag) => ({ tag })),
    renderHTML: ({ mark, HTMLAttributes }) => [mark.attrs.tag || tags[0], HTMLAttributes, 0],
    addKeyboardShortcuts() {
      const out: Record<string, () => boolean> = {};
      for (const [key] of Object.entries(keys ?? {})) out[key] = () => this.editor.commands.toggleMark(name);
      return out;
    },
  });
}

export const EXTENSIONS: AnyExtension[] = [
  StarterKit.configure({ paragraph: false, listItem: false, bold: false, italic: false, strike: false, codeBlock: false, heading: { levels: [1, 2, 3, 4, 5, 6] } }),
  OdooParagraph,
  OdooListItem,
  DivLine,
  DivBlock,
  Table,
  TableSection,
  TableRow,
  TableCell,
  // Mark order is nesting order on output: links outside, then spans, fonts, then the rest.
  Link.configure({ openOnClick: false, autolink: true, HTMLAttributes: { target: null, rel: null, class: null } }),
  tagMark("span", ["span"], undefined, true),
  tagMark("font", ["font"], undefined, true),
  tagMark("bold", ["strong", "b"], { "Mod-b": "" }),
  tagMark("italic", ["em", "i"], { "Mod-i": "" }),
  tagMark("underline", ["u"], { "Mod-u": "" }),
  tagMark("strike", ["s", "strike", "del"], { "Mod-Shift-s": "" }),
  tagMark("mark", ["mark"]),
  tagMark("sub", ["sub"]),
  tagMark("sup", ["sup"]),
  tagMark("small", ["small"]),
  Image.configure({ inline: true }),
  KeepAttrs,
];

// Before parsing: loose text in li, td, th, blockquote, a div holding blocks, or at the top
// gets an explicit (marked) paragraph, so nothing is moved or dropped.
// Parsing happens in a document of its own: no image loads and no handler runs there.
let inertDoc: Document | undefined;
const inert = () => (inertDoc ??= document.implementation.createHTMLDocument(""));
const scratch = () => inert().createElement("div");

function wrapStrays(parent: Element, top: boolean) {
  const tag = parent.nodeName.toLowerCase();
  const kids = [...parent.childNodes];
  const needs = top || ["li", "td", "th", "blockquote"].includes(tag) || (tag === "div" && kids.some(isBlock));
  if (needs) {
    let run: ChildNode[] = [];
    const flush = () => {
      const meaningful = run.some((n) => n.nodeType === 1 || (n.textContent ?? "").trim() !== "");
      if (meaningful) {
        const p = parent.ownerDocument!.createElement("p");
        p.setAttribute("data-nodo-implicit", "");
        parent.insertBefore(p, run[0]!);
        run.forEach((n) => p.appendChild(n));
      }
      run = [];
    };
    for (const n of kids) {
      if (isBlock(n)) flush();
      else if (n.nodeType === 1 || n.nodeType === 3) run.push(n);
    }
    flush();
  }
  for (const n of [...parent.children]) if (isBlock(n) && n.nodeName.toLowerCase() !== "p") wrapStrays(n, false);
}

export function preprocess(html: string): string {
  const box = scratch();
  box.innerHTML = html;
  wrapStrays(box, true);
  return box.innerHTML;
}

// After serialising: the marked paragraphs go, their content stays.
export function postprocess(html: string): string {
  const box = scratch();
  box.innerHTML = html;
  for (const p of [...box.querySelectorAll("p[data-nodo-implicit]")]) p.replaceWith(...p.childNodes);
  return box.innerHTML;
}

let schema: Schema | undefined;
// What the editor would write for this HTML, unchanged.
export function serialise(html: string): string {
  schema ??= getSchema(EXTENSIONS);
  const box = scratch();
  box.innerHTML = preprocess(html);
  const doc = PMDOMParser.fromSchema(schema).parse(box);
  const out = scratch();
  out.appendChild(DOMSerializer.fromSchema(schema).serializeFragment(doc.content, { document: inert() }));
  return postprocess(out.innerHTML);
}

// A form that ignores what doesn't change the content: whitespace (Odoo pretty-prints),
// attribute and style-property order, adjacent identical inline tags.
const INLINE = new Set(["span", "font", "b", "strong", "i", "em", "u", "s", "strike", "del", "mark", "sub", "sup", "small", "a", "code"]);
// Colours compare by value: #374151 and rgb(55, 65, 81) are the same colour.
function colour(v: string) {
  return v
    .replace(/#([0-9a-f]{3}|[0-9a-f]{6})\b/gi, (_, h: string) => {
      const x = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
      return `rgb(${parseInt(x.slice(0, 2), 16)},${parseInt(x.slice(2, 4), 16)},${parseInt(x.slice(4, 6), 16)})`;
    })
    .replace(/rgba?\(([^)]*)\)/gi, (_, a: string) => `rgb(${a.replace(/\s+/g, "")})`);
}
function styleOf(v: string) {
  return v
    .split(";")
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => {
      const i = x.indexOf(":");
      return `${x.slice(0, i).trim().toLowerCase()}:${colour(x.slice(i + 1).trim().replace(/\s+/g, " "))}`;
    })
    .sort()
    .join(";");
}
function canonNode(n: ChildNode): { open?: string; inner: string; close?: string; inline?: boolean } {
  if (n.nodeType === 3) return { inner: (n.textContent ?? "").replace(/\s+/g, " ") };
  if (n.nodeType !== 1) return { inner: "" };
  const el = n as HTMLElement;
  const tag = el.tagName.toLowerCase();
  const attrs = [...el.attributes]
    .filter((a) => !DROP.has(a.name))
    .map((a) => `${a.name}="${a.name === "style" ? styleOf(a.value) : a.name === "class" ? a.value.trim().split(/\s+/).sort().join(" ") : a.value}"`)
    .sort()
    .join(" ");
  const open = `<${tag}${attrs ? " " + attrs : ""}>`;
  if (["br", "hr", "img"].includes(tag)) return { inner: open };
  return { open, inner: canonChildren(el), close: `</${tag}>`, inline: INLINE.has(tag) };
}
function canonChildren(el: Element): string {
  const parts = [...el.childNodes].map(canonNode);
  const merged: typeof parts = [];
  for (const p of parts) {
    const last = merged.at(-1);
    if (last && p.inline && last.inline && last.open === p.open) last.inner += p.inner;
    else merged.push({ ...p });
  }
  return merged.map((p) => (p.open ? p.open + p.inner + p.close : p.inner)).join("");
}
export function canonical(html: string): string {
  const box = scratch();
  box.innerHTML = html;
  return canonChildren(box).replace(/\s+/g, " ").replace(/\s*(<[^>]+>)\s*/g, "$1").trim();
}

// Can the editor open this description without losing anything?
export function roundTrips(html: string): boolean {
  if (!html) return true;
  try {
    return canonical(serialise(html)) === canonical(html);
  } catch {
    return false;
  }
}
