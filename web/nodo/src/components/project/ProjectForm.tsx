import { useState } from "react";
import { X } from "lucide-react";
import { DescriptionEditor } from "@/components/form/DescriptionEditor";
import { TagField, type PersonOption, type TagOption } from "@/components/form/ChipFields";
import { CustomerPicker, ReadOnlyRow, useCustomerSearch } from "@/components/task/TaskFields";
import { cn } from "@/lib/utils";
import { customerNote, teamOnly, VISIBILITY, type ProjectValues } from "@/lib/projectForm";

export type ProjectTab = "description" | "settings";
export type ProjectFormInfo = {
  customerName: string | null | undefined;
  phone: string | null | undefined;
  email: string | null | undefined;
  allocatedHours: number | null | undefined;
  billable: boolean;
  saleLine: string | null | undefined;
  companyName: string | null | undefined;
};

type Props = {
  values: ProjectValues;
  onChange: (patch: Partial<ProjectValues>) => void;
  // A customer picked here, before the server shows its name.
  onCustomerName: (name: string | null) => void;
  customerPicked?: boolean;
  info: ProjectFormInfo;
  people: PersonOption[];
  tags: TagOption[];
  companies: { id: string; name: string }[];
  tab: ProjectTab;
  onTab: (t: ProjectTab) => void;
  phone: boolean;
  disabled?: boolean;
  errorField?: string;
};

const row = (label: string, children: React.ReactNode, phone: boolean) => (
  <div className={cn("flex gap-3 px-4 py-1.5 text-sm", phone ? "flex-col gap-1" : "items-start")}>
    <span className={cn("shrink-0 font-semibold", phone ? "" : "w-24 pt-1")}>{label}</span>
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">{children}</div>
  </div>
);

const inputCls = (phone: boolean, bad?: boolean) =>
  cn("min-w-0 rounded-md border bg-background px-2 py-1 text-sm", phone && "h-11 w-full", bad && "border-destructive");

