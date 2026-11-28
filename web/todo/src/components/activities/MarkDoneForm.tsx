import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useConfirm } from "@/components/Confirm";

export type DoneHandlers = {
  onDone: (feedback: string) => Promise<string | undefined>; // the server's refusal, if any
  onDoneNext: (feedback: string) => Promise<string | undefined>;
};

// Mark Done (mockups/activity-list.html §2): optional feedback; Done & Schedule Next, Done
// (Ctrl/Cmd+Enter), Discard, in Odoo's order. Esc with feedback typed asks first. A refusal ("already done")
// leaves only Close.
export function MarkDoneForm({ onDone, onDoneNext, onClose, phone, title, demo }: DoneHandlers & { onClose: () => void; phone?: boolean; title?: string; demo?: { feedback?: string; busy?: boolean; error?: string } }) {
  const [feedback, setFeedback] = useState(demo?.feedback ?? "");
  const [busy, setBusy] = useState(!!demo?.busy);
  const [error, setError] = useState<string | undefined>(demo?.error);
  async function go(next: boolean) {
    setBusy(true);
    const e = await (next ? onDoneNext : onDone)(feedback);
    setBusy(false);
    if (e) setError(e);
    else onClose();
  }
  const confirm = useConfirm();
  const discard = async () => {
    if (feedback.trim() && !(await confirm({ title: "Discard your feedback?", body: "The feedback you typed hasn't been saved.", confirm: "Discard", cancel: "Keep editing" }))) return;
    onClose();
  };
  return (
    <div className="space-y-2" onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), e.preventDefault(), discard())}>
      <h3 className="text-sm font-semibold">{title ?? "Mark Done"}</h3>
      {error ? (
        <>
          <p role="alert" className="rounded-md border border-destructive px-2 py-1.5 text-sm text-destructive">
            {error}
          </p>
          <Button size="sm" variant="outline" className={cn(phone && "h-11 w-full")} onClick={onClose}>
            Close
          </Button>
        </>
      ) : (
        <>
          <textarea
            autoFocus
            aria-label="Write Feedback"
            placeholder="Write Feedback"
            rows={phone ? 5 : 3}
            disabled={busy}
            className="w-full min-w-64 rounded-md border bg-background p-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                void go(false);
              }
            }}
          />
          <div className={cn("flex flex-wrap gap-2", phone && "flex-col")}>
            {/* Odoo's order and words (UX review): Done & Schedule Next, Done, Discard. */}
            <Button size="sm" variant="outline" className={cn(phone && "h-11")} disabled={busy} onClick={() => void go(true)}>
              Done &amp; Schedule Next
            </Button>
            <Button size="sm" className={cn(phone && "h-11")} disabled={busy} onClick={() => void go(false)}>
              {busy ? "Saving…" : "Done"}
            </Button>
            <Button size="sm" variant="outline" className={cn(phone && "h-11")} disabled={busy} onClick={discard}>
              Discard
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
