import { ChevronDown } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export type StageOption = { id: string; label: string; fold: boolean };

// My personal columns as Odoo's status bar: unfolded ones as steps, folded ones under
// "More…" (a folded current column shows as a step too). None highlighted when I am not an
// assignee or on a new to-do. A phone gets a select. Spec: notes/stage-bar.md.
export function StageBar({
  stages,
  current,
  onPick,
  phone,
  invalid,
  defaultMoreOpen,
}: {
  stages: StageOption[];
  current: string | null;
  onPick: (id: string) => void;
  phone: boolean;
  invalid?: boolean;
  defaultMoreOpen?: boolean;
}) {
  if (!stages.length) return null;
  if (phone) {
    return (
      <label className="flex items-center gap-3 px-4 py-2">
        <span className="w-24 shrink-0 font-semibold">Column</span>
        <select
          className={cn("h-11 flex-1 rounded-md border bg-background px-2", invalid && "border-destructive")}
          value={current ?? ""}
          onChange={(e) => e.target.value && onPick(e.target.value)}
        >
          {current === null && <option value="">First column</option>}
          {stages.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
    );
  }
  const steps = stages.filter((s) => !s.fold || s.id === current);
  const more = stages.filter((s) => s.fold && s.id !== current);
  return (
    <div className={cn("flex justify-end px-4 pt-3", invalid && "rounded ring-2 ring-destructive")}>
      <div role="radiogroup" aria-label="Column" className="flex overflow-hidden rounded-md border text-sm">
        {steps.map((s) => (
          <button
            key={s.id}
            role="radio"
            aria-checked={s.id === current}
            onClick={() => onPick(s.id)}
            className={cn(
              "border-r px-3 py-1 last:border-r-0 hover:bg-accent",
              s.id === current && "bg-primary font-semibold text-primary-foreground hover:bg-primary",
            )}
          >
            {s.label}
          </button>
        ))}
        {more.length > 0 && (
          <DropdownMenu defaultOpen={defaultMoreOpen} modal={false}>
            <DropdownMenuTrigger className="flex items-center gap-1 px-3 py-1 hover:bg-accent">
              More… <ChevronDown className="size-3.5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="z-[60]">
              {more.map((s) => (
                <DropdownMenuItem key={s.id} onSelect={() => onPick(s.id)}>
                  {s.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </div>
  );
}
