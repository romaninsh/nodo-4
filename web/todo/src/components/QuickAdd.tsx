import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { plainError } from "@/lib/errors";
import { CircleHelp, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cleanName, parse, resolveUser, type Person } from "@/lib/keywords";
import { cn } from "@/lib/utils";
import { useDb } from "../db";

const HELP =
  '#tags: Add tags to categorize the to-do\n@user: Assign the to-do to a specific user\n!: Mark the to-do as medium priority\n!!: high priority\n!!!: urgent\nEnsure you follow the correct format and order. For example: "Send invitations #event @Mitchell !"';

// Odoo's quick create card: "To-do Title" + Deadline, Add keeps it open for the next one.
// Ours: a preview line of what the keywords will do, before Add.
export function QuickAdd({
  stageId,
  people,
  tagNames,
  onClose,
  onError,
  className,
  focusToken,
  onAdded,
  onArrowDown,
  onEdit,
}: {
  className?: string;
  stageId: string;
  people: Person[];
  tagNames: string[];
  onClose: () => void;
  onError: (msg: string) => void;
  focusToken?: number; // changes when N / New asks for the field again
  onAdded?: (id: string) => void;
  onArrowDown?: () => void; // ↓ from the title goes to the card just added
  onEdit?: (id: string) => void; // "Edit": added the same way, then its form opens
}) {
  const db = useDb();
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), [focusToken]);
  const [title, setTitle] = useState("");
  const [deadline, setDeadline] = useState("");
  const [invalid, setInvalid] = useState(false);
  // To-dos being saved: shown at once as dim cards under the field, while the next title can
  // already be typed (nothing waits for the server).
  const [pending, setPending] = useState<{ key: number; name: string }[]>([]);
  const nextKey = useRef(1);

  const p = parse(title);
  const users = p.userWords.map((w) => ({ w, u: resolveUser(w, people) })).filter((x) => x.u);
  const name = cleanName(p, users.map((x) => x.w));
  const tags = [...new Map(p.tagWords.map((w) => [w.toLowerCase(), tagNames.find((t) => t.toLowerCase() === w.toLowerCase()) ?? `${w} (new)`])).values()];

  async function add(edit = false) {
    if (!title.trim()) {
      setInvalid(true);
      return;
    }
    // Clear and keep the cursor in the title at once (Odoo does the same; the phone keyboard
    // stays open); anything typed from now on belongs to the next to-do.
    const sent = { title, deadline };
    const key = nextKey.current++;
    setPending((p) => [{ key, name: name || title }, ...p]);
    setTitle("");
    setDeadline("");
    input.current?.focus();
    const run = db.run.quick_add.start({
      name: sent.title,
      stage_id: Number(stageId),
      date_deadline: sent.deadline ? new Date(`${sent.deadline}T00:00:00`).toISOString() : undefined,
    });
    const out = await run.done;
    if (out.ok) {
      const id = (out.value as { id?: number | string } | undefined)?.id;
      if (id !== undefined) onAdded?.(String(id));
      if (id !== undefined && edit) {
        onClose();
        onEdit?.(String(id));
      }
    }
    setPending((p) => p.filter((x) => x.key !== key));
    if (!out.ok) {
      // Give the title back if nothing new was typed meanwhile.
      setTitle((cur) => (cur ? cur : sent.title));
      onError(plainError(run.error?.message, "Could not add the to-do"));
    }
  }
  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") void add();
    if (e.key === "Escape") onClose();
    if (e.key === "ArrowDown" && e.currentTarget === input.current && onArrowDown) {
      e.preventDefault();
      onArrowDown();
    }
  }

  return (
    // On a phone it is pinned to the bottom of the screen, above the keyboard (ours).
    <Card className={cn("z-30 p-2 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:rounded-b-none max-md:shadow-lg", className)}>
      <label className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
        To-do Title
        <span title={HELP}>
          <CircleHelp className="size-3.5" />
        </span>
      </label>
      <Input
        ref={input}
        autoFocus
        className={invalid ? "mt-1 h-11 border-destructive" : "mt-1 h-11"}
        placeholder="e.g. Send Invitations"
        value={title}
        aria-busy={pending.length > 0}
        onChange={(e) => {
          setTitle(e.target.value);
          setInvalid(false);
        }}
        onKeyDown={onKey}
      />
      {p.keywords && (
        <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground" aria-live="polite">
          <span>“{name}”</span>
          {tags.length > 0 && <span>Tags: {tags.join(", ")}</span>}
          {users.length > 0 && <span>Assign: {users.map((x) => x.u!.name).join(", ")}</span>}
          {p.priority > 0 && (
            <span className="flex">
              {Array.from({ length: p.priority }, (_, i) => (
                <Star key={i} className="size-3 fill-amber-400 text-amber-400" />
              ))}
            </span>
          )}
        </p>
      )}
      <label className="mt-2 block text-xs font-medium text-muted-foreground">
        Deadline
        <Input type="date" className="mt-1 h-9" value={deadline} onChange={(e) => setDeadline(e.target.value)} onKeyDown={onKey} />
      </label>
      <div className="mt-2 flex gap-2">
        <Button size="sm" className="max-md:h-11 max-md:px-5" onClick={() => void add()}>
          Add
        </Button>
        {onEdit && (
          <Button size="sm" variant="outline" className="max-md:h-11 max-md:px-5" onClick={() => void add(true)} title="Add it and open its form">
            Edit
          </Button>
        )}
        <Button size="sm" variant="ghost" className="max-md:h-11 max-md:px-5" onClick={onClose}>
          Close
        </Button>
      </div>
      {pending.map((x) => (
        <div key={x.key} aria-live="polite" className="mt-2 rounded-md border border-dashed bg-card px-3 py-2 text-sm font-semibold text-muted-foreground">
          {x.name} <span className="font-normal">· adding…</span>
        </div>
      ))}
    </Card>
  );
}
