import { useState, type ReactNode } from "react";
import { Check, Plus, Search, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet } from "@/components/chatter/bits";
import { cn } from "@/lib/utils";
import { STATE_BG, typeCounts, usDate, type ActState, type ActType, type Cell } from "@/lib/activities";
import { Initials, Skeleton, StateBar, TypeIcon } from "./bits";

export type ViewRow = { id: string; title: string; assignees: string[] };

const KEY = "nodo.activity.columns";

// The activity view (mockups/activity-view.html): my to-dos with ongoing activities × the
// offered types. Header: name, state bar (click a segment to keep only those rows), count.
// A cell: its state colour, summaries, earliest date, assignees, a count; click = the card's
// popover for those activities. An empty cell: "+" = Schedule Activity with that type.
// Columns with no activities are hidden by default; the chooser shows them.
export function ActivityView(p: {
  types: ActType[];
  rows: ViewRow[];
  cells: Cell[];
  names: Map<string, string>;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  onOpenTodo: (id: string) => void;
  onEmpty: (todoId: string, typeId: string) => void;
  cellPopover: (c: Cell, close: () => void) => ReactNode;
  picker: { open: boolean; onOpen: () => void; onClose: () => void; term: string; onTerm: (t: string) => void; options: { id: string; title: string }[]; more: number; onPick: (id: string) => void };
  phone?: boolean;
  demo?: { filter?: { typeId: string; state: ActState }; chooser?: boolean; openCell?: string };
}) {
  const [shown, setShown] = useState<Record<string, boolean>>(() => JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, boolean>);
  const [filter, setFilter] = useState<{ typeId: string; state: ActState } | null>(p.demo?.filter ?? null);
  const [tab, setTab] = useState<string | undefined>();
  const [openCell, setOpenCell] = useState<string | undefined>(p.demo?.openCell);
  const cellOf = new Map(p.cells.map((c) => [`${c.todoId}:${c.typeId}`, c]));
  const used = new Set(p.cells.map((c) => c.typeId));
  const visible = p.types.filter((t) => shown[t.id] ?? used.has(t.id));
  const setCol = (id: string, on: boolean) => {
    const next = { ...shown, [id]: on };
    setShown(next);
    localStorage.setItem(KEY, JSON.stringify(next));
  };
  const faded = (todoId: string) => {
    if (!filter) return false;
    const c = cellOf.get(`${todoId}:${filter.typeId}`);
    return !c || c.counts[filter.state] === 0;
  };
  const avatars = (ids: string[]) => (
    <span className="flex items-center">
      {ids.slice(0, 2).map((u) => (
        <Initials key={u} name={p.names.get(u) ?? "?"} />
      ))}
      {ids.length > 2 && <span className="ml-1 text-xs text-muted-foreground">+{ids.length - 2}</span>}
    </span>
  );
  const count = (t: ActType) => {
    const c = typeCounts(p.cells, t.id);
    return filter?.typeId === t.id ? c[filter.state] : c.overdue + c.today + c.planned;
  };
  const cellBox = (c: Cell, todoTitle?: string) => {
    const body = (
      <button type="button" className={cn("block h-full w-full p-2 text-left", STATE_BG[c.state])} onClick={() => setOpenCell(c.id)}>
        {todoTitle && <b className="block">{todoTitle}</b>}
        <span className={cn("line-clamp-1", todoTitle ? "text-xs" : "font-semibold")}>
          {c.summaries.slice(0, 2).join(" · ") || "…"}
          {c.summaries.length > 2 && ` +${c.summaries.length - 2} more`}
        </span>
        <span className="mt-1 flex items-center gap-2 text-xs">
          {usDate(c.date)}
          <span className="ml-auto flex items-center gap-1">
            {avatars(c.userIds)}
            {c.activityIds.length > 1 && <span className="rounded-full border border-foreground/40 px-1.5">{c.activityIds.length}</span>}
          </span>
        </span>
      </button>
    );
    if (p.phone)
      return (
        <>
          {body}
          <Sheet open={openCell === c.id} onClose={() => setOpenCell(undefined)} title="Activities">
            <div className="p-2">{p.cellPopover(c, () => setOpenCell(undefined))}</div>
          </Sheet>
        </>
      );
    return (
      <Popover open={openCell === c.id} onOpenChange={(o) => setOpenCell(o ? c.id : undefined)}>
        <PopoverTrigger asChild>{body}</PopoverTrigger>
        <PopoverContent className="p-0">{p.cellPopover(c, () => setOpenCell(undefined))}</PopoverContent>
      </Popover>
    );
  };
  const footer = (
    <div className="p-3">
      <Button size="sm" variant="outline" className={cn(p.phone && "h-11 w-full")} onClick={p.picker.onOpen}>
        <Plus className="size-4" /> Schedule activity
      </Button>
    </div>
  );
  const pickerDialog = (
    <Dialog open={p.picker.open} onOpenChange={(o) => !o && p.picker.onClose()}>
      <DialogContent>
        <DialogTitle className="font-semibold">Schedule an activity on…</DialogTitle>
        <DialogDescription className="sr-only">Pick one of your to-dos</DialogDescription>
        <label className="mt-3 flex items-center gap-2 rounded-full border px-3">
          <Search className="size-4 text-muted-foreground" />
          <input autoFocus className="h-9 flex-1 bg-transparent text-sm outline-none" placeholder="Search to-dos" value={p.picker.term} onChange={(e) => p.picker.onTerm(e.target.value)} />
        </label>
        <ul className="mt-2 max-h-72 overflow-y-auto">
          {p.picker.options.map((o) => (
            <li key={o.id}>
              <button type="button" className="min-h-10 w-full rounded px-2 text-left text-sm hover:bg-accent" onClick={() => p.picker.onPick(o.id)}>
                {o.title}
              </button>
            </li>
          ))}
          {p.picker.more > 0 && <li className="px-2 py-1 text-xs text-muted-foreground">… {p.picker.more} more: type to narrow</li>}
          {p.picker.options.length === 0 && <li className="px-2 py-2 text-sm text-muted-foreground">No to-dos found</li>}
        </ul>
        <div className="mt-3">
          <Button variant="outline" onClick={p.picker.onClose}>
            Cancel
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );

  if (p.error)
    return (
      <div className="p-4">
        <p role="alert" className="rounded-md border border-destructive px-3 py-2 text-sm text-destructive">
          Couldn't load activities.{" "}
          <button type="button" className="underline" onClick={p.onRetry}>
            Try again
          </button>
        </p>
      </div>
    );
  if (p.loading && p.cells.length === 0)
    return (
      <div className="p-4">
        <Skeleton lines={3} />
      </div>
    );
  if (p.rows.length === 0)
    return (
      <div className="flex flex-col items-center gap-3 p-10 text-center text-sm text-muted-foreground">
        <p>
          No activities planned.
          <br />
          Schedule one from a to-do's chatter, or:
        </p>
        <Button onClick={p.picker.onOpen}>
          <Plus className="size-4" /> Schedule activity
        </Button>
        {pickerDialog}
      </div>
    );

  if (p.phone) {
    const current = visible.find((t) => t.id === tab) ?? visible[0];
    const counts = current ? typeCounts(p.cells, current.id) : { overdue: 0, today: 0, planned: 0 };
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="flex gap-1 overflow-x-auto border-b p-2" role="tablist">
          {visible.map((t) => (
            <Button key={t.id} role="tab" aria-selected={current?.id === t.id} size="sm" variant={current?.id === t.id ? "default" : "outline"} className="h-11" onClick={() => setTab(t.id)}>
              <TypeIcon icon={t.icon} /> {t.label} {count(t)}
            </Button>
          ))}
        </div>
        {current && (
          <>
            <StateBar className="mx-3 mt-2" counts={counts} active={filter?.typeId === current.id ? filter.state : null} onPick={(s) => setFilter(s ? { typeId: current.id, state: s } : null)} />
            <div className="space-y-2 p-3">
              {p.rows.map((r) => {
                const c = cellOf.get(`${r.id}:${current.id}`);
                if (!c || faded(r.id)) return null;
                return (
                  <div key={r.id} className="overflow-hidden rounded-md border">
                    {cellBox(c, r.title)}
                  </div>
                );
              })}
            </div>
          </>
        )}
        {footer}
        {pickerDialog}
      </div>
    );
  }

  return (
    <div className="min-h-0 flex-1 overflow-auto">
      <table className="w-full table-fixed border-collapse text-sm">
        <thead className="sticky top-0 z-10 bg-card">
          <tr>
            <th className="w-64 border-b border-r" />
            {visible.map((t) => (
              <th key={t.id} className="border-b border-r px-2 py-1.5 text-left font-semibold">
                <span className="flex items-center gap-1">
                  <TypeIcon icon={t.icon} /> {t.label}
                </span>
                <span className="mt-1 flex items-center gap-2">
                  <StateBar className="flex-1" counts={typeCounts(p.cells, t.id)} active={filter?.typeId === t.id ? filter.state : null} onPick={(s) => setFilter(s ? { typeId: t.id, state: s } : null)} />
                  <span className="text-xs font-normal">{count(t) || ""}</span>
                </span>
              </th>
            ))}
            <th className="w-10 border-b">
              <DropdownMenu defaultOpen={p.demo?.chooser}>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="Columns" title="Columns">
                    <Settings2 className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>Columns</DropdownMenuLabel>
                  {p.types.map((t) => (
                    <DropdownMenuItem key={t.id} role="menuitemcheckbox" aria-checked={visible.includes(t)} onSelect={(e) => (e.preventDefault(), setCol(t.id, !visible.includes(t)))}>
                      <Check className={cn("size-4", visible.includes(t) ? "opacity-100" : "opacity-0")} />
                      {t.label}
                      {!used.has(t.id) && <span className="ml-1 text-muted-foreground">(none)</span>}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </th>
          </tr>
        </thead>
        <tbody>
          {p.rows.map((r) => (
            <tr key={r.id} className={cn("h-16 border-b align-top", faded(r.id) && "opacity-40")}>
              <th className="border-r px-2 py-2 text-left font-normal">
                <span className="flex items-start gap-2">
                  <button type="button" className="min-w-0 flex-1 text-left hover:underline" title={r.title} onClick={() => p.onOpenTodo(r.id)}>
                    {r.title}
                  </button>
                  <span className="flex">
                    {r.assignees.slice(0, 3).map((n) => (
                      <Initials key={n} name={n} />
                    ))}
                  </span>
                </span>
              </th>
              {visible.map((t) => {
                const c = cellOf.get(`${r.id}:${t.id}`);
                return (
                  <td key={t.id} className="group border-r p-0">
                    {c ? (
                      cellBox(c)
                    ) : (
                      <button type="button" className="flex h-full min-h-16 w-full items-center justify-center text-muted-foreground opacity-0 group-hover:opacity-100 focus:opacity-100" aria-label={`Schedule a ${t.label} on ${r.title}`} title="Create" onClick={() => p.onEmpty(r.id, t.id)}>
                        <Plus className="size-4" />
                      </button>
                    )}
                  </td>
                );
              })}
              <td />
            </tr>
          ))}
        </tbody>
      </table>
      {footer}
      {pickerDialog}
    </div>
  );
}
