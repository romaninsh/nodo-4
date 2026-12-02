import { useState } from "react";
import { observer, useCollection, useWindow } from "@vantage-ui/client/react";
import { useActivityHub } from "@/components/activities/ActivityHub";
import { ActivityView } from "@/components/activities/ActivityView";
import { ActivityPopoverBody } from "@/components/activities/ActivityPopover";
import { useMedia } from "@/lib/useMedia";
import { idList } from "@/lib/format";
import { rowOrder, splitList, todayYmd, type Cell } from "@/lib/activities";
import { toWhere } from "@/lib/filters";
import { useDb } from "../db";
import type { PageProps } from "./Shell";

// /activity, the board's 4th view: my to-dos (narrowed by the search bar's filters) with
// ongoing activities × the offered types. Spec: agents/chunks/04-activities/notes/activity-view.md.
export const ActivityPage = observer(({ filters, onOpen }: PageProps) => {
  const db = useDb();
  const hub = useActivityHub();
  const phone = useMedia("(max-width: 767px)");
  const [attempt, setAttempt] = useState(0);
  const cellRows = useCollection(db.activity_cells.where(attempt ? { activity_type_id: { ne: -attempt } } : {}));
  const todos = useCollection(db.todos.where(toWhere(filters)).sort("board_rank", "asc"));
  const [picking, setPicking] = useState(false);
  const [term, setTerm] = useState("");
  // The picker's search runs on the server; it shows the first 8.
  const found = useWindow(db.todos.where([...toWhere(filters), ...(term.trim() ? ([["name", "like", term.trim()]] as const) : [])] as never).sort("board_rank", "asc"), 0, picking ? 8 : 0);
  if (!hub) return null;

  const shown = new Map(todos.items.map((t) => [t.id, t] as const));
  const cells: Cell[] = cellRows.items
    .filter((c) => shown.has(String(c.task_id)))
    .map((c) => ({
      id: c.id,
      todoId: String(c.task_id),
      typeId: String(c.activity_type_id),
      state: c.state ?? "planned",
      counts: { overdue: c.count_overdue ?? 0, today: c.count_today ?? 0, planned: c.count_planned ?? 0 },
      date: (c.reporting_date ?? "").slice(0, 10),
      summaries: splitList(c.summaries, " · "),
      userIds: splitList(c.user_ids),
      activityIds: splitList(c.activity_ids),
    }));
  const rows = rowOrder(cells).map((id) => {
    const t = shown.get(id)!;
    return { id, title: t.name ?? "", assignees: idList(t.assignee_ids).map((u) => hub.names.get(u) ?? "?") };
  });
  const loaded = (s: string) => s === "complete" || s === "partial";

  return (
    <ActivityView
      types={hub.types ?? []}
      rows={rows}
      cells={cells}
      names={hub.names}
      loading={!loaded(cellRows.loadState) || !loaded(todos.loadState)}
      error={cellRows.error ?? todos.error ?? undefined}
      onRetry={() => setAttempt((a) => a + 1)}
      onOpenTodo={(id) => onOpen(id)}
      onEmpty={(todoId, typeId) => hub.schedule(todoId, typeId)}
      cellPopover={(c) => <CellPopover cell={c} />}
      picker={{
        open: picking,
        onOpen: () => (setTerm(""), setPicking(true)),
        onClose: () => setPicking(false),
        term,
        onTerm: setTerm,
        options: found.items.flatMap((t) => (t ? [{ id: t.id, title: t.name ?? "" }] : [])),
        more: Math.max(0, found.length - 8),
        onPick: (id) => (setPicking(false), hub.schedule(id)),
      }}
      phone={phone}
    />
  );
});

// A cell's popover: the card's popover, limited to that cell's activities.
const CellPopover = observer(({ cell }: { cell: Cell }) => {
  const db = useDb();
  const hub = useActivityHub()!;
  const rows = useCollection(db.todo_activities.where({ res_model: "project.task", res_id: Number(cell.todoId), active: true }).sort("date_deadline", "asc"));
  const acts = rows.items.filter((r) => cell.activityIds.includes(r.id)).map(hub.toAct);
  return <ActivityPopoverBody acts={acts} today={todayYmd()} loading={rows.loadState !== "complete" && rows.loadState !== "partial"} handlers={{ ...hub.handlersFor(cell.todoId), onSchedule: () => hub.schedule(cell.todoId, cell.typeId) }} />;
});
