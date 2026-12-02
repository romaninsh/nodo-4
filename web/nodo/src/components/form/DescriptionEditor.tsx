import { useEffect, useMemo, useState } from "react";
import { safeBody } from "@/lib/chatter";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import Placeholder from "@tiptap/extension-placeholder";
import { Bold, Heading2, Italic, Link as LinkIcon, List, ListChecks, ListOrdered, Strikethrough, Underline } from "lucide-react";
import type { EditorView } from "@tiptap/pm/view";
import { cn } from "@/lib/utils";
import { EXTENSIONS, postprocess, preprocess, roundTrips } from "@/lib/richText";

function Tool({ on, label, active, children }: { on: () => void; label: string; active?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      onMouseDown={(e) => {
        e.preventDefault(); // keep the selection in the editor
        on();
      }}
      className={cn("flex size-8 items-center justify-center rounded hover:bg-accent", active && "bg-accent text-primary")}
    >
      {children}
    </button>
  );
}

const isChecklist = (e: Editor) => {
  const { $from } = e.state.selection;
  for (let d = $from.depth; d > 0; d--) {
    const n = $from.node(d);
    if (n.type.name === "bulletList") return ((n.attrs.htmlAttrs as Record<string, string> | null)?.class ?? "").includes("o_checklist");
  }
  return false;
};

