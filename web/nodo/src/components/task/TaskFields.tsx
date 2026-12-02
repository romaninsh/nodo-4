import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { ArrowUp, Ban, CornerDownRight, DollarSign, Lock, Repeat, X } from "lucide-react";
import { observer, useCollection } from "@vantage-ui/client/react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { FieldRow } from "@/components/form/ChipFields";
import { cn } from "@/lib/utils";
import { shortDate, shortDateTime } from "@/lib/format";
import { stateLabel, isClosed } from "@/lib/task";
import { taskPath } from "@/lib/routes";
import { hoursText, moveLine, type TaskLine } from "@/lib/taskForm";
import { useDb } from "../../db";

// The full task form's own fields and read-only rows (P02, mockups/task-page.html). Each piece
// takes plain values, so the gallery (/gallery#task-form) shows every state without a server.

// A value shown but not changed here, with a lock and the reason on hover.
export function ReadOnlyRow({ label, value, empty = "None", hint, phone, className, children }: { label: string; value?: string | null; empty?: string; hint: string; phone: boolean; className?: string; children?: ReactNode }) {
  return (
    <FieldRow label={label} phone={phone}>
      <span className={cn("flex min-w-0 items-center gap-1 py-1 text-sm", value ? "text-foreground/80" : "text-muted-foreground", className)} title={hint}>
        <span className="min-w-0 break-words">{value || empty}</span> <Lock className="size-3 shrink-0 text-muted-foreground" aria-label="read-only" />
      </span>
      {children}
    </FieldRow>
  );
}

export type ProjectOption = { id: string; label: string };

// Project: another project of the ones I may use (never none, Q-F2); locked with time logged
// (Q-F3). `note` is the line saying what the move does, shown while it is unsaved.
export function ProjectPicker({ value, currentLabel, options, onChange, locked, disabled, note, phone }: {
  value: string;
  currentLabel?: string | null;
  options: ProjectOption[];
  onChange: (id: string) => void;
  locked?: string;
  disabled?: boolean;
  note?: string;
  phone: boolean;
}) {
  if (locked) return <ReadOnlyRow label="Project" value={currentLabel} hint={locked} phone={phone} />;
  const known = options.some((o) => o.id === value);
  return (
    <FieldRow label="Project" phone={phone}>
      <div className="flex w-full min-w-0 flex-col gap-1">
        <select
          aria-label="Project"
          value={value}
          disabled={disabled}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          className={cn("w-full min-w-0 rounded-md border border-transparent bg-transparent px-1 py-1 text-sm hover:border-border focus:border-ring", phone && "min-h-11")}
        >
          {!known && <option value={value}>{currentLabel ?? "…"}</option>}
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
        {note && (
          <p role="status" className="rounded-md bg-accent/60 px-2 py-1 text-xs text-foreground/80">
            {note}
          </p>
        )}
      </div>
    </FieldRow>
  );
}

// The line under a picked project: reads the picked project's stages (one small query, only
// while a move is unsaved: `project` is the picked project's row, else undefined).
type MoveNoteProps = {
  projectId: string;
  project: { label: string | null; allow_billable: boolean | null; partner_name: string | null; first_stage_name: string | null } | undefined;
  stageId: string | undefined;
  stageName: string | undefined;
  state: string | null | undefined;
  hadCustomer: boolean;
  children: (note: string | undefined) => ReactNode;
};
export function MoveNote(p: MoveNoteProps) {
  return p.project ? <MoveNoteLoaded {...p} /> : <>{p.children(undefined)}</>;
}
const MoveNoteLoaded = observer(({ projectId, project, stageId, stageName, state, hadCustomer, children }: MoveNoteProps) => {
  const db = useDb();
  const cols = useCollection(db.project_columns.where({ project_id: Number(projectId) }));
  if (!project || cols.loadState === "loading") return <>{children(undefined)}</>;
  const kept = cols.items.some((c) => String(c.type_id) === stageId);
  const resets = !!state && !["01_in_progress", "1_done", "1_canceled", "04_waiting_normal"].includes(state);
  return (
    <>
      {children(
        moveLine({
          project: project.label ?? "",
          stageKept: kept,
          stageNow: stageName,
          firstStage: project.first_stage_name ?? undefined,
          stateResets: resets,
          billable: project.allow_billable === true,
          hadCustomer,
          projectCustomer: project.partner_name,
        }),
      )}
    </>
  );
});

export type CustomerOption = { id: string; name: string; email?: string | null };

