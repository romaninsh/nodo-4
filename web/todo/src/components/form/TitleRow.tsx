import { useEffect, useRef } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { PriorityStars } from "@/components/PriorityStars";

export function DoneCheck({ done, onChange, big }: { done: boolean; onChange: (d: boolean) => void; big?: boolean }) {
  const label = done ? "Mark as to-do" : "Mark as done";
  return (
    <button
      aria-label={label}
      aria-pressed={done}
      title={label}
      onClick={() => onChange(!done)}
      className={cn(
        "flex shrink-0 items-center gap-2 rounded-full border-2 px-3 text-sm",
        big ? "h-11" : "h-8",
        done ? "border-green-600 bg-green-600 text-white" : "border-muted-foreground/40 text-muted-foreground hover:text-green-700",
      )}
    >
      <Check className="size-4" /> {done ? "Done" : "Mark as done"}
    </button>
  );
}

// Title (required, "Task Title..."), stars and the done check. Archived: an "Archived"
// ribbon, and the stars and check move under the title (Odoo's layout).
export function TitleRow({
  name,
  priority,
  done,
  archived,
  invalid,
  invalidField,
  onChange,
  phone,
  focusToken,
  selectTitle,
}: {
  name: string;
  priority: string;
  done: boolean;
  archived: boolean;
  invalid?: boolean;
  invalidField?: string;
  onChange: (patch: { name?: string; priority?: string; done?: boolean }) => void;
  phone: boolean;
  focusToken?: number; // the cursor goes to the title whenever this changes (and is set)
  selectTitle?: boolean; // and selects it (a duplicate)
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!focusToken) return;
    ref.current?.focus();
    // A copy just made: the whole title selected, ready to be renamed.
    if (selectTitle) ref.current?.select();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusToken]);
  const input = (
    <input
      ref={ref}
      aria-label="Title"
      placeholder="Task Title..."
      value={name}
      aria-invalid={invalid || undefined}
      onChange={(e) => onChange({ name: e.target.value })}
      className={cn(
        "w-full min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-2 py-1 font-semibold outline-none hover:border-border focus:border-ring",
        phone ? "text-xl" : "text-2xl",
        invalid && "border-2 border-destructive hover:border-destructive",
      )}
    />
  );
  const extras = (
    <>
      <PriorityStars value={priority} onChange={(p) => onChange({ priority: String(p) })} hover buttonClassName={phone ? "p-2.5" : "p-1"} starClassName={phone ? "size-6" : "size-5"} invalid={invalidField === "priority"} />
      <DoneCheck done={done} onChange={(d) => onChange({ done: d })} big={phone} />
    </>
  );
  return (
    <div className="px-4 pt-3">
      {archived && (
        <span className="mb-2 inline-block rounded bg-destructive px-2 py-0.5 text-xs font-bold tracking-wide text-white uppercase">Archived</span>
      )}
      {archived || phone ? (
        <>
          {input}
          <div className="mt-2 flex items-center gap-2">{extras}</div>
        </>
      ) : (
        <div className="flex items-center gap-2">
          {input}
          {extras}
        </div>
      )}
      {invalid && <p className="mt-1 px-2 text-sm text-destructive">Give the to-do a title</p>}
    </div>
  );
}
