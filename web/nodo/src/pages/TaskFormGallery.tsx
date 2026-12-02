import { useState } from "react";
import { ArchivedBanner, CustomerPicker, DetailsLine, ProjectPicker, ReadOnlyRow, SmartChips, TaskLines, TaskTabs, TimeTab, type CustomerOption, type TabKey } from "@/components/task/TaskFields";
import { TaskMenu, taskMenuEntries } from "@/components/task/TaskMenu";
import { MenuPreview } from "@/components/ActionMenu";
import { TIME_LOCK, moveLine, type TaskLine } from "@/lib/taskForm";
import { cn } from "@/lib/utils";

// The full task form's pieces (P02, mockups/task-page.html) on sample data: /gallery#task-form.
// Every state: the project picker clean, moving (each consequence), locked; the customer picker
// with results, searching, none; read-only rows; the linked-record chips; the tabs with rows and
// empty; the Time tab; Details; the ⋮ menu (open, archived, read-only); the archived banner.

const PROJECTS = [
  { id: "1", label: "Office Design" },
  { id: "2", label: "Research & Development" },
  { id: "9", label: "Internal" },
  { id: "13", label: "AGR - S00035 - Acme Corporation - Sales Order" },
];
const CUSTOMERS: CustomerOption[] = [
  { id: "10", name: "Acme Corporation", email: "info@agrolait.com" },
  { id: "8", name: "Joel Willis", email: "joel.willis63@example.com" },
  { id: "12", name: "Ready Mat", email: "info@deltapc.example.com" },
];
const SUBTASKS: TaskLine[] = [
  { id: 236, name: "AnalystP01R: sub-step", state: "01_in_progress", stage: "New", deadline: "2026-12-10T09:00:00", users: "Marc Demo, Mitchell Admin" },
  { id: 239, name: "Order the chairs", state: "1_done", stage: "Done", deadline: null, users: "Marc Demo" },
  { id: 240, name: "A very long sub-task title that goes on and on to show how a long line wraps in the list", state: "02_changes_requested", stage: "In Progress", users: null },
];
const BLOCKERS: TaskLine[] = [{ id: 235, name: "AnalystP01R: weekly report", state: "1_done", stage: "In Progress", project: "Office Design", deadline: "2026-12-10T09:00:00" }];

const fakeSearch = (term: string) => ({ items: CUSTOMERS.filter((c) => c.name.toLowerCase().includes(term.toLowerCase())), loading: false });
const searching = () => ({ items: [], loading: true });

function Case({ title, children, wide }: { title: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={cn("rounded-md border bg-card py-2", wide ? "col-span-2" : "")}>
      <p className="px-4 pb-1 text-xs font-medium text-muted-foreground">{title}</p>
      {children}
    </div>
  );
}

