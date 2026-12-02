import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ColumnTitle } from "@/components/columns/ColumnTitle";
import { ColumnMenu } from "@/components/columns/ColumnMenu";
import { AddColumn } from "@/components/columns/AddColumn";
import { DeleteColumnDialog, EditColumnDialog } from "@/components/columns/ColumnDialogs";
import { emailChoiceName, otherProjects, removeText, removedToast, sharedNote } from "@/lib/columns";

// My columns (chunk 07), every state of the approved mockups (agents/chunks/07-columns/mockups/columns.html).
const noop = () => {};
const ok = async () => undefined;

function Header({ children }: { children: ReactNode }) {
  return <div className="flex w-72 items-center gap-1 rounded-lg bg-muted/60 px-3 pt-2 pb-3">{children}</div>;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-10">
      <h3 className="mb-3 font-semibold">{title}</h3>
      <div className="flex flex-wrap items-start gap-4">{children}</div>
    </section>
  );
}

// P07: a project board's columns (agents/chunks/P07-columns/mockups/project-columns.html,
// approved): the manager's and the project user's menu, Edit for a shared billable column and a
// plain one (and its refusals), a periodic column, the three Delete… dialogs, the Undo toast's
// words and the empty board.
const EMAILS = [
  { id: 28, name: emailChoiceName("Project: Request Acknowledgment") },
  { id: 29, name: emailChoiceName("Project: Task Rating Request") },
];
const SHARED = otherProjects("Research & Development|Renovations", 11)!;
const STAGE = { mail_template_id: 0, rating_active: true, rating_template_id: 29, auto_validation_state: false };
type POpen = "p-edit-shared" | "p-edit-plain" | "p-edit-errors" | "p-edit-periodic" | "p-delete" | "p-archive" | "p-archive-shared" | undefined;

function ProjectColumnsSection() {
  const [open, setOpen] = useState<POpen>();
  const close = () => setOpen(undefined);
  const btn = (k: Exclude<POpen, undefined>, label: string) => (
    <Button variant="outline" onClick={() => setOpen(k)}>
      {label}
    </Button>
  );
  return (
    <>
      <h2 className="mt-12 mb-1 text-xl font-semibold">Columns on a project board (P07)</h2>
      <p className="mb-6 text-sm text-muted-foreground">Managers get every tool; project users fold only.</p>
      <Section title="P1. The ⋯ menu: a project manager, and a project user (Fold only, plain title)">
        <Header>
          <ColumnTitle name="In Progress" canRename onRename={ok} />
          <ColumnMenu name="In Progress" canLeft canRight onFold={noop} onEdit={noop} onLeft={noop} onRight={noop} onDelete={noop} />
        </Header>
        <Header>
          <h2 className="flex-1 font-semibold">In Progress</h2>
          <ColumnMenu name="In Progress (project user)" manage={false} canLeft canRight onFold={noop} onEdit={noop} onLeft={noop} onRight={noop} onDelete={noop} />
        </Header>
      </Section>
      <Section title="P2. Edit column">
        {btn("p-edit-shared", "Done: shared, billable")}
        {btn("p-edit-plain", "AP7 Development: own, not billable")}
        {btn("p-edit-errors", "Empty name, rating email missing")}
        {btn("p-edit-periodic", "Asks for ratings on a schedule")}
      </Section>
      <Section title="P3. Delete… (empty, holding tasks, shared and holding tasks) and the toast">
        {btn("p-delete", "AP7 Waiting (empty)")}
        {btn("p-archive", "Tests (2 tasks)")}
        {btn("p-archive-shared", "In Progress (shared, 15 tasks)")}
        <div className="flex items-center gap-3 rounded-md bg-foreground px-3 py-2 text-sm text-background">
          {removedToast("archive", "Tests", 2)} <span className="underline">Undo</span>
        </div>
      </Section>
      <Section title="P4. A project with no columns">
        <div className="w-96 rounded-lg border border-dashed p-6 text-center">
          <p className="font-semibold">This project has no columns yet.</p>
          <Button className="mt-4">+ Add the first column</Button>
        </div>
        <div className="w-96 rounded-lg border border-dashed p-6 text-center">
          <p className="font-semibold">This project has no columns yet.</p>
          <p className="mt-2 text-sm text-muted-foreground">Ask a project manager to add them.</p>
        </div>
      </Section>

      <EditColumnDialog
        open={open === "p-edit-shared"}
        name="Done"
        fold={false}
        stage={{ note: sharedNote(SHARED), emails: EMAILS, values: STAGE, showRating: true }}
        onSave={ok}
        onClose={close}
      />
      <EditColumnDialog
        open={open === "p-edit-plain"}
        name="AP7 Development"
        fold
        stage={{ emails: EMAILS, values: { ...STAGE, rating_active: false, rating_template_id: 0 }, showRating: false }}
        onSave={ok}
        onClose={close}
      />
      {open === "p-edit-errors" && (
        <EditColumnDialog
          open
          name="Done"
          fold={false}
          stage={{ emails: EMAILS, values: { ...STAGE, rating_template_id: 0 }, showRating: true }}
          onSave={ok}
          onClose={close}
          demo={{ values: { name: "" }, error: "Give the column a name", ratingError: "Pick the rating email" }}
        />
      )}
      <EditColumnDialog
        open={open === "p-edit-periodic"}
        name="In Progress"
        fold={false}
        stage={{ emails: EMAILS, values: STAGE, showRating: true, periodic: "Asks the customer for a rating every month (set elsewhere)." }}
        onSave={ok}
        onClose={close}
      />
      <DeleteColumnDialog open={open === "p-delete"} name="AP7 Waiting" count={0} project={removeText("delete", "AP7 Waiting", 0, 0, "AnalystP07: columns", undefined)} onDelete={noop} onAddColumn={noop} onClose={close} />
      <DeleteColumnDialog open={open === "p-archive"} name="Tests" count={2} project={removeText("archive", "Tests", 2, 0, "AnalystP07: columns", undefined)} onDelete={noop} onAddColumn={noop} onClose={close} />
      <DeleteColumnDialog
        open={open === "p-archive-shared"}
        name="In Progress"
        count={15}
        project={removeText("archive-shared", "In Progress", 15, 0, "Office Design", SHARED, 11)}
        onDelete={noop}
        onAddColumn={noop}
        onClose={close}
      />
    </>
  );
}

