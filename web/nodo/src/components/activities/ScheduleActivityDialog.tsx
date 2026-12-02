import { useEffect, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { CalendarDays, Tag, User, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { DATE_RANGE_MESSAGE, MAX_DAY, MIN_DAY, dateLong, defaultsFor, inDays, daysFrom, validDay, type ActType, type ActValues } from "@/lib/activities";
import { safeBody as safeHtml } from "@/lib/chatter";
import { Skeleton, TypeIcon } from "./bits";

export type ScheduleDialogProps = {
  open: boolean;
  title: string; // "Schedule Activity", "Edit Activity", "Schedule the next activity"
  types: ActType[] | null; // offered types; null while loading
  assignees: { id: string; name: string }[]; // the to-do's assignees only (Q-A1)
  meId: string;
  initial: ActValues;
  formattedNote?: string | null; // a note Odoo wrote with formatting: shown read-only (binding rule)
  today: string;
  error?: string;
  busy?: "save" | "done" | null;
  onSave: (v: ActValues) => void;
  onMarkDone: (v: ActValues) => void;
  onCancelActivity?: () => void; // editing only
  onClose: () => void;
  phone?: boolean;
  demoPrompt?: boolean; // gallery: the unsaved-changes prompt open
};

// Schedule / Edit Activity (mockups/schedule-activity-dialog.html): type chips, summary, due
// date, assigned to, a plain note; Save (Alt+S / Ctrl+S), Mark Done, Discard, and Cancel
// activity when editing. Closing with changes asks first (binding rule: explicit save).
export function ScheduleActivityDialog(p: ScheduleDialogProps) {
  const [v, setV] = useState<ActValues>(p.initial);
  const [asking, setAsking] = useState(!!p.demoPrompt);
  const summaryRef = useRef<HTMLInputElement>(null);
  const key = JSON.stringify(p.initial);
  useEffect(() => setV(p.initial), [key, p.open]); // eslint-disable-line react-hooks/exhaustive-deps
  // What the date box shows, even mid-typing; v.deadline only takes a valid date.
  const [draftDate, setDraftDate] = useState(p.initial.deadline);
  useEffect(() => setDraftDate(v.deadline), [v.deadline]);
  const dateOk = validDay(draftDate);
  const dirty = JSON.stringify(v) !== key;
  const types = p.types;
  const busy = !!p.busy;

  const pickType = (t: ActType) => {
    const d = defaultsFor(t, p.today);
    setV((x) => ({ ...x, typeId: t.id, summary: d.summary, deadline: t.delayCount ? d.deadline : x.deadline }));
  };
  const close = () => (dirty && !busy ? setAsking(true) : p.onClose());
  const save = () => !busy && dateOk && types && p.onSave(v);
  const days = v.deadline ? daysFrom(p.today, v.deadline) : 0;
  const me = p.assignees.find((a) => a.id === p.meId);
  const others = p.assignees.filter((a) => a.id !== p.meId);
  const picked = p.assignees.find((a) => a.id === v.userId);

  const body = (
    <div
      className="flex min-h-0 flex-1 flex-col"
      onKeyDown={(e) => {
        // Alt+S (on a Mac Alt+S types "ß": match the key's code), Ctrl+S, Cmd+S.
        if ((e.altKey || e.ctrlKey || e.metaKey) && (e.code === "KeyS" || e.key.toLowerCase() === "s")) {
          e.preventDefault();
          save();
        }
      }}
    >
      <div className="flex-1 space-y-3 overflow-y-auto">
        {p.error && (
          <p role="alert" className="rounded-md border border-destructive bg-destructive/5 px-3 py-2 text-sm text-destructive">
            {p.error}
          </p>
        )}
        {!types ? (
          <>
            <div className="flex gap-2">
              {[1, 2, 3].map((i) => (
                <span key={i} className="h-8 w-20 animate-pulse rounded-md bg-muted" />
              ))}
            </div>
            <Skeleton lines={3} />
          </>
        ) : (
          <>
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Activity type">
              {types.map((t) => (
                <Button
                  key={t.id}
                  type="button"
                  size="sm"
                  role="radio"
                  aria-checked={v.typeId === t.id}
                  variant={v.typeId === t.id ? "default" : "outline"}
                  className={cn(p.phone && "h-11")}
                  disabled={busy}
                  onClick={() => pickType(t)}
                >
                  <TypeIcon icon={t.icon} /> {t.label}
                </Button>
              ))}
            </div>
            <label className="flex items-center gap-2 border-b py-1">
              <Tag className="size-4 text-muted-foreground" aria-hidden />
              <span className="sr-only">Summary</span>
              <input
                ref={summaryRef}
                autoFocus={!p.demoPrompt}
                className={cn("min-w-0 flex-1 bg-transparent text-sm outline-none", p.phone && "h-11 text-base")}
                placeholder="Summary"
                value={v.summary}
                disabled={busy}
                onChange={(e) => setV({ ...v, summary: e.target.value })}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), save())}
              />
            </label>
            <label className="flex items-center gap-2 border-b py-1 text-sm">
              <CalendarDays className="size-4 text-muted-foreground" aria-hidden />
              <span className="sr-only">Due date</span>
              <input
                type="date"
                required
                min={MIN_DAY}
                max={MAX_DAY}
                aria-invalid={!dateOk}
                className={cn("bg-transparent outline-none", p.phone && "h-11 text-base", !dateOk && "text-destructive")}
                value={draftDate}
                disabled={busy}
                onChange={(e) => {
                  setDraftDate(e.target.value);
                  if (validDay(e.target.value)) setV({ ...v, deadline: e.target.value });
                }}
              />
              {!dateOk ? (
                <span role="alert" className="text-destructive">
                  {DATE_RANGE_MESSAGE}
                </span>
              ) : v.deadline && (
                <span className={cn("text-muted-foreground", days < 0 && "text-red-700")}>
                  {dateLong(v.deadline)} ({inDays(v.deadline, p.today)})
                </span>
              )}
            </label>
            <label className={cn("flex items-center gap-2 border-b py-1 text-sm", p.error?.includes(picked?.name ?? "\u0000") && "text-destructive")}>
              <User className="size-4 text-muted-foreground" aria-hidden />
              <span className="sr-only">Assigned to</span>
              <select
                className={cn("min-w-0 bg-transparent outline-none", p.phone && "h-11 text-base")}
                value={v.userId}
                disabled={busy}
                onChange={(e) => setV({ ...v, userId: e.target.value })}
                title="Only people on this to-do can be given an activity."
              >
                {me && <option value={me.id}>{me.name} (me)</option>}
                {others.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
                {!picked && v.userId && <option value={v.userId}>Someone not on this to-do</option>}
              </select>
              {v.userId !== p.meId && picked && <span className="text-xs text-muted-foreground">{picked.name} gets a notice in their Odoo inbox</span>}
            </label>
            {p.formattedNote ? (
              <div>
                <div className="prose-sm rounded-md border border-dashed bg-muted/50 p-2 text-sm" dangerouslySetInnerHTML={{ __html: safeHtml(p.formattedNote) }} />
                <p className="mt-1 text-xs text-muted-foreground">This note has formatting from Odoo and is kept as it is.</p>
              </div>
            ) : (
              <textarea
                aria-label="Note"
                placeholder="Log a note…"
                rows={p.phone ? 8 : 4}
                className="w-full rounded-md border bg-background p-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={v.noteText}
                disabled={busy}
                onChange={(e) => setV({ ...v, noteText: e.target.value })}
              />
            )}
          </>
        )}
      </div>
      <div className={cn("mt-4 flex flex-wrap items-center gap-2 border-t pt-3", p.phone && "grid grid-cols-2")}>
        {!p.phone && (
          <Button disabled={busy || !types || !dateOk} onClick={save}>
            {p.busy === "save" ? "Saving…" : "Save"}
          </Button>
        )}
        <Button variant="outline" className={cn(p.phone && "h-11")} disabled={busy || !types || !dateOk} onClick={() => p.onMarkDone(v)}>
          {p.busy === "done" ? "Saving…" : "Mark Done"}
        </Button>
        <Button variant="outline" className={cn(p.phone && "h-11")} disabled={busy} onClick={() => p.onClose()}>
          Discard
        </Button>
        {p.onCancelActivity && (
          <Button variant="outline" className={cn("text-destructive", !p.phone && "ml-auto", p.phone && "col-span-2 h-11")} disabled={busy} onClick={p.onCancelActivity}>
            <X className="size-4" /> Cancel activity
          </Button>
        )}
        {!p.phone && !p.onCancelActivity && <span className="ml-auto text-xs text-muted-foreground">Alt+S save</span>}
      </div>
    </div>
  );

  return (
    <>
      <DialogPrimitive.Root open={p.open} onOpenChange={(o) => !o && close()}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/40" />
          <DialogPrimitive.Content
            onEscapeKeyDown={(e) => {
              e.preventDefault();
              close();
            }}
            onPointerDownOutside={(e) => {
              e.preventDefault();
              close();
            }}
            className={cn(
              "fixed z-50 flex flex-col bg-card shadow-lg outline-none",
              p.phone ? "inset-0 p-4" : "top-1/2 left-1/2 max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-lg border p-5",
            )}
          >
            <div className="mb-3 flex items-center gap-2">
              {p.phone && (
                <button type="button" aria-label="Close" className="flex size-11 items-center justify-center" onClick={close}>
                  <X className="size-5" />
                </button>
              )}
              <DialogPrimitive.Title className={cn("flex-1 text-lg font-semibold", p.phone && "text-center text-base")}>{p.title}</DialogPrimitive.Title>
              <DialogPrimitive.Description className="sr-only">Type, summary, due date, assignee and note of the activity</DialogPrimitive.Description>
              {p.phone ? (
                <Button className="h-11" disabled={busy || !types || !dateOk} onClick={save}>
                  {p.busy === "save" ? "Saving…" : "Save"}
                </Button>
              ) : (
                <button type="button" aria-label="Close" className="rounded p-1 text-muted-foreground hover:text-foreground" onClick={close}>
                  <X className="size-4" />
                </button>
              )}
            </div>
            {body}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
      <Dialog open={p.open && asking} onOpenChange={(o) => !o && setAsking(false)}>
        <DialogContent>
          <DialogTitle className="text-lg font-semibold">Save your changes?</DialogTitle>
          <DialogDescription className="mt-2 text-sm text-muted-foreground">This activity has changes that aren't saved yet.</DialogDescription>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={() => (setAsking(false), save())}>
              Save
            </Button>
            <Button variant="outline" onClick={() => (setAsking(false), p.onClose())}>
              Discard
            </Button>
            <Button autoFocus onClick={() => setAsking(false)}>
              Keep editing
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
