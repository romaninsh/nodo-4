import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { CircleHelp, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PriorityStars } from "@/components/PriorityStars";
import { cleanName, parse, resolveUser, type Person } from "@/lib/keywords";
import { plainError } from "@/lib/errors";
import { cn } from "@/lib/utils";

const HELP =
  '#tags: Add tags to categorize the task\n@user: Assign the task to a specific user\n!: Mark the task as medium priority\n!!: high priority\n!!!: urgent\nFor example: "Order the oak samples #Design @Marc !"';

export type QuickAddTaskResult = { ok: true; id: string; events: string[] } | { ok: false; message: string };

// A project column's quick add (quick-add-task.md): Task Title with To-do's keywords and an
// Assignees box (empty by default, as Odoo's), Add (Enter, stays open for the next), Edit (adds,
// then opens it in the panel), Esc closes. `submit` runs quick_add_task (the gallery passes a
// stub).
export function TaskQuickAdd({
  column,
  people,
  tagNames,
  submit,
  onClose,
  onError,
  focusToken,
  onAdded,
  onEdit,
  onArrowDown,
  picker,
  label = "Task Title",
  assignees: withAssignees = true,
}: {
  // P04, My Tasks: the "To-do / project" picker beside the title; the field's label; no
  // Assignees box (I am the assignee; @words still add others).
  picker?: ReactNode;
  label?: string;
  assignees?: boolean;
  column: string;
  people: Person[];
  tagNames: string[];
  submit: (name: string, userIds: number[]) => Promise<QuickAddTaskResult>;
  onClose: () => void;
  onError: (msg: string) => void;
  focusToken?: number;
  onAdded?: (id: string, events: string[]) => void;
  onEdit?: (id: string) => void;
  onArrowDown?: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), [focusToken]);
  const [title, setTitle] = useState("");
  const [assignees, setAssignees] = useState<string[]>([]);
  const [picking, setPicking] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [pending, setPending] = useState<{ key: number; name: string }[]>([]);
  const nextKey = useRef(1);

  const p = parse(title);
  const users = p.userWords.map((w) => ({ w, u: resolveUser(w, people) })).filter((x) => x.u);
  const name = cleanName(p, users.map((x) => x.w));
  const tags = [...new Map(p.tagWords.map((w) => [w.toLowerCase(), tagNames.find((t) => t.toLowerCase() === w.toLowerCase()) ?? `${w} (new)`])).values()];
  const nameOf = (id: string) => people.find((x) => x.id === id)?.name ?? id;

  async function add(edit = false) {
    if (!title.trim()) {
      setInvalid(true);
      return;
    }
    const sent = { title, ids: assignees.map(Number) };
    const key = nextKey.current++;
    setPending((x) => [{ key, name: name || title }, ...x]);
    setTitle("");
    input.current?.focus();
    const out = await submit(sent.title, sent.ids);
    setPending((x) => x.filter((y) => y.key !== key));
    if (!out.ok) {
      setTitle((cur) => (cur ? cur : sent.title));
      onError(plainError(out.message, "Could not add the task"));
      return;
    }
    onAdded?.(out.id, out.events);
    if (edit) {
      onClose();
      onEdit?.(out.id);
    }
  }
  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") void add();
    if (e.key === "Escape") onClose();
    if (e.key === "ArrowDown" && onArrowDown) {
      e.preventDefault();
      onArrowDown();
    }
  }

  return (
    <Card className={cn("z-30 p-2 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:rounded-b-none max-md:shadow-lg")} aria-label={`Add a task in ${column}`}>
      <label className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
        {label}
        <span title={HELP}>
          <CircleHelp className="size-3.5" />
        </span>
      </label>
      <div className="mt-1 flex flex-wrap items-center gap-1">
        <Input
          ref={input}
          autoFocus
          aria-label={label}
          className={invalid ? "h-11 min-w-48 flex-1 border-destructive" : "h-11 min-w-48 flex-1"}
          placeholder="Task title… (#tag @person !)"
          value={title}
          aria-busy={pending.length > 0}
          onChange={(e) => {
            setTitle(e.target.value);
            setInvalid(false);
          }}
          onKeyDown={onKey}
        />
        {picker}
      </div>
      {p.keywords && (
        <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground" aria-live="polite">
          <span>“{name}”</span>
          {tags.length > 0 && <span>Tags: {tags.join(", ")}</span>}
          {users.length > 0 && <span>Assign: {users.map((x) => x.u!.name).join(", ")}</span>}
          <PriorityStars value={p.priority} starClassName="size-3" />
        </p>
      )}
      {withAssignees && <div className="mt-2 flex flex-wrap items-center gap-1 text-xs">
        <span className="font-medium text-muted-foreground">Assignees:</span>
        {assignees.map((id) => (
          <span key={id} className="flex items-center gap-0.5 rounded-full bg-muted px-2 py-0.5">
            {nameOf(id)}
            <button type="button" aria-label={`Remove ${nameOf(id)}`} onClick={() => setAssignees((a) => a.filter((x) => x !== id))}>
              <X className="size-3" />
            </button>
          </span>
        ))}
        {picking ? (
          <select
            autoFocus
            aria-label="Add an assignee"
            className="h-8 rounded border bg-background px-1"
            value=""
            onBlur={() => setPicking(false)}
            onChange={(e) => {
              const v = e.target.value;
              if (v && !assignees.includes(v)) setAssignees((a) => [...a, v]);
              setPicking(false);
            }}
          >
            <option value="">Pick a colleague…</option>
            {people
              .filter((x) => !assignees.includes(x.id))
              .map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
          </select>
        ) : (
          <button type="button" className="rounded-full border px-2 py-0.5" onClick={() => setPicking(true)}>
            + add
          </button>
        )}
      </div>}
      <div className="mt-2 flex items-center gap-2">
        <Button size="sm" className="max-md:h-11 max-md:px-5" onClick={() => void add()}>
          Add
        </Button>
        {onEdit && (
          <Button size="sm" variant="outline" className="max-md:h-11 max-md:px-5" onClick={() => void add(true)} title="Add it and open it">
            Edit
          </Button>
        )}
        <Button size="sm" variant="ghost" className="ml-auto max-md:h-11 max-md:px-5" onClick={onClose} title="Esc">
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
