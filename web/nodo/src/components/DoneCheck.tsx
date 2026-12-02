import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

// A to-do's round done check (Odoo's toggle on a private task), one place (P04 review #3): the
// To-do card, the To-do list and the work list. Its label is what `clickDone` (key D) finds.
export function DoneCheck({ done, onToggle, className }: { done: boolean; onToggle: () => void; className?: string }) {
  const label = done ? "Mark as to-do" : "Mark as done";
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={done}
      title={label}
      onClick={onToggle}
      className={cn(
        "flex size-11 shrink-0 items-center justify-center rounded-full border-2 md:size-7",
        done ? "border-green-600 bg-green-600 text-white" : "border-muted-foreground/40 text-transparent hover:text-green-600",
        className,
      )}
    >
      <Check className="size-4" />
    </button>
  );
}
