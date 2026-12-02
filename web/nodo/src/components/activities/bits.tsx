import { Calendar, Check, Clock, Mail, Phone, TriangleAlert, Upload, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { STATE_BADGE, STATE_BAR, type ActState } from "@/lib/activities";
import { initials } from "@/lib/format";

// Odoo's activity type icons → the nearest Lucide icon.
export const TYPE_ICONS: Record<string, LucideIcon> = {
  mail: Mail,
  phone: Phone,
  check: Check,
  upload: Upload,
  warning: TriangleAlert,
  calendar_today: Calendar,
};
export const typeIcon = (icon: string | null | undefined): LucideIcon => TYPE_ICONS[icon ?? ""] ?? Clock;

export function TypeIcon({ icon, className }: { icon: string | null | undefined; className?: string }) {
  const I = typeIcon(icon);
  return <I aria-hidden className={cn("size-3.5", className)} />;
}

// The assignee's initials with a round badge of the type icon coloured by state (Odoo's row).
export function ActAvatar({ name, icon, state }: { name: string; icon: string | null; state: ActState }) {
  return (
    <span className="relative inline-flex size-8 shrink-0" aria-hidden>
      <span className="flex size-8 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">{initials(name)}</span>
      <span className={cn("absolute -right-1 -bottom-1 flex size-4 items-center justify-center rounded-full ring-2 ring-card", STATE_BADGE[state])}>
        <TypeIcon icon={icon} className="size-2.5" />
      </span>
    </span>
  );
}

// The board's column bar, for activity states: planned / today / overdue, click a segment to
// filter (chunk 01's ColumnProgress look).
export function StateBar({ counts, active, onPick, className }: { counts: Record<ActState, number>; active?: ActState | null; onPick?: (s: ActState | null) => void; className?: string }) {
  const total = counts.overdue + counts.today + counts.planned;
  if (!total) return <div className={cn("h-1.5", className)} />;
  return (
    <div className={cn("flex h-1.5 overflow-hidden rounded-full bg-muted", className)} role="group" aria-label="Activities by state">
      {(["planned", "today", "overdue"] as const).map((s) =>
        counts[s] ? (
          <button
            key={s}
            type="button"
            aria-label={`${counts[s]} ${s}`}
            aria-pressed={active === s}
            title={`${counts[s]} ${s === "planned" ? "planned" : s}`}
            onClick={onPick ? () => onPick(active === s ? null : s) : undefined}
            className={cn(STATE_BAR[s], "h-full", active && active !== s && "opacity-30", active === s && "bg-[repeating-linear-gradient(45deg,transparent_0_3px,rgba(255,255,255,.6)_3px_6px)]")}
            style={{ width: `${(100 * counts[s]) / total}%` }}
          />
        ) : null,
      )}
    </div>
  );
}

export function Initials({ name }: { name: string }) {
  return (
    <span title={name} className="-ml-1 flex size-6 items-center justify-center rounded-full border-2 border-card bg-primary/15 text-[10px] font-semibold text-primary first:ml-0">
      {initials(name)}
    </span>
  );
}

export function Skeleton({ lines = 2 }: { lines?: number }) {
  return (
    <div className="space-y-2 py-2" aria-label="Loading">
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="h-3 animate-pulse rounded bg-muted" style={{ width: `${80 - i * 15}%` }} />
      ))}
    </div>
  );
}
