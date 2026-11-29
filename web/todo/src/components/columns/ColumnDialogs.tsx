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
            "fixed z-50 bg-card shadow-lg outline-none",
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

export type EditValues = { name: string; fold: boolean };

// "Edit column" (Q-C3, mockups section 3): Name and Fold by default, Save (Alt+S / Ctrl+S)
// and Discard. Closing with changes (×, Esc, a click outside) asks Save / Discard / Keep
// editing first, as every form in nodo-4 does. An empty name is refused under the field.
export function EditColumnDialog({
  open,
  name,
  fold,
  phone,
  onSave,
  onClose,
  demo,
}: {
  open: boolean;
  name: string;
  fold: boolean;
  phone?: boolean;
  onSave: (v: EditValues) => Promise<string | undefined>; // the refusal, if any
  onClose: () => void;
  demo?: { values?: Partial<EditValues>; error?: string; prompt?: boolean };
}) {
  const [v, setV] = useState<EditValues>({ name, fold, ...demo?.values });
  const [error, setError] = useState<string | undefined>(demo?.error);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(!!demo?.prompt);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open && !demo) {
      setV({ name, fold });
      setError(undefined);
      setAsking(false);
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const changed = v.name !== name || v.fold !== fold;
  const close = () => (changed && !busy ? setAsking(true) : onClose());

  async function save() {
    if (busy) return;
    const refusal = nameError(v.name);
    if (refusal) {
      setError(refusal);
      setAsking(false);
      input.current?.focus();
      return;
    }
    if (!changed) {
      onClose();
      return;
    }
    setBusy(true);
    const e = await onSave({ name: v.name.trim(), fold: v.fold });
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
            className={cn(
              "w-full rounded-md border bg-background px-2 py-1.5 outline-none focus:border-primary",
              phone && "h-11 text-base",
              error && "border-destructive bg-amber-50",
            )}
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
        <div className="mt-4">
          <label className="flex items-center gap-2 text-sm">
            <button
              type="button"
              role="switch"
              aria-checked={v.fold}
              aria-label="Fold by default"
              className={cn("relative h-5 w-9 shrink-0 rounded-full transition-colors", v.fold ? "bg-primary" : "bg-muted-foreground/30", phone && "h-6 w-11")}
              onClick={() => setV({ ...v, fold: !v.fold })}
            >
              <span className={cn("absolute top-0.5 left-0.5 size-4 rounded-full bg-white transition-transform", v.fold && (phone ? "translate-x-5" : "translate-x-4"), phone && "size-5")} />
            </button>
            Fold by default
          </label>
          {!phone && <p className="mt-1 text-xs text-muted-foreground">Starts folded when you open the board. Fold and unfold any column from its ⋯ menu.</p>}
        </div>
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
// "Add a column".
export function DeleteColumnDialog({
  open,
  name,
  count,
  to,
  phone,
  onDelete,
  onAddColumn,
  onClose,
}: {
  open: boolean;
  name: string;
  count: number;
  to?: { name: string; first: boolean }; // undefined: my only column
  phone?: boolean;
  onDelete: () => void;
  onAddColumn: () => void;
  onClose: () => void;
}) {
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
