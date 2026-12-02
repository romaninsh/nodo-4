import { useState } from "react";
import { useLongPress } from "@/lib/useLongPress";
import { Bookmark, BookmarkMinus, Check, Copy, MailOpen, EllipsisVertical, FileText, Link2, Pencil, Pin, PinOff, Reply, SmilePlus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  MORE_EMOJI, QUICK_REACTIONS, bubbleOf, canEdit, editableText, fullDate, headerOf, highlight, isEmpty, mentionedIn, mentionsOf, messageLink, safeBody, sizeLabel, timeLabel,
  type ChatFile, type ChatMessage, type ChatterPerms, type Person, type Reaction,
} from "@/lib/chatter";
import { useConfirm } from "@/components/Confirm";
import { useToast } from "@/components/Toast";
import { canSendAgain, type EmailState } from "@/lib/email";
import { Avatar, Sheet, SheetItem } from "./bits";
import { EmailEnvelope, EmailFailure } from "./EmailStatus";
import type { ChatterActions } from "./types";

const BUBBLE = { mine: "bg-green-50 border-green-200", other: "bg-sky-50 border-sky-200", me: "bg-orange-50 border-orange-200" } as const;

export type ItemProps = {
  m: ChatMessage;
  // The record's own page, for Copy Message Link (/todo/195, /project/2/about).
  recordPath: string;
  me: { partner_id: string; name: string };
  files: ChatFile[];
  reactions: Reaction[];
  bookmarked: boolean;
  unread: boolean;
  read?: boolean; // it notified me and I read it: Mark as Unread
  colleagues: Person[];
  actions?: Pick<ChatterActions, "edit" | "remove" | "pin" | "react" | "bookmark" | "markRead" | "markUnread" | "sendAgain">; // none in search results
  email?: EmailState; // chunk 09: the message's email envelope, when it was emailed
  onReply?: (author: { partner_id: string; name: string }) => void;
  phone: boolean;
  term?: string; // search words to mark
  onJump?: () => void; // a search result: "Jump" to it in the full list
  editing?: boolean; // gallery: start in edit mode
  sheetOpen?: boolean; // gallery: the phone's action sheet open
  // Edit / Delete of my own and Pin: off for a to-do's follower (chunk 05, Q-S1), on for a
  // project task's reader (chunk 09). Everything when absent.
  perms?: Pick<ChatterPerms, "editOwn" | "pin">;
};

