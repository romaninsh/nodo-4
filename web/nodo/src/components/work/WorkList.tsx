import { useState } from "react";
import { observer } from "@vantage-ui/client/react";
import { ArrowDown, ArrowUp, Check, ChevronDown, ChevronRight, Lock, Settings2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { idList, relativeDeadline } from "@/lib/format";
import { isClosed } from "@/lib/task";
import { hours } from "@/lib/project";
import { plainError } from "@/lib/errors";
import { useOptimistic } from "@/lib/useOptimistic";
import { useMedia } from "@/lib/useMedia";
import type { Res, TaskActions, TodoActions } from "@/lib/cardActions";
import type { Group } from "@/lib/workCards";
import { PriorityStars } from "@/components/PriorityStars";
import { AvatarStack, peopleOf } from "@/components/Avatar";
import { CardTagChips } from "@/components/board/cardParts";
import { TaskStateButton } from "@/components/task/TaskStateButton";
import { DoneCheck } from "@/components/DoneCheck";
import type { Lookups } from "@/components/TodoCard";
import type { WorkCardData } from "./WorkCard";

export type WorkRowData = WorkCardData & { project_id: number | null; stage_name: string | null; next_activity: string | null; partner_name: string | null };
export type SortKey = "my_rank" | "name" | "project_name" | "date_deadline" | "priority" | "stage_name";
export type Optional = "customer" | "milestone" | "remaining" | "mycolumn";
const OPTIONAL: { key: Optional; label: string }[] = [
  { key: "customer", label: "Customer" },
  { key: "milestone", label: "Milestone" },
  { key: "remaining", label: "Time remaining" },
  { key: "mycolumn", label: "My column" },
];

type RowProps<C> = {
  card: C;
  lookups: Lookups;
  todo: TodoActions;
  task: TaskActions;
  optional: Set<Optional>;
  columnName: (id: number | null | undefined) => string;
  onOpen: () => void;
};

const say = async (lookups: Lookups, p: Promise<Res>) => {
  const out = await p;
  if (!out.ok) lookups.onError(plainError(out.error?.message, "That didn't work"));
  return out;
};

// The State cell: a project task's state button, a to-do's round done check (as on the cards).
const StateCell = observer(({ card, lookups, todo, task }: Pick<RowProps<WorkRowData>, "card" | "lookups" | "todo" | "task">) => {
  const [state, setState] = useOptimistic(card.state as string | null);
  if (card.kind === "todo") {
    const done = state === "1_done";
    return (
      <DoneCheck
        done={done}
        onToggle={async () => {
          setState(done ? "01_in_progress" : "1_done");
          const out = await say(lookups, todo.done());
          if (!out.ok) setState(undefined);
        }}
      />
    );
  }
  return (
    <TaskStateButton
      state={state}
      disabled={card.can_edit === false}
      onPick={async (s) => {
        setState(s);
        const out = await say(lookups, task.state(s));
        if (!out.ok) setState(undefined);
      }}
    />
  );
});

const Row = observer(({ card, lookups, todo, task, optional, columnName, onOpen }: RowProps<WorkRowData>) => {
  const deadline = card.date_deadline && !isClosed(card.state) ? relativeDeadline(card.date_deadline) : undefined;
  const tags = idList(card.tag_ids).map((id) => lookups.tagById.get(id) ?? { id, label: "…", color: -1 });
  const people = peopleOf(idList(card.assignee_ids), lookups.nameById);
  const isTodo = card.kind === "todo";
  return (
    <tr
      data-row-id={card.id}
      tabIndex={0}
      className={cn("cursor-pointer border-b hover:bg-accent/50 focus-visible:bg-accent focus-visible:outline-none", isClosed(card.state) && "text-muted-foreground")}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("button,a,input,[role=menu]")) return;
        onOpen();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target === e.currentTarget) onOpen();
      }}
    >
      <td className="px-2 py-2 font-medium">
        {card.name}
        {!isTodo && card.parent_name && <span className="block text-xs font-normal text-muted-foreground">↳ {card.parent_name}</span>}
      </td>
      <td className="px-2 py-2 text-muted-foreground">
        {isTodo ? (
          <span className="flex items-center gap-1">
            <Lock className="size-3" /> To-do
          </span>
        ) : (
          card.project_name
        )}
      </td>
      <td className="px-2 py-2">
        <AvatarStack people={people} max={3} className="pl-1" />
      </td>
      <td className={cn("px-2 py-2 whitespace-nowrap", deadline?.tone === "overdue" && "font-semibold text-red-600", deadline?.tone === "today" && "font-semibold text-amber-600")} title={deadline?.full}>
        {deadline?.text}
      </td>
      <td className="px-2 py-2">
        <PriorityStars
          value={card.priority}
          hover
          buttonClassName="p-1"
          onChange={(_, star) => void say(lookups, isTodo ? todo.priority(String(star)) : task.priority(String(star)))}
          disabled={!isTodo && card.can_edit === false}
        />
      </td>
      <td className="max-w-48 truncate px-2 py-2 text-muted-foreground">{card.next_activity}</td>
      <td className="px-2 py-2">
        <CardTagChips tags={tags} />
      </td>
      <td className="px-2 py-2">
        <StateCell card={card} lookups={lookups} todo={todo} task={task} />
      </td>
      <td className="px-2 py-2 whitespace-nowrap">{isTodo ? "—" : card.stage_name}</td>
      {optional.has("customer") && <td className="px-2 py-2">{card.partner_name}</td>}
      {optional.has("milestone") && <td className="px-2 py-2">{card.milestone_name}</td>}
      {optional.has("remaining") && <td className="px-2 py-2">{card.allow_timesheets && Number(card.allocated_hours ?? 0) > 0 ? hours(card.remaining_hours) : ""}</td>}
      {optional.has("mycolumn") && <td className="px-2 py-2">{columnName(card.my_stage_id)}</td>}
      <td />
    </tr>
  );
});

