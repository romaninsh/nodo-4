import { Check, ChevronDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { WORK_DEFAULT, isPristine, toggleChip, type WorkFilters, type WorkGroup } from "@/lib/workCards";

const GROUP_LABEL: Record<WorkGroup, string> = {
  stage: "My columns",
  project: "Project",
  taskstage: "Stage",
  assignee: "Assignee",
  priority: "Priority",
  deadline: "Deadline",
  none: "None",
};

const chip = (on: boolean) =>
  cn("flex min-h-9 items-center gap-1 rounded-full border px-3 text-sm max-md:min-h-11", on ? "border-primary bg-primary/10 font-medium text-primary" : "hover:bg-accent");

// The toolbar of My Tasks and All Tasks (mockups/my-tasks-board.html, all-tasks.html): the kind
// chips (never both off), All Tasks' own chips, the Filters menu, Group by, Show sub-tasks,
// "Clear filters" and the page's own end (counts, the pager).
export function WorkToolbar({
  page,
  filters,
  onFilters,
  group,
  groups,
  onGroup,
  counts,
  end,
}: {
  page: "my" | "all";
  filters: WorkFilters;
  onFilters: (f: WorkFilters) => void;
  group: WorkGroup;
  groups: WorkGroup[];
  onGroup: (g: WorkGroup) => void;
  counts?: { tasks?: number; todos?: number };
  end?: React.ReactNode;
}) {
  const set = (patch: Partial<WorkFilters>) => onFilters({ ...filters, ...patch });
  const active = [filters.open && "Open", filters.closed && "Closed", filters.deadline === "overdue" && "Overdue", filters.deadline === "future" && "Future deadline", filters.starred && "Starred", filters.favourites && "Favourite projects"].filter(Boolean) as string[];
  const item = (label: string, on: boolean, toggle: () => void) => (
    <DropdownMenuItem
      role="menuitemcheckbox"
      aria-checked={on}
      className="max-md:min-h-11"
      onSelect={(e) => {
        e.preventDefault(); // stays open for the next pick
        toggle();
      }}
    >
      <Check className={cn("size-4", !on && "opacity-0")} /> {label}
    </DropdownMenuItem>
  );
  return (
    <div className="flex items-center gap-2 overflow-x-auto border-b px-3 py-2" role="toolbar" aria-label="Filters">
      <button type="button" aria-pressed={filters.tasks} className={chip(filters.tasks)} onClick={() => onFilters(toggleChip(filters, "tasks"))}>
        {filters.tasks && <Check className="size-3.5" />} Project tasks
        {counts?.tasks !== undefined && <span className="opacity-70">{counts.tasks}</span>}
      </button>
      <button type="button" aria-pressed={filters.todos} className={chip(filters.todos)} onClick={() => onFilters(toggleChip(filters, "todos"))}>
        {filters.todos && <Check className="size-3.5" />} To-dos
        {counts?.todos !== undefined && <span className="opacity-70">{counts.todos}</span>}
      </button>
      {page === "all" && (
        <>
          <button type="button" aria-pressed={filters.mine} className={chip(filters.mine)} onClick={() => set({ mine: !filters.mine })}>
            Mine
          </button>
          <button type="button" aria-pressed={filters.unassigned} className={chip(filters.unassigned)} onClick={() => set({ unassigned: !filters.unassigned })}>
            Unassigned
          </button>
          <button type="button" aria-pressed={filters.followed} className={chip(filters.followed)} onClick={() => set({ followed: !filters.followed })}>
            Followed
          </button>
        </>
      )}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="shrink-0 max-md:h-11">
            Filters{active.length ? `: ${active.join(", ")}` : ""} <ChevronDown className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">
          {item("Open", filters.open, () => set({ open: !filters.open }))}
          {item("Closed", filters.closed, () => set({ closed: !filters.closed }))}
          <DropdownMenuLabel className="mt-1 border-t pt-2 text-xs text-muted-foreground">Deadline</DropdownMenuLabel>
          {item("Overdue", filters.deadline === "overdue", () => set({ deadline: filters.deadline === "overdue" ? undefined : "overdue" }))}
          {item("Future", filters.deadline === "future", () => set({ deadline: filters.deadline === "future" ? undefined : "future" }))}
          <DropdownMenuLabel className="mt-1 border-t pt-2 text-xs text-muted-foreground">More</DropdownMenuLabel>
          {item("Priority: starred", filters.starred, () => set({ starred: !filters.starred }))}
          {item("Favourite projects", filters.favourites, () => set({ favourites: !filters.favourites }))}
        </DropdownMenuContent>
      </DropdownMenu>
      <label className="flex shrink-0 items-center gap-1 text-sm text-muted-foreground">
        Group by
        <select aria-label="Group by" className="h-9 rounded border bg-background px-1 text-foreground max-md:h-11" value={group} onChange={(e) => onGroup(e.target.value as WorkGroup)}>
          {groups.map((g) => (
            <option key={g} value={g}>
              {GROUP_LABEL[g]}
            </option>
          ))}
        </select>
      </label>
      {page === "all" && (
        <label className={cn(chip(filters.subtasks), "shrink-0 cursor-pointer")}>
          <input type="checkbox" className="size-4" checked={filters.subtasks} onChange={() => set({ subtasks: !filters.subtasks })} /> Show sub-tasks
        </label>
      )}
      {!isPristine({ ...filters, search: "", subtasks: WORK_DEFAULT.subtasks }) && (
        <button type="button" className="flex shrink-0 items-center gap-1 text-sm underline" onClick={() => onFilters({ ...WORK_DEFAULT, subtasks: filters.subtasks })}>
          <X className="size-3.5" /> Clear filters
        </button>
      )}
      {end && <div className="ml-auto flex shrink-0 items-center gap-2 text-sm text-muted-foreground">{end}</div>}
    </div>
  );
}

// The view switch beside the search: Board · List (My Tasks) or List · Board (All Tasks).
export function ViewSwitch({ views, current, onPick }: { views: { key: string; label: string }[]; current: string; onPick: (k: string) => void }) {
  return (
    <nav className="flex shrink-0 rounded-md border" aria-label="View">
      {views.map((v) => (
        <button
          key={v.key}
          type="button"
          aria-current={current === v.key ? "page" : undefined}
          className={cn("px-3 py-1.5 text-sm max-md:min-h-11", current === v.key ? "bg-primary text-primary-foreground" : "hover:bg-accent")}
          onClick={() => onPick(v.key)}
        >
          {v.label}
        </button>
      ))}
    </nav>
  );
}