// Customer on a billable project: search by name, or None. The sales order item follows on
// Save (customer.md).
export function CustomerPicker({ value, label, onChange, locked, disabled, phone, search }: {
  value: string | null;
  label: string | null | undefined;
  onChange: (id: string | null, name: string | null) => void;
  locked?: string;
  disabled?: boolean;
  phone: boolean;
  search: (term: string) => { items: CustomerOption[]; loading: boolean };
}) {
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  if (locked) return <ReadOnlyRow label="Customer" value={label} hint={locked} phone={phone} />;
  return (
    <FieldRow label="Customer" phone={phone}>
      <Popover open={open} onOpenChange={(o) => (setOpen(o), o || setTerm(""))}>
        <PopoverTrigger asChild>
          <button type="button" disabled={disabled} aria-label="Customer" className={cn("min-w-0 truncate rounded-md border border-transparent px-1 py-1 text-left text-sm hover:border-border", !value && "text-muted-foreground", phone && "min-h-11")}>
            {label || "None"} <span aria-hidden>▾</span>
          </button>
        </PopoverTrigger>
        <PopoverContent className="z-[60] w-80 p-2">
          <input autoFocus aria-label="Search customers" placeholder="Search a customer…" value={term} onChange={(e) => setTerm(e.target.value)} className="mb-2 w-full rounded-md border px-2 py-1 text-sm" />
          <CustomerList term={term} search={search} value={value} onPick={(id, name) => (onChange(id, name), setOpen(false), setTerm(""))} />
        </PopoverContent>
      </Popover>
      {value && !disabled && (
        <button type="button" aria-label="Remove the customer" title="Remove the customer" className="rounded p-1 text-muted-foreground hover:bg-accent" onClick={() => onChange(null, null)}>
          <X className="size-3" />
        </button>
      )}
    </FieldRow>
  );
}

// `search` is a hook (it reads the server): called here, in an observer, once per render.
const CustomerList = observer(({ term, search, value, onPick }: { term: string; search: (t: string) => { items: CustomerOption[]; loading: boolean }; value: string | null; onPick: (id: string | null, name: string | null) => void }) => {
  const found = search(term);
  return (
    <ul role="listbox" aria-label="Customers" className="max-h-64 overflow-y-auto text-sm">
      <li>
        <button type="button" role="option" aria-selected={!value} className="w-full rounded px-2 py-1.5 text-left text-muted-foreground hover:bg-accent" onClick={() => onPick(null, null)}>
          None
        </button>
      </li>
      {found.items.map((c) => (
        <li key={c.id}>
          <button type="button" role="option" aria-selected={c.id === value} className={cn("w-full rounded px-2 py-1.5 text-left hover:bg-accent", c.id === value && "font-semibold")} onClick={() => onPick(c.id, c.name)}>
            {c.name}
            {c.email && <span className="ml-2 text-xs text-muted-foreground">{c.email}</span>}
          </button>
        </li>
      ))}
      {found.loading && <li className="px-2 py-1.5 text-muted-foreground">Searching…</li>}
      {!found.loading && !found.items.length && <li className="px-2 py-1.5 text-muted-foreground">No customer matches.</li>}
    </ul>
  );
});

// The Customer picker's search over the `customers` entity: name like the term, 30 at most.
export function useCustomerSearch(term: string): { items: CustomerOption[]; loading: boolean } {
  const db = useDb();
  const t = term.trim();
  const where: Record<string, unknown> = { active: true };
  if (t) where.name = { like: t };
  const found = useCollection(db.customers.where(where as never).sort("name", "asc").limit(30));
  return { items: found.items.map((c) => ({ id: c.id, name: c.display_name ?? c.name ?? "", email: c.email })), loading: found.loadState === "loading" };
}

// The chips under the header for what the task is linked to (Odoo's smart buttons), only those
// that apply; read-only, each says where it is changed.
export type SmartChipValues = {
  saleOrder?: string | null;
  parent?: { id: string | number; name: string | null } | null;
  subtasks?: { closed: number; all: number };
  blocks?: number;
  repeats?: number;
  onSubtasks?: () => void;
};
export function SmartChips(v: SmartChipValues) {
  const chips: ReactNode[] = [];
  const cls = "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs text-foreground/80";
  if (v.saleOrder) chips.push(<span key="so" className={cls} title="Sales orders are changed in Sales"><DollarSign className="size-3" /> Sales order {v.saleOrder}</span>);
  if (v.parent) chips.push(<Link key="parent" to={taskPath(v.parent.id)} className={cn(cls, "hover:bg-accent")}><ArrowUp className="size-3" /> Parent: {v.parent.name}</Link>);
  if (v.subtasks && v.subtasks.all > 0) chips.push(<button key="sub" type="button" onClick={v.onSubtasks} className={cn(cls, "hover:bg-accent")}><CornerDownRight className="size-3" /> Sub-tasks {v.subtasks.closed} / {v.subtasks.all}</button>);
  if (v.blocks) chips.push(<span key="blocks" className={cls} title="Tasks waiting on this one"><Ban className="size-3 text-red-600" /> Blocks {v.blocks} {v.blocks === 1 ? "task" : "tasks"}</span>);
  if (v.repeats && v.repeats > 1) chips.push(<span key="rep" className={cls} title="Tasks of this repeat"><Repeat className="size-3" /> Repeats · {v.repeats} tasks</span>);
  if (!chips.length) return null;
  return <div className="flex flex-wrap gap-1.5 px-4 pt-2" aria-label="Linked records">{chips}</div>;
}

