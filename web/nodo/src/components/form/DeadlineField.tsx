import { useState } from "react";
import { ChevronLeft, ChevronRight, Eraser } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { DEFAULT_DEADLINE_TIME, deadlineLabel } from "@/lib/format";
import { FieldRow } from "./ChipFields";

const pad = (n: number) => String(n).padStart(2, "0");
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// ISO week number of a local date.
function isoWeek(d: Date) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t.getTime() - y0.getTime()) / 86_400_000 + 1) / 7);
}


// The month grid with week numbers, a time box, the eraser and Apply (Odoo's picker).
export function DeadlinePicker({ value, onApply, onClear }: { value: string | null; onApply: (iso: string) => void; onClear: () => void }) {
  const start = value ? new Date(value) : new Date();
  const [month, setMonth] = useState(new Date(start.getFullYear(), start.getMonth(), 1));
  const [day, setDay] = useState<Date | null>(value ? new Date(start.getFullYear(), start.getMonth(), start.getDate()) : null);
  const [time, setTime] = useState(value ? `${pad(start.getHours())}:${pad(start.getMinutes())}` : DEFAULT_DEADLINE_TIME);
  // Weeks start on Monday.
  const first = new Date(month);
  first.setDate(1 - ((first.getDay() + 6) % 7));
  const weeks: Date[][] = [];
  for (let w = 0; w < 6; w++) {
    const row: Date[] = [];
    for (let i = 0; i < 7; i++) row.push(new Date(first.getFullYear(), first.getMonth(), first.getDate() + w * 7 + i));
    weeks.push(row);
  }
  const today = new Date();
  const same = (a: Date | null, b: Date) => !!a && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const apply = () => {
    if (!day) return;
    const [h, m] = time.split(":").map(Number);
    onApply(new Date(day.getFullYear(), day.getMonth(), day.getDate(), h ?? 0, m ?? 0).toISOString());
  };
  return (
    <div className="w-72 text-sm">
      <div className="mb-2 flex items-center">
        <Button variant="ghost" size="icon" className="size-8" aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>
          <ChevronLeft className="size-4" />
        </Button>
        <span className="flex-1 text-center font-semibold">
          {MONTHS[month.getMonth()]} {month.getFullYear()}
        </span>
        <Button variant="ghost" size="icon" className="size-8" aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>
          <ChevronRight className="size-4" />
        </Button>
      </div>
      <table className="w-full text-center">
        <thead className="text-xs text-muted-foreground">
          <tr>
            <th className="font-normal">#</th>
            {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => (
              <th key={d} className="font-normal">
                {d}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((row) => (
            <tr key={row[0]!.toISOString()}>
              <td className="text-xs text-muted-foreground">{isoWeek(row[0]!)}</td>
              {row.map((d) => (
                <td key={d.toISOString()}>
                  <button
                    onClick={() => setDay(d)}
                    aria-label={d.toDateString()}
                    aria-pressed={same(day, d)}
                    className={cn(
                      "size-8 rounded-full hover:bg-accent",
                      d.getMonth() !== month.getMonth() && "text-muted-foreground/50",
                      same(today, d) && "font-bold underline",
                      same(day, d) && "bg-primary text-primary-foreground hover:bg-primary",
                    )}
                  >
                    {d.getDate()}
                  </button>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-2 flex items-center gap-2">
        <input type="time" aria-label="Time" value={time} onChange={(e) => setTime(e.target.value)} className="h-8 rounded-md border px-2" />
        <Button variant="ghost" size="icon" className="size-8" aria-label="Clear the deadline" title="Clear" onClick={onClear}>
          <Eraser className="size-4" />
        </Button>
        <span className="flex-1" />
        <Button size="sm" disabled={!day} onClick={apply}>
          Apply
        </Button>
      </div>
    </div>
  );
}

// The Deadline row: the value (red when past) opens the picker.
export function DeadlineField({ value, onChange, phone, defaultOpen }: { value: string | null; onChange: (iso: string | null) => void; phone: boolean; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(!!defaultOpen);
  // The board's words and colours ("Today" amber, overdue red), then the date and time.
  const d = value ? deadlineLabel(value) : undefined;
  return (
    <FieldRow label="Deadline" phone={phone}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            title={d ? `${d.text} · ${d.at}` : undefined}
            className={cn(
              // One line in any width: cut with "…", the full date in the tooltip.
              "max-w-full truncate rounded-md border border-dashed px-2 text-left text-sm whitespace-nowrap hover:border-solid",
              phone ? "h-11 w-full" : "h-8 min-w-40",
              !d && "text-muted-foreground",
              d?.tone === "overdue" && "font-semibold text-red-600",
              d?.tone === "today" && "font-semibold text-amber-600",
            )}
          >
            {d ? d.label : "Add a deadline"}
          </button>
        </PopoverTrigger>
        <PopoverContent onEscapeKeyDown={(e) => e.stopPropagation()}>
          <DeadlinePicker
            key={String(open)}
            value={value}
            onApply={(iso) => {
              onChange(iso);
              setOpen(false);
            }}
            onClear={() => {
              onChange(null);
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
    </FieldRow>
  );
}
