import { forwardRef, useState, type KeyboardEvent } from "react";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { ACT_FILTER_LABEL } from "@/lib/activities";
import { periodChoices, periodLabel, stepPeriod, type Filters, type GroupBy, type Interval, type Period } from "@/lib/filters";

const GROUPS: { key: GroupBy; label: string }[] = [
  { key: "priority", label: "Priority" },
  { key: "deadline", label: "Deadline" },
  { key: "tags", label: "Tags" },
];
const INTERVALS: Interval[] = ["year", "quarter", "month", "week", "day"];

type Props = { filters: Filters; onChange: (f: Filters) => void };

// Odoo's search box: facets, "Search Title/Tags for", and the Filters / Group By panel.
export const SearchBar = forwardRef<HTMLInputElement, Props>(({ filters: f, onChange }, ref) => {
  const [text, setText] = useState("");
  const [active, setActive] = useState(0); // the highlighted suggestion: 0 Title, 1 Tags
  const set = (patch: Partial<Filters>) => onChange({ ...f, ...patch });
  const choose = (i: number) => {
    const t = text.trim();
    if (!t) return;
    set(i === 0 ? { title: [t] } : { tags: [t] });
    setText("");
    setActive(0);
  };

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (text.trim() && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      setActive((a) => (a + 1) % 2);
      return;
    }
    if (e.key === "Enter" && text.trim()) choose(active);
    if (e.key === "Backspace" && !text) {
      if (f.tags.length) set({ tags: [] });
      else if (f.title.length) set({ title: [] });
    }
    if (e.key === "Escape") (e.target as HTMLInputElement).blur();
  }

  const stateFacet = f.archived ? "Archived" : [f.open && !f.closedOn && "Open", f.closed && "Closed"].filter(Boolean).join(" or ");
  const period = (p: Period, label: string, clear: () => void, step: (p: Period) => void) => (
    <Facet label={`${label}: ${periodLabel(p)}`} onClear={clear}>
      <button aria-label="Previous period" onClick={() => step(stepPeriod(p, -1))}>
        <ChevronLeft className="size-3.5" />
      </button>
      <button aria-label="Next period" onClick={() => step(stepPeriod(p, 1))}>
        <ChevronRight className="size-3.5" />
      </button>
    </Facet>
  );

  return (
    <div className="relative flex min-w-0 flex-1 items-center gap-1 rounded-md border bg-background px-2 py-1">
      <Search className="size-4 shrink-0 text-muted-foreground" />
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
        {stateFacet && <Facet label={stateFacet} onClear={() => set({ open: false, closed: false, archived: false })} />}
        {f.closedOn && f.closedOn.kind &&
          period(f.closedOn, "Closed On", () => set({ closedOn: undefined }), (p) => set({ closedOn: p }))}
        {f.deadline && period(f.deadline, "Deadline", () => set({ deadline: undefined }), (p) => set({ deadline: p }))}
        {f.act && <Facet label={ACT_FILTER_LABEL[f.act]} onClear={() => set({ act: undefined })} />}
        {f.title.map((t) => (
          <Facet key={`t${t}`} label={`Title: ${t}`} onClear={() => set({ title: [] })} />
        ))}
        {f.tags.map((t) => (
          <Facet key={`g${t}`} label={`Tags: ${t}`} onClear={() => set({ tags: [] })} />
        ))}
        {f.group !== "stage" && (
          <Facet
            label={`Group: ${GROUPS.find((g) => g.key === f.group)?.label}${f.group === "deadline" ? ` (${f.interval})` : ""}`}
            onClear={() => set({ group: "stage" })}
          />
        )}
        <input
          ref={ref}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKey}
          placeholder="Search..."
          aria-label="Search to-dos"
          role="combobox"
          aria-expanded={!!text.trim()}
          aria-controls="search-suggestions"
          aria-activedescendant={text.trim() ? `search-opt-${active}` : undefined}
          className="min-w-24 flex-1 bg-transparent py-1 text-sm outline-none"
        />
      </div>
      {text.trim() && (
        <ul id="search-suggestions" role="listbox" className="absolute top-full left-0 z-40 mt-1 w-72 rounded-md border bg-popover p-1 text-sm shadow-md">
          {["Title", "Tags"].map((what, i) => (
            <li
              key={what}
              id={`search-opt-${i}`}
              role="option"
              aria-selected={active === i}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(i);
              }}
              className={cn("cursor-pointer rounded px-2 py-1.5", active === i && "bg-accent")}
            >
              Search <b>{what}</b> for: {text}
            </li>
          ))}
        </ul>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button aria-label="Filters and group by" className="rounded p-1 hover:bg-accent">
            <ChevronDown className="size-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-[min(36rem,calc(100vw-1rem))] p-2">
          <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <DropdownMenuLabel>Filters</DropdownMenuLabel>
              <Toggle
                on={f.open && !f.closedOn && !f.archived}
                label="Open"
                onSelect={() => set({ open: !f.open, archived: false, closedOn: f.open ? f.closedOn : undefined })}
              />
              <Toggle on={f.closed && !f.archived} label="Closed" onSelect={() => set({ closed: !f.closed, archived: false })} />
              {/* Ours (Q7): archived to-dos only, so Open and Closed go off. */}
              <Toggle on={f.archived} label="Archived" onSelect={() => set({ archived: !f.archived, open: f.archived, closed: false })} />
              <PeriodPick
                label="Closed On"
                value={f.closedOn}
                // Q8: picking a Closed On period turns "Open" off.
                onPick={(p) => set({ closedOn: p, open: p ? false : f.open })}
              />
              <div className="my-1 border-t" />
              <PeriodPick label="Deadline" value={f.deadline} onPick={(p) => set({ deadline: p })} />
              <div className="my-1 border-t" />
              {/* Chunk 04 (ours, visible; Odoo's is hidden): to-dos by my most urgent activity. */}
              {(["late", "today", "future"] as const).map((k) => (
                <Toggle key={k} on={f.act === k || (k !== "future" && f.act === "due")} label={ACT_FILTER_LABEL[k]} onSelect={() => set({ act: f.act === k ? undefined : k })} />
              ))}
            </div>
            <div>
              <DropdownMenuLabel>Group By</DropdownMenuLabel>
              {GROUPS.map((g) => (
                <Toggle key={g.key} on={f.group === g.key} label={g.label} onSelect={() => set({ group: f.group === g.key ? "stage" : g.key })} />
              ))}
              {f.group === "deadline" && (
                <div className="ml-6 flex flex-wrap gap-1 py-1">
                  {INTERVALS.map((i) => (
                    <button
                      key={i}
                      onClick={() => set({ interval: i })}
                      className={cn("rounded px-2 py-0.5 text-xs capitalize", f.interval === i ? "bg-primary text-primary-foreground" : "bg-muted")}
                    >
                      {i}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
});
SearchBar.displayName = "SearchBar";

function Facet({ label, onClear, children }: { label: string; onClear: () => void; children?: React.ReactNode }) {
  return (
    <span className="flex items-center gap-1 rounded bg-secondary px-2 py-0.5 text-xs">
      {label}
      {children}
      <button aria-label={`Remove ${label}`} onClick={onClear}>
        <X className="size-3" />
      </button>
    </span>
  );
}

function Toggle({ on, label, onSelect }: { on: boolean; label: string; onSelect: () => void }) {
  return (
    <DropdownMenuItem
      role="menuitemcheckbox"
      aria-checked={on}
      onSelect={(e) => {
        e.preventDefault();
        onSelect();
      }}
    >
      <Check className={cn("size-4", on ? "opacity-100" : "opacity-0")} />
      {label}
    </DropdownMenuItem>
  );
}

function PeriodPick({ label, value, onPick }: { label: string; value?: Period; onPick: (p: Period | undefined) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <DropdownMenuItem
        onSelect={(e) => {
          e.preventDefault();
          setOpen((o) => !o);
        }}
      >
        <Check className={cn("size-4", value ? "opacity-100" : "opacity-0")} />
        {label} <ChevronRight className={cn("ml-auto size-3.5 transition", open && "rotate-90")} />
      </DropdownMenuItem>
      {open && (
        <div className="ml-6 flex flex-wrap gap-1 py-1">
          {periodChoices().map((c) => {
            const on = value?.kind === c.period.kind && value.start === c.period.start;
            return (
              <button
                key={c.label}
                onClick={() => onPick(on ? undefined : c.period)}
                className={cn("rounded px-2 py-0.5 text-xs", on ? "bg-primary text-primary-foreground" : "bg-muted")}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
