import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useBlocker, useLocation, useNavigate, useParams } from "react-router";
import { ArrowLeft, Lock } from "lucide-react";
import { observer, useCollection, useRecord } from "@vantage-ui/client/react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { idList } from "@/lib/format";
import { plainError } from "@/lib/errors";
import { EMPTY, changed, same, toArgs, unsaved, type Edits, type FormValues, type SaveState } from "@/lib/todoForm";
import { stagesOf, stateLabel, timeInStage } from "@/lib/task";
import { useMedia } from "@/lib/useMedia";
import { PriorityStars } from "@/components/PriorityStars";
import { AssigneeField, FieldRow, TagField } from "@/components/form/ChipFields";
import { DeadlineField } from "@/components/form/DeadlineField";
import { DescriptionEditor } from "@/components/form/DescriptionEditor";
import { SaveChangesPrompt } from "@/components/form/SaveChangesPrompt";
import { Chatter } from "@/components/chatter/Chatter";
import { NO_DRAFT, type Draft } from "@/components/chatter/types";
import { TagsProvider } from "@/components/tags/TagsProvider";
import { useTagOptions } from "@/components/tags/useTagOptions";
import { useDb } from "../db";
import { colleagueOptions } from "@/lib/people";
import { TODO_HOME } from "@/lib/routes";

// The first task screen (/project/task/:id, chunk 09): where a conversion lands, and the seed of the
// Project area. Title, stars, assignees, tags, deadline and description are edited with the
// to-do form's parts and saved with Save (save_task: Odoo's task tracking); stage, state,
// project, customer and sales order item are shown read-only. The chatter is ours.
// Spec: agents/chunks/09-convert/notes/task-screen.md; mockups/task.html (approved).
export const TaskPage = observer(({ uid }: { uid: number }) => (
  <TagsProvider uid={uid}>
    <TaskCore uid={uid} />
  </TagsProvider>
));

