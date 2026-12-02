import { useRef, useState } from "react";
import type { LoadState } from "@vantage-ui/client";
import { useCollection } from "@vantage-ui/client/react";
import type { Stages, Todos } from "../vantage.gen";
import { useDb } from "../db";
import type { Activity, Lookups } from "@/components/TodoCard";
import { deadlineGroup, toWhere, type Filters } from "@/lib/filters";
import { idList } from "@/lib/format";
import { matchesActFilter } from "@/lib/activities";
import { useSeen } from "@/lib/seen";
import type { TagOption } from "@/lib/tags";
import { toTagOption } from "@/components/tags/useTagOptions";
import { stageName } from "@/lib/columns";
import { PRIORITY_GROUPS } from "@/lib/task";
import { colleaguePeople } from "./people";

export type Column = {
  key: string;
  label: string;
  fold: boolean;
  cards: Todos[];
  stage?: Stages; // grouped by personal stage
  priority?: string; // grouped by priority
};


// Everything the board and the list read, for one set of filters. Call inside an observer.
export function useBoardData(
  uid: number,
  filters: Filters,
  onError: (m: string) => void,
  sort: [string, "asc" | "desc"] = ["board_rank", "asc"],
) {
  const db = useDb();
  // Cards that stay where the person is looking until the filters change or the page
  // reloads (Odoo's behaviour): a just-done card stays in its place, dimmed, so the tick can
  // be undone there; a just-added card shows at the top of its column, right under the quick
  // add, highlighted.
  const filterKey = JSON.stringify(filters);
  const [kept, setKept] = useState<{ key: string; at: Map<string, { col: string; index: number }> }>({ key: filterKey, at: new Map() });
  const [fresh, setFresh] = useState<{ key: string; ids: Map<string, string[]> }>({ key: filterKey, ids: new Map() });
  const keptAt = kept.key === filterKey ? kept.at : new Map<string, { col: string; index: number }>();
  const freshIds = fresh.key === filterKey ? fresh.ids : new Map<string, string[]>();
  const lastColumns = useRef<Column[]>([]);
  const stages = useCollection(db.stages.sort("sequence", "asc"));
  // Odoo's card order comes from the server as one key (state, priority, deadline, sequence,
  // id); the list's column headers sort by one column instead.
  const todos = useCollection(db.todos.where(toWhere(filters)).sort(sort[0], sort[1]));
  const mine = useCollection(db.my_assignments.where({ user_id: uid }));
  const tags = useCollection(db.tags.sort("name_local", "asc"));
  const people = useCollection(db.people.sort("login", "asc"));
  const activities = useCollection(db.activities.sort("next_title", "asc"));

  const stageOf = new Map<string, string>();
  mine.items.forEach((a) => {
    if (a.task_id != null && a.stage_id != null) stageOf.set(String(a.task_id), String(a.stage_id));
  });
  const tagById = new Map<string, TagOption>();
  tags.items.forEach((t) => tagById.set(t.id, toTagOption(t)));
  const nameById = new Map<string, string | null>();
  people.items.forEach((p) => nameById.set(p.id, p["partner.name"]));
  // The quick add's @user matches the server's list.
  const internal = colleaguePeople(people.items);
  // "New · shared by <name>" (chunk 05, Q-S2 A): my unread assignment notices, minus the
  // to-dos opened here since.
  const notices = useCollection(db.shared_notices.where({ unread: true }));
  // P01: people who read their notices by email have no inbox row; nodo's events say the same
  // (email_notices: mine, not opened yet).
  const emailNotices = useCollection(db.email_notices.where({ unread: true }));
  const seen = useSeen();
  const sharedBy = new Map<string, string>();
  notices.items.forEach((n) => {
    const id = n.task_id != null ? String(n.task_id) : undefined;
    if (id && !seen.has(id) && !sharedBy.has(id)) sharedBy.set(id, n.shared_by ?? "someone");
  });
  emailNotices.items.forEach((n) => {
    const id = n.res_id != null ? String(n.res_id) : undefined;
    const by = n.shared_by_uid != null ? nameById.get(String(n.shared_by_uid)) : undefined;
    if (id && !seen.has(id) && !sharedBy.has(id)) sharedBy.set(id, by ?? "someone");
  });
  const activityById = new Map<string, Activity>();
  activities.items.forEach((a) => activityById.set(a.id, { state: a.activity_state, icon: a.next_icon, title: a.next_title }));

  // Chunk 04's "My activities" filter, from the header menu: my to-dos by the state of my most
  // urgent activity (my_activities; the same collection the header's badge reads).
  const myActs = useCollection(db.my_activities.where({}));
  const actState = new Map(myActs.items.map((m) => [m.id, m.state] as const));
  const items = filters.act ? todos.items.filter((t) => matchesActFilter(filters.act!, actState.get(t.id))) : todos.items;

  const showClosed = filters.closed || !!filters.closedOn;
  const keep = (id: string) => {
    for (const c of lastColumns.current) {
      const index = c.cards.findIndex((t) => t.id === id);
      if (index >= 0) {
        setKept((k) => {
          const at = new Map(k.key === filterKey ? k.at : []);
          at.set(id, { col: c.key, index });
          return { key: filterKey, at };
        });
        return;
      }
    }
  };
  const addFresh = (col: string, id: string) =>
    setFresh((f) => {
      const ids = new Map(f.key === filterKey ? f.ids : []);
      ids.set(col, [id, ...(ids.get(col) ?? []).filter((x) => x !== id)]);
      return { key: filterKey, ids };
    });
  const freshSet = new Set([...freshIds.values()].flat());
  const lookups: Lookups = { stages: stages.items, tagById, nameById, activityById, showClosed, onError, keep, freshIds: freshSet, sharedBy };

  // Groups are built from the rows the server sent, in its order.
  const columns: Column[] = [];
  if (filters.group === "stage") {
    const by = new Map<string, Todos[]>();
    items.forEach((t) => {
      const s = stageOf.get(t.id);
      if (s !== undefined) by.set(s, [...(by.get(s) ?? []), t]);
    });
    stages.items.forEach((s) =>
      columns.push({ key: s.id, label: stageName(s), fold: !!s.fold, cards: by.get(s.id) ?? [], stage: s }),
    );
  } else if (filters.group === "priority") {
    for (const g of PRIORITY_GROUPS) {
      const cards = items.filter((t) => (t.priority ?? "0") === g.value);
      if (cards.length) columns.push({ key: `p${g.value}`, label: g.label, fold: false, cards, priority: g.value });
    }
  } else if (filters.group === "deadline") {
    const by = new Map<string, Column>();
    items.forEach((t) => {
      const g = deadlineGroup(t.date_deadline, filters.interval);
      const c = by.get(g.key) ?? { key: g.key, label: g.label, fold: false, cards: [] };
      c.cards.push(t);
      by.set(g.key, c);
    });
    [...by.values()].sort((a, b) => a.key.localeCompare(b.key)).forEach((c) => columns.push(c));
  } else {
    const by = new Map<string, Column>();
    const none: Column = { key: "~none", label: "None", fold: false, cards: [] };
    items.forEach((t) => {
      const ids = idList(t.tag_ids);
      if (!ids.length) none.cards.push(t);
      ids.forEach((id) => {
        const label = tagById.get(id)?.label ?? "…";
        const c = by.get(id) ?? { key: id, label, fold: false, cards: [] };
        c.cards.push(t);
        by.set(id, c);
      });
    });
    [...by.values()].sort((a, b) => a.label.localeCompare(b.label)).forEach((c) => columns.push(c));
    if (none.cards.length) columns.push(none);
  }

  // Kept and fresh cards (see above): read by id, so they show even when the filter no
  // longer matches them (a done card under "Open") or before the list has caught up.
  for (const c of columns) {
    for (const [id, at] of keptAt) {
      if (at.col !== c.key || c.cards.some((t) => t.id === id)) continue;
      const t = db.todos.ref(id).value;
      if (t && (filters.group !== "stage" || stageOf.get(id) === c.key)) c.cards.splice(Math.min(at.index, c.cards.length), 0, t);
    }
    const top = freshIds.get(c.key) ?? [];
    if (top.length) {
      const rest = c.cards.filter((t) => !top.includes(t.id));
      // Only cards the server still sends for these filters (an archived one leaves).
      const head = top.map((id) => c.cards.find((t) => t.id === id)).filter((t): t is Todos => !!t);
      c.cards = [...head, ...rest];
    }
  }
  lastColumns.current = columns;

  const loaded = (s: LoadState) => s === "complete" || s === "partial";
  const loadError = stages.error ?? todos.error ?? mine.error;
  // A fresh collection starts `idle` with no rows: "empty" means something only once loaded.
  const loading = !loadError && !(loaded(stages.loadState) && loaded(todos.loadState) && loaded(mine.loadState));

  return { stages, todos, columns, lookups, people: internal, tags: [...tagById.values()], tagNames: tags.items.map((t) => t.name_local ?? t.label ?? ""), loading, loadError, stageOf, addFresh };
}
