// The quick-add keyword grammar, for the preview under the title field only. The server's
// lib/quick_add.rhai decides what is written; this mirrors it word for word.
// Spec: agents/chunks/01-board/notes/quick-add-keywords.md.

type Kind = "text" | "tag" | "user" | "bang";
type Token = { pre: string; w: string; kind: Kind };

export type Parsed = {
  keywords: boolean;
  priority: number;
  tagWords: string[];
  userWords: string[];
  tokens: Token[];
  raw: string;
};

const isSpace = (c: string) => c === " " || c === "\t" || c === "\n" || c === "\r";
const isBang = (w: string) => w === "!" || w === "!!" || w === "!!!";
const isKeyword = (w: string) => ((w.startsWith("#") || w.startsWith("@")) && w.length > 1) || isBang(w);

function tokens(text: string): Token[] {
  const out: Token[] = [];
  let pre = "";
  let word = "";
  for (const c of text) {
    if (isSpace(c)) {
      if (word) {
        out.push({ pre, w: word, kind: "text" });
        pre = "";
        word = "";
      }
      pre += c;
    } else word += c;
  }
  if (word) out.push({ pre, w: word, kind: "text" });
  return out;
}

export function parse(text: string): Parsed {
  const toks = tokens(text);
  const none: Parsed = { keywords: false, priority: 0, tagWords: [], userWords: [], tokens: toks, raw: text };
  const first = text.charAt(0);
  if (!text || toks.length < 2 || first === "#" || first === "!" || first === "@" || isSpace(first)) return none;
  let i = toks.length - 1;
  let hasTU = false;
  let hasPr = false;
  while (i >= 1 && isKeyword(toks[i]!.w)) {
    if (isBang(toks[i]!.w)) hasPr = true;
    else hasTU = true;
    i--;
  }
  if (!hasTU && !hasPr) return none;
  const tagWords: string[] = [];
  const userWords: string[] = [];
  let priority = 0;
  const out = toks.map((t, k) => {
    if (k === 0) return t;
    const w = t.w;
    if (hasTU && w.startsWith("#") && w.length > 1) {
      tagWords.push(w.slice(1));
      return { ...t, kind: "tag" as const };
    }
    if (hasTU && w.startsWith("@") && w.length > 1) {
      userWords.push(w.slice(1));
      return { ...t, kind: "user" as const };
    }
    if (hasPr && isBang(w)) {
      if (!priority) priority = w.length;
      return { ...t, kind: "bang" as const };
    }
    return t;
  });
  return { keywords: true, priority, tagWords, userWords, tokens: out, raw: text };
}

export type Person = { id: string; login: string | null; name: string | null };

// Login exact, else name contains (case-insensitive); exactly one match assigns.
export function resolveUser(word: string, people: Person[]): Person | undefined {
  const byLogin = people.filter((p) => p.login === word);
  if (byLogin.length === 1) return byLogin[0];
  const lw = word.toLowerCase();
  const byName = people.filter((p) => (p.name ?? "").toLowerCase().includes(lw));
  return byName.length === 1 ? byName[0] : undefined;
}

export function cleanName(p: Parsed, resolved: string[]): string {
  if (!p.keywords) return p.raw;
  return p.tokens
    .filter((t) => !(t.kind === "tag" || t.kind === "bang" || (t.kind === "user" && resolved.includes(t.w.slice(1)))))
    .map((t) => t.pre + t.w)
    .join("")
    .trim();
}
