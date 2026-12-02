import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useBlocker, useLocation, useNavigate } from "react-router";
import { ArrowLeft, ArrowDown, ArrowUp, ExternalLink, Lock, X } from "lucide-react";
import { observer, useCollection, useRecord } from "@vantage-ui/client/react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { idList, shortDate } from "@/lib/format";
import { plainError } from "@/lib/errors";
import { EMPTY, changed, same, toArgs, unsaved, type Edits, type FormValues, type SaveState } from "@/lib/todoForm";
import { stateLabel, stagesOf, timeInStage } from "@/lib/task";
import { eventsToast, nextOccurrenceText } from "@/lib/project";
import { useMedia } from "@/lib/useMedia";
import { PriorityStars } from "@/components/PriorityStars";
import { AssigneeField, FieldRow, TagField } from "@/components/form/ChipFields";
import { DeadlineField } from "@/components/form/DeadlineField";
import { DescriptionEditor } from "@/components/form/DescriptionEditor";
import { SaveChangesPrompt } from "@/components/form/SaveChangesPrompt";
import { Chatter } from "@/components/chatter/Chatter";
import { NO_DRAFT, type Draft } from "@/components/chatter/types";
import { useTagOptions } from "@/components/tags/useTagOptions";
import { useToast } from "@/components/Toast";
import { colleagueOptions } from "@/lib/people";
import { PROJECT_HOME, TODO_HOME, projectPath, taskPath } from "@/lib/routes";
import { TaskStateButton } from "./TaskStateButton";
import { useDb } from "../../db";

// The stage and state picked on the form, saved with the rest (P01).
type Flow = { stage_id?: string; state?: string };

export type PanelFrame = {
  projectName: string;
  order: string[];
  onOpenId: (id: string) => void;
  onClose: () => void;
};