// The project page as a form, for project managers (P06, mockups/project-page-edit.approved.png):
// name, customer (phone and email read-only under it), manager, planned dates, tags; tabs
// Description and Settings (name of the tasks, company, who can see it and the team, task
// features, time). Plain values in, changes out: the page owns the save (useRecordForm).
export function ProjectForm(p: Props) {
  const { values: v, onChange, phone } = p;
  const managerName = p.people.find((x) => x.id === v.user_id)?.name;
  const team = v.member_ids.filter((id) => id !== v.user_id);
  const [adding, setAdding] = useState("");
  // What picking a customer does, said while the pick is unsaved.
  const note = p.customerPicked ? customerNote(p.info.customerName, v.privacy_visibility) : undefined;
  const chosen = VISIBILITY.find((x) => x.value === v.privacy_visibility);

  return (
    <fieldset disabled={p.disabled} className="m-0 min-w-0 border-0 p-0">
      <div className="px-4 pb-2">
        <input
          aria-label="Project name"
          aria-invalid={p.errorField === "name" || undefined}
          value={v.name}
          onChange={(e) => onChange({ name: e.target.value })}
          className={cn("w-full rounded-md border bg-background px-3 py-1.5 text-2xl font-semibold", p.errorField === "name" && "border-destructive")}
        />
      </div>
      <CustomerPicker
        value={v.partner_id}
        label={p.info.customerName}
        phone={phone}
        disabled={p.disabled}
        search={useCustomerSearch}
        onChange={(id, name) => {
          onChange({ partner_id: id });
          p.onCustomerName(name);
        }}
      />
      {(p.info.phone || p.info.email || note) && (
        <div className={cn("flex flex-col gap-1 px-4 pb-1 text-xs text-muted-foreground", !phone && "pl-[7.75rem]")}>
          {(p.info.phone || p.info.email) && <span>{[p.info.phone, p.info.email].filter(Boolean).join(" · ")}</span>}
          {note && <span className="rounded-md bg-accent/60 px-2 py-1 text-foreground/80">{note}</span>}
        </div>
      )}
      {row(
        "Project manager",
        <select aria-label="Project manager" value={v.user_id ?? ""} onChange={(e) => onChange({ user_id: e.target.value || null })} className={inputCls(phone, p.errorField === "user_id")}>
          <option value="">No manager</option>
          {p.people.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>,
        phone,
      )}
      {row(
        "Planned dates",
        <>
          <input type="date" aria-label="Start date" value={v.date_start} onChange={(e) => onChange({ date_start: e.target.value })} className={inputCls(phone, p.errorField === "date_start")} />
          <span aria-hidden>→</span>
          <input type="date" aria-label="End date" value={v.date} min={v.date_start || undefined} onChange={(e) => onChange({ date: e.target.value })} className={inputCls(phone, p.errorField === "date")} />
        </>,
        phone,
      )}
      <TagField ids={v.tag_ids} newTags={v.new_tags} tags={p.tags} phone={phone} onChange={(ids, n) => onChange({ tag_ids: ids, new_tags: n })} placeholder="Add a tag…" />

      <div role="tablist" aria-label="Project tabs" className="mt-3 flex gap-1 border-b px-4">
        {(["description", "settings"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={p.tab === t}
            onClick={() => p.onTab(t)}
            className={cn("-mb-px rounded-t-md border px-3 py-1.5 text-sm", p.tab === t ? "border-b-background bg-background font-medium" : "border-transparent text-muted-foreground hover:text-foreground", phone && "min-h-11")}
          >
            {t === "description" ? "Description" : "Settings"}
          </button>
        ))}
      </div>

      {p.tab === "description" ? (
        <div className="px-4 py-3">
          <DescriptionEditor value={v.description} onChange={(html) => onChange({ description: html })} phone={phone} />
        </div>
      ) : (
        <div className="flex flex-col gap-1 py-3">
          {row(
            "Name of the tasks",
            <span className="flex flex-col gap-0.5">
              <input aria-label="Name of the tasks" value={v.label_tasks} onChange={(e) => onChange({ label_tasks: e.target.value })} className={inputCls(phone)} />
              <span className="text-xs text-muted-foreground">"Tickets", "Jobs"… shown on the board and the projects list</span>
            </span>,
            phone,
          )}
          {p.companies.length > 1 &&
            row(
              "Company",
              <span className="flex flex-col gap-0.5">
                <select aria-label="Company" value={v.company_id ?? ""} onChange={(e) => onChange({ company_id: e.target.value || null })} className={inputCls(phone)}>
                  <option value="">All companies</option>
                  {p.companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <span className="text-xs text-muted-foreground">Only for people working for several companies</span>
              </span>,
              phone,
            )}

          <h3 className="mt-2 px-4 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Who can see it</h3>
          <div role="radiogroup" aria-label="Who can see it" className="flex flex-col gap-1 px-4">
            {VISIBILITY.map((o) => (
              <label key={o.value} className={cn("flex items-center gap-2 text-sm", phone && "min-h-11")}>
                <input type="radio" name="visibility" value={o.value} checked={v.privacy_visibility === o.value} onChange={() => onChange({ privacy_visibility: o.value })} />
                {o.label}
              </label>
            ))}
            {chosen && <p className="text-xs text-muted-foreground">{chosen.hint}</p>}
          </div>
          {teamOnly(v.privacy_visibility) &&
            row(
              "Team members",
              <>
                {v.user_id && (
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs" title="The project manager is always on the team">
                    {managerName ?? "Manager"} · manager
                  </span>
                )}
                {team.map((id) => (
                  <span key={id} className="flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs">
                    {p.people.find((x) => x.id === id)?.name ?? id}
                    <button type="button" aria-label={`Remove ${p.people.find((x) => x.id === id)?.name ?? ""} from the team`} onClick={() => onChange({ member_ids: v.member_ids.filter((m) => m !== id) })}>
                      <X className="size-3" />
                    </button>
                  </span>
                ))}
                <select
                  aria-label="Add a team member"
                  value={adding}
                  onChange={(e) => {
                    const id = e.target.value;
                    setAdding("");
                    if (id && !v.member_ids.includes(id)) onChange({ member_ids: [...v.member_ids, id] });
                  }}
                  className={inputCls(phone)}
                >
                  <option value="">Add…</option>
                  {p.people
                    .filter((x) => x.id !== v.user_id && !v.member_ids.includes(x.id))
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                </select>
              </>,
              phone,
            )}

          <h3 className="mt-2 px-4 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Task features</h3>
          {(
            [
              ["allow_recurring_tasks", "Recurring tasks", "Repeat a task every week, month…"],
              ["allow_task_dependencies", "Task dependencies", "A task waits until the tasks blocking it are done"],
              ["allow_milestones", "Milestones", "Group tasks under the steps the project must reach"],
            ] as const
          ).map(([key, label, hint]) => (
            <label key={key} className={cn("flex items-start gap-2 px-4 text-sm", phone && "min-h-11")}>
              <input type="checkbox" className="mt-1" checked={v[key]} onChange={(e) => onChange({ [key]: e.target.checked })} />
              <span>
                {label}
                <span className="block text-xs text-muted-foreground">{hint}</span>
              </span>
            </label>
          ))}

          <h3 className="mt-2 px-4 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Time and billing</h3>
          <label className={cn("flex items-start gap-2 px-4 text-sm", phone && "min-h-11")}>
            <input type="checkbox" className="mt-1" checked={v.allow_timesheets} onChange={(e) => onChange({ allow_timesheets: e.target.checked })} />
            <span>
              Timesheets
              <span className="block text-xs text-muted-foreground">Log time on tasks</span>
            </span>
          </label>
          <ReadOnlyRow label="Allocated time" value={p.info.allocatedHours ? `${p.info.allocatedHours} h` : "0 h"} hint="Set with timesheets, in a later part" phone={phone} />
          <ReadOnlyRow label="Billable" value={p.info.billable ? "Yes" : "No"} hint="Picking a customer marks the project billable; switching it off comes with Sales" phone={phone} />
          <ReadOnlyRow label="Sales order item" value={p.info.saleLine} empty="—" hint="Set from Sales, in a later part" phone={phone} />
        </div>
      )}
    </fieldset>
  );
}
