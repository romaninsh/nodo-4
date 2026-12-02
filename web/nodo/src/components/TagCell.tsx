import { useRef, useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { tagClass } from "@/lib/palette";
import { TagField } from "@/components/form/ChipFields";
import type { NewTag, TagOption } from "@/lib/tags";

// What the list's Tags cell needs to save (TodoList wires it to the API).
export type TagSave = (ids: string[], newTags: NewTag[]) => Promise<string | undefined>;

// The list's Tags cell (chunk 06, notes/list-tags.md): the row's chips (hidden tags too, grey,
// as Odoo's list). A click opens the form's Tags field in a popover: the same picker, Create,
// colour popover on the chips and "Manage my tags…". It saves only on ✓ Save or Enter (when
// the box isn't picking a tag), never on leaving it; Esc discards. As the Assignees cell.
export function TagCell({ ids, tags, onSave, defaultOpen }: { ids: string[]; tags: TagOption[]; onSave: TagSave; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(!!defaultOpen);
  const [draft, setDraft] = useState<string[]>(ids);
  const [fresh, setFresh] = useState<NewTag[]>([]);
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const byId = new Map(tags.map((t) => [t.id, t]));
  const chips = ids.map((id) => byId.get(id) ?? { id, label: "…", color: 0 }).sort((a, b) => a.label.localeCompare(b.label));

  function reset(on: boolean) {
    if (on) {
      setDraft(ids);
      setFresh([]);
      setError(undefined);
    }
    setOpen(on);
  }
  async function save() {
    if (busy) return;
    if (!fresh.length && draft.length === ids.length && draft.every((x) => ids.includes(x))) return setOpen(false);
    setBusy(true);
    const err = await onSave(draft, fresh);
    setBusy(false);
    if (err) setError(err);
    else setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={reset}>
      <PopoverTrigger asChild>
        <button type="button" className="flex min-h-8 w-full flex-wrap items-center gap-1 rounded px-1 text-left hover:bg-accent" aria-label={`Tags: ${chips.map((t) => t.label).join(", ") || "none"}. Edit`}>
          {chips.map((t) => (
            <span key={t.id} className={cn("rounded-full px-2 py-0.5 text-xs", tagClass(t.color))}>
              {t.label}
            </span>
          ))}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[28rem] p-2"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          box.current?.querySelector<HTMLInputElement>("[role=combobox]")?.focus();
        }}
        onKeyDown={(e) => {
          if ((e.target as HTMLElement).tagName === "BUTTON") return;
          if (e.key === "Enter" && !e.defaultPrevented) {
            e.preventDefault();
            void save();
          }
        }}
      >
        <div ref={box}>
          <TagField
            ids={draft}
            newTags={fresh}
            tags={tags}
            invalid={!!error}
            onChange={(nextIds, nextNew) => {
              setDraft(nextIds);
              setFresh(nextNew);
              setError(undefined);
            }}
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
            <Button data-save size="sm" disabled={busy} onClick={() => void save()} title="Save (Enter)">
              <Check className="size-4" /> {busy ? "Saving…" : "Save"}
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

// The multi-edit's Add / Remove: what changes on the edited row, applied to every ticked row.
export function tagDelta(before: string[], after: string[]) {
  return { add: after.filter((x) => !before.includes(x)), remove: before.filter((x) => !after.includes(x)) };
}
