import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ColumnTitle } from "@/components/columns/ColumnTitle";
import { ColumnMenu } from "@/components/columns/ColumnMenu";
import { AddColumn } from "@/components/columns/AddColumn";
import { DeleteColumnDialog, EditColumnDialog } from "@/components/columns/ColumnDialogs";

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

type Open = "edit" | "edit-error" | "edit-prompt" | "edit-phone" | "delete" | "delete-first" | "delete-empty" | "delete-only" | "delete-phone" | undefined;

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