export function TaskFormGallery() {
  const [project, setProject] = useState("1");
  const [customer, setCustomer] = useState<{ id: string | null; name: string | null }>({ id: "8", name: "Joel Willis" });
  const [tab, setTab] = useState<TabKey>("subtasks");
  return (
    <section className="mb-10" id="task-form">
      <h2 className="mb-1 text-xl font-semibold">Task form (P02)</h2>
      <p className="mb-3 text-sm text-muted-foreground">The full page's own fields, read-only rows, chips, tabs and ⋮ menu. The live form is /project/task/:id; the blank page /project/:projectId/task/new.</p>
      <div className="grid grid-cols-2 gap-3 max-md:grid-cols-1">
        <Case title="Project: clean, live (pick to see the line)">
          <ProjectPicker
            value={project}
            currentLabel="Office Design"
            options={PROJECTS}
            onChange={setProject}
            phone={false}
            note={
              project === "1"
                ? undefined
                : moveLine({
                    project: PROJECTS.find((p) => p.id === project)!.label,
                    stageKept: project === "2",
                    stageNow: "New",
                    firstStage: project === "9" ? "Internal" : "New",
                    stateResets: project === "9",
                    billable: project === "13",
                    hadCustomer: true,
                    projectCustomer: "Acme Corporation",
                  })
            }
          />
        </Case>
        <Case title="Project: moving to a project without the stage, not billable">
          <ProjectPicker value="9" currentLabel="Office Design" options={PROJECTS} onChange={() => {}} phone={false} note={moveLine({ project: "Internal", stageKept: false, stageNow: "In Progress", firstStage: "Internal", stateResets: true, billable: false, hadCustomer: true, projectCustomer: null })} />
        </Case>
        <Case title="Project and customer locked (time logged, Q-F3)">
          <ProjectPicker value="1" currentLabel="Office Design" options={PROJECTS} onChange={() => {}} phone={false} locked={TIME_LOCK} />
          <CustomerPicker value="8" label="Joel Willis" onChange={() => {}} locked={TIME_LOCK} phone={false} search={fakeSearch} />
        </Case>
        <Case title="Customer: live picker (search, None), then the item set on Save">
          <CustomerPicker value={customer.id} label={customer.name} onChange={(id, name) => setCustomer({ id, name })} phone={false} search={fakeSearch} />
          <ReadOnlyRow label="Sales Order Item" value={customer.id === "8" ? undefined : undefined} empty={customer.id === "8" ? "None" : "Set by the customer's orders when you save"} hint="Changed in Sales" phone={false} />
        </Case>
        <Case title="Customer: searching; no customer">
          <CustomerPicker value={null} label={null} onChange={() => {}} phone={false} search={searching} />
        </Case>
        <Case title="Read-only rows (sales order item, allocated time, milestone late)">
          <ReadOnlyRow label="Sales Order Item" value="S00036 - Customer Care (Prepaid Hours) (Ready Mat)" hint="Changed in Sales" phone={false} />
          <ReadOnlyRow label="Allocated time" value="5h (0%)" hint="Changed in Timesheets" phone={false} />
          <ReadOnlyRow label="Milestone" value="Final Phase · Nov 28" hint="Its deadline has passed" phone={false} className="font-semibold text-red-600" />
        </Case>
        <Case title="Linked records (all that apply)" wide>
          <SmartChips saleOrder="S00036" parent={{ id: 235, name: "Office chairs" }} subtasks={{ closed: 1, all: 3 }} blocks={2} repeats={3} />
        </Case>
        <Case title="Linked records: none (nothing drawn)">
          <SmartChips saleOrder={null} parent={null} subtasks={{ closed: 0, all: 0 }} blocks={0} repeats={0} />
          <p className="px-4 text-xs text-muted-foreground">(empty)</p>
        </Case>
        <Case title="Tabs and their rows (live)" wide>
          <TaskTabs
            tabs={[
              { key: "description", label: "Description" },
              { key: "subtasks", label: "Sub-tasks 3" },
              { key: "blocked", label: "Blocked by 1" },
              { key: "time", label: "Time" },
            ]}
            value={tab}
            onChange={setTab}
            phone={false}
          />
          {tab === "description" && <p className="px-4 py-2 text-sm">Analyst P02 description line.</p>}
          {tab === "subtasks" && <TaskLines rows={SUBTASKS} empty="No sub-tasks." note="Adding and closing sub-tasks comes with sub-tasks." />}
          {tab === "blocked" && <TaskLines rows={BLOCKERS} empty="Not waiting on another task." note="Dependencies are changed with task dependencies." project />}
          {tab === "time" && <TimeTab allocated={5} spent={3.5} remaining={1.5} />}
        </Case>
        <Case title="Tabs empty; phone tabs as a select">
          <TaskLines rows={[]} empty="No sub-tasks." note="Adding and closing sub-tasks comes with sub-tasks." />
          <TaskTabs tabs={[{ key: "description", label: "Description" }, { key: "subtasks", label: "Sub-tasks" }]} value="description" onChange={() => {}} phone />
        </Case>
        <Case title="Details (project managers)">
          <DetailsLine company="YourCompany" created="2026-12-02T03:42:58" assigned="2026-12-02T03:44:10" stageChanged="2026-12-02T03:44:37" daysToAssign={0} daysToClose={0} />
        </Case>
        <Case title="⋮ menu (open), archived, read-only">
          <div className="flex gap-6 px-4">
            <MenuPreview label="Task actions" width="w-56" entries={taskMenuEntries({ archived: false, onDuplicate() {}, onArchive() {}, onDelete() {}, onHistory() {}, onCopyLink() {} })} />
            <div className="flex flex-col gap-2">
              <TaskMenu phone={false} archived onUnarchive={() => {}} onDuplicate={() => {}} onDelete={() => {}} onHistory={() => {}} onCopyLink={() => {}} />
              <TaskMenu phone={false} archived={false} onCopyLink={() => {}} onHistory={() => {}} />
            </div>
          </div>
        </Case>
        <Case title="Archived banner (with and without Unarchive)">
          <ArchivedBanner onUnarchive={() => {}} />
          <ArchivedBanner />
        </Case>
        <Case title="Refused save">
          <div role="alert" className="mx-4 mt-2 rounded-md border-2 border-destructive p-2 text-sm">
            Not saved: That customer belongs to another company
          </div>
        </Case>
      </div>
    </section>
  );
}
