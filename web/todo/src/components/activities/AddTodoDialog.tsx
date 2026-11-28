import { useEffect, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { DATE_RANGE_MESSAGE, MAX_DAY, MIN_DAY, dateShort, todayYmd, validDay } from "@/lib/activities";

export type AddTodoValues = { summary: string; deadline: string; noteText: string };

// "Add a To-Do" from anywhere (mockups/add-todo-dialog.html): Summary (required, focused), Due
// Date (today), "Assigned to me" as text, a plain note that becomes the description. Enter in
// Summary or Ctrl/Cmd+Enter adds. Closing with text typed asks first (binding rule).
export function AddTodoDialog({
  open,
  meName,
  onAdd,
  onClose,
  phone,
  today = todayYmd(),
  demo,
}: {
  open: boolean;
  meName: string;
  onAdd: (v: AddTodoValues) => Promise<string | undefined>; // the refusal, if any
  onClose: () => void;
  phone?: boolean;
  today?: string;
  demo?: { values?: Partial<AddTodoValues>; error?: string; busy?: boolean; prompt?: boolean };
}) {
  const blank: AddTodoValues = { summary: "", deadline: today, noteText: "" };
  const [v, setV] = useState<AddTodoValues>({ ...blank, ...demo?.values });
  const [error, setError] = useState<string | undefined>(demo?.error);
  const [busy, setBusy] = useState(!!demo?.busy);
  const [asking, setAsking] = useState(!!demo?.prompt);
  useEffect(() => {
    if (open && !demo) {
      setV({ ...blank, deadline: today });
      setError(undefined);
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const typed = !!(v.summary.trim() || v.noteText.trim());
  const close = () => (typed && !busy ? setAsking(true) : onClose());
  async function add() {
    if (busy) return;
    if (!v.summary.trim()) {
      setError("Write what to do");
      return;
    }
    if (!validDay(v.deadline)) {
      setError(DATE_RANGE_MESSAGE);
      return;
    }
    setBusy(true);
    const e = await onAdd(v);
    setBusy(false);
    if (e) setError(e);
  }
  const keys = (e: React.KeyboardEvent) => {
    // Ctrl/Cmd+Enter, and the app's save key Alt+S (Ctrl+S / Cmd+S too), as in the schedule dialog.
    if ((e.key === "Enter" && (e.ctrlKey || e.metaKey)) || ((e.altKey || e.ctrlKey || e.metaKey) && (e.code === "KeyS" || e.key.toLowerCase() === "s"))) {
      e.preventDefault();
      void add();
    }
  };
  return (
    <>
      <DialogPrimitive.Root open={open} onOpenChange={(o) => !o && close()}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/40" />
          <DialogPrimitive.Content
            onKeyDown={keys}
            onEscapeKeyDown={(e) => (e.preventDefault(), close())}
            onPointerDownOutside={(e) => (e.preventDefault(), close())}
            className={cn("fixed z-50 flex flex-col bg-card shadow-lg outline-none", phone ? "inset-0 p-4" : "top-1/2 left-1/2 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-lg border p-5")}
          >
            <div className="mb-3 flex items-center gap-2">
              {phone && (
                <button type="button" aria-label="Close" className="flex size-11 items-center justify-center" onClick={close}>
                  <X className="size-5" />
                </button>
              )}
              <DialogPrimitive.Title className={cn("flex-1 text-lg font-semibold", phone && "text-center text-base")}>Add a To-Do</DialogPrimitive.Title>
              <DialogPrimitive.Description className="sr-only">A reminder for yourself: a to-do with a To-Do activity on it</DialogPrimitive.Description>
              {phone ? (
                <Button className="h-11" disabled={busy} onClick={() => void add()}>
                  {busy ? "Adding…" : "Add"}
                </Button>
              ) : (
                <button type="button" aria-label="Close" className="rounded p-1 text-muted-foreground hover:text-foreground" onClick={close}>
                  <X className="size-4" />
                </button>
              )}
            </div>
            <div className="flex-1 space-y-3">
              {error && (
                <p role="alert" className="rounded-md border border-destructive bg-destructive/5 px-3 py-2 text-sm text-destructive">
                  {error}
                </p>
              )}
              <label className={cn("grid items-center gap-x-4 text-sm", phone ? "grid-cols-1 gap-y-1" : "grid-cols-[7rem_1fr]")}>
                <span className="text-destructive">Summary</span>
                <input
                  autoFocus
                  required
                  disabled={busy}
                  placeholder="Reminder to..."
                  className={cn("border-b bg-transparent py-1 outline-none focus:border-primary", error && !v.summary.trim() && "border-destructive", phone && "h-11 text-base")}
                  value={v.summary}
                  onChange={(e) => setV({ ...v, summary: e.target.value })}
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), void add())}
                />
              </label>
              <label className={cn("grid items-center gap-x-4 text-sm", phone ? "grid-cols-1 gap-y-1" : "grid-cols-[7rem_1fr]")}>
                <span>Due Date</span>
                <span className="flex items-center gap-2 border-b">
                  <input
                    type="date"
                    required
                    min={MIN_DAY}
                    max={MAX_DAY}
                    aria-invalid={!validDay(v.deadline)}
                    disabled={busy}
                    className={cn("bg-transparent py-1 outline-none", phone && "h-11 text-base", !validDay(v.deadline) && "text-destructive")}
                    value={v.deadline}
                    onChange={(e) => setV({ ...v, deadline: e.target.value })}
                  />
                  {validDay(v.deadline) ? (
                    <span className="text-muted-foreground">
                      {dateShort(v.deadline)}
                      {v.deadline === today && " (today)"}
                    </span>
                  ) : (
                    <span role="alert" className="text-destructive">
                      {DATE_RANGE_MESSAGE}
                    </span>
                  )}
                </span>
              </label>
              <div className={cn("grid items-center gap-x-4 text-sm", phone ? "grid-cols-1" : "grid-cols-[7rem_1fr]")}>
                <span>{phone ? "Assigned to me" : "Assigned to"}</span>
                {!phone && <span>{meName} (me)</span>}
              </div>
              <textarea
                aria-label="Details"
                placeholder="Add details about your to-do..."
                rows={phone ? 8 : 4}
                disabled={busy}
                className="w-full rounded-md border bg-background p-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={v.noteText}
                onChange={(e) => setV({ ...v, noteText: e.target.value })}
              />
            </div>
            {!phone && (
              <div className="mt-4 flex items-center gap-2 border-t pt-3">
                <Button disabled={busy} onClick={() => void add()}>
                  {busy ? "Adding…" : "Add To-Do"}
                </Button>
                <Button variant="outline" disabled={busy} onClick={onClose}>
                  Discard
                </Button>
                <span className="ml-auto text-xs text-muted-foreground">Enter or Alt+S add</span>
              </div>
            )}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
      <Dialog open={open && asking} onOpenChange={(o) => !o && setAsking(false)}>
        <DialogContent>
          <DialogTitle className="text-lg font-semibold">Add this to-do?</DialogTitle>
          <DialogDescription className="mt-2 text-sm text-muted-foreground">You typed a to-do that isn't added yet.</DialogDescription>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={() => (setAsking(false), void add())}>
              Add To-Do
            </Button>
            <Button variant="outline" onClick={() => (setAsking(false), onClose())}>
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
