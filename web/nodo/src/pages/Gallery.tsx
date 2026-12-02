import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { EMPTY, type FormValues, type SaveState } from "@/lib/todoForm";
import { TodoFormView, TodoGone, TodoLoading, type FormViewProps } from "@/components/form/TodoFormView";
import { VersionHistory, versionsOf } from "@/components/form/VersionHistory";
import { DeadlinePicker } from "@/components/form/DeadlineField";
import { MenuPreview } from "@/components/form/TodoMenu";
import { StageBar } from "@/components/form/StageBar";
import { SaveChangesPrompt } from "@/components/form/SaveChangesPrompt";
import { ChatterGallery } from "./ChatterGallery";
import { ActivityGallery } from "./ActivityGallery";
import { TagsGallery } from "./TagsGallery";
import { ColumnsGallery } from "./ColumnsGallery";
import { CalendarGallery } from "./CalendarGallery";
import { ColourGallery } from "./ColourGallery";
import { ProjectGallery } from "./ProjectGallery";
import { TaskFormGallery } from "./TaskFormGallery";
import { MyTasksGallery } from "./MyTasksGallery";
import { AssigneeCell } from "@/components/AssigneeCell";
import { SharedMark } from "@/components/TodoCard";

// /gallery: every form component in every state from the approved wireframes, on sample
// data (no server). Spec: agents/chunks/02-form/mockups/form-panel.html, form-phone.html.

const STAGES = [
  { id: "5", label: "Inbox", fold: false },
  { id: "6", label: "Today", fold: false },
  { id: "7", label: "This Week", fold: false },
  { id: "8", label: "This Month", fold: false },
  { id: "9", label: "Later", fold: false },
  { id: "10", label: "Done", fold: true },
  { id: "11", label: "Cancelled", fold: true },
];
const PEOPLE = [
  { id: "2", name: "Mitchell Admin", login: "admin" },
  { id: "5", name: "Marc Demo", login: "demo" },
  { id: "7", name: "Joel Willis", login: "portal" },
  { id: "8", name: "Sam Newman", login: "sam" },
];
const NAMES = new Map(PEOPLE.map((p) => [p.id, p.name] as const));
const TAGS = [
  { id: "18", label: "AnalystNewTag", color: 3 },
  { id: "11", label: "Office", color: 4 },
  { id: "14", label: "Home", color: 1 },
  { id: "15", label: "Work", color: 9 },
  { id: "20", label: "Windows", color: 7 },
];
const DESC = "<p>Pay the invoice from the printer company.</p><p>Ask Marc about the toner model.</p>";
const BASE: FormValues = { ...EMPTY, name: "Analyst: keywords", priority: "1", user_ids: ["5", "2"], tag_ids: ["18", "11"], stage_id: "5", description: DESC };
const REVISIONS = [
  { revision_id: 2, create_date: new Date(Date.now() - 120_000).toISOString().slice(0, 19), create_uid: 2, create_user_name: "Mitchell Admin" },
  { revision_id: 1, create_date: new Date(Date.now() - 3_600_000).toISOString().slice(0, 19), create_uid: 5, create_user_name: "Marc Demo" },
];
const OLD: Record<number, string> = {
  2: "<p>Pay the invoice from the printer company.</p>",
  1: "",
};

const noop = () => {};

// `start` (optional): the values on screen at first, as if already edited; `init` is what is
// stored. Unsaved changes = the two differ.
function Demo({ init, start, save, ...rest }: { init: FormValues; start?: FormValues; save?: SaveState } & Partial<FormViewProps>) {
  const [values, setValues] = useState(start ?? init);
  const dirty = JSON.stringify(values) !== JSON.stringify(init);
  const [confirming, setConfirming] = useState(!!rest.confirmingSelf);
  return (
    <TodoFormView
      isNew={false}
      archived={false}
      stages={STAGES}
      people={PEOPLE}
      tags={TAGS}
      meId="2"
      pager={{ index: 2, total: 15, onPrev: noop, onNext: noop }}
      menu={{ archived: !!rest.archived, hasHistory: true, onDuplicate: noop, onArchive: noop, onUnarchive: noop, onDelete: noop, onHistory: noop }}
      onRemoveSelf={() => setConfirming(true)}
      onConfirmSelf={() => {
        setConfirming(false);
        setValues((v) => ({ ...v, user_ids: v.user_ids.filter((x) => x !== "2") }));
      }}
      onKeepSelf={() => setConfirming(false)}
      onDiscard={() => setValues(init)}
      onSave={noop}
      onClose={noop}
      dirty={dirty}
      {...rest}
      save={save ?? { kind: "saved" }}
      values={values}
      confirmingSelf={confirming}
      onChange={(patch) => setValues((v) => ({ ...v, ...patch }))}
    />
  );
}