const TaskCore = observer(({ uid }: { uid: number }) => {
  const { id = "0" } = useParams();
  const db = useDb();
  const navigate = useNavigate();
  const location = useLocation();
  const note = (location.state as { note?: string } | null)?.note;
  const me = String(uid);
  const phone = useMedia("(max-width: 559px)");
  const ref = useMemo(() => db.tasks.ref(id), [db, id]);
  const rec = useRecord(ref);
  const t = rec.value;
  const people = useCollection(db.people.sort("login", "asc"));
  const tags = useTagOptions();
  const [edits, setEdits] = useState<Edits>({});
  const [echo, setEcho] = useState<Edits>({});
  const [save, setSave] = useState<SaveState>({ kind: "saved" });
  const [editorKey, setEditorKey] = useState(0);
  const [prompt, setPrompt] = useState<{ then: () => void; cancel?: () => void } | undefined>();
  const [draft, setDraft] = useState<Draft>(NO_DRAFT);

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
  // A saved value stays on screen until the server's copy changes (the to-do form's echo).
  useEffect(() => {
    const keys = Object.keys(echo) as (keyof FormValues)[];
    if (keys.length && keys.some((k) => k !== "new_tags" && same(k, echo[k], server[k]))) setEcho({});
  }, [echo, server]);
  const values: FormValues = { ...server, ...echo, ...edits };
  const canEdit = t?.can_edit === true;
  const dirty = unsaved({ ...server, ...echo }, edits);
  const liveDirty = useRef(dirty);
  liveDirty.current = dirty;

  const peopleOpts = colleagueOptions(people.items);

  const change = (patch: Partial<FormValues>) => {
    setEdits((cur) => ({ ...cur, ...patch }));
    setSave({ kind: "pending" });
  };
  const discard = () => {
    setEdits({});
    setSave({ kind: "saved" });
    setEditorKey((k) => k + 1);
  };
  async function flush(): Promise<boolean> {
    const send = changed({ ...server, ...echo }, edits);
    delete send.done;
    delete send.stage_id;
    if (!Object.keys(send).length) {
      setEdits({});
      setSave({ kind: "saved" });
      return true;
    }
    const model = ref.value;
    if (!model) return false;
    setSave({ kind: "saving" });
    const run = model.$run.save_task.start(toArgs(send) as never);
    const out = await run.done;
    if (!out.ok) {
      setSave({ kind: "error", message: plainError(run.error?.message, "That didn't work") });
      return false;
    }
    setEcho((cur) => ({ ...cur, ...send }));
    setEdits({});
    setSave({ kind: "saved" });
    return true;
  }
  const flushRef = useRef(flush);
  flushRef.current = flush;

  // Save with Ctrl/Cmd+S or Alt+S, Discard with Alt+J; leaving with changes asks first.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.altKey || e.ctrlKey || e.metaKey) && e.code === "KeyS") {
        e.preventDefault();
        void flushRef.current();
      } else if (e.altKey && e.code === "KeyJ") {
        e.preventDefault();
        discard();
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
  }, []);
  const blocker = useBlocker(({ currentLocation, nextLocation }) => liveDirty.current && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    if (blocker.state === "blocked") setPrompt({ then: () => blocker.proceed?.(), cancel: () => blocker.reset?.() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocker.state]);

  if (rec.status === "missing" || rec.status === "error") {
    return (
      <div className="mx-auto max-w-3xl p-4">
        <div role="alert" className="rounded-md border bg-accent/40 p-3 text-sm">
          <p>This task isn't available to you.</p>
          <Button size="sm" className="mt-2" onClick={() => navigate(TODO_HOME)}>
            Back to the board
          </Button>
        </div>
      </div>
    );
  }
  if (!t) return <p className="p-4 text-muted-foreground">Loading…</p>;

  const stages = stagesOf(t.stage_bar);
  const open = stages.filter((s) => !s.fold || String(s.id) === String(t.stage_id));
  const folded = stages.filter((s) => s.fold && String(s.id) !== String(t.stage_id));
  const time = timeInStage(t.duration_tracking);
  const err = save.kind === "error" ? save : undefined;
  const ro = (label: string, value: string | null | undefined, empty = "None") => (
    <FieldRow label={label} phone={phone}>
      <span className={cn("flex items-center gap-1 py-1 text-sm", value ? "text-foreground/80" : "text-muted-foreground")} title="Changed in the Project area (coming next)">
        {value || empty} <Lock className="size-3 text-muted-foreground" aria-label="read-only" />
      </span>
    </FieldRow>
  );

  return (
    <div className="flex h-dvh flex-col bg-card">
      <header className="flex flex-wrap items-center gap-2 border-b px-3 py-2">
        <Link to={TODO_HOME} className="flex items-center gap-1 text-sm text-muted-foreground hover:underline">
          <ArrowLeft className="size-4" /> To-dos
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
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-4xl pb-6">
          {note && <p className="mx-4 mt-3 rounded-md border bg-accent/40 px-3 py-2 text-sm">{note}</p>}
          <p role="note" className="mx-4 mt-3 rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground">
            A project task in {t.project_name}.{" "}
            {canEdit
              ? "Title, stars, assignees, tags, deadline and description are yours to edit; stage, customer, project and sales item come with nodo-4's Project area."
              : "You can read it and discuss it in the chatter; only Project users change tasks."}
          </p>
          {err && (
            <div role="alert" className="mx-4 mt-2 rounded-md border-2 border-destructive p-2 text-sm">
              Not saved: {err.message}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-end gap-0 px-4 pt-3 text-xs" aria-label="Stage (read-only)">
            {open.map((s) => (
              <span key={s.id} className={cn("-ml-px border px-3 py-1", String(s.id) === String(t.stage_id) ? "bg-primary font-semibold text-primary-foreground" : "text-muted-foreground")} aria-current={String(s.id) === String(t.stage_id) ? "step" : undefined}>
                {s.name}
                {String(s.id) === String(t.stage_id) && time ? ` · ${time}` : ""}
              </span>
            ))}
            {folded.length > 0 && (
              <span className="-ml-px border px-3 py-1 text-muted-foreground" title={folded.map((s) => s.name).join(", ")}>
                …
              </span>
            )}
            <Lock className="ml-1 size-3 text-muted-foreground" aria-label="read-only" />
          </div>
          <fieldset disabled={!canEdit} className="m-0 min-w-0 border-0 p-0">
            <div className={cn("flex items-center gap-2 px-4 pt-3", phone && "flex-wrap")}>
              <input
                aria-label="Title"
                placeholder="Task Title..."
                value={values.name}
                aria-invalid={(err && !values.name.trim()) || undefined}
                onChange={(e) => change({ name: e.target.value })}
                className={cn("w-full min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-2 py-1 font-semibold outline-none hover:border-border focus:border-ring", phone ? "text-xl" : "text-2xl")}
              />
              <PriorityStars value={values.priority} onChange={(p) => change({ priority: String(p) })} hover buttonClassName={phone ? "p-2.5" : "p-1"} starClassName={phone ? "size-6" : "size-5"} />
              <span className="flex items-center gap-1 rounded-full border px-3 py-1 text-xs" title="The task's state (read-only until the Project area)">
                {stateLabel(t.state)} <Lock className="size-3 text-muted-foreground" aria-label="read-only" />
              </span>
            </div>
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
                <DeadlineField value={values.date_deadline} onChange={(d) => change({ date_deadline: d })} phone={phone} />
              </div>
              <div className="flex flex-col gap-1">
                <TagField ids={values.tag_ids} newTags={values.new_tags} tags={tags.options} onChange={(ids, n) => change({ tag_ids: ids, new_tags: n })} phone={phone} />
                {ro("Customer", t.partner_name)}
                {ro("Sales Order Item", t.sale_line_label)}
              </div>
            </div>
          </fieldset>
          <h2 className="mx-4 mt-4 border-b text-sm font-semibold">Description</h2>
          <DescriptionEditor key={`${id}-${editorKey}`} value={values.description} onChange={(html) => change({ description: html })} phone={phone} readOnly={!canEdit} />
          <div className="mt-4 border-t-2">
            {/* Ours (chunk 03) on the task, for anyone Odoo lets read it: messages, notes,
                reactions, read marks, Follow / Unfollow, my preferences, editing and pinning;
                other followers for Project users. Activities and files come with Project. */}
            <Chatter todoId={id} uid={uid} draft={draft} onDraft={setDraft} phone={phone} task={{ canWrite: canEdit }} />
          </div>
        </div>
      </div>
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
    </div>
  );
});
