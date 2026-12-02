import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { CustomerPicker, useCustomerSearch } from "@/components/task/TaskFields";
import { cn } from "@/lib/utils";
import { plainError } from "@/lib/errors";
import { createArgs, customerNote, newProjectProblem, type NewProject } from "@/lib/projectForm";
import { useDb } from "../../db";

type Field = "name" | "date_start" | "date";
export type CreatedProject = { id: string; name: string };

// The New project dialog (P06, mockups/new-project.approved.png): Name, Customer (the task
// form's picker), Planned dates; Create project (Ctrl+Enter) / Cancel; errors under the field,
// a server refusal above the buttons. A full-screen sheet on a phone. `name` prefills the name
// (the convert dialog's "New project …", Q-P6-5).
export function NewProjectDialog({ open, name: initial = "", phone, onClose, onCreated }: { open: boolean; name?: string; phone: boolean; onClose: () => void; onCreated: (p: CreatedProject) => void }) {
  const db = useDb();
  const [v, setV] = useState<NewProject>({ name: initial, partner_id: null, date_start: "", date: "" });
  const [customer, setCustomer] = useState<string | null>(null);
  const [error, setError] = useState<{ field?: Field; text: string } | undefined>();
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<NewProject>) => {
    setV((x) => ({ ...x, ...patch }));
    setError(undefined);
  };

  async function create() {
    if (busy) return;
    const problem = newProjectProblem(v);
    if (problem) return setError(problem);
    setBusy(true);
    const run = db.run.create_project.start(createArgs(v));
    const out = await run.done;
    setBusy(false);
    if (!out.ok) return setError({ text: plainError(run.error?.message, "The project wasn't created") });
    const id = String((out.value as { id: number | string }).id);
    onCreated({ id, name: v.name.trim() });
  }

  const label = (text: string, field?: Field) => (
    <span className={cn("text-sm font-medium", error?.field === field && field && "text-destructive")}>{text}</span>
  );
  const fieldError = (field: Field) =>
    error?.field === field && (
      <span role="alert" className="text-sm text-destructive">
        {error.text}
      </span>
    );
  const note = customerNote(customer, "portal");

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent
        className={cn("max-w-lg p-0", phone && "inset-0 top-0 left-0 h-full max-h-none w-full max-w-none translate-x-0 translate-y-0 rounded-none")}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            void create();
          }
        }}
      >
        <div className="flex items-center gap-2 border-b px-4 py-3">
          {phone && (
            <button type="button" className="rounded p-1 hover:bg-accent" aria-label="Cancel" onClick={onClose}>
              <X className="size-5" />
            </button>
          )}
          <DialogTitle className="text-base font-semibold">New project</DialogTitle>
          {phone ? (
            <Button className="ml-auto h-11" disabled={busy} onClick={() => void create()}>
              {busy ? "Creating…" : "Create"}
            </Button>
          ) : (
            <button type="button" className="ml-auto rounded p-1 hover:bg-accent" aria-label="Close" onClick={onClose}>
              <X className="size-4" />
            </button>
          )}
        </div>
        <DialogDescription className="sr-only">A new project with four columns: New, In Progress, Done and Cancelled.</DialogDescription>
        <div className="flex flex-col gap-3 px-4 py-3">
          <label className="flex flex-col gap-1">
            {label("Name", "name")}
            <input
              autoFocus
              aria-label="Name"
              aria-invalid={error?.field === "name" || undefined}
              placeholder="e.g. Office party"
              value={v.name}
              disabled={busy}
              onChange={(e) => set({ name: e.target.value })}
              className={cn("rounded-md border bg-background px-3 py-2 text-lg", phone && "h-12", error?.field === "name" && "border-destructive")}
            />
            {fieldError("name")}
          </label>
          <div className="-mx-4 flex flex-col gap-1">
            <CustomerPicker
              value={v.partner_id}
              label={customer}
              phone={phone}
              disabled={busy}
              search={useCustomerSearch}
              onChange={(id, n) => {
                set({ partner_id: id });
                setCustomer(n);
              }}
            />
            {note && <p className="mx-4 rounded-md bg-accent/60 px-2 py-1 text-xs text-foreground/80">{note}</p>}
          </div>
          <div className="flex flex-col gap-1">
            {label("Planned dates", v.date_start ? "date" : "date_start")}
            <div className="flex items-center gap-2">
              <input
                type="date"
                aria-label="Start date"
                aria-invalid={error?.field === "date_start" || undefined}
                value={v.date_start}
                disabled={busy}
                onChange={(e) => set({ date_start: e.target.value })}
                className={cn("min-w-0 flex-1 rounded-md border bg-background px-2 py-1.5 text-sm", phone && "h-11", error?.field === "date_start" && "border-destructive")}
              />
              <span aria-hidden>→</span>
              <input
                type="date"
                aria-label="End date"
                aria-invalid={error?.field === "date" || undefined}
                value={v.date}
                min={v.date_start || undefined}
                disabled={busy}
                onChange={(e) => set({ date: e.target.value })}
                className={cn("min-w-0 flex-1 rounded-md border bg-background px-2 py-1.5 text-sm", phone && "h-11", error?.field === "date" && "border-destructive")}
              />
            </div>
            {(error?.field === "date_start" || error?.field === "date") && (
              <span role="alert" className="text-sm text-destructive">
                {error.text}
              </span>
            )}
          </div>
          {error && !error.field && (
            <p role="alert" className="text-sm text-destructive">
              {error.text}
            </p>
          )}
        </div>
        {!phone && (
          <div className="flex items-center gap-2 border-t px-4 py-3">
            <Button disabled={busy || !v.name.trim()} onClick={() => void create()}>
              {busy ? "Creating…" : "Create project"}
            </Button>
            <Button variant="outline" disabled={busy} onClick={onClose}>
              Cancel
            </Button>
            <span className="ml-auto text-xs text-muted-foreground">Ctrl+Enter</span>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
