import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { plainError } from "@/lib/errors";
import { observer } from "@vantage-ui/client/react";
import { ArrowDown, ArrowUp, Check, ChevronDown, ChevronRight, Columns3, EllipsisVertical, Star, X } from "lucide-react";
import { ColorGrid } from "@/components/ColorGrid";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { stageName } from "@/lib/columns";
import { PRIORITY_LABELS, deadlineLabel, idList, initials, relativeDeadline, tagClass } from "@/lib/format";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DeadlinePicker } from "@/components/form/DeadlineField";
import { useBoardData, type Column } from "@/lib/useBoardData";
import { CLOSED, ColorLine, useColorPick, type Lookups } from "@/components/TodoCard";
import { deleteText, useConfirm } from "@/components/Confirm";
import { useToast } from "@/components/Toast";
import { useDuplicated } from "@/lib/duplicated";
import type { Todos } from "../vantage.gen";
import { useDb } from "../db";
import type { PageProps } from "./Shell";
import { ActivityBadge } from "@/components/activities/live";
import { AssigneeCell, assigneeDelta } from "@/components/AssigneeCell";
import { SharedMark } from "@/components/TodoCard";
import type { PersonOption } from "@/components/form/ChipFields";
import { TagCell, tagDelta } from "@/components/TagCell";
import type { NewTag, TagOption } from "@/lib/tags";

type Optional = "assignees" | "activities" | "tags" | "stage";
const OPTIONAL: { key: Optional; label: string }[] = [
  { key: "assignees", label: "Assignees" },
  { key: "activities", label: "Activities" },
  { key: "tags", label: "Tags" },
  { key: "stage", label: "Stage" },
];
const COLS_KEY = "nodo.list.columns";

type Result = Promise<{ ok: boolean; error?: { message: string } }>;