// A phone row: title, project, stage, stars (mockups/all-tasks.html "States").
const PhoneRow = observer(({ card, lookups, todo, task, onOpen }: RowProps<WorkRowData>) => (
  <li className="flex items-center gap-2 border-b px-3 py-2" data-row-id={card.id}>
    <button type="button" className="min-h-11 flex-1 text-left" onClick={onOpen}>
      <span className="block font-medium">{card.name}</span>
      <span className="block text-xs text-muted-foreground">
        {card.kind === "todo" ? "🔒 To-do" : `${card.project_name ?? ""}${card.stage_name ? ` · ${card.stage_name}` : ""}`}
      </span>
    </button>
    <PriorityStars value={card.priority} hover buttonClassName="p-2" onChange={(_, star) => void say(lookups, card.kind === "todo" ? todo.priority(String(star)) : task.priority(String(star)))} />
    <StateCell card={card} lookups={lookups} todo={todo} task={task} />
  </li>
));

// My Tasks' list and All Tasks' list (all-tasks.md "List columns"): the groups (folding, with
// their counts) or one flat list, header sort one column at a time (the server sorts), the
// optional columns (⚙), the stars and the state clickable in the row; a click opens the row.
export function WorkList<C extends WorkRowData>({
  groups,
  grouped,
  lookups,
  actionsFor,
  onOpen,
  sort,
  onSort,
  columnName,
  empty,
  footer,
}: {
  groups: Group<C>[];
  grouped: boolean;
  lookups: Lookups;
  actionsFor: (c: C) => { todo: TodoActions; task: TaskActions };
  onOpen: (c: C) => void;
  sort: [SortKey, "asc" | "desc"];
  onSort: (s: [SortKey, "asc" | "desc"]) => void;
  columnName: (id: number | null | undefined) => string;
  empty?: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const phone = useMedia("(max-width: 767px)");
  const [folded, setFolded] = useState<Set<string>>(new Set());
  const [optional, setOptional] = useState<Set<Optional>>(new Set());
  const all = groups.flatMap((g) => g.cards);
  const head = (key: SortKey | undefined, label: string) => {
    if (!key) return <th className="px-2 py-2 text-left font-semibold">{label}</th>;
    const on = sort[0] === key;
    // Off → its natural direction → the other → back to Odoo's order.
    const first = key === "priority" ? "desc" : "asc";
    const next: [SortKey, "asc" | "desc"] = !on ? [key, first] : sort[1] === first ? [key, first === "asc" ? "desc" : "asc"] : ["my_rank", "asc"];
    return (
      <th className="px-2 py-2 text-left font-semibold" aria-sort={on ? (sort[1] === "asc" ? "ascending" : "descending") : undefined}>
        <button type="button" className="flex items-center gap-1 hover:underline" onClick={() => onSort(next)}>
          {label}
          {on && (sort[1] === "asc" ? <ArrowUp className="size-3.5" /> : <ArrowDown className="size-3.5" />)}
        </button>
      </th>
    );
  };
  if (!all.length && empty) return <>{empty}</>;
  const rows = (cards: C[]) =>
    cards.map((c) => {
      const a = actionsFor(c);
      return phone ? (
        <PhoneRow key={c.id} card={c} lookups={lookups} todo={a.todo} task={a.task} optional={optional} columnName={columnName} onOpen={() => onOpen(c)} />
      ) : (
        <Row key={c.id} card={c} lookups={lookups} todo={a.todo} task={a.task} optional={optional} columnName={columnName} onOpen={() => onOpen(c)} />
      );
    });
  const groupHead = (g: Group<C>, span: number) => {
    const isFolded = folded.has(g.key);
    const toggle = () =>
      setFolded((f) => {
        const n = new Set(f);
        if (n.has(g.key)) n.delete(g.key);
        else n.add(g.key);
        return n;
      });
    const inner = (
      <button type="button" aria-expanded={!isFolded} className="flex min-h-9 w-full items-center gap-1 px-2 py-1.5 text-left font-semibold" onClick={toggle}>
        {isFolded ? <ChevronRight className="size-4" /> : <ChevronDown className="size-4" />}
        {g.label} <span className="font-normal text-muted-foreground">({g.cards.length})</span>
      </button>
    );
    return phone ? (
      <li key={`g-${g.key}`} className="border-b bg-muted/60">
        {inner}
      </li>
    ) : (
      <tr key={`g-${g.key}`} className="border-b bg-muted/60">
        <td colSpan={span}>{inner}</td>
      </tr>
    );
  };
  const body = grouped ? groups.flatMap((g) => [groupHead(g, 10 + optional.size), ...(folded.has(g.key) ? [] : rows(g.cards))]) : rows(all);
  if (phone)
    return (
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ul aria-label="Tasks">{body}</ul>
        {footer}
      </div>
    );
  return (
    <div className="min-h-0 flex-1 overflow-auto">
      <table className="w-full text-sm">
        <thead className="sticky top-0 z-10 border-b bg-card">
          <tr>
            {head("name", "Title")}
            {head("project_name", "Project")}
            {head(undefined, "Assignees")}
            {head("date_deadline", "Deadline")}
            {head("priority", "Priority")}
            {head(undefined, "Next activity")}
            {head(undefined, "Tags")}
            {head(undefined, "State")}
            {head("stage_name", "Stage")}
            {OPTIONAL.filter((o) => optional.has(o.key)).map((o) => head(undefined, o.label))}
            <th className="w-8 px-1 text-right">
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <button type="button" className="rounded p-1 hover:bg-accent" aria-label="Optional columns" title="Optional columns">
                    <Settings2 className="size-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {OPTIONAL.map((o) => (
                    <DropdownMenuItem
                      key={o.key}
                      role="menuitemcheckbox"
                      aria-checked={optional.has(o.key)}
                      onSelect={(e) => {
                        e.preventDefault();
                        setOptional((s) => {
                          const n = new Set(s);
                          if (n.has(o.key)) n.delete(o.key);
                          else n.add(o.key);
                          return n;
                        });
                      }}
                    >
                      <Check className={cn("size-4", !optional.has(o.key) && "opacity-0")} /> {o.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </th>
          </tr>
        </thead>
        <tbody>{body}</tbody>
      </table>
      {footer}
    </div>
  );
}