function Frames({ title, note, children }: { title: string; note?: string; children: (phone: boolean) => ReactNode }) {
  return (
    <section className="mb-10">
      <h2 className="text-lg font-semibold">{title}</h2>
      {note && <p className="mb-2 text-sm text-muted-foreground">{note}</p>}
      <div className="flex flex-wrap items-start gap-6">
        <div className="h-[620px] w-[680px] overflow-hidden rounded-lg border shadow-sm">{children(false)}</div>
        <div className="h-[620px] w-[375px] overflow-hidden rounded-[1.5rem] border-4 border-foreground/80 shadow-sm">{children(true)}</div>
      </div>
    </section>
  );
}

export function Gallery() {
  const [history, setHistory] = useState(false);
  const [prompt, setPrompt] = useState(false);
  const [restored, setRestored] = useState<string | undefined>();
  const longName = "Order printer toner for the second floor and check whether the copier on the third floor needs a new drum too";
  return (
    <div className="mx-auto max-w-6xl p-6">
      <h1 className="mb-1 text-2xl font-semibold">To-do form: components</h1>
      <p className="mb-6 text-sm text-muted-foreground">Sample data only; nothing here talks to the server. Each state on a computer (left) and a phone (right).</p>

      <Frames title="Saved" note="The panel over the board: New, breadcrumb, ⋮, Saved, Save (disabled: nothing to save), pager, close. Change anything to see Unsaved changes.">
        {(phone) => <Demo init={BASE} phone={phone} />}
      </Frames>
      <Frames title="Unsaved changes" note="Nothing saves until Save (Alt+S, Ctrl/Cmd+S); Discard (Alt+J) drops the changes. Here: a star and the title changed.">
        {(phone) => <Demo init={BASE} start={{ ...BASE, name: "Analyst: keywords, checked", priority: "2" }} phone={phone} save={{ kind: "pending" }} />}
      </Frames>
      <Frames title="Saving" note="Save pressed: one save_todo, one history line.">
        {(phone) => <Demo init={BASE} start={{ ...BASE, priority: "2" }} phone={phone} save={{ kind: "saving" }} />}
      </Frames>
      <Frames title="Read-only: a follower who isn't an assignee (chunk 05)" note="Opened by its link: the strip, every field disabled, no stage bar, Save, ⋮ or pager. The chatter below stays usable (post, react, bookmark, mark read, unfollow).">
        {(phone) => <Demo init={{ ...BASE, user_ids: ["5"] }} phone={phone} readOnly />}
      </Frames>
      <section className="mb-10">
        <h2 className="text-lg font-semibold">Sharing (chunk 05): the list's Assignees cell and "New · shared by"</h2>
        <p className="mb-2 text-sm text-muted-foreground">
          One assignee shows the name; several show avatars (name on hover). A click opens the picker (colleagues only): ✓ Save or Enter saves, Esc or a click outside discards. The mark shows on a card or row shared with me until I open it.
        </p>
        <div className="flex flex-wrap items-start gap-6">
          <div className="w-56 rounded border p-2"><AssigneeCell ids={["5"]} names={NAMES} people={PEOPLE} meId="2" onSave={async () => undefined} /></div>
          <div className="w-56 rounded border p-2"><AssigneeCell ids={["2", "5", "8"]} names={NAMES} people={PEOPLE} meId="2" onSave={async () => undefined} /></div>
          <div className="w-56 rounded border p-2"><AssigneeCell ids={["2", "5"]} names={NAMES} people={PEOPLE} meId="2" onSave={async () => "Monica Light can't be assigned"} /></div>
          <SharedMark name="Marc Demo" />
          <SharedMark name="An extremely long colleague name that keeps going" />
        </div>
      </section>
      <section className="mb-10">
        <h2 className="text-lg font-semibold">Save changes? (leaving with unsaved changes)</h2>
        <p className="mb-2 text-sm text-muted-foreground">Esc, ×, a click on the board, the pager, New or Duplicate with changes ask first; nothing is saved silently.</p>
        <Button onClick={() => setPrompt(true)}>Show the prompt</Button>
        <SaveChangesPrompt open={prompt} onSave={() => setPrompt(false)} onDiscard={() => setPrompt(false)} onKeepEditing={() => setPrompt(false)} />
      </section>
      <section className="mb-10">
        <h2 className="text-lg font-semibold">⋮ menu</h2>
        <p className="mb-2 text-sm text-muted-foreground">
          Open (drawn in place): with versions, with none yet (disabled with a note instead of Odoo's toast), and on an archived to-do. Click ⋮ in any frame for the live one (a bottom sheet on the phone).
        </p>
        <div className="flex flex-wrap gap-6">
          <MenuPreview archived={false} hasHistory onDuplicate={noop} onArchive={noop} onUnarchive={noop} onDelete={noop} onHistory={noop} />
          <MenuPreview archived={false} hasHistory={false} onDuplicate={noop} onArchive={noop} onUnarchive={noop} onDelete={noop} onHistory={noop} />
          <MenuPreview archived hasHistory onDuplicate={noop} onArchive={noop} onUnarchive={noop} onDelete={noop} onHistory={noop} />
        </div>
      </section>
      <section className="mb-10">
        <h2 className="text-lg font-semibold">Stage bar</h2>
        <p className="mb-2 text-sm text-muted-foreground">Unfolded columns as steps, folded ones (Done, Cancelled) under More…; a folded current column shows as a step; none highlighted on a new to-do. A select on the phone.</p>
        <div className="flex w-[680px] flex-col gap-3 rounded-lg border bg-card pb-3">
          <StageBar stages={STAGES} current="5" onPick={noop} phone={false} />
          <StageBar stages={STAGES} current="10" onPick={noop} phone={false} />
          <StageBar stages={STAGES} current={null} onPick={noop} phone={false} />
        </div>
      </section>
      <Frames title="Removing myself" note="After × on my own chip: the inline confirmation; Remove me becomes an unsaved change that Save sends.">
        {(phone) => <Demo init={BASE} phone={phone} confirmingSelf />}
      </Frames>
      <Frames title="Refused save" note="The server's message; the field it names is marked; Save again or Discard.">
        {(phone) => (
          <Demo init={{ ...BASE, user_ids: ["5", "2", "7"] }} phone={phone} save={{ kind: "error", message: "Joel Willis can't be assigned", field: "user_ids", badId: "7" }} />
        )}
      </Frames>
      <Frames title="Title missing">
        {(phone) => <Demo init={{ ...BASE, name: "" }} phone={phone} save={{ kind: "error", message: "Give the to-do a title", field: "name" }} />}
      </Frames>
      <Frames title="New to-do (/todo/new)" note="Me as the only assignee, no column highlighted; created on Save, and the title is required then.">
        {(phone) => <Demo init={{ ...EMPTY, user_ids: ["2"] }} isNew phone={phone} save={{ kind: "saved" }} />}
      </Frames>
      <Frames title="New to-do saved without a title">
        {(phone) => (
          <Demo
            init={{ ...EMPTY, user_ids: ["2"] }}
            start={{ ...EMPTY, user_ids: ["2"], description: "<p>Buy milk and bread</p>" }}
            isNew
            phone={phone}
            save={{ kind: "error", message: "Give the to-do a title", field: "name" }}
          />
        )}
      </Frames>
      <Frames title="Archived" note="Ribbon; stars and check under the title; ⋮ offers Unarchive.">
        {(phone) => <Demo init={{ ...BASE, name: "Analyst: keywords (copy)" }} archived phone={phone} />}
      </Frames>
      <Frames title="A new tag, pending" note={'Typing "wind": matches, then Create "wind"; a created tag says "new" until the save.'}>
        {(phone) => <Demo init={{ ...BASE, new_tags: [{ name: "Garden" }] }} phone={phone} demo={{ tagText: "wind" }} />}
      </Frames>
      <Frames title="Deadline: past (red), picker" note="Month grid with week numbers, time, eraser and Apply.">
        {(phone) => <Demo init={{ ...BASE, date_deadline: "2026-11-20T09:00:00Z" }} phone={phone} />}
      </Frames>
      <section className="mb-10">
        <h2 className="text-lg font-semibold">Deadline picker</h2>
        <div className="inline-block rounded-md border p-3 shadow-sm">
          <DeadlinePicker value="2026-12-04T10:00:00Z" onApply={noop} onClear={noop} />
        </div>
      </section>
      <Frames title="Long text, many tags and assignees, empty description">
        {(phone) => (
          <Demo
            init={{ ...BASE, name: longName, user_ids: ["5", "2", "8"], tag_ids: ["18", "11", "14", "15", "20"], new_tags: [{ name: "Printer", color: 7 }], description: "" }}
            phone={phone}
          />
        )}
      </Frames>
      <Frames title="Gone / not mine (opened by link)">{(phone) => <TodoGone onBack={noop} phone={phone} />}</Frames>
      <Frames title="Loading">{() => <TodoLoading />}</Frames>

      <section className="mb-10">
        <h2 className="text-lg font-semibold">Version history</h2>
        <p className="mb-2 text-sm text-muted-foreground">Timeline, a version, Show comparison, Restore with the confirmation.</p>
        <Button onClick={() => setHistory(true)}>Open Version history</Button>
        {restored !== undefined && <p className="mt-2 text-sm">Restored: <code>{restored || "(empty)"}</code></p>}
        <VersionHistory
          open={history}
          onClose={() => setHistory(false)}
          versions={versionsOf(REVISIONS, new Date(Date.now() - 7_200_000).toISOString())}
          current={DESC}
          load={async (rev, compare) => {
            await new Promise((r) => setTimeout(r, 300));
            const old = OLD[rev] ?? "";
            return { html: compare ? `<p>Pay the invoice from the printer company.</p><p><ins>Ask </ins><ins>Marc </ins><ins>about </ins><ins>the </ins><ins>toner </ins><ins>model.</ins></p>` : old };
          }}
          onRestore={setRestored}
        />
      </section>
      <ChatterGallery />
      <ActivityGallery />
      <TagsGallery />
      <ColumnsGallery />
      <CalendarGallery />
      <ColourGallery />
      <ProjectGallery />
      <TaskFormGallery />
      <MyTasksGallery />
    </div>
  );
}
