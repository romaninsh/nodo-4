import { useState } from "react";
import { Check, Pencil, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { dueShort, SECTION_NAME, stateOf, STATE_TEXT, type Act, type ActState } from "@/lib/activities";
import { initials } from "@/lib/format";
import { Skeleton } from "./bits";
import { MarkDoneForm } from "./MarkDoneForm";
import type { ActHandlers } from "./ActivityList";

// The card's activity popover (mockups/activity-popover.html): one section per state with a
// count, items by due date with ✓ (inline Mark Done), ✎ (dialog), ✕ (immediate, Undo toast) and
// the assignee; "Schedule an activity" at the bottom. On a phone the same, in a bottom sheet,
// with labelled buttons.
export function ActivityPopoverBody({ acts, today, loading, error, handlers, phone, title, demo }: { acts: Act[]; today: string; loading?: boolean; error?: string; handlers: ActHandlers; phone?: boolean; title?: string; demo?: { doneOpen?: string } }) {
  const [doneFor, setDoneFor] = useState<string | undefined>(demo?.doneOpen);
  const [refused, setRefused] = useState<string | undefined>(error);
  const groups = (["overdue", "today", "planned"] as ActState[]).map((s) => ({ s, items: acts.filter((a) => stateOf(a.deadline, today) === s) })).filter((g) => g.items.length);
  const iconBtn = "flex size-7 items-center justify-center rounded hover:bg-accent";
  return (
    <div className={cn("text-sm", phone ? "w-full" : "w-80")}>
      {title && <p className="px-3 pt-2 pb-1 font-semibold">{title}</p>}
      {refused && (
        <p role="alert" className="mx-3 my-2 rounded border border-destructive px-2 py-1 text-destructive">
          {refused}
        </p>
      )}
      {loading && acts.length === 0 ? (
        <div className="px-3">
          <Skeleton />
        </div>
      ) : acts.length === 0 ? (
        <p className="px-3 py-3 text-muted-foreground">Schedule activities to help you get things done.</p>
      ) : (
        groups.map((g) => (
          <section key={g.s} aria-label={SECTION_NAME[g.s]}>
            <h4 className={cn("flex items-center justify-between bg-muted px-3 py-1 font-semibold", STATE_TEXT[g.s])}>
              {SECTION_NAME[g.s]}
              <span className="rounded-full border px-1.5 text-xs text-foreground">{g.items.length}</span>
            </h4>
            {g.items.map((a) => (
              <div key={a.id} className="border-b px-3 py-2 last:border-b-0">
                {doneFor === a.id ? (
                  <>
                    <p className="mb-1 font-semibold">{a.summary || a.typeLabel}</p>
                    <MarkDoneForm
                      title=" "
                      phone={phone}
                      onDone={(f) => handlers.onDone(a, f)}
                      onDoneNext={(f) => handlers.onDoneNext(a, f)}
                      onClose={() => setDoneFor(undefined)}
                    />
                  </>
                ) : (
                  <>
                    <div className="flex items-start gap-1">
                      <p className="min-w-0 flex-1 font-semibold">{a.summary || a.typeLabel}</p>
                      {!phone && (
                        <>
                          <button type="button" className={iconBtn} aria-label="Mark Done" title="Mark Done" onClick={() => (setRefused(undefined), setDoneFor(a.id))}>
                            <Check className="size-4" />
                          </button>
                          <button type="button" className={iconBtn} aria-label="Edit" title="Edit" onClick={() => handlers.onEdit(a)}>
                            <Pencil className="size-3.5" />
                          </button>
                          <button type="button" className={iconBtn} aria-label="Cancel" title="Cancel" onClick={() => handlers.onCancel(a)}>
                            <X className="size-4" />
                          </button>
                        </>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      <span className="mr-1 inline-flex size-4 items-center justify-center rounded-full bg-primary/15 text-[8px] font-semibold text-primary">{initials(a.userName)}</span>
                      {a.userName} · {a.typeLabel}
                      {g.s !== "today" && ` · ${dueShort(a.deadline, today)}`}
                    </p>
                    {phone && (
                      <div className="mt-2 flex gap-2">
                        <Button size="sm" variant="outline" className="h-11" onClick={() => (setRefused(undefined), setDoneFor(a.id))}>
                          <Check className="size-4" /> Done
                        </Button>
                        <Button size="sm" variant="outline" className="h-11" onClick={() => handlers.onEdit(a)}>
                          <Pencil className="size-4" /> Edit
                        </Button>
                        <Button size="sm" variant="outline" className="h-11" onClick={() => handlers.onCancel(a)}>
                          <X className="size-4" /> Cancel
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </div>
            ))}
          </section>
        ))
      )}
      <div className="border-t px-3 py-2">
        <Button size="sm" variant={acts.length ? "outline" : "default"} className={cn(phone && "h-11 w-full")} onClick={handlers.onSchedule}>
          <Plus className="size-4" /> Schedule an activity
        </Button>
      </div>
    </div>
  );
}
