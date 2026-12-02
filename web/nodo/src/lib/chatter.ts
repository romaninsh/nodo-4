// The chatter's view rules, pure: which bubble a message gets, the day separators, hidden
// (deleted) messages, mentions in the composer, bodies made safe to show.
// Spec: agents/chunks/03-chatter/notes/message-list.md, send-and-log.md.
import DOMPurify from "dompurify";
import { todoPath } from "./routes";

export type ChatMessage = {
  id: string;
  message_type: string; // comment | notification | tracking | email
  subtype_id: number | null; // 1 Messages, 2 Notes, others: state changes, Task Created…
  subtype_label: string | null; // the subtype's description: "Task Created", "Task done"
  author_id: number | null;
  author_name: string;
  body: string;
  date: string; // ISO, UTC
  pinned_at: string | null;
  edited: boolean;
  attachment_ids: string[];
};

export type ChatFile = { id: string; name: string; size: number | null; mimetype: string | null; by: string; at: string | null };
export type Reaction = { content: string; count: number; mine: boolean; names: string[] };
export type Person = { id: string; partner_id: string; name: string; login: string };

export const QUICK_REACTIONS = ["👍", "❤️", "🤣", "😯", "😅", "🙏"];
export const MORE_EMOJI = ["😊", "😂", "😍", "🎉", "👏", "🔥", "✅", "👀", "🤔", "😢", "🙌", "💯", "👌", "🚀", "☕", "📌"];

export type Bubble = "mine" | "other" | "me" | null;

const mentions = (body: string, partnerId: string) => new RegExp(`data-oe-id="${partnerId}"[^>]*data-oe-model="res.partner"`).test(body);

// Odoo's bubbleColor: a Send message (subtype Messages) is a bubble: green when mine, orange
// when it mentions me, blue otherwise. Notes and system messages have none.
export function bubbleOf(m: ChatMessage, myPartnerId: string): Bubble {
  if (m.message_type !== "comment" || m.subtype_id !== 1) return null;
  if (String(m.author_id) === myPartnerId) return "mine";
  if (mentions(m.body, myPartnerId)) return "me";
  return "other";
}

// The bold header above the body: the subtype's description, on system notices and on
// messages posted with another subtype than Messages / Notes ("Task Created", "Task done").
export function headerOf(m: ChatMessage): string | null {
  if (m.subtype_id === 1 || m.subtype_id === 2) return null;
  return m.subtype_label?.trim() || null;
}

const textOf = (html: string) => html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim();

// A deleted message keeps only Odoo's "edited" marker as its body: hidden, as in Odoo.
export function isEmpty(m: ChatMessage): boolean {
  return !textOf(m.body) && m.attachment_ids.length === 0;
}

// Edit and Delete: my own messages and notes only, administrators included (Q-C6).
export const canEdit = (m: ChatMessage, myPartnerId: string) => m.message_type === "comment" && String(m.author_id) === myPartnerId && !isEmpty(m);

const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