function Toolbar({ editor }: { editor: Editor }) {
  const link = () => {
    if (editor.isActive("link")) return editor.chain().focus().unsetLink().run();
    const url = window.prompt("Link to", "https://");
    if (url && url !== "https://") editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  };
  // Odoo's checklist: a bullet list with class o_checklist (items checked with o_checked).
  const checklist = () => {
    if (isChecklist(editor)) return editor.chain().focus().toggleBulletList().run();
    const chain = editor.chain().focus();
    if (!editor.isActive("bulletList")) chain.toggleBulletList();
    chain.updateAttributes("bulletList", { htmlAttrs: { class: "o_checklist" } }).run();
  };
  const mark = (name: string) => () => editor.chain().focus().toggleMark(name).run();
  return (
    <div className="flex flex-wrap gap-0.5 border-b px-1 py-0.5" role="toolbar" aria-label="Formatting">
      <Tool label="Bold" active={editor.isActive("bold")} on={mark("bold")}>
        <Bold className="size-4" />
      </Tool>
      <Tool label="Italic" active={editor.isActive("italic")} on={mark("italic")}>
        <Italic className="size-4" />
      </Tool>
      <Tool label="Underline" active={editor.isActive("underline")} on={mark("underline")}>
        <Underline className="size-4" />
      </Tool>
      <Tool label="Strikethrough" active={editor.isActive("strike")} on={mark("strike")}>
        <Strikethrough className="size-4" />
      </Tool>
      <Tool label="Bulleted list" active={editor.isActive("bulletList") && !isChecklist(editor)} on={() => editor.chain().focus().toggleBulletList().run()}>
        <List className="size-4" />
      </Tool>
      <Tool label="Numbered list" active={editor.isActive("orderedList")} on={() => editor.chain().focus().toggleOrderedList().run()}>
        <ListOrdered className="size-4" />
      </Tool>
      <Tool label="Checklist" active={isChecklist(editor)} on={checklist}>
        <ListChecks className="size-4" />
      </Tool>
      <Tool label="Heading" active={editor.isActive("heading", { level: 2 })} on={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>
        <Heading2 className="size-4" />
      </Tool>
      <Tool label="Link" active={editor.isActive("link")} on={link}>
        <LinkIcon className="size-4" />
      </Tool>
    </div>
  );
}

// A click on a checklist item's box ticks it (Odoo's o_checked class on the <li>).
function toggleCheck(view: EditorView, li: HTMLElement) {
  const pos = view.posAtDOM(li, 0);
  const $pos = view.state.doc.resolve(pos);
  for (let d = $pos.depth; d > 0; d--) {
    const node = $pos.node(d);
    if (node.type.name !== "listItem") continue;
    const attrs = { ...((node.attrs.htmlAttrs as Record<string, string> | null) ?? {}) };
    const classes = new Set((attrs.class ?? "").split(/\s+/).filter(Boolean));
    if (classes.has("o_checked")) classes.delete("o_checked");
    else classes.add("o_checked");
    if (classes.size) attrs.class = [...classes].join(" ");
    else delete attrs.class;
    view.dispatch(view.state.tr.setNodeMarkup($pos.before(d), undefined, { ...node.attrs, htmlAttrs: Object.keys(attrs).length ? attrs : null }));
    return true;
  }
  return false;
}

// The description: a rich-text editor that keeps the HTML Odoo writes (lib/richText.ts). A
// description it can't open without losing something is shown read-only and never sent
// (ux-review.md fix 1). A value that changes from outside (a restored version) replaces the
// text when the editor isn't being typed in.
export function DescriptionEditor({ value, onChange, phone, autoFocus, readOnly }: { value: string; onChange: (html: string) => void; phone: boolean; autoFocus?: boolean; readOnly?: boolean }) {
  const editable = useMemo(() => roundTrips(value), [value]);
  // Once editing has started the text is ours: keep the editor even if a later value differs.
  const [locked] = useState(() => !editable);
  // A follower who isn't an assignee reads it only (chunk 05, Q-S1).
  if (readOnly) {
    return (
      <div className="px-4 py-2">
        {value ? (
          <div aria-label="Description" className="safe-html prose-todo px-3 py-2" dangerouslySetInnerHTML={{ __html: safeBody(value) }} />
        ) : (
          <p className="px-3 py-2 text-sm text-muted-foreground">No description</p>
        )}
      </div>
    );
  }
  if (locked) {
    return (
      <div className="px-4 py-2">
        <p role="note" className="mb-2 rounded-md bg-accent/50 px-3 py-2 text-sm text-muted-foreground">
          This description has formatting that can't be edited here yet; other fields still save.
        </p>
        {/* Stored HTML: sanitised on write (html::sanitize) and again here (safeBody), as Odoo may have written it. */}
        <div className="safe-html prose-todo px-3 py-2" dangerouslySetInnerHTML={{ __html: safeBody(value) }} />
      </div>
    );
  }
  return <RichEditor value={value} onChange={onChange} phone={phone} autoFocus={autoFocus} />;
}

function RichEditor({ value, onChange, phone, autoFocus }: { value: string; onChange: (html: string) => void; phone: boolean; autoFocus?: boolean }) {
  const [focused, setFocused] = useState(false);
  const editor = useEditor({
    extensions: [...EXTENSIONS, Placeholder.configure({ placeholder: "Type Here..." })],
    content: preprocess(value),
    autofocus: autoFocus ? "end" : false,
    onUpdate: ({ editor: e }) => onChange(e.isEmpty ? "" : postprocess(e.getHTML())),
    onFocus: () => setFocused(true),
    onBlur: () => setFocused(false),
    editorProps: {
      attributes: {
        "aria-label": "Description",
        class: cn("prose-todo min-h-40 px-3 py-2 outline-none", phone && "min-h-32"),
      },
      handleDOMEvents: {
        mousedown: (view, event) => {
          const li = (event.target as HTMLElement).closest?.("ul.o_checklist > li") as HTMLElement | null;
          if (!li || !view.editable) return false;
          if (event.clientX > li.getBoundingClientRect().left + 22) return false;
          event.preventDefault();
          return toggleCheck(view, li);
        },
      },
    },
  });
  useEffect(() => {
    if (!editor || editor.isFocused) return;
    const now = editor.isEmpty ? "" : postprocess(editor.getHTML());
    if (now !== value) editor.commands.setContent(preprocess(value || ""), false);
  }, [editor, value]);
  return (
    <div className="px-4 py-2">
      <div className={cn("rounded-md border", focused ? "border-ring" : "border-transparent hover:border-border")}>
        {editor && focused && <Toolbar editor={editor} />}
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
