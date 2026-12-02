import { useEffect, useRef, useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { nameError } from "@/lib/columns";

// "+ Add column" after the last column (mockups section 6), and its phone form (section 8:
// a full-width input with Add). Enter adds the column at the end and keeps the input open for
// another, as Odoo does; Esc or × closes. Spaces only: nothing is added and the message shows.
export function AddColumn({
  onAdd,
  phone,
  open: openProp,
  onOpenChange,
  demo,
}: {
  onAdd: (name: string) => Promise<string | undefined>; // the refusal, if any
  phone?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  demo?: { value?: string; error?: string };
}) {
  const [openSelf, setOpenSelf] = useState(!!demo);
  const open = openProp ?? openSelf;
  const setOpen = (o: boolean) => (onOpenChange ? onOpenChange(o) : setOpenSelf(o));
  const [value, setValue] = useState(demo?.value ?? "");
  const [error, setError] = useState<string | undefined>(demo?.error);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open && !demo) input.current?.focus();
  }, [open, demo]);

  async function add() {
    const refusal = nameError(value);
    if (refusal) {
      setError(refusal);
      input.current?.focus();
      return;
    }
    const name = value.trim();
    setValue("");
    setError(undefined);
    input.current?.focus();
    const e = await onAdd(name);
    if (e) {
      setValue((cur) => cur || name);
      setError(e);
    }
  }
  const close = () => {
    setOpen(false);
    setValue("");
    setError(undefined);
  };

  if (!open) {
    if (phone) return null;
    return (
      <button
        type="button"
        className="hidden h-11 w-44 shrink-0 items-center gap-2 rounded-lg border border-dashed px-3 text-sm text-muted-foreground hover:bg-muted/60 hover:text-foreground md:flex"
        onClick={() => setOpen(true)}
      >
        <Plus className="size-4" /> Add column
      </button>
    );
  }
  return (
    <div className={cn("shrink-0", phone ? "w-full px-2 pt-2 md:hidden" : "hidden w-72 md:block")}>
      <div className="flex items-center gap-1">
        <input
          ref={input}
          aria-label="New column name"
          aria-invalid={!!error}
          placeholder="Column name"
          className={cn(
            "min-w-0 flex-1 rounded border bg-amber-50 px-2 py-1 outline-none focus:border-primary dark:bg-background",
            phone && "h-11 text-base",
            error && "border-destructive",
          )}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            if (error) setError(undefined);
          }}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Enter") {
              e.preventDefault();
              void add();
            } else if (e.key === "Escape") {
              e.preventDefault();
              close();
            }
          }}
        />
        {phone ? (
          <Button className="h-11" onClick={() => void add()}>
            Add
          </Button>
        ) : (
          <>
            <button type="button" aria-label="Add the column" className="flex size-7 items-center justify-center rounded border bg-card" onClick={() => void add()}>
              <Check className="size-4" />
            </button>
            <button type="button" aria-label="Close" className="flex size-7 items-center justify-center rounded border bg-card" onClick={close}>
              <X className="size-4" />
            </button>
          </>
        )}
      </div>
      {error ? (
        <p role="alert" className="mt-1 text-xs text-destructive">
          {error}
        </p>
      ) : (
        <p className="mt-1 text-xs text-muted-foreground">{phone ? "Add selects the new column." : "Enter to add · Esc to close"}</p>
      )}
    </div>
  );
}