// A project task's form: the full page (/project/task/:id, chunk 09) and, from a board, the
// side panel (P01, task-panel.md). One form, two frames: the panel shows the triage fields,
// the description's first lines and "Open full page"; the page edits the description. Both
// save explicitly with save_task (stage and state through the board's stage writer), the
// chatter below. Saving tells what the save queued for the customer (Q-B6).
export const TaskForm = observer(({ id, uid, panel }: { id: string; uid: number; panel?: PanelFrame }) => {
  const db = useDb();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const note = (location.state as { note?: string } | null)?.note;
  const me = String(uid);
  const phone = useMedia("(max-width: 559px)");
  // Below this the panel's two field columns are too narrow for a label and a value: stacked.
  const panelNarrow = useMedia("(max-width: 639px)");
  const ref = useMemo(() => db.tasks.ref(id), [db, id]);
  const rec = useRecord(ref);
  const t = rec.value;
  const people = useCollection(db.people.sort("login", "asc"));
  const tags = useTagOptions();
  const [edits, setEdits] = useState<Edits>({});
  const [echo, setEcho] = useState<Edits>({});
  const [flow, setFlow] = useState<Flow>({});
  const [save, setSave] = useState<SaveState>({ kind: "saved" });
  const [editorKey, setEditorKey] = useState(0);
  const [prompt, setPrompt] = useState<{ then: () => void; cancel?: () => void } | undefined>();
  const [draft, setDraft] = useState<Draft>(NO_DRAFT);

  // Another task: start clean.
  useEffect(() => {
    setEdits({});
    setEcho({});
    setFlow({});
    setSave({ kind: "saved" });
  }, [id]);

  const server: FormValues = useMemo(
    () =>
      t
        ? {
            ...EMPTY,
            name: t.name ?? "",
            priority: t.priority ?? "0",
            done: t.state === "1_done",
            date_deadline: t.date_deadline,
            user_ids: idList(t.assignee_ids),
            tag_ids: idList(t.tag_ids),
            new_tags: [],
            stage_id: null,
            description: t.description ?? "",
          }
        : EMPTY,
    [t, t?.name, t?.priority, t?.state, t?.date_deadline, t?.assignee_ids, t?.tag_ids, t?.description],
  );
  useEffect(() => {
    const keys = Object.keys(echo) as (keyof FormValues)[];
    if (keys.length && keys.some((k) => k !== "new_tags" && same(k, echo[k], server[k]))) setEcho({});
  }, [echo, server]);
  // The picked stage / state is dropped once the server shows it.
  useEffect(() => {
    if (!t) return;
    setFlow((f) => {
      const n = { ...f };
      if (f.stage_id && String(t.stage_id) === f.stage_id && save.kind === "saved") delete n.stage_id;
      if (f.state && t.state === f.state && save.kind === "saved") delete n.state;
      return n.stage_id === f.stage_id && n.state === f.state ? f : n;
    });
  }, [t, t?.stage_id, t?.state, save.kind]);
  const values: FormValues = { ...server, ...echo, ...edits };
  const canEdit = t?.can_edit === true;
  const flowDirty = (!!flow.stage_id && flow.stage_id !== String(t?.stage_id)) || (!!flow.state && flow.state !== t?.state);
  const dirty = unsaved({ ...server, ...echo }, edits) || flowDirty;
  const liveDirty = useRef(dirty);
  liveDirty.current = dirty;
  const peopleOpts = colleagueOptions(people.items);

  const change = (patch: Partial<FormValues>) => {
    setEdits((cur) => ({ ...cur, ...patch }));
    setSave({ kind: "pending" });
  };
  const discard = () => {
    setEdits({});
    setFlow({});
    setSave({ kind: "saved" });
    setEditorKey((k) => k + 1);
  };
  async function flush(): Promise<boolean> {
    const send: Record<string, unknown> = toArgs(changed({ ...server, ...echo }, edits));
    delete send.done;
    delete send.stage_id;
    const sentFields = { ...changed({ ...server, ...echo }, edits) };
    if (flow.stage_id && flow.stage_id !== String(t?.stage_id)) send.stage_id = Number(flow.stage_id);
    if (flow.state && flow.state !== t?.state) send.state = flow.state;
    if (!Object.keys(send).length) {
      setEdits({});
      setFlow({});
      setSave({ kind: "saved" });
      return true;
    }
    const model = ref.value;
    if (!model) return false;
    setSave({ kind: "saving" });
    const run = model.$run.save_task.start(send as never);
    const out = await run.done;
    if (!out.ok) {
      setSave({ kind: "error", message: plainError(run.error?.message, "That didn't work") });
      return false;
    }
    delete sentFields.done;
    delete sentFields.stage_id;
    setEcho((cur) => ({ ...cur, ...sentFields }));
    setEdits({});
    setSave({ kind: "saved" });
    const events = (out.value as { events?: string[] } | undefined)?.events;
    const stageName = stagesOf(t?.stage_bar).find((s) => String(s.id) === flow.stage_id)?.name ?? "";
    const words = eventsToast(events, stageName, t?.partner_name, "Saved: moved to");
    if (words) toast(words);
    // Closing a repeating task (the user's Q-R2): when the next one is due.
    const next = (out.value as { next?: { deadline?: string | null } | null } | undefined)?.next;
    if (next && flow.state) toast(nextOccurrenceText(stateLabel(flow.state), next.deadline, stagesOf(t?.stage_bar)[0]?.name));
    return true;
  }
  const flushRef = useRef(flush);
  flushRef.current = flush;
  // Leave the panel (close, page, open the full page): ask first when there are changes.
  const leave = (then: () => void) => {
    if (liveDirty.current) setPrompt({ then });
    else then();
  };
  const leaveRef = useRef(leave);
  leaveRef.current = leave;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.altKey || e.ctrlKey || e.metaKey) && e.code === "KeyS") {
        e.preventDefault();
        void flushRef.current();
      } else if (e.altKey && e.code === "KeyJ") {
        e.preventDefault();
        discard();
      } else if (panel && e.key === "Escape" && !document.querySelector("[role=dialog]")) {
        leaveRef.current(panel.onClose);
      } else if (panel && e.shiftKey && e.key === "Enter" && !(e.target instanceof HTMLInputElement)) {
        leaveRef.current(() => navigate(taskPath(id)));
      }
    };
    const onUnload = (e: BeforeUnloadEvent) => {
      if (!liveDirty.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("beforeunload", onUnload);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, !!panel]);
  // The full page: leaving with changes asks (the panel asks through `leave`).
  const blocker = useBlocker(({ currentLocation, nextLocation }) => !panel && liveDirty.current && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    if (blocker.state === "blocked") setPrompt({ then: () => blocker.proceed?.(), cancel: () => blocker.reset?.() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocker.state]);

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

  if (rec.status === "missing" || rec.status === "error") {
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
  if (!t) return frame(<p className="p-4 text-muted-foreground">Loading…</p>);

  const stages = stagesOf(t.stage_bar);
  const stageNow = flow.stage_id ?? String(t.stage_id);
  const stateNow = flow.state ?? t.state;
  const open = stages.filter((s) => !s.fold || String(s.id) === stageNow);
  const folded = stages.filter((s) => s.fold && String(s.id) !== stageNow);
  const time = timeInStage(t.duration_tracking);
  const err = save.kind === "error" ? save : undefined;
  const ro = (label: string, value: string | null | undefined, empty = "None", hint?: string) => (
    <FieldRow label={label} phone={phone}>
      <span className={cn("flex min-w-0 items-center gap-1 py-1 text-sm", value ? "text-foreground/80" : "text-muted-foreground")} title={hint ?? (panel ? "Change it on the full page" : "Can't be changed here yet")}>
        <span className="truncate">{value || empty}</span> <Lock className="size-3 shrink-0 text-muted-foreground" aria-label="read-only" />
      </span>
    </FieldRow>
  );
  const pickStage = (sid: string) => {
    if (!canEdit) return;
    setFlow((f) => ({ ...f, stage_id: sid }));
    setSave({ kind: "pending" });
  };
  const at = panel ? panel.order.indexOf(id) : -1;
  const changedWords = [
    flowDirty && flow.stage_id && flow.stage_id !== String(t.stage_id) ? "stage" : undefined,
    flowDirty && flow.state && flow.state !== t.state ? "state" : undefined,
    ...Object.keys(changed({ ...server, ...echo }, edits)).filter((k) => k !== "done" && k !== "stage_id").map((k) => ({ name: "title", user_ids: "assignees", tag_ids: "tags", new_tags: "tags", date_deadline: "deadline", priority: "priority", description: "description" })[k] ?? k),
  ].filter((x, i, a) => x && a.indexOf(x) === i);
  const descriptionText = (t.description ?? "").replace(/<(br|\/p|\/li|\/div|\/h\d)[^>]*>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").split("\n").map((l) => l.trim()).filter(Boolean);
  const backTo = t.project_id ? projectPath(t.project_id) : TODO_HOME;

  return frame(
    <>
      {panel ? (
        <header className="flex flex-wrap items-center gap-2 border-b px-3 py-2">
          <span className="text-sm text-muted-foreground">{panel.projectName || t.project_name} /</span>
          <h2 className="min-w-0 flex-1 truncate font-semibold">
            {values.name}
            {dirty && <span className="ml-2 inline-block size-2 rounded-full bg-amber-500 align-middle" title="Unsaved changes" aria-label="Unsaved changes" />}
          </h2>
          {at >= 0 && (
            <span className="flex items-center gap-1 text-sm text-muted-foreground">
              {at + 1} / {panel.order.length}
              <Button variant="ghost" size="icon" className="size-8" aria-label="Previous task" disabled={at <= 0} onClick={() => leave(() => panel.onOpenId(panel.order[at - 1]!))}>
                <ArrowUp className="size-4" />
              </Button>
              <Button variant="ghost" size="icon" className="size-8" aria-label="Next task" disabled={at >= panel.order.length - 1} onClick={() => leave(() => panel.onOpenId(panel.order[at + 1]!))}>
                <ArrowDown className="size-4" />
              </Button>
            </span>
          )}
          <Button variant="outline" size="sm" onClick={() => leave(() => navigate(taskPath(id)))} title="Open full page (Shift+Enter)">
            <ExternalLink className="size-4" /> Open full page
          </Button>
          <Button variant="ghost" size="icon" aria-label="Close" onClick={() => leave(panel.onClose)}>
            <X className="size-4" />
          </Button>
        </header>
      ) : (
        <header className="flex flex-wrap items-center gap-2 border-b px-3 py-2">
          <Link to={backTo} className="flex items-center gap-1 text-sm text-muted-foreground hover:underline">
            <ArrowLeft className="size-4" /> {t.project_name ?? "Projects"}
          </Link>
          <span className="text-muted-foreground">/</span>
          <h1 className="min-w-0 flex-1 truncate font-semibold">{values.name}</h1>
          {canEdit && (
            <>
              <Button size="sm" className={cn(phone && "h-11")} disabled={!dirty || save.kind === "saving"} onClick={() => void flush()} title="Save (Ctrl+S)">
                {save.kind === "saving" ? "Saving…" : "Save"}
              </Button>
              <Button size="sm" variant="outline" className={cn(phone && "h-11")} disabled={!dirty} onClick={discard} title="Discard (Alt+J)">
                Discard
              </Button>
            </>
          )}
        </header>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-4xl pb-6">
          {note && <p className="mx-4 mt-3 rounded-md border bg-accent/40 px-3 py-2 text-sm">{note}</p>}
          {!canEdit && (
            <p role="note" className="mx-4 mt-3 rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground">
              You can read this task and discuss it in the chatter; only Project users change tasks.
            </p>
          )}
          {err && (
            <div role="alert" className="mx-4 mt-2 rounded-md border-2 border-destructive p-2 text-sm">
              Not saved: {err.message}
            </div>
          )}
          <div className="flex items-center justify-end gap-0 overflow-x-auto px-4 pt-3 text-xs" aria-label="Stage">
            {open.map((s) => {
              const current = String(s.id) === stageNow;
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={!canEdit}
                  onClick={() => pickStage(String(s.id))}
                  className={cn("-ml-px shrink-0 border px-3 py-1", current ? "bg-primary font-semibold text-primary-foreground" : "text-muted-foreground hover:bg-accent disabled:hover:bg-transparent")}
                  aria-current={current ? "step" : undefined}
                >
                  {s.name}
                  {current && String(s.id) === String(t.stage_id) && time ? ` · ${time}` : ""}
                </button>
              );
            })}
            {folded.length > 0 && (
              <select
                aria-label="More stages"
                disabled={!canEdit}
                className="-ml-px h-[26px] border bg-background px-1 text-muted-foreground"
                value=""
                onChange={(e) => e.target.value && pickStage(e.target.value)}
              >
                <option value="">…</option>
                {folded.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
          </div>
          <fieldset disabled={!canEdit || save.kind === "saving"} className="m-0 min-w-0 border-0 p-0">
            <div className={cn("flex items-center gap-2 px-4 pt-3", phone && "flex-wrap")}>
              <input
                aria-label="Title"
                placeholder="Task Title..."
                value={values.name}
                aria-invalid={(err && !values.name.trim()) || undefined}
                onChange={(e) => change({ name: e.target.value })}
                className={cn("w-full min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-2 py-1 font-semibold outline-none hover:border-border focus:border-ring", phone ? "basis-full text-xl" : "text-2xl")}
              />
              <PriorityStars value={values.priority} onChange={(p) => change({ priority: String(p) })} hover buttonClassName={phone ? "p-2.5" : "p-1"} starClassName={phone ? "size-6" : "size-5"} />
              <TaskStateButton
                state={stateNow}
                labelled
                disabled={!canEdit}
                onPick={(s) => {
                  setFlow((f) => ({ ...f, state: s }));
                  setSave({ kind: "pending" });
                }}
              />
            </div>
            {panel ? (
              // The panel: two columns (left Assignees, Customer, Milestone; right Tags,
              // Deadline) as one grid, so a row's two fields share its height and every label
              // has the same width: labels and values line up across the columns. A narrow
              // panel or a phone stacks them in reading order.
              (() => {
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
                const customer = <div key="customer">{ro("Customer", t.partner_name)}</div>;
                const milestone = t.milestone_name ? (
                  <FieldRow key="milestone" label="Milestone" phone={phone}>
                    <span className={cn("min-w-0 truncate py-1 text-sm", t.milestone_late ? "font-semibold text-red-600" : "text-foreground/80")} title={t.milestone_late ? "Its deadline has passed" : undefined}>
                      {t.milestone_name}
                      {t.milestone_deadline ? ` · ${shortDate(String(t.milestone_deadline))}` : ""}
                    </span>
                  </FieldRow>
                ) : null;
                const tagsField = <TagField key="tags" ids={values.tag_ids} newTags={values.new_tags} tags={tags.options} onChange={(ids, n) => change({ tag_ids: ids, new_tags: n })} phone={phone} />;
                const deadline = <DeadlineField key="deadline" value={values.date_deadline} onChange={(d) => change({ date_deadline: d })} phone={phone} />;
                const narrow = phone || panelNarrow;
                const cells = narrow
                  ? [assignees, customer, milestone, tagsField, deadline]
                  : [assignees, tagsField, customer, deadline, milestone, milestone && <div key="gap" />];
                return <div className={cn("mt-3 grid items-start gap-y-1", narrow ? "grid-cols-1" : "grid-cols-2 gap-x-4")}>{cells.filter(Boolean)}</div>;
              })()
            ) : (
            <div className={cn("mt-3 grid gap-x-6", phone ? "grid-cols-1" : "grid-cols-2")}>
              <div className="flex flex-col gap-1">
                {ro("Project", t.project_name)}
                <AssigneeField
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
                {ro("Customer", t.partner_name)}
              </div>
              <div className="flex flex-col gap-1">
                <TagField ids={values.tag_ids} newTags={values.new_tags} tags={tags.options} onChange={(ids, n) => change({ tag_ids: ids, new_tags: n })} phone={phone} />
                <DeadlineField value={values.date_deadline} onChange={(d) => change({ date_deadline: d })} phone={phone} />
                {ro("Sales Order Item", t.sale_line_label)}
              </div>
            </div>
            )}
          </fieldset>
          {panel && (
            <>
              {(Number(t.subtask_count ?? 0) > 0 || t.is_blocked) && (
                <p className="mx-4 mt-1 text-sm text-foreground/80">
                  {[Number(t.subtask_count ?? 0) > 0 ? `↳ ${t.closed_subtask_count ?? 0}/${t.subtask_count} sub-tasks` : undefined, t.is_blocked ? "Waiting on another task" : undefined].filter(Boolean).join(" · ")}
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
                <div className="mt-1 text-sm whitespace-pre-line">{descriptionText.slice(0, 8).join("\n")}{descriptionText.length > 8 ? "\n…" : ""}</div>
              ) : (
                <p className="mt-1 text-sm text-muted-foreground">No description.</p>
              )}
              <button type="button" className="mt-2 text-sm text-primary underline" onClick={() => leave(() => navigate(taskPath(id)))}>
                Edit on full page
              </button>
            </section>
          ) : (
            <>
              <h2 className="mx-4 mt-4 border-b text-sm font-semibold">Description</h2>
              <DescriptionEditor key={`${id}-${editorKey}`} value={values.description} onChange={(html) => change({ description: html })} phone={phone} readOnly={!canEdit} />
            </>
          )}
          <div className="mt-4 border-t-2">
            <Chatter todoId={id} uid={uid} draft={draft} onDraft={setDraft} phone={phone} task={{ canWrite: canEdit }} />
          </div>
        </div>
      </div>
      {panel && canEdit && (
        <footer className="flex flex-wrap items-center gap-2 border-t px-3 py-2">
          <Button size="sm" className={cn(phone && "h-11")} disabled={!dirty || save.kind === "saving"} onClick={() => void flush()} title="Save (Ctrl+S)">
            {save.kind === "saving" ? "Saving…" : "Save"}
          </Button>
          <Button size="sm" variant="outline" className={cn(phone && "h-11")} disabled={!dirty} onClick={discard} title="Discard (Alt+J)">
            Discard
          </Button>
          <span className="text-xs text-muted-foreground max-md:hidden">Ctrl+S · Esc closes (asks when unsaved)</span>
          {dirty && <span className="ml-auto text-xs text-muted-foreground">Changed: {changedWords.join(", ")}</span>}
        </footer>
      )}
      <SaveChangesPrompt
        open={!!prompt}
        saving={save.kind === "saving"}
        onKeepEditing={() => {
          prompt?.cancel?.();
          setPrompt(undefined);
        }}
        onDiscard={() => {
          const then = prompt?.then;
          setPrompt(undefined);
          discard();
          liveDirty.current = false;
          then?.();
        }}
        onSave={async () => {
          const p = prompt;
          setPrompt(undefined);
          if (await flushRef.current()) {
            liveDirty.current = false;
            p?.then();
          } else p?.cancel?.();
        }}
      />
    </>,
  );
});