// The list view (notes/list-view.md): grouped rows, inline edits, add a line, multi-edit.
export const TodoList = observer(({ uid, filters, searchRef, onError, onHelp, newSignal, onOpen, onOrder }: PageProps) => {
  const db = useDb();
  const confirm = useConfirm();
  const toast = useToast();
  const onDuplicated = useDuplicated();
  const [sort, setSort] = useState<[string, "asc" | "desc"]>(["board_rank", "asc"]);
  const data = useBoardData(uid, filters, onError, sort);
  const { columns, lookups, loading } = data;
  const [optional, setOptional] = useState<Optional[]>(() => JSON.parse(localStorage.getItem(COLS_KEY) ?? "[]") as Optional[]);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [focused, setFocused] = useState<string | undefined>();
  const [addingIn, setAddingIn] = useState<string | undefined>();

  useEffect(() => localStorage.setItem(COLS_KEY, JSON.stringify(optional)), [optional]);
  // The toolbar's "New": a line in the first column's group.
  const lastNew = useRef(newSignal);
  useEffect(() => {
    if (newSignal !== lastNew.current) {
      lastNew.current = newSignal;
      setAddingIn(columns.find((c) => c.stage && !c.fold)?.key);
    }
  });
  // Folded columns start collapsed, as in Odoo.
  const foldKeys = columns.filter((c) => c.fold).map((c) => c.key).join(",");
  useEffect(() => setCollapsed(new Set(foldKeys ? foldKeys.split(",") : [])), [foldKeys]);
  useEffect(() => {
    if (focused) document.querySelector<HTMLElement>(`[data-row-id="${focused}"]`)?.focus();
  }, [focused]);

  const all = columns.flatMap((c) => (collapsed.has(c.key) ? [] : c.cards));
  const byId = new Map(columns.flatMap((c) => c.cards.map((t) => [t.id, t] as const)));
  // The form's pager walks the rows in this order.
  const order = columns.flatMap((c) => c.cards.map((t) => t.id)).join(",");
  useEffect(() => onOrder(order ? order.split(",") : []), [order, onOrder]);
  const selectedTodos = [...selected].map((id) => byId.get(id)).filter((t): t is Todos => !!t);

  async function run(p: Result) {
    const out = await p;
    if (!out.ok) onError(plainError(out.error?.message, "That didn't work"));
    return out.ok;
  }

  // An edit on a ticked row applies to every ticked row, after Odoo's confirmation (Q9:
  // one atomic action, all or none).
  async function edit(todo: Todos, field: "priority" | "date_deadline" | "name", value: string, shown: string, single: () => Result) {
    if (selected.size > 1 && selected.has(todo.id)) {
      const ok = await confirm({
        title: "Confirmation",
        body: (
          <>
            <p>Are you sure you want to update {selected.size} records?</p>
            <p className="mt-2">
              Field: {{ priority: "Priority", date_deadline: "Deadline", name: "Title" }[field]}
              <br />
              Update to: {shown}
            </p>
          </>
        ),
        confirm: "Update",
        cancel: "Discard",
      });
      if (!ok) return;
      const ids = [...selected].map(Number);
      const r = db.run.multi_edit.start({ ids, field, value });
      const out = await r.done;
      if (!out.ok) onError(plainError(r.error?.message, "Nothing was changed"));
      return;
    }
    await run(single());
  }

  // The Assignees cell (chunk 05): one row is the form's save_todo; on a ticked row with
  // others ticked, the change (Add / Remove) goes to every ticked row through multi_edit, after
  // Odoo's confirmation. Returns the refusal, or undefined when saved (or not confirmed).
  const me = String(uid);
  const nameOf = (id: string) => lookups.nameById.get(id) ?? `User ${id}`;
  async function saveAssignees(todo: Todos, ids: string[]): Promise<string | undefined> {
    const before = idList(todo.assignee_ids);
    if (selected.size > 1 && selected.has(todo.id)) {
      const { add, remove } = assigneeDelta(before, ids);
      if (!add.length && !remove.length) return undefined;
      const ok = await confirm({
        title: "Confirmation",
        body: (
          <>
            <p>Are you sure you want to update {selected.size} records?</p>
            <p className="mt-2">
              Field: Assignees
              {add.length > 0 && (<><br />Add: {add.map(nameOf).join(", ")}</>)}
              {remove.length > 0 && (<><br />Remove: {remove.map(nameOf).join(", ")}</>)}
            </p>
            {remove.includes(me) && <p className="mt-2 font-medium">You'll be removed from these to-dos; they leave your board.</p>}
          </>
        ),
        confirm: "Update",
        cancel: "Discard",
      });
      if (!ok) return undefined;
      const asArg = (xs: (string | number)[]) => xs.map(Number);
      const r = db.run.multi_edit.start({ ids: asArg([...selected]), field: "user_ids", add_user_ids: add.length ? asArg(add) : undefined, remove_user_ids: remove.length ? asArg(remove) : undefined });
      const out = await r.done;
      if (!out.ok) return plainError(r.error?.message, "Nothing was changed");
      if (remove.includes(me)) {
        toast(`Removed you from ${selected.size} to-dos`);
        setSelected(new Set());
      }
      return undefined;
    }
    const r = todo.$run.save_todo.start({ user_ids: ids.map(Number) } as never);
    const out = await r.done;
    if (!out.ok) return plainError(r.error?.message, "That didn't work");
    if (before.includes(me) && !ids.includes(me)) toast(`Removed you from "${todo.name ?? ""}"`);
    return undefined;
  }
  // The Tags cell (chunk 06, list-tags.md): one row is the form's save_todo; on a ticked row
  // with others ticked, the change (Add / Remove, new tags) goes to every ticked row through
  // multi_edit after Odoo's confirmation, all or none.
  const tagName = (id: string) => lookups.tagById.get(id)?.label ?? `Tag ${id}`;
  async function saveTags(todo: Todos, ids: string[], fresh: NewTag[]): Promise<string | undefined> {
    const before = idList(todo.tag_ids);
    const newArg = fresh.map((n) => (n.color ? { name: n.name, color: n.color } : n.name));
    if (selected.size > 1 && selected.has(todo.id)) {
      const { add, remove } = tagDelta(before, ids);
      if (!add.length && !remove.length && !fresh.length) return undefined;
      const chip = (label: string, color: number | null | undefined, key: string) => (
        <span key={key} className={cn("mr-1 inline-block rounded-full px-2 py-0.5 text-xs", color ? tagClass(color) : "border border-dashed")}>
          {label}
        </span>
      );
      const ok = await confirm({
        title: "Confirmation",
        body: (
          <>
            <p>Are you sure you want to update {selected.size} records?</p>
            <p className="mt-2">
              Field: Tags
              {(add.length > 0 || fresh.length > 0) && (
                <>
                  <br />
                  Add: {add.map((id) => chip(tagName(id), lookups.tagById.get(id)?.color, id))}
                  {fresh.map((n) => chip(`${n.name} (new)`, n.color, `new-${n.name}`))}
                </>
              )}
              {remove.length > 0 && (
                <>
                  <br />
                  Remove: {remove.map((id) => chip(tagName(id), lookups.tagById.get(id)?.color, id))}
                </>
              )}
            </p>
          </>
        ),
        confirm: "Update",
        cancel: "Discard",
      });
      if (!ok) return undefined;
      const asArg = (xs: unknown[]) => xs;
      const r = db.run.multi_edit.start({
        ids: asArg([...selected].map(Number)),
        field: "tag_ids",
        add_tag_ids: add.length ? asArg(add.map(Number)) : undefined,
        remove_tag_ids: remove.length ? asArg(remove.map(Number)) : undefined,
        new_tags: fresh.length ? asArg(newArg) : undefined,
      });
      const out = await r.done;
      return out.ok ? undefined : plainError(r.error?.message, "Nothing was changed");
    }
    const r = todo.$run.save_todo.start({ tag_ids: ids.map(Number), ...(fresh.length ? { new_tags: newArg } : {}) } as never);
    const out = await r.done;
    return out.ok ? undefined : plainError(r.error?.message, "That didn't work");
  }
  const colleagues: PersonOption[] =data.people.map((p) => ({ id: p.id, name: p.name ?? p.login ?? p.id, login: p.login ?? "" }));

  async function bulk(kind: "duplicate" | "archive" | "unarchive" | "delete") {
    const rows = selectedTodos;
    if (kind === "archive" && !(await confirm({ title: "Confirmation", body: "Are you sure that you want to archive all the selected records?", confirm: "Archive", cancel: "Discard" }))) return;
    if (kind === "delete") {
      const body = rows.length === 1 ? deleteText(rows[0]!.name) : `Delete ${rows.length} to-dos? This removes them and their history for everyone on them. You can't undo this.`;
      if (!(await confirm({ title: "Delete", body, confirm: "Delete", cancel: "Keep them", danger: true }))) return;
    }
    if (kind === "duplicate") {
      // Each copy is one duplicate run; the first copy then opens in the panel.
      const copies: string[] = [];
      for (const t of rows) {
        const r = t.$run.duplicate.start({});
        const out = await r.done;
        if (!out.ok) {
          onError(plainError(r.error?.message, "That didn't work"));
          break;
        }
        copies.push(String((out.value as { id: number | string }).id));
      }
      setSelected(new Set());
      if (copies.length) onDuplicated(copies);
      return;
    }
    const done: Todos[] = [];
    for (const t of rows) {
      const ok = await run(kind === "archive" ? t.archive() : kind === "unarchive" ? t.unarchive() : t.delete_todo());
      if (!ok) break;
      done.push(t);
    }
    setSelected(new Set());
    if (kind === "archive" && done.length)
      toast(done.length === 1 ? `Archived "${done[0]!.name ?? ""}"` : `Archived ${done.length} to-dos`, () => {
        for (const t of done) void run(t.unarchive());
      });
  }

  // Keys on the list: arrows between rows, Space selects, Enter opens, D, 0-3, /, ?, N.
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = (e: KeyboardEvent) => {
    if (document.querySelector("[role=dialog]")) return;
    const t = e.target as HTMLElement;
    if (e.key === "Escape") setAddingIn(undefined);
    if (e.altKey && e.code === "KeyC") {
      e.preventDefault();
      setAddingIn(columns.find((c) => c.stage)?.key);
      return;
    }
    if (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
    const i = focused ? all.findIndex((r) => r.id === focused) : -1;
    const todo = i >= 0 ? all[i] : undefined;
    if (e.key === "/") {
      e.preventDefault();
      searchRef.current?.focus();
    } else if (e.key === "?") onHelp();
    else if (e.key === "n" || e.key === "N") {
      e.preventDefault();
      setAddingIn(columns.find((c) => c.stage)?.key);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setFocused(all[Math.min(i + 1, all.length - 1)]?.id);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (i <= 0) searchRef.current?.focus();
      else setFocused(all[i - 1]?.id);
    } else if (e.key === " " && todo) {
      e.preventDefault();
      toggleSel(todo.id);
    } else if (e.key === "Enter" && todo) onOpen(todo.id);
    else if ((e.key === "d" || e.key === "D") && todo) {
      // Same as clicking the row's check: it stays (dimmed), so D again undoes it.
      document.querySelector<HTMLButtonElement>(`[data-row-id="${todo.id}"] button[aria-label^="Mark as"]`)?.click();
    }
    else if (["0", "1", "2", "3"].includes(e.key) && todo)
      void edit(todo, "priority", e.key, PRIORITY_LABELS[Number(e.key)]!, () => todo.set_priority({ priority: e.key, exact: true }));
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  function toggleSel(id: string) {
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }
  const sortBy = (col: string) =>
    setSort(([c, d]) => (c === col ? (d === "asc" ? [col, "desc"] : ["board_rank", "asc"]) : [col, col === "priority" ? "desc" : "asc"]));
  const SortIcon = ({ col }: { col: string }) => (sort[0] === col ? sort[1] === "asc" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" /> : null);

  if (loading) return <p className="p-6 text-muted-foreground">Loading…</p>;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-11 items-center gap-2 border-b px-3 py-1 text-sm">
        {selected.size > 0 ? (
          <>
            <span className="rounded bg-secondary px-2 py-1">
              {selected.size} selected
              <button className="ml-1 align-middle" aria-label="Clear selection" onClick={() => setSelected(new Set())}>
                <X className="inline size-3.5" />
              </button>
            </span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  Actions <ChevronDown className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onSelect={() => void bulk("duplicate")}>Duplicate</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => void bulk("archive")}>Archive</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => void bulk("unarchive")}>Unarchive</DropdownMenuItem>
                <DropdownMenuItem className="text-destructive" onSelect={() => void bulk("delete")}>
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        ) : (
          <span className="text-muted-foreground">{all.length} to-dos</span>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="ml-auto" aria-label="Optional columns">
              <Columns3 className="size-4" /> Columns
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>Optional columns</DropdownMenuLabel>
            {OPTIONAL.map((o) => (
              <DropdownMenuItem
                key={o.key}
                role="menuitemcheckbox"
                aria-checked={optional.includes(o.key)}
                onSelect={(e) => {
                  e.preventDefault();
                  setOptional((cur) => (cur.includes(o.key) ? cur.filter((k) => k !== o.key) : [...cur, o.key]));
                }}
              >
                <Check className={cn("size-4", optional.includes(o.key) ? "opacity-100" : "opacity-0")} /> {o.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full border-collapse text-sm">
          <thead className="sticky top-0 z-10 bg-card text-left text-xs text-muted-foreground">
            <tr className="border-b">
              <th className="w-9 px-2 py-2">
                <input
                  type="checkbox"
                  aria-label="Select all"
                  className="size-4"
                  checked={all.length > 0 && all.every((t) => selected.has(t.id))}
                  onChange={(e) => setSelected(e.target.checked ? new Set(all.map((t) => t.id)) : new Set())}
                />
              </th>
              <th className="w-8" />
              <th className="px-2 py-2">
                <button className="flex items-center gap-1" onClick={() => sortBy("name")}>
                  Title <SortIcon col="name" />
                </button>
              </th>
              {optional.includes("assignees") && <th className="px-2">Assignees</th>}
              <th className="w-24 px-2">
                <button className="flex items-center gap-1" onClick={() => sortBy("priority")}>
                  Priority <SortIcon col="priority" />
                </button>
              </th>
              {optional.includes("activities") && <th className="px-2">Activities</th>}
              <th className="w-44 px-2">
                <button className="flex items-center gap-1" onClick={() => sortBy("date_deadline")}>
                  Deadline <SortIcon col="date_deadline" />
                </button>
              </th>
              {optional.includes("tags") && <th className="px-2">Tags</th>}
              {optional.includes("stage") && <th className="px-2">Stage</th>}
              <th className="w-16" />
            </tr>
          </thead>
          {columns.map((c) => (
            <Group
              key={c.key}
              column={c}
              collapsed={collapsed.has(c.key)}
              toggle={() =>
                setCollapsed((s) => {
                  const n = new Set(s);
                  if (n.has(c.key)) n.delete(c.key);
                  else n.add(c.key);
                  return n;
                })
              }
              optional={optional}
              lookups={lookups}
              selected={selected}
              toggleSel={toggleSel}
              focused={focused}
              setFocused={setFocused}
              onOpen={onOpen}
              edit={edit}
              run={run}
              adding={addingIn === c.key}
              setAdding={(on) => setAddingIn(on ? c.key : undefined)}
              stageName={(id) => stageName(lookups.stages.find((s) => s.id === data.stageOf.get(id)))}
              colleagues={colleagues}
              meId={me}
              saveAssignees={saveAssignees}
              tags={data.tags}
              saveTags={saveTags}
            />
          ))}
        </table>
      </div>
    </div>
  );
});

type GroupProps = {
  column: Column;
  collapsed: boolean;
  toggle: () => void;
  optional: Optional[];
  lookups: Lookups;
  selected: Set<string>;
  toggleSel: (id: string) => void;
  focused?: string;
  setFocused: (id: string) => void;
  onOpen: (id: string) => void;
  edit: (todo: Todos, field: "priority" | "date_deadline" | "name", value: string, shown: string, single: () => Result) => Promise<void>;
  run: (p: Result) => Promise<boolean>;
  adding: boolean;
  setAdding: (on: boolean) => void;
  stageName: (id: string) => string;
  colleagues: PersonOption[];
  meId: string;
  saveAssignees: (todo: Todos, ids: string[]) => Promise<string | undefined>;
  tags: TagOption[];
  saveTags: (todo: Todos, ids: string[], fresh: NewTag[]) => Promise<string | undefined>;
};

const Group = observer((p: GroupProps) => {
  const { column: c } = p;
  const span = 6 + p.optional.length;
  return (
    <tbody>
      <tr className="border-b bg-muted/50">
        <td colSpan={span} className="px-2 py-1.5">
          <button className="flex items-center gap-1 font-medium" onClick={p.toggle} aria-expanded={!p.collapsed}>
            {p.collapsed ? <ChevronRight className="size-4" /> : <ChevronDown className="size-4" />}
            {c.label} <span className="font-normal text-muted-foreground">({c.cards.length} records)</span>
          </button>
        </td>
      </tr>
      {!p.collapsed && c.cards.map((t) => <Row key={`${c.key}-${t.id}`} todo={t} {...p} />)}
      {!p.collapsed && c.stage && <AddLine stageId={c.stage.id} span={span} adding={p.adding} setAdding={p.setAdding} onError={p.lookups.onError} />}
    </tbody>
  );
});

const Row = observer(({ todo, ...p }: GroupProps & { todo: Todos }) => {
  const [editing, setEditing] = useState<"name" | undefined>();
  const [draft, setDraft] = useState("");
  // A just-ticked row stays (dimmed) until the filters change; it shows the state it asked
  // for until the server's value arrives (as on the board's cards).
  const [stateOverride, setStateOverride] = useState<string | undefined>();
  useEffect(() => {
    if (stateOverride && todo.state === stateOverride) setStateOverride(undefined);
  }, [todo.state, stateOverride]);
  const state = stateOverride ?? todo.state;
  const done = state === "1_done";
  const dim = CLOSED.includes(state ?? "");
  async function toggleDone() {
    p.lookups.keep?.(todo.id);
    setStateOverride(done ? "01_in_progress" : "1_done");
    if (!(await p.run(todo.toggle_done()))) setStateOverride(undefined);
  }
  const priority = Number(todo.priority ?? "0");
  const deadline = todo.date_deadline ? relativeDeadline(todo.date_deadline) : undefined;
  const activity = p.lookups.activityById.get(todo.id);
  const { color, pick } = useColorPick(todo, p.lookups.onError);
  const [colourMenu, setColourMenu] = useState(false);

  function startEdit(kind: "name") {
    setEditing(kind);
    setDraft(todo.name ?? "");
  }
  async function save() {
    const kind = editing;
    setEditing(undefined);
    if (kind === "name" && draft !== todo.name) await p.edit(todo, "name", draft, draft, () => todo.rename({ name: draft }));
  }
  const setDeadline = (iso: string, shown: string) => p.edit(todo, "date_deadline", iso, shown, () => todo.set_deadline({ date_deadline: iso }));
  const onKey = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") void save();
    if (e.key === "Escape") {
      e.stopPropagation();
      setEditing(undefined);
    }
  };

  return (
    <tr
      data-row-id={todo.id}
      tabIndex={0}
      onFocus={(e) => e.target === e.currentTarget && p.setFocused(todo.id)}
      className={cn(
        "border-b outline-none focus-visible:bg-accent",
        p.selected.has(todo.id) && "bg-accent/60",
        p.focused === todo.id && "ring-2 ring-ring ring-inset",
      )}
    >
      <td className="relative px-2">
        {/* Chunk 10 (Q-L2): the card colour's line at the row's start. */}
        <ColorLine color={color} className={cn(dim && "opacity-50")} />
        <input type="checkbox" aria-label={`Select ${todo.name}`} className="size-4" checked={p.selected.has(todo.id)} onChange={() => p.toggleSel(todo.id)} />
      </td>
      <td>
        <button
          aria-label={done ? "Mark as to-do" : "Mark as done"}
          aria-pressed={done}
          title={done ? "Mark as to-do" : "Mark as done"}
          onClick={() => void toggleDone()}
          className={cn(
            "flex size-6 items-center justify-center rounded-full border-2",
            done ? "border-green-600 bg-green-600 text-white" : "border-muted-foreground/40 text-transparent hover:text-green-600",
          )}
        >
          <Check className="size-3.5" />
        </button>
      </td>
      <td className={cn("px-2 py-1.5", dim && "opacity-50")} onClick={() => !editing && startEdit("name")}>
        {editing === "name" ? (
          <Input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={() => void save()} onKeyDown={onKey} className="h-8" aria-label="Title" />
        ) : (
          <span className="cursor-text">{todo.name}</span>
        )}
        {editing !== "name" && p.lookups.sharedBy?.get(todo.id) && <SharedMark name={p.lookups.sharedBy.get(todo.id)!} className="ml-2" />}
      </td>
      {p.optional.includes("assignees") && (
        <td className="px-2">
          <AssigneeCell ids={idList(todo.assignee_ids)} names={p.lookups.nameById} people={p.colleagues} meId={p.meId} onSave={(ids) => p.saveAssignees(todo, ids)} />
        </td>
      )}
      <td className="px-2">
        <div className="flex">
          {[1, 2, 3].map((n) => (
            <button
              key={n}
              className="p-0.5"
              aria-label={PRIORITY_LABELS[n]}
              aria-pressed={n <= priority}
              title={PRIORITY_LABELS[n]}
              onClick={() => {
                const next = n === priority ? "0" : String(n);
                void p.edit(todo, "priority", next, PRIORITY_LABELS[Number(next)]!, () => todo.set_priority({ priority: String(n) }));
              }}
            >
              <Star className={cn("size-4", n <= priority ? "fill-amber-400 text-amber-400" : "text-muted-foreground/50")} />
            </button>
          ))}
        </div>
      </td>
      {p.optional.includes("activities") && (
        <td className={cn("px-2 text-xs", activity?.state === "overdue" ? "text-red-600" : activity?.state === "today" ? "text-amber-600" : "text-green-700")}>
          {/* Chunk 04: the next activity's icon and summary; a click opens the popover. */}
          <span className="flex items-center gap-1">
            <ActivityBadge todoId={todo.id} title={todo.name ?? ""} state={activity?.state ?? null} icon={activity?.icon ?? null} label={activity?.title} />
            <span className="truncate">{activity?.title ?? ""}</span>
          </span>
        </td>
      )}
      <td className="px-2">
        <DeadlineCell value={todo.date_deadline} dim={dim} deadline={deadline} onSave={setDeadline} />
      </td>
      {p.optional.includes("tags") && (
        <td className="px-2">
          <TagCell ids={idList(todo.tag_ids)} tags={p.tags} onSave={(ids, fresh) => p.saveTags(todo, ids, fresh)} />
        </td>
      )}
      {p.optional.includes("stage") && <td className="px-2 text-muted-foreground">{p.stageName(todo.id)}</td>}
      <td className="px-2">
        <div className="flex items-center justify-end">
          <Button variant="ghost" size="sm" onClick={() => p.onOpen(todo.id)}>
            View
          </Button>
          {/* Chunk 10 (Q-L2): the 12 colours in a small menu; one click saves, as on the board. */}
          <DropdownMenu open={colourMenu} onOpenChange={setColourMenu}>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-8" aria-label="Colour" title="Colour">
                <EllipsisVertical className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-0">
              <DropdownMenuLabel>Colour</DropdownMenuLabel>
              <ColorGrid
                value={color}
                autoFocus
                onPick={(v) => {
                  setColourMenu(false);
                  void pick(v);
                }}
              />
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </td>
    </tr>
  );
});

// "Add a line" under a stage group: the title as typed (no keywords), date_assign stamped.
function AddLine({ stageId, span, adding, setAdding, onError }: { stageId: string; span: number; adding: boolean; setAdding: (on: boolean) => void; onError: (m: string) => void }) {
  const db = useDb();
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  async function add() {
    if (!title.trim() || busy) return;
    setBusy(true);
    const r = db.run.quick_add.start({ name: title, stage_id: Number(stageId), parse: false, assign_date: true });
    const out = await r.done;
    setBusy(false);
    if (!out.ok) return onError(plainError(r.error?.message, "Could not add the to-do"));
    setTitle(""); // the next line opens straight away
  }
  return (
    <tr className="border-b">
      <td colSpan={span} className="px-2 py-1">
        {adding ? (
          <Input
            autoFocus
            value={title}
            disabled={busy}
            placeholder="Title"
            aria-label="New to-do title"
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void add();
              if (e.key === "Escape") setAdding(false);
            }}
            onBlur={() => !title && setAdding(false)}
            className="h-8 max-w-md"
          />
        ) : (
          <button className="text-sm text-primary hover:underline" onClick={() => setAdding(true)}>
            Add a line
          </button>
        )}
      </td>
    </tr>
  );
}


// The list's deadline: a date picker with an optional time (09:00 when none, as Odoo shows).
// An incomplete date is refused with a message; an empty field changes nothing; clearing is
// only the × button, so a slip never removes a deadline.
function DeadlineCell({
  value,
  dim,
  deadline,
  onSave,
}: {
  value: string | null;
  dim: boolean;
  deadline?: ReturnType<typeof relativeDeadline>;
  onSave: (iso: string, shown: string) => Promise<void>;
}) {
  // The same picker as the form (one format, 09:00 when no time is picked).
  const [open, setOpen] = useState(false);
  async function apply(iso: string) {
    setOpen(false);
    if (value && new Date(value).getTime() === new Date(iso).getTime()) return;
    await onSave(iso, deadlineLabel(iso).at);
  }
  return (
    <div className="group/dl flex items-center gap-1">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
      <button className="min-h-8 flex-1 text-left" aria-label={deadline ? `Deadline ${deadline.full}, change` : "Set a deadline"}>
        {deadline ? (
          <span
            title={value ? deadlineLabel(value).at : deadline.full}
            className={cn(!dim && deadline.tone === "overdue" && "font-semibold text-red-600", !dim && deadline.tone === "today" && "font-semibold text-amber-600")}
          >
            {deadline.text}
          </span>
        ) : (
          <span className="text-muted-foreground/50">—</span>
        )}
      </button>
        </PopoverTrigger>
        <PopoverContent onEscapeKeyDown={(e) => e.stopPropagation()}>
          <DeadlinePicker
            key={String(open)}
            value={value}
            onApply={(iso) => void apply(iso)}
            onClear={() => {
              setOpen(false);
              void onSave("", "None");
            }}
          />
        </PopoverContent>
      </Popover>
      {deadline && (
        <button
          className="rounded p-1 text-muted-foreground opacity-0 group-hover/dl:opacity-100 focus:opacity-100 max-md:opacity-100"
          aria-label="Clear the deadline"
          title="Clear the deadline"
          onClick={() => void onSave("", "None")}
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}
