import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { ArrowLeft, ArrowDown, ArrowUp, ExternalLink, Plus, Repeat, X } from "lucide-react";
import { observer, useCollection, useRecord } from "@vantage-ui/client/react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { idList, shortDate } from "@/lib/format";
import { plainError } from "@/lib/errors";
import { useVersionHistory } from "@/lib/useVersionHistory";
import { TASK_EMPTY, TIME_LOCK, hoursText, linesOf, sameTask, taskArgs, type TaskValues } from "@/lib/taskForm";
import { useRecordForm } from "@/lib/useRecordForm";
import { stateLabel, stagesOf, timeInStage, type Stage } from "@/lib/task";
import { eventsToast, nextOccurrenceText } from "@/lib/project";
import { useMedia } from "@/lib/useMedia";
import { PriorityStars } from "@/components/PriorityStars";
import { AssigneeField, FieldRow, TagField } from "@/components/form/ChipFields";
import { DeadlineField } from "@/components/form/DeadlineField";
import { DescriptionEditor } from "@/components/form/DescriptionEditor";
import { SaveChangesPrompt } from "@/components/form/SaveChangesPrompt";
import { VersionHistory, versionsOf } from "@/components/form/VersionHistory";
import { Chatter } from "@/components/chatter/Chatter";
import { NO_DRAFT, type Draft } from "@/components/chatter/types";
import { useTagOptions } from "@/components/tags/useTagOptions";
import { useToast } from "@/components/Toast";
import { useConfirm } from "@/components/Confirm";
import { colleagueOptions } from "@/lib/people";
import { PROJECT_HOME, TODO_HOME, newTaskPath, projectPath, taskPath } from "@/lib/routes";
import { TaskStateButton } from "./TaskStateButton";
import { TaskMenu } from "./TaskMenu";
import { RatingChip } from "@/components/rating/Rating";
import { ArchivedBanner, CustomerPicker, DetailsLine, MoveNote, ProjectPicker, ReadOnlyRow, SmartChips, TaskLines, TaskTabs, TimeTab, useCustomerSearch, type TabKey } from "./TaskFields";
import { useDb } from "../../db";

// The stage and state picked on the form, saved with the rest (P01).
type Flow = { stage_id?: string; state?: string };

export type PanelFrame = {
  projectName: string;
  order: string[];
  onOpenId: (id: string) => void;
  onClose: () => void;
};

// The board's card order, passed to the full page so its pager walks it (task-page.md).
type PageState = { note?: string; order?: string[] } | null;

