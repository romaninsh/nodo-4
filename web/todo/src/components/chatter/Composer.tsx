import { useLayoutEffect, useRef, useState } from "react";
import { Smile } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { MORE_EMOJI, QUICK_REACTIONS, mentionQuery, mentionedIn, noColleague, type Person } from "@/lib/chatter";
import { Avatar } from "./bits";
import type { Draft, Follower } from "./types";

// "Send message" / "Log note" composer. Enter = new line, Ctrl/Cmd+Enter sends, Esc closes.
// Sends only on Send/Log (the binding save rule); a refusal keeps the text in the box.
// Spec: agents/chunks/03-chatter/notes/send-and-log.md, mockups/chatter-panel.html.
export function Composer({
  draft,
  onDraft,
  me,
  followers,
  colleagues,
  onSend,
  phone,
  defaultError,
  autoFocus = true,
}: {
  draft: Draft;
  onDraft: (d: Draft) => void;
  me: { partner_id: string; name: string };
  followers: Follower[];
  colleagues: Person[];
  onSend: (text: string, note: boolean, mentionIds: string[]) => Promise<string | undefined>;
  phone: boolean;
  defaultError?: string; // gallery
  autoFocus?: boolean;
}) {
  const note = draft.mode === "note";
  const box = useRef<HTMLTextAreaElement>(null);
  const [caret, setCaret] = useState(draft.text.length);
  const [active, setActive] = useState(0);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | undefined>(defaultError);
  const [pickerClosed, setPickerClosed] = useState(false);

  // Switching between Send message and Log note keeps the box focused; the caret goes to the end
  // (a restored draft continues where it stopped).
  useLayoutEffect(() => {
    const el = box.current;
    if (!autoFocus || !el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.mode, autoFocus]);

  const others = followers.filter((f) => f.partner_id !== me.partner_id);
  const q = mentionQuery(draft.text, caret);
  const matches = q && !pickerClosed
    ? colleagues.filter((p) => p.partner_id !== me.partner_id && (p.name.toLowerCase().includes(q.query.toLowerCase()) || p.login.toLowerCase().startsWith(q.query.toLowerCase()))).slice(0, 8)
    : [];

  function setText(text: string, at?: number) {
    onDraft({ ...draft, text });
    setError(undefined);
    setPickerClosed(false);
    if (at !== undefined) {
      setCaret(at);
      requestAnimationFrame(() => {
        box.current?.setSelectionRange(at, at);
        box.current?.focus();
      });
    }
  }

  function pick(p: Person) {
    if (!q) return;
    const insert = `@${p.name} `;
    const text = draft.text.slice(0, q.start) + insert + draft.text.slice(caret);
    onDraft({ ...draft, text, picked: draft.picked.some((x) => x.partner_id === p.partner_id) ? draft.picked : [...draft.picked, p] });
    const at = q.start + insert.length;
    setCaret(at);
    setActive(0);
    requestAnimationFrame(() => {
      box.current?.setSelectionRange(at, at);
      box.current?.focus();
    });
  }

  function insertEmoji(e: string) {
    const el = box.current;
    const at = el ? el.selectionStart : draft.text.length;
    setText(draft.text.slice(0, at) + e + draft.text.slice(at), at + e.length);
  }

  async function send() {
    if (!draft.text.trim() || sending) return;
    setSending(true);
    const err = await onSend(draft.text, note, mentionedIn(draft.text, draft.picked));
    setSending(false);
    if (err) setError(err);
    else onDraft({ mode: draft.mode, text: "", picked: [] });
  }

  const label = note ? "Log" : "Send";
  const toLine =
    others.length === 0 ? "no followers" : others.length === 1 ? "1 follower" : `${others.length} followers`;

  return (
    <div className="my-2 rounded-md border bg-card p-2">
      {!note && (
        <p className="mb-2 text-sm">
          <b>To:</b>{" "}
          <span className="rounded-full border px-2 py-0.5" title={others.map((f) => f.name).join(", ") || "Nobody follows this to-do"}>
            {toLine}
          </span>{" "}
          <span className="text-muted-foreground">{others.length ? "and the people you @mention" : "· only the people you @mention"}</span>
        </p>
      )}
      <div className="flex gap-2">
        {!phone && <Avatar name={me.name} />}
        <div className="relative min-w-0 flex-1">
          <div className="flex items-start rounded-md border focus-within:ring-2 focus-within:ring-ring">
            <textarea
              ref={box}
              // Focused as it mounts, in the same frame as the click: no first keystroke lost.
              autoFocus={autoFocus}
              rows={phone ? 3 : 2}
              aria-label={note ? "Log an internal note" : "Send a message to followers"}
              placeholder={note ? "Log an internal note…" : "Send a message to followers…"}
              className="min-h-14 w-full resize-y bg-transparent px-2 py-1.5 text-sm outline-none"
              value={draft.text}
              onChange={(e) => setText(e.target.value, e.target.selectionStart)}
              onSelect={(e) => setCaret((e.target as HTMLTextAreaElement).selectionStart)}
              onKeyDown={(e) => {
                if (matches.length) {
                  if (e.key === "ArrowDown") return (e.preventDefault(), setActive((a) => (a + 1) % matches.length));
                  if (e.key === "ArrowUp") return (e.preventDefault(), setActive((a) => (a - 1 + matches.length) % matches.length));
                  if (e.key === "Enter" || e.key === "Tab") return (e.preventDefault(), pick(matches[Math.min(active, matches.length - 1)]!));
                  if (e.key === "Escape") return (e.preventDefault(), e.stopPropagation(), setPickerClosed(true));
                }
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  void send();
                } else if (e.key === "Escape") {
                  // Esc closes an empty composer; one with text stays (the panel asks on leaving).
                  e.stopPropagation();
                  e.preventDefault();
                  if (!draft.text.trim()) onDraft({ mode: null, text: "", picked: [] });
                }
              }}
            />
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="ghost" size="icon" className={cn("shrink-0", phone ? "size-11" : "size-8")} aria-label="Add an emoji" title="Add an emoji">
                  <Smile className="size-4" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="grid w-64 grid-cols-8 gap-1 p-2">
                {[...QUICK_REACTIONS, ...MORE_EMOJI].map((e) => (
                  <button key={e} type="button" className="rounded p-1 text-lg hover:bg-accent" onClick={() => insertEmoji(e)}>
                    {e}
                  </button>
                ))}
              </PopoverContent>
            </Popover>
          </div>
          {matches.length > 0 && (
            <ul role="listbox" aria-label="Colleagues" className="absolute z-50 mt-1 w-72 max-w-full overflow-hidden rounded-md border bg-popover shadow-md">
              {matches.map((p, i) => (
                <li
                  key={p.id}
                  role="option"
                  aria-selected={i === active}
                  className={cn("flex cursor-pointer items-center gap-2 px-2 py-1.5 text-sm", i === active && "bg-accent", phone && "py-3")}
                  onMouseDown={(e) => (e.preventDefault(), pick(p))}
                >
                  <Avatar name={p.name} small />
                  <span className="font-medium">{p.name}</span>
                  <span className="truncate text-muted-foreground">{p.login}</span>
                </li>
              ))}
            </ul>
          )}
          {q && q.query && !pickerClosed && matches.length === 0 && (
            <p role="status" className="absolute z-50 mt-1 w-72 max-w-full rounded-md border bg-popover px-2 py-1.5 text-sm text-muted-foreground shadow-md">
              {noColleague(q.query)}
            </p>
          )}
          {error && (
            <p role="alert" className="mt-1 rounded-md border-2 border-destructive px-2 py-1 text-sm">
              Not sent: {error}
            </p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Button size="sm" className={cn(phone && "h-11 px-5")} disabled={!draft.text.trim() || sending} onClick={() => void send()}>
              {sending ? `${label}…` : label}
            </Button>
            {!phone && <span className="text-xs text-muted-foreground">or press Ctrl+Enter · Enter = new line · Esc closes</span>}
          </div>
          {note && <p className="mt-1 text-xs text-muted-foreground">A note reaches only the people you @mention and followers who chose Notes.</p>}
        </div>
      </div>
    </div>
  );
}