// One message of the list: avatar, author, time (full date on hover), the subtype header,
// the body (bubble for Send message), files, reactions; hover (or long press on a phone)
// for the reactions and the ⋮ actions. Spec: notes/message-list.md, send-and-log.md.
export function MessageItem(p: ItemProps) {
  const { m } = p;
  const confirm = useConfirm();
  const toast = useToast();
  const [editing, setEditing] = useState(!!p.editing);
  const [sheet, setSheet] = useState(!!p.sheetOpen);
  const [error, setError] = useState<string | undefined>();
  const removed = isEmpty(m);
  // Touch: hold ~500 ms (pointer events, cancelled by moving) opens the actions sheet.
  const longPress = useLongPress(() => setSheet(true), { enabled: p.phone && !!p.actions && !removed });
  const bubble = bubbleOf(m, p.me.partner_id);
  const header = headerOf(m);
  const mine = p.perms?.editOwn !== false && canEdit(m, p.me.partner_id);
  const isNoteByOther = m.message_type === "comment" && m.subtype_id === 2 && String(m.author_id) !== p.me.partner_id;
  const a = p.actions;

  async function run(job: Promise<string | undefined>, ok?: string, undo?: () => void) {
    const err = await job;
    if (err) setError(err);
    else {
      setError(undefined);
      if (ok) toast(ok, undo);
    }
  }
  async function del() {
    if (!a) return;
    const yes = await confirm({
      title: "Delete Message",
      body: (
        <>
          <p>Are you sure you want to permanently delete this message?</p>
          <div className="mt-2 border-l-4 py-1 pl-2">
            <p className="text-xs">
              <b>{m.author_name}</b> {timeLabel(m.date)}
            </p>
            <div className={cn("safe-html mt-1 rounded-lg border px-2 py-1 text-foreground", bubble && BUBBLE[bubble])} dangerouslySetInnerHTML={{ __html: safeBody(m.body) }} />
          </div>
        </>
      ),
      confirm: "Delete",
      cancel: "Discard",
      danger: true,
    });
    if (yes) await run(a.remove(m.id));
  }
  const pin = () => a && run(a.pin(m.id, !m.pinned_at), m.pinned_at ? "Message unpinned" : "Message pinned", m.pinned_at ? undefined : () => void a.pin(m.id, false));
  const copyText = () => void navigator.clipboard?.writeText(editableText(m.body)).then(() => toast("Text copied"));
  const copyLink = () => void navigator.clipboard?.writeText(messageLink(location.origin, p.recordPath, m.id)).then(() => toast("Message link copied"));
  const reply = () => p.onReply?.({ partner_id: String(m.author_id), name: m.author_name });
  // Send again (Q-V6): the author's own failed email; success says so in a toast.
  const sendAgain =
    a?.sendAgain && canSendAgain(p.email, m.author_id, p.me.partner_id)
      ? async () => {
          const out = await a.sendAgain!(m.id);
          if (out.ok) toast(out.text);
          return out;
        }
      : undefined;

  const menuItems = a && [
    mine && { key: "edit", icon: <Pencil className="size-4" />, label: "Edit", on: () => setEditing(true) },
    isNoteByOther && p.onReply && { key: "reply", icon: <Reply className="size-4" />, label: "Reply", on: reply },
    p.unread && { key: "read", icon: <Check className="size-4" />, label: "Mark as Read", on: () => run(a.markRead(m.id)) },
    p.read && { key: "unread", icon: <MailOpen className="size-4" />, label: "Mark as Unread", on: () => run(a.markUnread(m.id)) },
    p.perms?.pin !== false && { key: "pin", icon: m.pinned_at ? <PinOff className="size-4" /> : <Pin className="size-4" />, label: m.pinned_at ? "Unpin" : "Pin", on: pin },
    { key: "bm", icon: p.bookmarked ? <BookmarkMinus className="size-4" /> : <Bookmark className="size-4" />, label: p.bookmarked ? "Remove from Bookmarks" : "Bookmark", on: () => run(a.bookmark(m.id)) },
    { key: "text", icon: <Copy className="size-4" />, label: "Copy Text", on: copyText },
    { key: "link", icon: <Link2 className="size-4" />, label: "Copy Message Link", on: copyLink },
    mine && { key: "del", icon: <Trash2 className="size-4" />, label: "Delete", on: () => void del(), danger: true },
  ].filter(Boolean) as { key: string; icon: React.ReactNode; label: string; on: () => void; danger?: boolean }[];

  const files = m.attachment_ids.map((id) => p.files.find((f) => f.id === id)).filter(Boolean) as ChatFile[];

  // A deleted message, as Odoo shows it (Q-C10): author, time and the line in italics; no
  // actions, no reactions.
  if (removed) {
    return (
      <article id={`message-${m.id}`} aria-label={`${m.author_name}, ${fullDate(m.date)}, removed`} className="flex gap-2 rounded-md px-1 py-1.5">
        <Avatar name={m.author_name} />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
            <b>{m.author_name}</b>
            <time dateTime={m.date} title={fullDate(m.date)} className="text-xs text-muted-foreground">
              {timeLabel(m.date)}
            </time>
          </p>
          <p className="text-sm text-muted-foreground italic">This message has been removed</p>
        </div>
      </article>
    );
  }

  return (
    <article
      id={`message-${m.id}`}
      aria-label={`${m.author_name}, ${fullDate(m.date)}`}
      className={cn("group relative flex gap-2 rounded-md px-1 py-1.5 select-none sm:select-auto", !p.phone && "hover:bg-muted/50")}
      {...longPress}
    >
      <Avatar name={m.author_name} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
          <b>{m.author_name}</b>
          <time dateTime={m.date} title={fullDate(m.date)} className="text-xs text-muted-foreground">
            {timeLabel(m.date)}
          </time>
          {p.email && <EmailEnvelope state={p.email} phone={p.phone} />}
          {m.pinned_at && <Pin aria-label="Pinned" className="size-3.5 self-center text-primary" />}
          {p.bookmarked && <Bookmark aria-label="Bookmarked" className="size-3.5 self-center fill-current text-amber-500" />}
          {p.unread && <span className="rounded bg-primary px-1 text-[10px] text-primary-foreground">new</span>}
        </p>
        {header && <p className="text-sm font-semibold">{header}</p>}
        {editing && a ? (
          <EditBox
            m={m}
            colleagues={p.colleagues}
            phone={p.phone}
            onCancel={() => setEditing(false)}
            onSave={async (text, ids) => {
              const err = await a.edit(m.id, text, ids);
              if (!err) setEditing(false);
              return err;
            }}
          />
        ) : (
          <div
            className={cn(
              "prose-todo chatter-body text-sm break-words",
              bubble && "mt-0.5 inline-block max-w-full rounded-lg border px-2.5 py-1",
              bubble && BUBBLE[bubble],
            )}
          >
            <div className="safe-html" dangerouslySetInnerHTML={{ __html: withEditedMark(p.term ? highlight(m.body, p.term) : safeBody(m.body), m.edited) }} />
          </div>
        )}
        {files.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1">
            {files.map((f) => (
              <span key={f.id} className="inline-flex items-center gap-1 rounded border bg-card px-2 py-0.5 text-xs" title="Files can't be opened here yet">
                <FileText className="size-3.5" /> {f.name} · {sizeLabel(f.size)}
              </span>
            ))}
          </div>
        )}
        {p.reactions.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1">
            {p.reactions.map((r) => (
              <button
                key={r.content}
                type="button"
                disabled={!a}
                title={r.names.join(", ")}
                aria-pressed={r.mine}
                className={cn("rounded-full border px-2 text-sm", r.mine && "border-primary bg-accent", p.phone && "min-h-9")}
                onClick={() => a && run(a.react(m.id, r.content))}
              >
                {r.content} {r.count}
              </button>
            ))}
          </div>
        )}
        {p.email?.status === "failed" && !editing && <EmailFailure state={p.email} onSendAgain={sendAgain} phone={p.phone} />}
        {p.onJump && (
          <Button size="sm" variant="outline" className={cn("mt-1", p.phone && "h-11")} onClick={p.onJump}>
            Jump
          </Button>
        )}
        {error && (
          <p role="alert" className="mt-1 text-sm text-destructive">
            {error}
          </p>
        )}
      </div>

      {/* Hover tools: Add a Reaction and ⋮ (desktop). */}
      {a && !p.phone && !editing && (
        <div className="absolute top-0 right-1 hidden gap-0.5 rounded-md border bg-card shadow-sm group-focus-within:flex group-hover:flex">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" className="size-7" aria-label="Add a Reaction" title="Add a Reaction">
                <SmilePlus className="size-4" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-64 p-2">
              <EmojiGrid onPick={(e) => void run(a.react(m.id, e))} />
            </PopoverContent>
          </Popover>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-7" aria-label="More actions" title="More actions">
                <EllipsisVertical className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {menuItems!.map((i) => (
                <DropdownMenuItem key={i.key} onSelect={i.on} className={cn(i.danger && "font-semibold text-destructive")}>
                  {i.icon} {i.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}

      {/* Touch: a 44 px ⋮ on every message opens the actions sheet (long press does too). */}
      {a && p.phone && !editing && (
        <Button variant="ghost" size="icon" className="size-11 shrink-0 self-start" aria-label="Message actions" title="Message actions" onClick={() => setSheet(true)}>
          <EllipsisVertical className="size-5" />
        </Button>
      )}
      {/* Long press on a phone: the same as a sheet (the gallery draws it in place). */}
      {a && p.phone && (p.sheetOpen ? (
        <div className="absolute inset-x-0 top-full z-10 rounded-t-xl border bg-card shadow-lg">{sheetBody()}</div>
      ) : (
        <Sheet open={sheet} onClose={() => setSheet(false)} title="Message actions">
          {sheetBody()}
        </Sheet>
      ))}
    </article>
  );

  function sheetBody() {
    return (
      <>
          <div className="flex gap-2 border-b p-3">
            <Avatar name={m.author_name} />
            <div className="min-w-0 text-sm">
              <b>{m.author_name}</b> {timeLabel(m.date)}
              <p className="truncate">{editableText(m.body)}</p>
            </div>
          </div>
          <div className="flex justify-between border-b px-3 py-2 text-2xl">
            {QUICK_REACTIONS.map((e) => (
              <button key={e} type="button" className="size-11" aria-label={`React ${e}`} onClick={() => (setSheet(false), void run(a!.react(m.id, e)))}>
                {e}
              </button>
            ))}
          </div>
          {menuItems!.map((i) => (
            <SheetItem key={i.key} danger={i.danger} onClick={() => (setSheet(false), i.on())}>
              {i.icon} {i.label}
            </SheetItem>
          ))}
          <SheetItem onClick={() => setSheet(false)}>
            <span className="text-muted-foreground">Cancel</span>
          </SheetItem>
      </>
    );
  }
}

// "(edited)" at the end of the last line, as Odoo shows it.
function withEditedMark(html: string, edited: boolean) {
  if (!edited) return html;
  const mark = ` <span class="edited-mark">(edited)</span>`;
  return /<\/(p|div)>\s*$/.test(html) ? html.replace(/(<\/(p|div)>\s*)$/, `${mark}$1`) : html + mark;
}

export function EmojiGrid({ onPick }: { onPick: (e: string) => void }) {
  return (
    <div className="grid grid-cols-8 gap-1">
      {[...QUICK_REACTIONS, ...MORE_EMOJI].map((e) => (
        <button key={e} type="button" className="rounded p-1 text-lg hover:bg-accent" onClick={() => onPick(e)} aria-label={`React ${e}`}>
          {e}
        </button>
      ))}
    </div>
  );
}

// Edit in place: Esc cancels, Ctrl/Cmd+Enter saves; empty: "Write a message first".
function EditBox({ m, colleagues, phone, onCancel, onSave }: {
  m: ChatMessage;
  colleagues: Person[];
  phone: boolean;
  onCancel: () => void;
  onSave: (text: string, mentionIds: string[]) => Promise<string | undefined>;
}) {
  const [text, setText] = useState(() => editableText(m.body));
  const [error, setError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const known: Person[] = [
    ...mentionsOf(m.body).map((x) => ({ id: x.partner_id, partner_id: x.partner_id, name: x.name, login: "" })),
    ...colleagues,
  ];
  async function save() {
    if (!text.trim()) return setError("Write a message first");
    setSaving(true);
    const err = await onSave(text, mentionedIn(text, known));
    setSaving(false);
    if (err) setError(err);
  }
  return (
    <div className="mt-1">
      <textarea
        autoFocus
        aria-label="Edit message"
        className="min-h-16 w-full rounded-md border px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-ring"
        value={text}
        onChange={(e) => (setText(e.target.value), setError(undefined))}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            onCancel();
          } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            void save();
          }
        }}
      />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <p className="text-xs text-muted-foreground">
        Press Esc to{" "}
        <button type="button" className="text-primary underline" onClick={onCancel}>
          cancel
        </button>
        , Ctrl+Enter to{" "}
        <button type="button" className="text-primary underline" disabled={saving} onClick={() => void save()}>
          save
        </button>
        {phone && " "}
      </p>
    </div>
  );
}
