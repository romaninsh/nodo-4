import { useRef, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { initials } from "@/lib/format";
import { AssigneeField, type PersonOption } from "@/components/form/ChipFields";

// What the list's Assignees cell needs to save (TodoList wires it to the API).
export type AssigneeSave = (ids: string[]) => Promise<string | undefined>;

// The list's Assignees cell (chunk 05, notes/list-assignees-edit.md): initials avatars, with
// the name beside a single one (Odoo's many2many_avatar_user; photos wait on files). A click
// opens the form's picker (colleagues only) in a popover; it saves only on ✓ Save or Enter
// (when the search box isn't picking someone), never on leaving it; Esc discards.
// Removing myself asks first, as on the form (Q-F2).
export function AssigneeCell({
  ids,
  names,
  people,
  meId,
  onSave,
  defaultOpen,
}: {
  ids: string[];
  names: Map<string, string | null>;
  people: PersonOption[];
  meId: string;
  onSave: AssigneeSave;
  defaultOpen?: boolean; // gallery
}) {
  const [open, setOpen] = useState(!!defaultOpen);
  const [draft, setDraft] = useState<string[]>(ids);
  const [confirmingSelf, setConfirmingSelf] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const name = (id: string) => names.get(id) ?? people.find((p) => p.id === id)?.name ?? `User ${id}`;
  // Assignees already on it show even when they couldn't be picked now (not colleagues).
  const options: PersonOption[] = [...people, ...ids.filter((id) => !people.some((p) => p.id === id)).map((id) => ({ id, name: name(id), login: "" }))];

  function reset(on: boolean) {
    if (on) {
      setDraft(ids);
      setError(undefined);
      setConfirmingSelf(false);
    }
    setOpen(on);
  }
  async function save() {
    if (busy || confirmingSelf) return;
    if (draft.length === ids.length && draft.every((x) => ids.includes(x))) return setOpen(false);
    setBusy(true);
    const err = await onSave(draft);
    setBusy(false);
    if (err) setError(err);
    else setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={reset}>
      <PopoverTrigger asChild>
        <button type="button" className="flex min-h-8 w-full items-center rounded px-1 text-left hover:bg-accent" aria-label={`Assignees: ${ids.map(name).join(", ") || "none"}. Edit`}>
          <AssigneeAvatars ids={ids} name={name} />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[28rem] p-2"
        // Opens in the Add box, never on a chip's Remove (sharing UX review: Enter removed one).
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          box.current?.querySelector<HTMLInputElement>("[role=combobox]")?.focus();
        }}
        onKeyDown={(e) => {
          // Enter saves unless the search box just used it to pick someone.
          if ((e.target as HTMLElement).tagName === "BUTTON") return;
          if (e.key === "Enter" && !e.defaultPrevented) {
            e.preventDefault();
            void save();
          }
        }}
      >
        <div ref={box}>
        <AssigneeField
          ids={draft}
          people={options}
          meId={meId}
          confirmingSelf={confirmingSelf}
          invalid={!!error}
          onChange={(next) => {
            setDraft(next);
            setError(undefined);
            // A removed chip takes the focus with it: onto Save, so Enter saves.
            setTimeout(() => {
              if (!box.current?.contains(document.activeElement)) box.current?.querySelector<HTMLButtonElement>("[data-save]")?.focus();
            }, 0);
          }}
          onRemoveSelf={() => setConfirmingSelf(true)}
          onConfirmSelf={() => (setConfirmingSelf(false), setDraft((d) => d.filter((x) => x !== meId)))}
          onKeepSelf={() => setConfirmingSelf(false)}
          phone={false}
        />
        {error && (
          <p role="alert" className="px-4 text-sm text-destructive">
            Not saved: {error}
          </p>
        )}
        <div className="mt-2 flex justify-end gap-2 px-4">
          <Button size="sm" variant="outline" onClick={() => setOpen(false)} title="Discard (Esc)">
            Discard
          </Button>
          <Button data-save size="sm" disabled={busy || confirmingSelf} onClick={() => void save()} title="Save (Enter)">
            <Check className="size-4" /> {busy ? "Saving…" : "Save"}
          </Button>
        </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

// Avatars only for several (tooltip: the name), avatar and name for one.
export function AssigneeAvatars({ ids, name }: { ids: string[]; name: (id: string) => string }): ReactNode {
  if (ids.length === 1) {
    const n = name(ids[0]!);
    return (
      <span className="flex min-w-0 items-center gap-1.5">
        <Dot name={n} />
        <span className="truncate">{n}</span>
      </span>
    );
  }
  return (
    <span className="flex">
      {ids.map((id) => (
        <Dot key={id} name={name(id)} className="-ml-1 first:ml-0" />
      ))}
    </span>
  );
}

function Dot({ name, className }: { name: string; className?: string }) {
  return (
    <span title={name} className={cn("flex size-6 shrink-0 items-center justify-center rounded-full border-2 border-card bg-primary/15 text-[10px] font-semibold text-primary", className)}>
      {initials(name)}
    </span>
  );
}

// The multi-edit's Add / Remove lines: what changes on the edited row, applied to every ticked row.
export function assigneeDelta(before: string[], after: string[]) {
  return { add: after.filter((x) => !before.includes(x)), remove: before.filter((x) => !after.includes(x)) };
}