// "Today", "Yesterday", then "Nov 27, 2026" (ours adds Yesterday).
export function dayLabel(iso: string, now = new Date()): string {
  const d = new Date(iso);
  if (sameDay(d, now)) return "Today";
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  if (sameDay(d, y)) return "Yesterday";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export const timeLabel = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
export const fullDate = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

// Messages (newest first) with a separator before the first of each day.
export function withDays<T extends { date: string }>(rows: T[], now = new Date()): ({ day: string } | { msg: T })[] {
  const out: ({ day: string } | { msg: T })[] = [];
  let last = "";
  for (const m of rows) {
    const d = dayLabel(m.date, now);
    if (d !== last) out.push({ day: d });
    last = d;
    out.push({ msg: m });
  }
  return out;
}

export function sizeLabel(n: number | null): string {
  if (n == null) return "";
  if (n < 1024) return `${n} bytes`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

// The people whose "@Name" is still in the text: what post_message gets as mention_ids.
export function mentionedIn(text: string, picked: Person[]): string[] {
  const out: string[] = [];
  for (const p of picked) if (text.includes(`@${p.name}`) && !out.includes(p.partner_id)) out.push(p.partner_id);
  return out;
}

// The "@xyz" being typed just before the cursor, or null.
// Every colleague picker's empty state (assignees, @mention, Add Followers): sharing UX review.
export const noColleague = (text: string) => `No colleague named "${text.trim()}"`;

export function mentionQuery(text: string, caret: number): { start: number; query: string } | null {
  const before = text.slice(0, caret);
  const m = /(^|\s)@([^\s@]{0,30})$/.exec(before);
  if (!m) return null;
  return { start: caret - m[2]!.length - 1, query: m[2]! };
}

// Plain text of a stored body, for editing it again: <br> as newlines, mentions as "@Name".
export function editableText(html: string): string {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
  const root = doc.body.firstElementChild!;
  expandTracking(root);
  root.querySelectorAll("span.o-mail-Message-edited").forEach((s) => s.remove());
  root.querySelectorAll("br").forEach((b) => b.replaceWith("\n"));
  const blocks = [...root.querySelectorAll("p, div")];
  blocks.forEach((b, i) => {
    if (i > 0) b.prepend("\n");
  });
  return (root.textContent ?? "").trim();
}

// The mentioned partners of a stored body (data-oe-id of its mention links).
export function mentionsOf(html: string): { partner_id: string; name: string }[] {
  const out: { partner_id: string; name: string }[] = [];
  for (const m of html.matchAll(/data-oe-id="(\d+)"[^>]*data-oe-model="res\.partner"[^>]*>@([^<]*)</g)) {
    if (!out.some((x) => x.partner_id === m[1])) out.push({ partner_id: m[1]!, name: m[2]!.replace(/&amp;/g, "&") });
  }
  return out;
}

// Odoo's activity type icons, drawn with the same (Lucide) icons as the type chips.
const ACT_ICON_PATHS: Record<string, string> = {
  check: '<path d="M20 6 9 17l-5-5"/>',
  phone:
    '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  calendar_today: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
  warning: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>',
};
const DOT = '<circle cx="12" cy="12" r="4"/>';
const actIcon = (name: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ACT_ICON_PATHS[name] ?? DOT}</svg>`;

// Odoo's demo stores some tracking lines compactly: `old<b>new</b><i>Field</i>` with nothing
// between the parts (one line per <p>, or lines split by <br>). Shown as our own tracking lines
// are written: "old → new (Field)", an empty value as "None". Only a <b> directly followed by
// an <i> is touched, so our own `old → <b>new</b> <i>(Field)</i>` lines stay as they are.
export function expandTracking(root: Element) {
  const doc = root.ownerDocument;
  for (const b of [...root.querySelectorAll("b")]) {
    const i = b.nextSibling;
    if (!(i instanceof Element) || i.tagName !== "I") continue;
    // The whole line must be the compact shape: plain text, <b>, <i>, then the line's end (a
    // written note with bold then italic words keeps its look).
    const after = i.nextSibling;
    if (after && !(after instanceof Element && after.tagName === "BR") && !(after.nodeType === 3 && !(after.textContent ?? "").trim() && !after.nextSibling)) continue;
    // The old value: the text from the line's start (the block's start or a <br>) up to <b>.
    const before: ChildNode[] = [];
    for (let n = b.previousSibling; n && !(n instanceof Element && n.tagName === "BR"); n = n.previousSibling) before.unshift(n);
    if (before.some((n) => n.nodeType !== 3)) continue;
    const old = before.map((n) => n.textContent ?? "").join("").trim();
    if (old.endsWith("→")) continue;
    before.forEach((n) => n.remove());
    b.before(`${old || "None"} → `);
    if (!(b.textContent ?? "").trim()) b.textContent = "None";
    b.after(" ");
    i.textContent = `(${(i.textContent ?? "").trim()})`;
  }
}

// ---- Stored HTML (messages, descriptions, versions, activity notes) is shown through ONE
// allowlist sanitiser (DOMPurify, PR #25 security fix): only the tags and attributes Odoo's
// editor and mail templates write; links http(s), mailto, tel or relative; images http(s),
// relative or data:image/*; no svg, math, forms, frames, scripts, styles or event handlers.
const ALLOWED_TAGS = [
  "p", "div", "span", "br", "hr", "b", "strong", "i", "em", "u", "s", "strike", "del", "ins", "sub", "sup", "small", "big",
  "code", "pre", "blockquote", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "a", "img", "font",
  "table", "thead", "tbody", "tfoot", "tr", "th", "td", "caption", "colgroup", "col",
];
const ALLOWED_ATTR = ["href", "src", "alt", "title", "class", "style", "target", "rel", "width", "height", "colspan", "rowspan", "align", "valign", "color", "size", "face"];
const FORBID_TAGS = ["svg", "math", "script", "style", "iframe", "frame", "object", "embed", "form", "input", "button", "textarea", "select", "option", "link", "meta", "base", "template", "noscript"];
const FORBID_ATTR = ["formaction", "action", "xlink:href", "srcset", "background", "ping"];

// A URL's scheme as the browser reads it: entities are already decoded by the parser; control
// characters and whitespace (tab, newline, NUL…) are dropped, as browsers ignore them there.
// Anything before a colon that comes ahead of the first "/", "?" or "#" counts as a scheme, even
// one with odd characters (a NUL becomes U+FFFD in the parser): only known schemes pass.
const schemeOf = (url: string): string | undefined => {
  const plain = url.replace(/[\u0000- \u007f-\u009f�]/g, "").toLowerCase();
  const colon = plain.indexOf(":");
  if (colon < 0) return undefined;
  const sep = plain.search(/[/?#]/);
  if (sep >= 0 && sep < colon) return undefined;
  return plain.slice(0, colon);
};
export const safeHref = (url: string) => {
  const s = schemeOf(url);
  return s === undefined || s === "http" || s === "https" || s === "mailto" || s === "tel";
};
export const safeSrc = (url: string) => {
  const s = schemeOf(url);
  if (s === undefined || s === "http" || s === "https") return true;
  return s === "data" && /^data:image\/(png|jpe?g|gif|webp|bmp)[;,]/i.test(url.replace(/[\u0000- ]/g, ""));
};

// ---- No UI redressing (security review): inline styles keep only the text properties Odoo's
// HTML uses (from the demo's stored messages and descriptions), never positioning, layering or
// transforms; classes keep only Odoo's and its editor's, so no app (Tailwind) class gets in.
const MAX_PX = 1200; // Odoo's mail layouts use 590-600px widths
const LENGTH = /^-?\d*\.?\d+(px|em|rem|%|pt)?$/;
const nonNegativeLengths = (v: string) => v.split(/\s+/).every((p) => p === "auto" || p === "inherit" || (LENGTH.test(p) && !p.startsWith("-")));
const sizeOk = (v: string) => {
  if (v === "auto" || v === "inherit" || v === "100%") return true;
  const m = /^(\d*\.?\d+)(px|%)$/.exec(v);
  if (!m) return false;
  return m[2] === "%" ? Number(m[1]) <= 100 : Number(m[1]) <= MAX_PX;
};
const COLOR = /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|[a-z]+)$/i;
const STYLE_RULES: Record<string, (v: string) => boolean> = {
  color: (v) => COLOR.test(v),
  "background-color": (v) => COLOR.test(v),
  "font-family": (v) => /^[\w\s,'"-]+$/.test(v),
  "font-size": (v) => sizeOk(v) || /^(small|medium|large|x-large|smaller|larger)$/.test(v),
  "font-style": (v) => /^(normal|italic|oblique)$/.test(v),
  "font-weight": (v) => /^(normal|bold|bolder|lighter|\d00)$/.test(v),
  "text-align": (v) => /^(left|right|center|justify|start|end)$/.test(v),
  "text-decoration": (v) => /^[a-z\s-]+$/.test(v),
  "text-decoration-line": (v) => /^[a-z\s-]+$/.test(v),
  "text-decoration-color": (v) => COLOR.test(v),
  "text-decoration-style": (v) => /^[a-z]+$/.test(v),
  "line-height": (v) => /^(normal|\d*\.?\d+(px|em|rem|%)?)$/.test(v),
  "vertical-align": (v) => /^(baseline|top|middle|bottom|text-top|text-bottom|sub|super)$/.test(v),
  "list-style-type": (v) => /^[a-z-]+$/.test(v),
  "white-space": (v) => /^(normal|nowrap|pre|pre-wrap|pre-line)$/.test(v),
  "border-collapse": (v) => /^(collapse|separate)$/.test(v),
  display: (v) => /^(block|inline|inline-block|table|table-row|table-cell|list-item|none)$/.test(v),
  width: sizeOk,
  height: sizeOk,
  "min-width": sizeOk,
  "max-width": sizeOk,
  "min-height": sizeOk,
  "max-height": sizeOk,
};
for (const side of ["", "-top", "-right", "-bottom", "-left"]) {
  STYLE_RULES[`margin${side}`] = nonNegativeLengths;
  STYLE_RULES[`padding${side}`] = nonNegativeLengths;
  STYLE_RULES[`border${side}`] = (v) => /^[\w\s#().,%-]+$/.test(v) && !/url|expression/i.test(v);
}
STYLE_RULES["border-radius"] = nonNegativeLengths;
STYLE_RULES["border-color"] = (v) => v.split(/\s+/).every((c) => COLOR.test(c));
STYLE_RULES["border-style"] = (v) => /^[a-z\s]+$/.test(v);
STYLE_RULES["border-width"] = nonNegativeLengths;

// The kept part of a style attribute ("" when nothing is kept).
export function safeStyle(style: string): string {
  const kept: string[] = [];
  for (const decl of style.split(";")) {
    const i = decl.indexOf(":");
    if (i < 0) continue;
    const prop = decl.slice(0, i).trim().toLowerCase();
    const value = decl.slice(i + 1).replace(/!important/gi, "").trim();
    const rule = STYLE_RULES[prop];
    if (!rule || !value || /url\s*\(|expression|javascript:|@import|\\/i.test(value)) continue;
    if (rule(value.toLowerCase())) kept.push(`${prop}: ${value}`);
  }
  return kept.join("; ");
}

// Odoo's and its editor's classes (from the demo's stored HTML): checklists, icon fonts, mail
// templates, Odoo's text colours, Bootstrap text and spacing helpers, tables.
const CLASS_EXACT = new Set([
  "o_checklist", "o_checked", "oi", "fa", "fst-italic", "fw-bold", "fw-bolder", "fw-normal", "img-fluid", "oe-nested",
  "oe_currency_value", "table", "table-bordered", "table-sm", "table-striped", "text-muted", "text-center", "text-end",
  "text-start", "text-break", "lead", "small",
]);
const CLASS_PATTERNS = [/^oi-[\w-]+$/, /^fa-[\w-]+$/, /^o_mail_[\w-]+$/, /^o-mail-[\w-]+$/, /^text-o-color-\d$/, /^bg-o-color-\d$/, /^[mp][tbsexy]?-[0-5]$/];
export function safeClass(cls: string): string {
  return cls
    .split(/\s+/)
    .filter((c) => c && (CLASS_EXACT.has(c) || CLASS_PATTERNS.some((p) => p.test(c))))
    .join(" ");
}

let hooked = false;
function purifier() {
  if (!hooked) {
    hooked = true;
    DOMPurify.addHook("uponSanitizeAttribute", (_node, data) => {
      const name = data.attrName.toLowerCase();
      if (name === "href" && !safeHref(data.attrValue)) data.keepAttr = false;
      if (name === "src" && !safeSrc(data.attrValue)) data.keepAttr = false;
      if (name === "style") {
        data.attrValue = safeStyle(data.attrValue);
        if (!data.attrValue) data.keepAttr = false;
      }
      if (name === "class") {
        data.attrValue = safeClass(data.attrValue);
        if (!data.attrValue) data.keepAttr = false;
      }
    });
  }
  return DOMPurify;
}

// Stored HTML through the allowlist, as a string (also the description editor's read-only view).
export function purify(html: string): string {
  return purifier().sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOW_DATA_ATTR: true, // Odoo's data-oe-*, data-o-datetime, data-icon
    ALLOW_ARIA_ATTR: false,
    FORBID_TAGS,
    FORBID_ATTR,
    ALLOW_UNKNOWN_PROTOCOLS: false,
    KEEP_CONTENT: true,
  });
}

// A stored body made safe to show (the allowlist above), then dressed: links open in a new
// tab; Odoo's partner links become mention chips (we have no contact page); compact tracking
// lines are spelled out; an activity's icon font span becomes our icon.
export function safeBody(html: string): string {
  const doc = new DOMParser().parseFromString(`<div>${purify(html)}</div>`, "text/html");
  const root = doc.body.firstElementChild!;
  expandTracking(root);
  const walk = (el: Element) => {
    for (const child of [...el.children]) {
      if (child.tagName === "A") {
        if (child.classList.contains("o_mail_redirect")) {
          const chip = doc.createElement("span");
          chip.className = "mention-chip";
          chip.textContent = child.textContent;
          child.replaceWith(chip);
          continue;
        }
        child.setAttribute("target", "_blank");
        child.setAttribute("rel", "noreferrer noopener");
      }
      // An activity's done message (chunk 04): Odoo's icon font span becomes the type's icon.
      if (child.tagName === "SPAN" && child.classList.contains("oi")) {
        child.innerHTML = actIcon(child.getAttribute("data-icon") ?? "");
        child.className = "act-icon";
        child.setAttribute("aria-hidden", "true");
        continue;
      }
      walk(child);
    }
  };
  walk(root);
  return root.innerHTML;
}

// Text with the search words marked (bodies are shown as text in search results).
export function highlight(html: string, term: string): string {
  const safe = safeBody(html);
  if (!term.trim()) return safe;
  const doc = new DOMParser().parseFromString(`<div>${safe}</div>`, "text/html");
  const root = doc.body.firstElementChild!;
  const re = new RegExp(term.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  for (const t of nodes) {
    const s = t.data;
    if (!re.test(s)) continue;
    re.lastIndex = 0;
    const frag = doc.createDocumentFragment();
    let last = 0;
    for (const m of s.matchAll(re)) {
      frag.append(s.slice(last, m.index));
      const mark = doc.createElement("mark");
      mark.textContent = m[0];
      frag.append(mark);
      last = m.index! + m[0].length;
    }
    frag.append(s.slice(last));
    t.replaceWith(frag);
  }
  return root.innerHTML;
}

// The search filter: All / Messages / Notes / Changes ("Activities" comes with chunk 04).
export type SearchFilter = "all" | "messages" | "notes" | "changes";
export function filterWhere(f: SearchFilter): Record<string, unknown> {
  if (f === "messages") return { message_type: "comment", subtype_id: 1 };
  if (f === "notes") return { message_type: "comment", subtype_id: 2 };
  if (f === "changes") return { message_type: "tracking" };
  return {};
}

// A message's link: the record's own page (`path`, e.g. /todo/195 or /project/2/about) and the
// message's anchor.
export const messageLink = (origin: string, path: string, messageId: string) => `${origin}${path}#message-${messageId}`;

// What the chatter offers, by who I am on the record (the server checks each again).
// A to-do's assignee: everything. A to-do's follower (chunk 05, Q-S1 A): post, react, bookmark,
// read marks, Unfollow. A project task's reader (chunk 09, Odoo's mail): also Follow, own
// preferences, edit / delete own messages, pin and (P05) plan activities; other followers and
// file removal only with write access (a Project user). A project (P05, Q-H5): its managers
// everything; anyone else who reads it follows it, keeps their own preferences, pins and
// reacts, and sees Send message, Log note and Activity greyed out with the reason.
export type ChatterPerms = {
  follow: boolean; // Follow myself (Unfollow is always offered when I follow)
  ownPrefs: boolean; // my own notification preferences
  manageFollowers: boolean; // add, remove and change others
  editOwn: boolean; // edit and delete my own messages
  pin: boolean;
  files: boolean; // remove a file
  activities: boolean; // schedule and change activities
  post: boolean; // Send message and Log note
  // Why Send message, Log note and Activity are greyed out, when they are shown that way.
  postReason?: string;
};
export type ChatterRole = "assignee" | "follower" | "task-writer" | "task-reader" | "project-manager" | "project-reader";
export const PROJECT_POST_REASON = "Only project managers can post on this project";
export function chatterPerms(role: ChatterRole): ChatterPerms {
  const all = role === "assignee" || role === "project-manager";
  const task = role === "task-writer" || role === "task-reader";
  const reader = task || role === "project-reader";
  return {
    follow: all || reader,
    ownPrefs: all || reader,
    manageFollowers: all || role === "task-writer",
    editOwn: all || reader,
    pin: all || reader,
    files: all || role === "task-writer",
    activities: all || task,
    post: role !== "project-reader",
    ...(role === "project-reader" ? { postReason: PROJECT_POST_REASON } : {}),
  };
}

// A project's chatter from the server's verdicts (P06, P05 architecture review #7:
// project_records.can_post, can_manage_followers, can_files, can_assign_others), not from a
// role worked out here. Reading the project already means following it myself, keeping my own
// preferences, pinning and editing my own messages.
export type ProjectVerdicts = { post: boolean; manageFollowers: boolean; files: boolean };
export function projectPerms(v: ProjectVerdicts): ChatterPerms {
  return {
    follow: true,
    ownPrefs: true,
    manageFollowers: v.manageFollowers,
    editOwn: true,
    pin: true,
    files: v.files,
    activities: v.post,
    post: v.post,
    ...(v.post ? {} : { postReason: PROJECT_POST_REASON }),
  };
}

// The subtypes a follower of `model` may pick, in the preferences dialog's order (generic
// ones first, then the model's own, by sequence): never hidden ones; on a project, Task Waiting
// only when it uses task dependencies (Odoo's _mail_get_message_subtypes; P05).
export type SubtypeRow = { id: string; label: string | null; res_model: string | null; hidden: boolean | null; sequence: number | null; xml_name?: string | null };
export function offeredSubtypes(rows: readonly SubtypeRow[], model: string, dependencies = false): { id: number; label: string }[] {
  return rows
    .filter((s) => s.hidden !== true && (s.res_model == null || s.res_model === model))
    .filter((s) => dependencies || s.xml_name !== "mt_project_task_waiting")
    .map((s, i) => ({ id: Number(s.id), label: s.label ?? "", global: s.res_model == null, seq: s.sequence ?? 0, i }))
    .sort((a, b) => Number(b.global) - Number(a.global) || a.seq - b.seq || a.i - b.i)
    .map(({ id, label }) => ({ id, label }));
}