// A project task's form: the full page (/project/task/:id, chunk 09; P02 the full form) and,
// from a board, the side panel (P01, task-panel.md). One form, two frames: the panel shows the
// triage fields, the description's first lines and "Open full page"; the page edits the
// description and shows the linked records and tabs. P02: without `id` it is the blank page of
// a new task in `projectId` (Q-F1). Both save explicitly (lib/useRecordForm.ts) with save_task
// or create_task; the ⋮ menu duplicates, archives, deletes and shows the description's versions.
// Spec: agents/chunks/P02-task-form/notes/*.md and mockups/task-page.html.
export const TaskForm = observer(({ id, projectId, newColumns, uid, panel }: { id?: string; projectId?: string; newColumns?: Stage[]; uid: number; panel?: PanelFrame }) => {
  const db = useDb();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const confirm = useConfirm();
  const pageState = location.state as PageState;
  const note = pageState?.note;
  const creating = !id;
  const me = String(uid);
  const phone = useMedia("(max-width: 559px)");
  // Below this the panel's two field columns are too narrow for a label and a value: stacked.
  const panelNarrow = useMedia("(max-width: 639px)");
  const ref = useMemo(() => db.tasks.ref(id ?? "0"), [db, id]);
  const rec = useRecord(ref);
  const task = creating ? undefined : rec.value;
  const people = useCollection(db.people.sort("login", "asc"));
  const meRow = people.items.find((p) => p.id === me);
  const tags = useTagOptions();
  // The projects I may use: the Project picker and a new task's project.
  const projects = useCollection(db.projects.sort("rank", "asc"));
  const [flow, setFlow] = useState<Flow>({});
  const [editorKey, setEditorKey] = useState(0);
  const [draft, setDraft] = useState<Draft>(NO_DRAFT);
  const [tab, setTab] = useState<TabKey>("description");
  const [customerName, setCustomerName] = useState<string | null | undefined>();
  const [created, setCreated] = useState<string | undefined>();

  // A new task: its project's row and stages stand in for the task's.
  const newProject = creating ? projects.items.find((p) => p.id === String(projectId)) : undefined;
  const newStages: Stage[] = creating ? (newColumns ?? []) : [];

  // A new task moved to another project before its first Save keeps what was typed.
  const carried = useRef(false);
  const carry = (location.state as { carry?: Partial<TaskValues> } | null)?.carry;

  // Another task in the same form (the panel's pager): start clean.
  useEffect(() => {
    setFlow({});
    setTab("description");
    setCustomerName(undefined);
  }, [id]);

  const server: TaskValues = useMemo(
    () =>
      task
        ? {
            ...TASK_EMPTY,
            name: task.name ?? "",
            priority: task.priority ?? "0",
            done: task.state === "1_done",
            date_deadline: task.date_deadline,
            user_ids: idList(task.assignee_ids),
            tag_ids: idList(task.tag_ids),
            new_tags: [],
            stage_id: null,
            description: task.description ?? "",
            project_id: task.project_id != null ? String(task.project_id) : "",
            partner_id: task.partner_id != null ? String(task.partner_id) : null,
          }
        : { ...TASK_EMPTY, project_id: String(projectId ?? ""), partner_id: newProject?.allow_billable && newProject.partner_id != null ? String(newProject.partner_id) : null },
    [task, task?.name, task?.priority, task?.state, task?.date_deadline, task?.assignee_ids, task?.tag_ids, task?.description, task?.project_id, task?.partner_id, projectId, newProject?.allow_billable, newProject?.partner_id],
  );

  // The picked stage / state is dropped once the server shows it.
  const stageNowSaved = task ? String(task.stage_id) : String(newProject?.first_stage_id ?? newStages[0]?.id ?? "");
  const flowDirty = creating ? false : (!!flow.stage_id && flow.stage_id !== String(task?.stage_id)) || (!!flow.state && flow.state !== task?.state);

  const form = useRecordForm<TaskValues>({
    server,
    same: sameTask,
    fresh: creating && !created,
    hasContent: (v) => !!v.name.trim(),
    extraDirty: flowDirty,
    // The full page asks before any move away; the panel asks through `leave`. A new task
    // that was just created goes to its own page without asking.
    block: panel || created ? undefined : "path",
    echoOf: { new_tags: "tag_ids" },
    onDiscard: () => {
      setFlow({});
      setEditorKey((k) => k + 1);
      setCustomerName(undefined);
    },
    submit: async (send, v) => {
      if (creating) {
        if (!v.name.trim()) return { ok: false, message: "Give the task a title", field: "name" };
        const args: Record<string, unknown> = taskArgs({ ...send, name: v.name, project_id: v.project_id });
        args.project_id = Number(projectId);
        if (!args.date_deadline) delete args.date_deadline;
        if (!v.description) delete args.description;
        if (!v.partner_id) delete args.partner_id;
        if (flow.stage_id) args.stage_id = Number(flow.stage_id);
        if (flow.state) args.state = flow.state;
        const run = db.run.create_task.start(args as never);
        const out = await run.done;
        if (!out.ok) return { ok: false, message: plainError(run.error?.message, "That didn't work") };
        const value = out.value as { id: number | string; events?: string[] };
        const stageName = (newStages.find((s) => String(s.id) === (flow.stage_id ?? stageNowSaved))?.name) ?? "";
        const words = eventsToast(value.events, stageName, newProject?.partner_name, "Task created: in");
        toast(words ?? "Task created.");
        setCreated(String(value.id));
        return { ok: true };
      }
      const args = taskArgs(send);
      if (flow.stage_id && flow.stage_id !== String(task?.stage_id)) args.stage_id = Number(flow.stage_id);
      if (flow.state && flow.state !== task?.state) args.state = flow.state;
      const model = ref.value;
      if (!model) return { ok: false, message: "This task isn't available to you any more" };
      const run = model.$run.save_task.start(args as never);
      const out = await run.done;
      if (!out.ok) return { ok: false, message: plainError(run.error?.message, "That didn't work") };
      const value = out.value as { events?: string[]; next?: { deadline?: string | null } | null; moved?: { project_name: string } | null } | undefined;
      const stageName = stagesOf(task?.stage_bar).find((s) => String(s.id) === flow.stage_id)?.name ?? "";
      const words = eventsToast(value?.events, stageName, task?.partner_name, "Saved: moved to");
      if (value?.moved) toast(`Moved to ${value.moved.project_name}.`);
      else if (words) toast(words);
      // Closing a repeating task (the user's Q-R2): when the next one is due.
      if (value?.next && flow.state) toast(nextOccurrenceText(stateLabel(flow.state), value.next.deadline, stagesOf(task?.stage_bar)[0]?.name));
      setFlow({});
      setCustomerName(undefined);
      // The panel over the old board closes after a move: the card left that board.
      if (value?.moved && panel) panel.onClose();
      return { ok: true };
    },
  });
  const { values, dirty, save, change, leave } = form;
  useEffect(() => {
    if (!creating || !carry || carried.current) return;
    carried.current = true;
    const rest: Partial<TaskValues> = { ...carry };
    delete rest.project_id;
    delete rest.partner_id;
    change(rest);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A new task lands on its own page once created (README Decisions: land on new entities).
  useEffect(() => {
    if (created) navigate(taskPath(created), { replace: true });
  }, [created, navigate]);

  useEffect(() => {
    if (!task) return;
    setFlow((f) => {
      const n = { ...f };
      if (f.stage_id && String(task.stage_id) === f.stage_id && save.kind === "saved") delete n.stage_id;
      if (f.state && task.state === f.state && save.kind === "saved") delete n.state;
      return n.stage_id === f.stage_id && n.state === f.state ? f : n;
    });
  }, [task, task?.stage_id, task?.state, save.kind]);

  // Keys of the frames: Esc closes the panel, Shift+Enter opens the full page; on the full page
  // J / K (outside a field) walk the board's order.
  const order = panel ? panel.order : pageState?.order;
  const at = id && order ? order.indexOf(id) : -1;
  const goTo = (step: number) => {
    if (!order || at < 0) return;
    const next = order[at + step];
    if (!next) return;
    if (panel) leave(() => panel.onOpenId(next));
    else navigate(taskPath(next), { state: { order } });
  };
  const goRef = useRef(goTo);
  goRef.current = goTo;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const inField = e.target instanceof HTMLElement && !!e.target.closest("input,textarea,select,[contenteditable=true]");
      if (panel && e.key === "Escape" && !document.querySelector("[role=dialog]")) {
        leave(panel.onClose);
      } else if (panel && id && e.shiftKey && e.key === "Enter" && !(e.target instanceof HTMLInputElement)) {
        leave(() => navigate(taskPath(id), { state: { order: panel.order } }));
      } else if (!panel && !inField && !e.altKey && !e.ctrlKey && !e.metaKey && (e.key === "j" || e.key === "k")) {
        goRef.current(e.key === "j" ? 1 : -1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, !!panel]);

  // The version list, read fresh when Version history opens.
  const versions = useVersionHistory((a) => ref.value?.$run.task_description_version.start(a as never), (message) => form.setSave({ kind: "error", message }), "This task isn't available to you any more");

  // The ⋮ actions (duplicate-archive-delete.md).
  const fail = (message: string | undefined) => form.setSave({ kind: "error", message: plainError(message, "That didn't work") });
  async function duplicate() {
    const model = ref.value;
    if (!model) return;
    const run = model.$run.duplicate_task.start({} as never);
    const out = await run.done;
    if (!out.ok) return fail(run.error?.message);
    const copy = String((out.value as { id: number | string }).id);
    toast("Copied.");
    if (panel) panel.onOpenId(copy);
    else navigate(taskPath(copy));
  }
  async function archive() {
    const model = ref.value;
    if (!model) return;
    const run = model.$run.archive_task.start({} as never);
    const out = await run.done;
    if (!out.ok) return fail(run.error?.message);
    const subtaskIds = (out.value as { subtask_ids?: number[] } | undefined)?.subtask_ids ?? [];
    form.discard();
    // Q-F5: at once, with Undo (which brings back the sub-tasks it took along).
    toast("Archived.", () => void model.$run.unarchive_task.start({ subtask_ids: subtaskIds } as never).done);
  }
  async function unarchive() {
    const model = ref.value;
    if (!model) return;
    const run = model.$run.unarchive_task.start({} as never);
    const out = await run.done;
    if (!out.ok) fail(run.error?.message);
  }
  async function remove() {
    const model = ref.value;
    if (!model || !task) return;
    if (task.has_timesheets) {
      await confirm({ title: "This task can't be deleted", body: "Time is logged on this task, so it can't be deleted.", confirm: "OK", alone: true });
      return;
    }
    const subs = Number(task.subtask_count ?? 0);
    const body = subs
      ? `Its ${subs} sub-task${subs === 1 ? "" : "s"}, messages and followers are deleted too. This can't be undone.`
      : "Its messages and followers are deleted too. This can't be undone.";
    if (!(await confirm({ title: `Delete "${task.name ?? ""}"?`, body, confirm: "Delete", cancel: "Keep it", danger: true }))) return;
    // Read before the delete: the record empties once the row is gone.
    const board = projectPath(task.project_id ?? "");
    const run = model.$run.delete_task.start({} as never);
    const out = await run.done;
    if (!out.ok) {
      await confirm({ title: "This task can't be deleted", body: plainError(run.error?.message, "That didn't work"), confirm: "OK", alone: true });
      return;
    }
    form.setEdits({});
    toast("Task deleted.");
    if (panel) panel.onClose();
    else navigate(board, { replace: true });
  }
  function copyLink() {
    if (!id) return;
    void navigator.clipboard?.writeText(`${window.location.origin}${taskPath(id)}`);
    toast("Link copied.");
  }

  const frame = (body: React.ReactNode) =>
    panel ? (
      <>
        <div className="fixed inset-0 z-30 bg-black/20 max-md:hidden" onClick={() => leave(panel.onClose)} aria-hidden />
        <aside aria-label="Task" className="fixed inset-y-0 right-0 z-40 flex w-full flex-col bg-card shadow-xl md:w-[min(760px,92vw)]">
          {body}
        </aside>
      </>
    ) : (
      <div className="flex h-dvh flex-col bg-card">{body}</div>
    );

  if (!creating && (rec.status === "missing" || rec.status === "error")) {
    return frame(
      <div className="mx-auto max-w-3xl p-4">
        <div role="alert" className="rounded-md border bg-accent/40 p-3 text-sm">
          <p>{panel ? "This task was deleted or you can no longer see it." : "This task isn't available to you."}</p>
          <Button size="sm" className="mt-2" onClick={() => (panel ? panel.onClose() : navigate(PROJECT_HOME))}>
            {panel ? "Close" : "Back to Projects"}
          </Button>
        </div>
      </div>,
    );
  }
  if (creating && projects.loadState !== "loading" && !newProject) {
    return frame(
      <div className="mx-auto max-w-3xl p-4">
        <div role="alert" className="rounded-md border bg-accent/40 p-3 text-sm">
          <p>You can't add tasks to this project.</p>
          <Button size="sm" className="mt-2" onClick={() => navigate(PROJECT_HOME)}>
            Back to Projects
          </Button>
        </div>
      </div>,
    );
  }
  if (creating ? !newProject : !task) return frame(<p className="p-4 text-muted-foreground">Loading…</p>);

  const t = task;
  const canEdit = creating ? meRow?.is_project_user === true || meRow?.is_project_manager === true : t?.can_edit === true;
  const archived = t?.active === false;
  const editable = canEdit && !archived;
  const stages = creating ? newStages : stagesOf(t!.stage_bar);
  const savedProject = creating ? String(projectId) : String(t!.project_id ?? "");
  const moving = !creating && values.project_id !== savedProject;
  const picked = moving ? projects.items.find((p) => p.id === values.project_id) : undefined;
  const projectLabel = creating ? newProject?.label : t!.project_name;
  const billable = creating ? newProject?.allow_billable === true : moving ? picked?.allow_billable === true : t!.allow_billable === true;
  const locked = !creating && t!.has_timesheets ? TIME_LOCK : undefined;
  const stageNow = flow.stage_id ?? stageNowSaved;
  const stateNow = flow.state ?? (t ? t.state : "01_in_progress");
  const open = stages.filter((s) => !s.fold || String(s.id) === stageNow);
  const folded = stages.filter((s) => s.fold && String(s.id) !== stageNow);
  const time = t ? timeInStage(t.duration_tracking) : undefined;
  const err = save.kind === "error" ? save : undefined;
  const peopleOpts = colleagueOptions(people.items);
  const customerChanged = !creating && (values.partner_id ?? "") !== (server.partner_id ?? "");
  const shownCustomer = customerName !== undefined ? customerName : moving && !values.partner_id ? null : creating ? newProject?.partner_name : t!.partner_name;
  const changedWords = [
    flowDirty && flow.stage_id && flow.stage_id !== String(t?.stage_id) ? "stage" : undefined,
    flowDirty && flow.state && flow.state !== t?.state ? "state" : undefined,
    ...Object.keys(form.pending())
      .filter((k) => k !== "done" && k !== "stage_id")
      .map((k) => ({ name: "title", user_ids: "assignees", tag_ids: "tags", new_tags: "tags", date_deadline: "deadline", priority: "priority", description: "description", project_id: "project", partner_id: "customer" })[k] ?? k),
  ].filter((x, i, a) => x && a.indexOf(x) === i);
  const descriptionText = (t?.description ?? "").replace(/<(br|\/p|\/li|\/div|\/h\d)[^>]*>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").split("\n").map((l) => l.trim()).filter(Boolean);
  const backTo = savedProject ? projectPath(savedProject) : TODO_HOME;
  const pickStage = (sid: string) => {
    if (!editable || moving) return;
    setFlow((f) => ({ ...f, stage_id: sid }));
    form.setSave({ kind: "pending" });
  };
  const pickProject = (pid: string) => {
    // A new task: the blank page of the other project, with what was typed.
    if (creating) {
      const keep: Partial<TaskValues> = { ...form.editsRef.current };
      form.setEdits({});
      navigate(newTaskPath(pid), { replace: true, state: { carry: keep } });
      return;
    }
    // A customer picked for the old project goes: the new project decides (Discard restores).
    change({ project_id: pid, partner_id: server.partner_id });
    setCustomerName(undefined);
    setFlow((f) => ({ ...f, stage_id: undefined }));
  };
  const menu = !creating && t ? (
    <TaskMenu
      phone={phone}
      archived={archived}
      onDuplicate={canEdit ? () => leave(() => void duplicate()) : undefined}
      onArchive={canEdit ? () => leave(() => void archive()) : undefined}
      onUnarchive={canEdit ? () => void unarchive() : undefined}
      onDelete={canEdit ? () => leave(() => void remove()) : undefined}
      onHistory={panel ? undefined : () => void versions.openHistory()}
      onCopyLink={copyLink}
    />
  ) : null;
  const saveButtons = (
    <>
      <Button size="sm" className={cn(phone && "h-11")} disabled={!dirty || save.kind === "saving" || (creating && !values.name.trim())} onClick={() => void form.flush()} title="Save (Ctrl+S)">
        {save.kind === "saving" ? "Saving…" : "Save"}
      </Button>
      <Button size="sm" variant="outline" className={cn(phone && "h-11")} disabled={!dirty} onClick={form.discard} title="Discard (Alt+J)">
        Discard
      </Button>
    </>
  );

  // The fields, as cells: the panel lays them out in one grid, the page in two columns.
  const projectCell = (
    <MoveNote key="project" projectId={values.project_id} project={picked} stageId={stageNowSaved} stageName={stages.find((s) => String(s.id) === stageNowSaved)?.name} state={t?.state} hadCustomer={!!t?.partner_id}>
      {(noteText) => (
        <ProjectPicker
          value={values.project_id}
          currentLabel={projectLabel}
          options={projects.items.map((p) => ({ id: p.id, label: p.label ?? "" }))}
          onChange={pickProject}
          locked={creating ? undefined : locked}
          disabled={!editable}
          note={moving ? noteText : undefined}
          phone={phone}
        />
      )}
    </MoveNote>
  );
  const assignees = (
    <AssigneeField
      key="assignees"
      ids={values.user_ids}
      people={peopleOpts}
      meId={me}
      confirmingSelf={false}
      onChange={(ids) => change({ user_ids: ids })}
      onRemoveSelf={() => change({ user_ids: values.user_ids.filter((x) => x !== me) })}
      onConfirmSelf={() => {}}
      onKeepSelf={() => {}}
      phone={phone}
    />
  );
  const customer = billable ? (
    <CustomerPicker
      key="customer"
      value={values.partner_id}
      label={shownCustomer}
      onChange={(cid, name) => {
        change({ partner_id: cid });
        setCustomerName(name);
      }}
      locked={locked}
      disabled={!editable}
      phone={phone}
      search={useCustomerSearch}
    />
  ) : null;
  const saleLine =
    billable && !creating ? (
      <ReadOnlyRow key="sol" label="Sales Order Item" value={customerChanged || moving ? undefined : t!.sale_line_label} empty={customerChanged || moving ? "Set by the customer's orders when you save" : "None"} hint="Changed in Sales" phone={phone} />
    ) : null;
  const milestone =
    t && t.allow_milestones && t.milestone_name ? (
      <FieldRow key="milestone" label="Milestone" phone={phone}>
        <span className={cn("min-w-0 truncate py-1 text-sm", t.milestone_late ? "font-semibold text-red-600" : "text-foreground/80")} title={t.milestone_late ? "Its deadline has passed" : "Milestones are picked with the project's milestones"}>
          {t.milestone_name}
          {t.milestone_deadline ? ` · ${shortDate(String(t.milestone_deadline))}` : ""}
          {moving ? " (reset by the move)" : ""}
        </span>
      </FieldRow>
    ) : null;
  const tagsField = <TagField key="tags" ids={values.tag_ids} newTags={values.new_tags} tags={tags.options} onChange={(ids, n) => change({ tag_ids: ids, new_tags: n })} phone={phone} />;
  const deadline = (
    <div key="deadline">
      <DeadlineField value={values.date_deadline} onChange={(d) => change({ date_deadline: d })} phone={phone} />
      {t?.recurrence_label && (
        <p className="-mt-1 px-4 text-xs text-muted-foreground sm:pl-[7.75rem]" title="Changed with repeating tasks">
          <Repeat className="mr-1 inline size-3" />
          Repeats {t.recurrence_label}
        </p>
      )}
    </div>
  );
  const allocated =
    t && t.allow_timesheets ? (
      <ReadOnlyRow key="alloc" label="Allocated time" value={`${hoursText(t.allocated_hours)} (${Math.round(Number(t.progress ?? 0) * 100)}%)`} hint="Changed in Timesheets" phone={phone} />
    ) : null;

  const subtasks = linesOf(t?.subtask_rows);
  const blockers = linesOf(t?.blocker_rows);
  const tabs: { key: TabKey; label: string }[] = [{ key: "description", label: "Description" }];
  if (!creating) {
    tabs.push({ key: "subtasks", label: `Sub-tasks${subtasks.length ? ` ${subtasks.length}` : ""}` });
    if (t!.allow_task_dependencies) tabs.push({ key: "blocked", label: `Blocked by${blockers.length ? ` ${blockers.length}` : ""}` });
    if (t!.allow_timesheets) tabs.push({ key: "time", label: "Time" });
  }

  return frame(
    <>
      {panel ? (
        <header className="flex flex-wrap items-center gap-2 border-b px-3 py-2">
          <span className="text-sm text-muted-foreground">{panel.projectName || t?.project_name} /</span>
          <h2 className="min-w-0 flex-1 truncate font-semibold">
            {values.name}
            {dirty && <span className="ml-2 inline-block size-2 rounded-full bg-amber-500 align-middle" title="Unsaved changes" aria-label="Unsaved changes" />}
          </h2>
          {at >= 0 && (
            <span className="flex items-center gap-1 text-sm text-muted-foreground">
              {at + 1} / {panel.order.length}
              <Button variant="ghost" size="icon" className="size-8" aria-label="Previous task" disabled={at <= 0} onClick={() => goTo(-1)}>
                <ArrowUp className="size-4" />
              </Button>
              <Button variant="ghost" size="icon" className="size-8" aria-label="Next task" disabled={at >= panel.order.length - 1} onClick={() => goTo(1)}>
                <ArrowDown className="size-4" />
              </Button>
            </span>
          )}
          <Button variant="outline" size="sm" onClick={() => leave(() => navigate(taskPath(id!), { state: { order: panel.order } }))} title="Open full page (Shift+Enter)">
            <ExternalLink className="size-4" /> Open full page
          </Button>
          {menu}
          <Button variant="ghost" size="icon" aria-label="Close" onClick={() => leave(panel.onClose)}>
            <X className="size-4" />
          </Button>
        </header>
      ) : (
        <header className="flex flex-wrap items-center gap-2 border-b px-3 py-2">
          <Link to={backTo} className="flex items-center gap-1 text-sm text-muted-foreground hover:underline">
            <ArrowLeft className="size-4" /> {projectLabel ?? "Projects"}
          </Link>
          <span className="text-muted-foreground">/</span>
          <h1 className="min-w-0 flex-1 truncate font-semibold">
            {creating ? values.name || "New task" : values.name}
            {dirty && <span className="ml-2 inline-block size-2 rounded-full bg-amber-500 align-middle" title="Unsaved changes" aria-label="Unsaved changes" />}
          </h1>
          {at >= 0 && order && (
            <span className="flex items-center gap-1 text-sm text-muted-foreground max-sm:hidden" title="J / K">
              {at + 1} / {order.length}
              <Button variant="ghost" size="icon" className="size-8" aria-label="Previous task" disabled={at <= 0} onClick={() => goTo(-1)}>
                <ArrowUp className="size-4" />
              </Button>
              <Button variant="ghost" size="icon" className="size-8" aria-label="Next task" disabled={at >= order.length - 1} onClick={() => goTo(1)}>
                <ArrowDown className="size-4" />
              </Button>
            </span>
          )}
          {!creating && canEdit && (
            <Button size="sm" variant="outline" className={cn(phone && "h-11")} onClick={() => navigate(newTaskPath(savedProject))} title="A new task in this project">
              <Plus className="size-4" /> New
            </Button>
          )}
          {canEdit && !archived && saveButtons}
          {menu}
        </header>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-4xl pb-6">
          {note && <p className="mx-4 mt-3 rounded-md border bg-accent/40 px-3 py-2 text-sm">{note}</p>}
          {archived && <ArchivedBanner onUnarchive={canEdit ? () => void unarchive() : undefined} />}
          {!canEdit && (
            <p role="note" className="mx-4 mt-3 rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground">
              {creating ? "Only project users add tasks." : "You can read this task and discuss it in the chatter; only project users change tasks."}
            </p>
          )}
          {err && (
            <div role="alert" className="mx-4 mt-2 rounded-md border-2 border-destructive p-2 text-sm">
              Not saved: {err.message}
            </div>
          )}
          {!creating && !panel && (
            <SmartChips
              saleOrder={t!.sale_order_name}
              parent={t!.parent_id ? { id: t!.parent_id, name: t!.parent_name } : null}
              subtasks={{ closed: Number(t!.closed_subtask_count ?? 0), all: Number(t!.subtask_count ?? 0) }}
              blocks={Number(t!.dependent_count ?? 0)}
              repeats={t!.recurring_task ? Number(t!.recurring_count ?? 0) : 0}
              onSubtasks={() => setTab("subtasks")}
            />
          )}
          {/* P03: the task's customer ratings, read-only, on the page and in the side panel. */}
          {!creating && (Number(t!.rating_count ?? 0) > 0 || Number(t!.rating_open_count ?? 0) > 0) && (
            <div className="flex flex-wrap gap-1.5 px-4 pt-2">
              <RatingChip taskId={t!.id} avg={t!.rating_avg} count={Number(t!.rating_count ?? 0)} open={Number(t!.rating_open_count ?? 0)} />
            </div>
          )}
          <div className="flex items-center justify-end gap-0 overflow-x-auto px-4 pt-3 text-xs" aria-label="Stage" title={moving ? "The stage follows the new project: save the move first" : undefined}>
            {open.map((s) => {
              const current = String(s.id) === stageNow;
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={!editable || moving}
                  onClick={() => pickStage(String(s.id))}
                  className={cn("-ml-px shrink-0 border px-3 py-1", current ? "bg-primary font-semibold text-primary-foreground" : "text-muted-foreground hover:bg-accent disabled:hover:bg-transparent")}
                  aria-current={current ? "step" : undefined}
                >
                  {s.name}
                  {current && t && String(s.id) === String(t.stage_id) && time ? ` · ${time}` : ""}
                </button>
              );
            })}
            {folded.length > 0 && (
              <select aria-label="More stages" disabled={!editable || moving} className="-ml-px h-[26px] border bg-background px-1 text-muted-foreground" value="" onChange={(e) => e.target.value && pickStage(e.target.value)}>
                <option value="">…</option>
                {folded.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
          </div>
          <fieldset disabled={!editable || save.kind === "saving"} className="m-0 min-w-0 border-0 p-0">
            <div className={cn("flex items-center gap-2 px-4 pt-3", phone && "flex-wrap")}>
              <input
                aria-label="Title"
                placeholder="Task Title..."
                autoFocus={creating}
                value={values.name}
                aria-invalid={(err && !values.name.trim()) || undefined}
                onChange={(e) => change({ name: e.target.value })}
                className={cn("w-full min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-2 py-1 font-semibold outline-none hover:border-border focus:border-ring", phone ? "basis-full text-xl" : "text-2xl")}
              />
              <PriorityStars value={values.priority} onChange={(p) => change({ priority: String(p) })} hover buttonClassName={phone ? "p-2.5" : "p-1"} starClassName={phone ? "size-6" : "size-5"} />
              <TaskStateButton
                state={stateNow}
                labelled
                disabled={!editable}
                onPick={(s) => {
                  setFlow((f) => ({ ...f, state: s }));
                  form.setSave({ kind: "pending" });
                }}
              />
            </div>
            {panel ? (
              // The panel: two columns as one grid, so a row's two fields share its height and
              // every label has the same width. A narrow panel or a phone stacks them.
              (() => {
                const narrow = phone || panelNarrow;
                const cells = narrow
                  ? [projectCell, assignees, customer, milestone, tagsField, deadline]
                  : [projectCell, tagsField, assignees, deadline, customer, milestone, milestone && !customer && <div key="gap" />];
                return <div className={cn("mt-3 grid items-start gap-y-1", narrow ? "grid-cols-1" : "grid-cols-2 gap-x-4")}>{cells.filter(Boolean)}</div>;
              })()
            ) : (
              <div className={cn("mt-3 grid gap-x-6", phone ? "grid-cols-1" : "grid-cols-2")}>
                <div className="flex flex-col gap-1">
                  {projectCell}
                  {milestone}
                  {assignees}
                </div>
                <div className="flex flex-col gap-1">
                  {tagsField}
                  {customer}
                  {saleLine}
                  {deadline}
                  {allocated}
                </div>
              </div>
            )}
          </fieldset>
          {panel && (
            <>
              {(Number(t?.subtask_count ?? 0) > 0 || t?.is_blocked) && (
                <p className="mx-4 mt-1 text-sm text-foreground/80">
                  {[Number(t?.subtask_count ?? 0) > 0 ? `↳ ${t?.closed_subtask_count ?? 0}/${t?.subtask_count} sub-tasks` : undefined, t?.is_blocked ? "Waiting on another task" : undefined].filter(Boolean).join(" · ")}
                </p>
              )}
              <p className="mx-4 mt-1 text-xs text-muted-foreground">Sub-tasks, dependencies and time are on the full page.</p>
            </>
          )}
          {panel ? (
            <section className="mx-4 mt-4 rounded-md border p-3">
              <h3 className="text-sm font-semibold">
                Description <span className="font-normal text-muted-foreground">· first lines</span>
              </h3>
              {descriptionText.length ? (
                <div className="mt-1 text-sm whitespace-pre-line">
                  {descriptionText.slice(0, 8).join("\n")}
                  {descriptionText.length > 8 ? "\n…" : ""}
                </div>
              ) : (
                <p className="mt-1 text-sm text-muted-foreground">No description.</p>
              )}
              <button type="button" className="mt-2 text-sm text-primary underline" onClick={() => leave(() => navigate(taskPath(id!), { state: { order: panel.order } }))}>
                Edit on full page
              </button>
            </section>
          ) : (
            <>
              <TaskTabs tabs={tabs} value={tab} onChange={setTab} phone={phone} />
              {tab === "description" && (
                <div className={cn(phone ? "mt-2" : "")}>
                  <DescriptionEditor key={`${id ?? "new"}-${editorKey}`} value={values.description} onChange={(html) => change({ description: html })} phone={phone} readOnly={!editable} />
                </div>
              )}
              {tab === "subtasks" && <TaskLines rows={subtasks} empty="No sub-tasks." note="Adding and closing sub-tasks comes with sub-tasks." />}
              {tab === "blocked" && <TaskLines rows={blockers} empty="Not waiting on another task." note="Dependencies are changed with task dependencies." project />}
              {tab === "time" && t && <TimeTab allocated={t.allocated_hours} spent={t.effective_hours} remaining={t.remaining_hours} />}
              {!creating && t && meRow?.is_project_manager && (
                <DetailsLine company={t.company_name} created={t.create_date} assigned={t.date_assign} stageChanged={t.date_last_stage_update} daysToAssign={t.working_days_open} daysToClose={t.working_days_close} />
              )}
            </>
          )}
          {creating ? (
            <p className="mx-4 mt-6 border-t-2 pt-3 text-sm text-muted-foreground">Messages and followers appear once the task is saved.</p>
          ) : (
            <div className="mt-4 border-t-2">
              <Chatter resId={id!} uid={uid} draft={draft} onDraft={setDraft} phone={phone} task={{ canWrite: canEdit, projectId: t?.project_id != null ? String(t.project_id) : undefined, projectName: t?.project_name ?? undefined }} />
            </div>
          )}
        </div>
      </div>
      {panel && canEdit && !archived && (
        <footer className="flex flex-wrap items-center gap-2 border-t px-3 py-2">
          {saveButtons}
          <span className="text-xs text-muted-foreground max-md:hidden">Ctrl+S · Esc closes (asks when unsaved)</span>
          {dirty && <span className="ml-auto text-xs text-muted-foreground">Changed: {changedWords.join(", ")}</span>}
        </footer>
      )}
      <SaveChangesPrompt {...form.promptProps()} />
      {versions.open && versions.list && (
        <VersionHistory
          open={versions.open}
          onClose={versions.close}
          versions={versionsOf(versions.list.revisions, versions.list.created, versions.list.createdBy)}
          preloaded={versions.list.first}
          current={values.description}
          load={versions.loadVersion}
          onRestore={(html) => {
            change({ description: html });
            setEditorKey((k) => k + 1);
            setTab("description");
          }}
        />
      )}
    </>,
  );
});
