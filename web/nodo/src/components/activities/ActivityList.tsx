import { useState } from "react";
import { Check, ChevronDown, ChevronRight, Info, Pencil, X } from "lucide-react";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { dueLabel, stateOf, STATE_TEXT, usDate, type Act } from "@/lib/activities";
import { safeBody } from "@/lib/chatter";
import { Sheet } from "@/components/chatter/bits";
import { ActAvatar, Skeleton } from "./bits";
import { MarkDoneForm } from "./MarkDoneForm";

export type ActHandlers = {
  onDone: (a: Act, feedback: string) => Promise<string | undefined>;
  onDoneNext: (a: Act, feedback: string) => Promise<string | undefined>;
  onEdit: (a: Act) => void;
  onCancel: (a: Act) => void;
  onSchedule: () => void;
};

const KEY = "nodo.chatter.activities.collapsed";

// Planned Activities in the chatter (mockups/activity-list.html): above the messages, by due
// date; each row: avatar with the type badge, due words, summary, "for <assignee>", ⓘ, note,
// then Done (popover), Edit (dialog), Cancel (immediate, Undo toast). No activities: nothing.
// readOnly: a follower who isn't an assignee reads them without Done, Edit or Cancel (chunk 05, Q-S1).
export function ActivityList({ acts, today, loading, handlers, phone, demo, readOnly }: { acts: Act[]; today: string; loading?: boolean; handlers: ActHandlers; phone?: boolean; readOnly?: boolean; demo?: { doneOpen?: string; collapsed?: boolean; doneForm?: { feedback?: string; busy?: boolean; error?: string } } }) {
  const [collapsed, setCollapsed] = useState(() => demo?.collapsed ?? localStorage.getItem(KEY) === "1");
  const [doneFor, setDoneFor] = useState<string | undefined>(demo?.doneOpen);
  if (!loading && acts.length === 0) return null;
  const toggle = () => {
    localStorage.setItem(KEY, collapsed ? "0" : "1");
    setCollapsed(!collapsed);
  };
  const btn = cn("inline-flex items-center gap-1 rounded text-xs hover:underline", phone ? "h-11 border px-3" : "px-0.5");
  const doneAct = acts.find((a) => a.id === doneFor);
  const form = doneAct && (
    <MarkDoneForm
      phone={phone}
      demo={demo?.doneForm}
      onDone={(f) => handlers.onDone(doneAct, f)}
      onDoneNext={(f) => handlers.onDoneNext(doneAct, f)}
      onClose={() => setDoneFor(undefined)}
    />
  );
  return (
    <section aria-label="Planned Activities" className="mt-2">
      <button type="button" className="my-1 flex w-full items-center gap-2 text-xs text-muted-foreground" aria-expanded={!collapsed} onClick={toggle}>
        <span className="h-px flex-1 bg-border" />
        {collapsed ? <ChevronRight className="size-3" /> : <ChevronDown className="size-3" />}
        Planned Activities{loading ? "" : ` (${acts.length})`}
        <span className="h-px flex-1 bg-border" />
      </button>
      {loading && acts.length === 0 && <Skeleton />}
      {!collapsed &&
        acts.map((a) => {
          const st = stateOf(a.deadline, today);
          const title = a.summary || a.typeLabel;
          const row = (
            <div key={a.id} className="flex gap-2 py-1.5" data-activity-id={a.id}>
              <ActAvatar name={a.userName} icon={a.icon} state={st} />
              <div className="min-w-0 flex-1 text-sm">
                <p>
                  <b className={STATE_TEXT[st]}>{dueLabel(a.deadline, today)}</b> <b>{title}</b>{" "}
                  {phone ? <span className="block text-xs text-muted-foreground">for {a.userName}</span> : <span>for {a.userName}</span>}
                  {!phone && (
                    <span
                      className="ml-1 inline-flex align-middle text-muted-foreground"
                      tabIndex={0}
                      title={`Activity type: ${a.typeLabel}\nCreated on: ${a.createdAt ? new Date(a.createdAt).toLocaleString("en-US", { dateStyle: "short", timeStyle: "short" }) : ""}\nCreated by: ${a.createdBy}\nAssigned to: ${a.userName}\nDue on: ${usDate(a.deadline)}`}
                      aria-label="Details"
                    >
                      <Info className="size-3.5" />
                    </span>
                  )}
                </p>
                {a.note && <div className="safe-html text-sm" dangerouslySetInnerHTML={{ __html: safeBody(a.note) }} />}
                <div className={cn("mt-0.5 flex gap-3", phone && "gap-2", readOnly && "hidden")}>
                  <button type="button" className={btn} onClick={() => setDoneFor(a.id)}>
                    <Check className="size-3.5" /> Done
                  </button>
                  <button type="button" className={btn} onClick={() => handlers.onEdit(a)}>
                    <Pencil className="size-3.5" /> Edit
                  </button>
                  <button type="button" className={btn} onClick={() => handlers.onCancel(a)}>
                    <X className="size-3.5" /> Cancel
                  </button>
                </div>
              </div>
            </div>
          );
          if (phone || doneFor !== a.id) return row;
          return (
            <Popover key={a.id} open onOpenChange={(o) => !o && setDoneFor(undefined)}>
              <PopoverAnchor asChild>{row}</PopoverAnchor>
              <PopoverContent align="start" className="w-80">
                {form}
              </PopoverContent>
            </Popover>
          );
        })}
      {phone && (
        <Sheet open={!!doneAct} onClose={() => setDoneFor(undefined)} title="Mark Done">
          <div className="p-4">{form}</div>
        </Sheet>
      )}
    </section>
  );
}
