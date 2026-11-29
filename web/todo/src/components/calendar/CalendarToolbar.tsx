import { Check, ChevronDown, ChevronLeft, ChevronRight, PanelRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { addDays, isoWeek, startOfWeek, title, type Scale } from "@/lib/calendar";
import { cn } from "@/lib/utils";

const LABEL: Record<Scale, string> = { day: "Day", week: "Week", month: "Month", year: "Year", list: "Day list" };

// ‹ › Today, the period's title (+ "Week N"), the scale menu with "Show weekends", the side
// panel's button. On a phone: "December 2026 ▾" (Day list, Month, Year) and Today.
export function CalendarToolbar({
  scale,
  date,
  phone,
  weekends,
  panel,
  loading,
  onScale,
  onStep,
  onToday,
  onWeekends,
  onPanel,
}: {
  scale: Scale;
  date: Date;
  phone: boolean;
  weekends: boolean;
  panel: boolean;
  loading?: boolean;
  onScale: (s: Scale) => void;
  onStep: (n: number) => void;
  onToday: () => void;
  onWeekends: (on: boolean) => void;
  onPanel: () => void;
}) {
  const scales: Scale[] = phone ? ["list", "month", "year"] : ["day", "week", "month", "year"];
  const menu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className={cn(phone && "h-11")}>
          {phone ? title(scale === "list" ? "month" : scale, date) : LABEL[scale]} <ChevronDown className="size-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={phone ? "start" : "end"}>
        {scales.map((s) => (
          <DropdownMenuItem key={s} className={cn(phone && "min-h-11")} onSelect={() => onScale(s)}>
            <Check className={cn("size-3.5", s !== scale && "invisible")} /> {LABEL[s]}
          </DropdownMenuItem>
        ))}
        {!phone && (
          <>
            <div className="my-1 border-t" role="separator" />
            <DropdownMenuItem onSelect={() => onWeekends(!weekends)}>
              <Check className={cn("size-3.5", !weekends && "invisible")} /> Show weekends
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
  return (
    <div className="relative flex flex-wrap items-center gap-2 border-b bg-card px-3 py-2">
      {phone ? (
        <>
          {menu}
          <span className="flex-1" />
          <Button variant="outline" size="sm" className="h-11" onClick={onToday}>
            Today
          </Button>
        </>
      ) : (
        <>
          <Button variant="outline" size="icon" className="size-8" aria-label="Previous" title="Previous" onClick={() => onStep(-1)}>
            <ChevronLeft className="size-4" />
          </Button>
          <Button variant="outline" size="icon" className="size-8" aria-label="Next" title="Next" onClick={() => onStep(1)}>
            <ChevronRight className="size-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={onToday}>
            Today
          </Button>
          <h2 className="text-base font-semibold" aria-live="polite">
            {title(scale, date)}
          </h2>
          {scale === "week" && <span className="rounded border bg-muted px-1.5 text-xs">Week {isoWeek(addDays(startOfWeek(date), 1))}</span>}
          <span className="flex-1" />
          {menu}
          <Button variant={panel ? "secondary" : "outline"} size="sm" aria-pressed={panel} onClick={onPanel} title="Hide or show the side panel">
            <PanelRight className="size-4" /> Panel
          </Button>
        </>
      )}
      {loading && <div className="absolute inset-x-0 -bottom-px h-0.5 animate-pulse bg-primary" role="progressbar" aria-label="Loading" />}
    </div>
  );
}
