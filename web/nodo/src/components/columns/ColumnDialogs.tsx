import { useEffect, useRef, useState, type ReactNode } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { deleteSentence, nameError } from "@/lib/columns";

// A centred dialog on a computer, a bottom sheet with big buttons on a phone (mockups 3-5, 8).
function Shell({
  open,
  phone,
  title,
  description,
  onClose,
  onKeyDown,
  children,
  footer,
}: {
  open: boolean;
  phone?: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  onKeyDown?: (e: React.KeyboardEvent) => void;
  children?: ReactNode;
  footer: ReactNode;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <DialogPrimitive.Content
          onKeyDown={onKeyDown}
          onEscapeKeyDown={(e) => (e.preventDefault(), onClose())}
          onPointerDownOutside={(e) => (e.preventDefault(), onClose())}
          className={cn(
            "fixed z-50 max-h-[90vh] overflow-y-auto bg-card shadow-lg outline-none",
            phone
              ? "inset-x-0 bottom-0 rounded-t-xl border-t p-4 pb-6"
              : "top-1/2 left-1/2 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-lg border p-5",
          )}
        >
          {phone && <div aria-hidden className="mx-auto mb-3 h-1 w-10 rounded-full bg-muted-foreground/30" />}
          <div className="flex items-start gap-2">
            <DialogPrimitive.Title className="flex-1 text-lg font-semibold">{title}</DialogPrimitive.Title>
            {!phone && (
              <button type="button" aria-label="Close" className="rounded p-1 text-muted-foreground hover:text-foreground" onClick={onClose}>
                <X className="size-4" />
              </button>
            )}
          </div>
          {description ? (
            <DialogPrimitive.Description className="mt-2 text-sm">{description}</DialogPrimitive.Description>
          ) : (
            <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>
          )}
          {children}
          <div className={cn("mt-5 flex gap-2", phone ? "[&>*]:h-11 [&>*]:flex-1" : "justify-end")}>{footer}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

// The settings of a project's column (P07, edit-column.md), on top of Name and Fold.
export type StageValues = { mail_template_id: number; rating_active: boolean; rating_template_id: number; auto_validation_state: boolean };
export type EditValues = { name: string; fold: boolean } & Partial<StageValues>;

// A project column's extra section (P07, mockups/project-columns.html §2): the shared note, the
// email picker and, only when a billable project uses the column, Customer rating. `emails`:
// the task emails (id 0 = none); `periodic`: a column already set to ask periodically (set
// elsewhere; kept as it is).
export type StageSection = {
  note?: string;
  emails: { id: number; name: string }[];
  values: StageValues;
  showRating: boolean;
  periodic?: string;
};

function Switch({ on, label, phone, onChange }: { on: boolean; label: string; phone?: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      className={cn("relative h-5 w-9 shrink-0 rounded-full transition-colors", on ? "bg-primary" : "bg-muted-foreground/30", phone && "h-6 w-11")}
      onClick={() => onChange(!on)}
    >
      <span className={cn("absolute top-0.5 left-0.5 size-4 rounded-full bg-white transition-transform", on && (phone ? "translate-x-5" : "translate-x-4"), phone && "size-5")} />
    </button>
  );
}

const fieldClass = (phone?: boolean, bad?: boolean) =>
  cn("w-full rounded-md border bg-background px-2 py-1.5 outline-none focus:border-primary", phone && "h-11 text-base", bad && "border-destructive bg-amber-50");

// "Edit column" (Q-C3, mockups section 3): Name and Fold by default, Save (Alt+S / Ctrl+S)
// and Discard. Closing with changes (×, Esc, a click outside) asks Save / Discard / Keep
// editing first, as every form in nodo-4 does. An empty name is refused under the field.
// P07: `stage` adds a project column's section (shared note, email, customer rating).
export function EditColumnDialog({
  open,
  name,
  fold,
  phone,
  stage,
  onSave,
  onClose,
  demo,
}: {
  open: boolean;
  name: string;
  fold: boolean;
  phone?: boolean;
  stage?: StageSection;
  onSave: (v: EditValues) => Promise<string | undefined>; // the refusal, if any
  onClose: () => void;
  demo?: { values?: Partial<EditValues>; error?: string; prompt?: boolean; ratingError?: string };
}) {
  const initial: EditValues = { name, fold, ...stage?.values };
  const [v, setV] = useState<EditValues>({ ...initial, ...demo?.values });
  const [error, setError] = useState<string | undefined>(demo?.error);
  const [ratingError, setRatingError] = useState<string | undefined>(demo?.ratingError);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(!!demo?.prompt);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open && !demo) {
      setV(initial);
      setError(undefined);
      setRatingError(undefined);
      setAsking(false);
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const changed = (Object.keys(v) as (keyof EditValues)[]).some((k) => v[k] !== initial[k]);
  const close = () => (changed && !busy ? setAsking(true) : onClose());

  async function save() {
    if (busy) return;
    const refusal = nameError(v.name);
    const noRatingEmail = stage?.showRating && v.rating_active && !v.rating_template_id ? "Pick the rating email" : undefined;
    if (refusal || noRatingEmail) {
      setError(refusal);
      setRatingError(noRatingEmail);
      setAsking(false);
      if (refusal) input.current?.focus();
      return;
    }
    if (!changed) {
      onClose();
      return;
    }
    setBusy(true);
    const e = await onSave({ ...v, name: v.name.trim() });
    setBusy(false);
    setAsking(false);
    if (e) setError(e);
  }
  const keys = (e: React.KeyboardEvent) => {
    if ((e.altKey || e.ctrlKey || e.metaKey) && (e.code === "KeyS" || e.key.toLowerCase() === "s")) {
      e.preventDefault();
      void save();
    }
  };
  return (
    <>
      <Shell
        open={open}
        phone={phone}
        title="Edit column"
        onClose={close}
        onKeyDown={keys}
        footer={
          <>
            <Button disabled={busy} onClick={() => void save()}>
              {busy ? "Saving…" : "Save"}
            </Button>
            <Button variant="outline" disabled={busy} onClick={onClose}>
              Discard
            </Button>
          </>
        }
      >
        <label className="mt-4 block text-sm">
          <span className="mb-1 block">Name</span>
          <input
            ref={input}
            autoFocus
            aria-invalid={!!error}
            className={fieldClass(phone, !!error)}
            value={v.name}
            onChange={(e) => {
              setV({ ...v, name: e.target.value });
              if (error) setError(undefined);
            }}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), void save())}
          />
        </label>
        {error && (
          <p role="alert" className="mt-1 text-xs text-destructive">
            {error}
          </p>
        )}
        {stage?.note && <p className="mt-3 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">{stage.note}</p>}
        {stage && (
          <label className="mt-4 block text-sm">
            <span className="mb-1 block">Email the customer when a task arrives</span>
            <select className={fieldClass(phone)} value={v.mail_template_id ?? 0} onChange={(e) => setV({ ...v, mail_template_id: Number(e.target.value) })}>
              <option value={0}>None</option>
              {stage.emails.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="mt-4">
          <label className="flex items-center gap-2 text-sm">
            <Switch on={v.fold} label="Fold by default" phone={phone} onChange={(fold) => setV({ ...v, fold })} />
            Fold by default
          </label>
          {!phone && (
            <p className="mt-1 text-xs text-muted-foreground">
              {stage ? "Starts folded when the board opens." : "Starts folded when you open the board. Fold and unfold any column from its ⋯ menu."}
            </p>
          )}
        </div>
        {stage?.showRating && (
          <fieldset className="mt-4 border-t pt-3">
            <legend className="sr-only">Customer rating</legend>
            <p className="text-sm font-semibold">Customer rating</p>
            {stage.periodic ? (
              <p className="mt-2 text-sm text-muted-foreground">{stage.periodic}</p>
            ) : (
              <>
                <label className="mt-2 flex items-center gap-2 text-sm">
                  <Switch
                    on={!!v.rating_active}
                    label="Ask the customer for a rating when a task arrives"
                    phone={phone}
                    onChange={(on) => (setV({ ...v, rating_active: on }), setRatingError(undefined))}
                  />
                  Ask the customer for a rating when a task arrives
                </label>
                {v.rating_active && (
                  <>
                    <label className="mt-3 block text-sm">
                      <span className="mb-1 block">Rating email</span>
                      <select
                        aria-invalid={!!ratingError}
                        className={fieldClass(phone, !!ratingError)}
                        value={v.rating_template_id ?? 0}
                        onChange={(e) => (setV({ ...v, rating_template_id: Number(e.target.value) }), setRatingError(undefined))}
                      >
                        <option value={0}>Pick one</option>
                        {stage.emails.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    {ratingError && (
                      <p role="alert" className="mt-1 text-xs text-destructive">
                        {ratingError}
                      </p>
                    )}
                    <label className="mt-3 flex items-start gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="mt-0.5 size-4"
                        checked={!!v.auto_validation_state}
                        onChange={(e) => setV({ ...v, auto_validation_state: e.target.checked })}
                      />
                      <span>
                        Set the task's state from the customer's rating
                        <span className="block text-xs text-muted-foreground">
                          A good rating sets Approved, any other Changes requested, when the customer replies.
                        </span>
                      </span>
                    </label>
                  </>
                )}
              </>
            )}
          </fieldset>
        )}
      </Shell>
      <Dialog open={open && asking} onOpenChange={(o) => !o && setAsking(false)}>
        <DialogContent>
          <DialogTitle className="text-lg font-semibold">Save your changes to "{name}"?</DialogTitle>
          <DialogDescription className="mt-2 text-sm text-muted-foreground">You changed this column. Save before closing?</DialogDescription>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={() => setAsking(false)}>
              Keep editing
            </Button>
            <Button variant="outline" onClick={() => (setAsking(false), onClose())}>
              Discard
            </Button>
            <Button autoFocus disabled={busy} onClick={() => void save()}>
              Save
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

// "Delete column …?" (Q-C1, mockups section 4): where its to-dos go; Cancel has the focus, so
// Enter never deletes by accident. On my only column the refusal instead (section 5), with
// "Add a column". P07: `project` gives a project column's wording instead (removeText in
// lib/columns.ts: delete an empty one, or archive it with its tasks, on this board only when
// it is shared); the button says what will happen.
export function DeleteColumnDialog({
  open,
  name,
  count,
  to,
  project,
  phone,
  onDelete,
  onAddColumn,
  onClose,
}: {
  open: boolean;
  name: string;
  count: number;
  to?: { name: string; first: boolean }; // undefined: my only column
  project?: { title: string; text: string; button: string };
  phone?: boolean;
  onDelete: () => void;
  onAddColumn: () => void;
  onClose: () => void;
}) {
  if (project) {
    return (
      <Shell
        open={open}
        phone={phone}
        title={project.title}
        description={project.text}
        onClose={onClose}
        footer={
          <>
            <Button variant="outline" autoFocus onClick={onClose}>
              Cancel
            </Button>
            <Button className="bg-destructive text-white hover:bg-destructive/90" onClick={() => (onClose(), onDelete())}>
              {project.button}
            </Button>
          </>
        }
      />
    );
  }
  if (!to) {
    return (
      <Shell
        open={open}
        phone={phone}
        title="You can't delete your only column"
        description={`"${name}" is your only column, and your to-dos need somewhere to be. Add another column first; then this one can go and its to-dos move there.`}
        onClose={onClose}
        footer={
          <>
            <Button variant="outline" autoFocus onClick={onClose}>
              Close
            </Button>
            <Button onClick={() => (onClose(), onAddColumn())}>Add a column</Button>
          </>
        }
      />
    );
  }
  return (
    <Shell
      open={open}
      phone={phone}
      title={`Delete column "${name}"?`}
      description={deleteSentence(count, to.name, to.first)}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" autoFocus onClick={onClose}>
            Cancel
          </Button>
          <Button className="bg-destructive text-white hover:bg-destructive/90" onClick={() => (onClose(), onDelete())}>
            Delete
          </Button>
        </>
      }
    />
  );
}