// A read-only list of tasks (Sub-tasks, Blocked by): state, title (opens its page), people or
// project, deadline.
export function TaskLines({ rows, empty, note, project }: { rows: TaskLine[]; empty: string; note: string; project?: boolean }) {
  return (
    <div className="px-4 py-2">
      {rows.length ? (
        <ul className="divide-y rounded-md border text-sm">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-2">
              <span className={cn("w-32 shrink-0 text-xs", isClosed(r.state) ? "text-muted-foreground" : "text-foreground/80")}>{stateLabel(r.state)}</span>
              <Link to={taskPath(r.id)} className={cn("min-w-0 flex-1 truncate hover:underline", isClosed(r.state) && "text-muted-foreground line-through")}>
                {r.name}
              </Link>
              <span className="text-xs text-muted-foreground">{project ? r.project : r.users}</span>
              {r.stage && <span className="text-xs text-muted-foreground">{r.stage}</span>}
              {r.deadline && <span className="text-xs text-muted-foreground">{shortDate(String(r.deadline).slice(0, 10))}</span>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{empty}</p>
      )}
      <p className="mt-2 text-xs text-muted-foreground">{note}</p>
    </div>
  );
}

// The Time tab: hours spent and left, read-only.
export function TimeTab({ allocated, spent, remaining }: { allocated: number | null | undefined; spent: number | null | undefined; remaining: number | null | undefined }) {
  return (
    <div className="px-4 py-2 text-sm">
      <p>
        {hoursText(spent)} spent{allocated ? ` · ${hoursText(remaining)} left of ${hoursText(allocated)}` : ""}
      </p>
      <p className="mt-2 text-xs text-muted-foreground">Logging time comes with Timesheets.</p>
    </div>
  );
}

// Ours: a folded "Details" line for project managers (Odoo's debug-only Extra Info), read-only.
export function DetailsLine(d: { company?: string | null; created?: string | null; assigned?: string | null; stageChanged?: string | null; daysToAssign?: number | null; daysToClose?: number | null }) {
  const when = (v?: string | null) => (v ? shortDateTime(v.endsWith("Z") || v.includes("+") ? v : `${v}Z`) : "—");
  return (
    <details className="mx-4 mt-3 text-xs text-muted-foreground">
      <summary className="cursor-pointer select-none">Details</summary>
      <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
        <dt>Company</dt>
        <dd>{d.company || "None"}</dd>
        <dt>Created</dt>
        <dd>{when(d.created)}</dd>
        <dt>Assigned</dt>
        <dd>{when(d.assigned)}</dd>
        <dt>Last stage change</dt>
        <dd>{when(d.stageChanged)}</dd>
        <dt>Working days to assign / close</dt>
        <dd>
          {Number(d.daysToAssign ?? 0).toFixed(2)} / {Number(d.daysToClose ?? 0).toFixed(2)}
        </dd>
      </dl>
    </details>
  );
}

// An archived task: the banner under the header, with Unarchive for those who may change it
// (fields stay read-only until then; ours, Odoo leaves them editable).
export function ArchivedBanner({ onUnarchive }: { onUnarchive?: () => void }) {
  return (
    <div role="status" className="mx-4 mt-3 flex items-center gap-3 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
      <span className="flex-1">This task is archived.</span>
      {onUnarchive && (
        <button type="button" className="rounded-md border border-amber-400 bg-white px-2 py-1 text-sm" onClick={onUnarchive}>
          Unarchive
        </button>
      )}
    </div>
  );
}

// The tabs under the fields (Description, Sub-tasks, Blocked by, Time); a select on a phone.
export type TabKey = "description" | "subtasks" | "blocked" | "time";
export function TaskTabs({ tabs, value, onChange, phone }: { tabs: { key: TabKey; label: string }[]; value: TabKey; onChange: (k: TabKey) => void; phone: boolean }) {
  if (phone)
    return (
      <select aria-label="Tab" value={value} onChange={(e) => onChange(e.target.value as TabKey)} className="mx-4 mt-4 min-h-11 rounded-md border px-2 text-sm">
        {tabs.map((t) => (
          <option key={t.key} value={t.key}>
            {t.label}
          </option>
        ))}
      </select>
    );
  return (
    <div role="tablist" className="mx-4 mt-4 flex gap-1 border-b text-sm">
      {tabs.map((t) => (
        <button key={t.key} type="button" role="tab" aria-selected={t.key === value} onClick={() => onChange(t.key)} className={cn("-mb-px border-b-2 px-3 py-1.5", t.key === value ? "border-primary font-semibold" : "border-transparent text-muted-foreground hover:text-foreground")}>
          {t.label}
        </button>
      ))}
    </div>
  );
}
