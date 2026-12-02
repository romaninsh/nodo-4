import { cn } from "@/lib/utils";
import type { Segment } from "./types";

// A column's segmented bar with its count (To-do: Planned / Today / Overdue / Other; Project:
// the states). A segment click filters the column to it; again clears it.
export function ProgressBar({
  segments,
  total,
  active,
  onPick,
}: {
  segments: Segment[];
  total: number;
  active?: string;
  onPick: (key: string | undefined) => void;
}) {
  const count = active ? (segments.find((s) => s.key === active)?.count ?? 0) : total;
  return (
    <div className={cn("flex h-6 items-center gap-2", total === 0 && "opacity-40")}>
      <div className="flex h-2 w-3/4 overflow-hidden rounded-full bg-muted">
        {total > 0 &&
          segments
            .filter((s) => s.count > 0)
            .map((s) => (
              <button
                key={s.key}
                title={`${s.count} ${s.label}`}
                aria-label={`${s.count} ${s.label}`}
                aria-pressed={active === s.key}
                onClick={() => onPick(active === s.key ? undefined : s.key)}
                style={{ width: `${Math.max(5, (s.count / total) * 100)}%` }}
                className={cn(
                  "h-full",
                  s.colour,
                  active === s.key && "bg-[repeating-linear-gradient(45deg,transparent,transparent_4px,rgba(255,255,255,.45)_4px,rgba(255,255,255,.45)_8px)]",
                )}
              />
            ))}
      </div>
      <span className="text-sm text-muted-foreground">{count}</span>
    </div>
  );
}
