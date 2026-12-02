import { useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { nameError } from "@/lib/columns";

// Rename in place on the column header (Q-C3, mockups section 2): double-click the name, or
// Enter on the focused name. Enter or ✓ saves, Esc or × puts the old name back, a click
// elsewhere saves if the name changed. An empty name is refused and the input stays open.
export function ColumnTitle({
  name,
  canRename,
  onRename,
  phone,
  startEditing = false,
  demoError,
}: {
  name: string;
  canRename: boolean;
  onRename: (name: string) => Promise<string | undefined>; // the refusal, if any
  phone?: boolean;
  startEditing?: boolean;
  demoError?: string;
}) {
  const [editing, setEditing] = useState(startEditing);
  const [value, setValue] = useState(name);
  const [error, setError] = useState<string | undefined>(demoError);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (editing) input.current?.select();
  }, [editing]);
  useEffect(() => {
    if (!editing) setValue(name);
  }, [name, editing]);

  const start = () => {
    if (!canRename) return;
    setValue(name);
    setError(undefined);
    setEditing(true);
  };
  const cancel = () => {
    setEditing(false);
    setError(undefined);
    setValue(name);
    requestAnimationFrame(() => title.current?.focus());
  };
  async function save() {
    if (busy) return;
    const refusal = nameError(value);
    if (refusal) {
      setError(refusal);
      input.current?.focus();
      return;
    }
    if (value.trim() === name) {
      cancel();
      return;
    }
    setBusy(true);
    const e = await onRename(value.trim());
    setBusy(false);
    if (e) {
      setError(e);
      return;
    }
    setEditing(false);
    setError(undefined);
  }

  if (!editing) {
    return (
      <h2
        ref={title}
        tabIndex={canRename ? 0 : undefined}
        title={canRename ? `${name}: double-click or Enter to rename` : name}
        className="min-w-0 truncate rounded font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onDoubleClick={start}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            e.stopPropagation();
            start();
          }
        }}
      >
        {name}
      </h2>
    );
  }
  return (
    <div className="min-w-0 flex-1">
      <div className="flex items-center gap-1">
        <input
          ref={input}
          aria-label={`Rename column ${name}`}
          aria-invalid={!!error}
          disabled={busy}
          className={cn(
            "min-w-0 flex-1 rounded border bg-amber-50 px-2 py-1 font-semibold outline-none focus:border-primary dark:bg-background",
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
              void save();
            } else if (e.key === "Escape") {
              e.preventDefault();
              cancel();
            }
          }}
          onBlur={(e) => {
            // ✓ and × handle themselves; any other click away saves a changed name.
            if (e.relatedTarget instanceof HTMLElement && e.relatedTarget.dataset.renameControl) return;
            if (value.trim() && value.trim() !== name) void save();
            else if (!value.trim()) setError(nameError(value));
            else cancel();
          }}
        />
        <button
          type="button"
          data-rename-control="save"
          aria-label="Save the name"
          className={cn("flex items-center justify-center rounded border bg-card", phone ? "size-11" : "size-7")}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => void save()}
        >
          <Check className="size-4" />
        </button>
        <button
          type="button"
          data-rename-control="cancel"
          aria-label="Keep the old name"
          className={cn("flex items-center justify-center rounded border bg-card", phone ? "size-11" : "size-7")}
          onMouseDown={(e) => e.preventDefault()}
          onClick={cancel}
        >
          <X className="size-4" />
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-1 text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