type Open ="edit" | "edit-error" | "edit-prompt" | "edit-phone" | "delete" | "delete-first" | "delete-empty" | "delete-only" | "delete-phone" | undefined;

export function ColumnsGallery() {
  const [open, setOpen] = useState<Open>();
  const close = () => setOpen(undefined);
  const btn = (k: Exclude<Open, undefined>, label: string) => (
    <Button variant="outline" onClick={() => setOpen(k)}>
      {label}
    </Button>
  );
  return (
    <div className="p-6">
      <h2 className="mb-1 text-xl font-semibold">My columns (chunk 07)</h2>
      <p className="mb-6 text-sm text-muted-foreground">Column menu, rename in place, Edit dialog, delete confirmation, Add column.</p>

      <Section title="1. Column header and ⋯ menu">
        <Header>
          <ColumnTitle name="Inbox" canRename onRename={ok} />
          <ColumnMenu name="Inbox" canLeft={false} canRight onFold={noop} onEdit={noop} onLeft={noop} onRight={noop} onDelete={noop} />
        </Header>
        <Header>
          <ColumnTitle name="Today" canRename phone onRename={ok} />
          <ColumnMenu name="Today (phone)" phone canLeft canRight onFold={noop} onEdit={noop} onLeft={noop} onRight={noop} onDelete={noop} />
        </Header>
      </Section>

      <Section title="2. Rename in place">
        <Header>
          <ColumnTitle name="This Week" canRename startEditing onRename={ok} />
        </Header>
        <Header>
          <ColumnTitle name="This Week" canRename startEditing demoError="Give the column a name" onRename={ok} />
        </Header>
      </Section>

      <Section title="3. Edit dialog">
        {btn("edit", "Edit column")}
        {btn("edit-error", "Edit: empty name")}
        {btn("edit-prompt", "Edit: unsaved prompt")}
        {btn("edit-phone", "Edit: phone sheet")}
      </Section>

      <Section title="4-5. Delete">
        {btn("delete", "Delete This Week")}
        {btn("delete-first", "Delete Inbox (first)")}
        {btn("delete-empty", "Delete Cancelled (empty)")}
        {btn("delete-only", "Delete my only column")}
        {btn("delete-phone", "Delete: phone sheet")}
      </Section>

      <Section title="6. + Add column">
        <AddColumn onAdd={ok} open={false} onOpenChange={noop} />
        <AddColumn onAdd={ok} demo={{ value: "Waiting" }} />
        <AddColumn onAdd={ok} demo={{ value: "", error: "Give the column a name" }} />
        <div className="w-[390px] rounded border">
          <AddColumn phone onAdd={ok} demo={{ value: "Waiting" }} />
        </div>
      </Section>

      <ProjectColumnsSection />

      <EditColumnDialog open={open === "edit"} name="This Week" fold={false} onSave={ok} onClose={close} />
      {open === "edit-error" && <EditColumnDialog open name="This Week" fold={false} onSave={ok} onClose={close} demo={{ values: { name: "" }, error: "Give the column a name" }} />}
      {open === "edit-prompt" && <EditColumnDialog open name="This Week" fold={false} onSave={ok} onClose={close} demo={{ values: { fold: true }, prompt: true }} />}
      <EditColumnDialog open={open === "edit-phone"} phone name="Today" fold={false} onSave={ok} onClose={close} />
      <DeleteColumnDialog open={open === "delete"} name="This Week" count={2} to={{ name: "Today", first: false }} onDelete={noop} onAddColumn={noop} onClose={close} />
      <DeleteColumnDialog open={open === "delete-first"} name="Inbox" count={12} to={{ name: "Today", first: true }} onDelete={noop} onAddColumn={noop} onClose={close} />
      <DeleteColumnDialog open={open === "delete-empty"} name="Cancelled" count={0} to={{ name: "Done", first: false }} onDelete={noop} onAddColumn={noop} onClose={close} />
      <DeleteColumnDialog open={open === "delete-only"} name="Inbox" count={1} onDelete={noop} onAddColumn={noop} onClose={close} />
      <DeleteColumnDialog open={open === "delete-phone"} phone name="This Week" count={2} to={{ name: "Today", first: false }} onDelete={noop} onAddColumn={noop} onClose={close} />
    </div>
  );
}
