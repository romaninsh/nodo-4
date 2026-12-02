import { useState } from "react";
import { Check, Clock, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet } from "@/components/chatter/bits";
import { cn } from "@/lib/utils";
import { badgeText, isMac, type ActFilter } from "@/lib/activities";
import { Skeleton } from "./bits";

export type MenuCounts = { late: number; today: number; future: number };

// The header's Activities menu (mockups/activities-menu.html): a clock with a badge = my to-dos
// with an activity due today or late (hidden at 0); the To-Do row with N Late / N Today /
// N Future (links when > 0) and Add a To-Do. Only to-dos (Q-A8).
export function ActivitiesMenu({ counts, loading, error, onRetry, onOpenList, onAdd, phone, defaultOpen }: {
  counts: MenuCounts;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  onOpenList: (f: ActFilter) => void;
  onAdd: () => void;
  phone?: boolean;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(!!defaultOpen);
  const due = counts.late + counts.today;
  const go = (f: ActFilter) => (setOpen(false), onOpenList(f));
  const link = (n: number, label: string, f: ActFilter, red?: boolean) =>
    n > 0 ? (
      <button type="button" className={cn("underline-offset-2 hover:underline", red ? "text-red-700" : "text-foreground", phone && "min-h-11")} onClick={() => go(f)}>
        {n} {label}
      </button>
    ) : (
      <span className="text-muted-foreground">0 {label}</span>
    );
  const body = (
    <div className={cn("text-sm", phone ? "p-4" : "w-80")}>
      {error ? (
        <p role="alert" className="px-3 py-3 text-red-700">
          Couldn't load your activities.{" "}
          <button type="button" className="underline" onClick={onRetry}>
            Try again
          </button>
        </p>
      ) : loading ? (
        <div className="flex gap-3 px-3 py-3">
          <span className="flex size-9 items-center justify-center rounded border">
            <Check className="size-4" />
          </span>
          <div className="flex-1">
            <Skeleton />
          </div>
        </div>
      ) : counts.late + counts.today + counts.future === 0 ? (
        <p className="px-3 py-3 text-muted-foreground">Congratulations, you're done with your activities.</p>
      ) : (
        <div className="flex gap-3 px-3 py-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded border">
            <Check className="size-4" />
          </span>
          <div>
            <button type="button" className="font-semibold hover:underline" onClick={() => go("due")}>
              To-Do
            </button>
            <div className="flex flex-wrap gap-3">
              {link(counts.late, "Late", "late", true)}
              {link(counts.today, "Today", "today")}
              {link(counts.future, "Future", "future")}
            </div>
          </div>
        </div>
      )}
      <div className="flex items-center border-t px-3 py-2">
        <Button size="sm" className={cn(phone && "h-11 w-full")} onClick={() => (setOpen(false), onAdd())}>
          <Plus className="size-4" /> Add a To-Do
        </Button>
        {!phone && <kbd className="ml-auto text-xs text-muted-foreground">{isMac() ? "Ctrl+Shift+T" : "Alt+Shift+T"}</kbd>}
      </div>
    </div>
  );
  const trigger = (
    <Button variant="ghost" size="icon" className={cn("relative", phone && "size-11")} aria-label={due ? `Activities, ${due} due` : "Activities"} title="Activities" onClick={phone ? () => setOpen(true) : undefined}>
      <Clock className="size-4" />
      {due > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-4 rounded-full bg-green-600 px-1 text-[10px] leading-4 font-semibold text-white">{badgeText(due)}</span>}
    </Button>
  );
  if (phone)
    return (
      <>
        {trigger}
        <Sheet open={open} onClose={() => setOpen(false)} title="Activities">
          {body}
        </Sheet>
      </>
    );
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent align="end" className="p-0">
        {body}
      </PopoverContent>
    </Popover>
  );
}
