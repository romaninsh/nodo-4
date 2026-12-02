import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { plainError } from "@/lib/errors";
import { observer, useCollection } from "@vantage-ui/client/react";
import { useNavigate } from "react-router";
import { useDb } from "../../db";
import { useToast } from "@/components/Toast";
import { useMedia } from "@/lib/useMedia";
import { idList } from "@/lib/format";
import { todoPath, viewPath } from "@/lib/routes";
import { defaultsFor, isAddTodoKey, isMac, offeredTypes, plainNote, todayYmd, type Act, type ActType, type ActValues } from "@/lib/activities";
import type { ActivityTypes, TodoActivities } from "../../vantage.gen";
import { ScheduleActivityDialog } from "./ScheduleActivityDialog";
import { AddTodoDialog } from "./AddTodoDialog";
import type { ActHandlers } from "./ActivityList";

// Live activities for the whole app: the schedule / edit dialog and Add a To-Do are opened
// from the chatter, the card popover, the activity view and the header; every write is a
// `todos` row action (schedule_activity, edit_activity, cancel_activity, restore_activity,
// mark_activity_done) or the top-level create_todo_from_anywhere.
// Spec: agents/chunks/04-activities/notes/*.md.

type Dialog = { todoId: string; title: string; initial: ActValues; actId?: string; formattedNote?: string | null } | null;
type Hub = {
  types: ActType[] | null; // offered types; null while loading
  allTypes: Map<string, ActType>;
  names: Map<string, string>;
  toAct: (r: TodoActivities) => Act;
  handlersFor: (todoId: string) => ActHandlers;
  schedule: (todoId: string, typeId?: string) => void;
  addTodo: () => void;
};
const Ctx = createContext<Hub | null>(null);
export const useActivityHub = () => useContext(Ctx);

const typeOf = (t: ActivityTypes): ActType => ({
  id: t.id,
  label: t.label ?? "",
  summary: t.summary_label,
  sequence: t.sequence ?? 0,
  delayCount: t.delay_count ?? 0,
  delayUnit: t.delay_unit ?? "days",
  delayFrom: t.delay_from ?? "previous_activity",
  icon: t.icon,
  category: t.category,
  resModel: t.res_model,
  active: t.active === true,
  suggestedNextId: t.suggested_next_type_id == null ? null : String(t.suggested_next_type_id),
  defaultUserId: t.default_user_id == null ? null : String(t.default_user_id),
  defaultNote: t.default_note_label,
});

type RunResult = { ok: boolean; value?: unknown; error?: string };

export const ActivityHub = observer(({ uid, children }: { uid: number; children: ReactNode }) => {
  const db = useDb();
  const toast = useToast();
  const navigate = useNavigate();
  const phone = useMedia("(max-width: 767px)");
  const me = String(uid);
  const typeRows = useCollection(db.activity_types.sort("sequence", "asc"));
  const people = useCollection(db.people.sort("login", "asc"));
  const names = new Map(people.items.map((p) => [p.id, p["partner.name"] ?? p.login ?? p.id] as const));
  const allTypes = new Map(typeRows.items.map((t) => [t.id, typeOf(t)] as const));
  const loaded = typeRows.loadState === "complete" || typeRows.loadState === "partial";
  const types = loaded ? offeredTypes([...allTypes.values()]) : null;

  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState<"save" | "done" | null>(null);
  const [error, setError] = useState<string | undefined>();
  const [adding, setAdding] = useState(false);

  const toAct = useCallback(
    (r: TodoActivities): Act => {
      const t = r.activity_type_id == null ? undefined : allTypes.get(String(r.activity_type_id));
      return {
        id: r.id,
        todoId: String(r.res_id),
        typeId: r.activity_type_id == null ? null : String(r.activity_type_id),
        typeLabel: r["activity_type.label"] ?? t?.label ?? "",
        icon: r["activity_type.icon"] ?? t?.icon ?? null,
        summary: r.summary,
        note: r.note,
        deadline: (r.date_deadline ?? todayYmd()).slice(0, 10),
        userId: r.user_id == null ? null : String(r.user_id),
        userName: names.get(String(r.user_id)) ?? "",
        createdBy: names.get(String(r.create_uid)) ?? "",
        createdAt: r.create_date,
      };
    },
    [allTypes, names],
  );

  async function run(todoId: string, action: string, args: Record<string, unknown>): Promise<RunResult> {
    const ref = db.todos.ref(todoId);
    const model = ref.value ?? (await ref.load());
    if (!model) return { ok: false, error: "This to-do isn't on your board any more" };
    const r = (model.$run as unknown as Record<string, { start: (a: unknown) => { done: Promise<{ ok: boolean; value?: unknown }>; error?: { message?: string } } }>)[action]!.start(args);
    const out = await r.done;
    return out.ok ? { ok: true, value: out.value } : { ok: false, error: plainError(r.error?.message, "That didn't work") };
  }

  const assigneesOf = (todoId: string) => {
    const t = db.todos.ref(todoId).value;
    const ids = t ? idList(t.assignee_ids) : [me];
    return ids.map((id) => ({ id, name: names.get(id) ?? "" }));
  };

  const schedule = useCallback(
    (todoId: string, typeId?: string) => {
      const t = (typeId && allTypes.get(typeId)) || types?.[0];
      const d = t ? defaultsFor(t, todayYmd()) : { summary: "", deadline: todayYmd(), userId: null };
      setError(undefined);
      setDialog({ todoId, title: "Schedule Activity", initial: { typeId: t?.id ?? "", summary: d.summary, deadline: d.deadline, userId: d.userId ?? me, noteText: "" } });
    },
    [types, allTypes, me],
  );

  const edit = (a: Act) => {
    const plain = plainNote(a.note);
    setError(undefined);
    setDialog({
      todoId: a.todoId,
      title: "Edit Activity",
      actId: a.id,
      formattedNote: plain === null ? a.note : null,
      initial: { typeId: a.typeId ?? "", summary: a.summary ?? "", deadline: a.deadline, userId: a.userId ?? me, noteText: plain ?? "" },
    });
  };

  const cancel = async (a: Act) => {
    const r = await run(a.todoId, "cancel_activity", { activity_id: Number(a.id) });
    if (!r.ok) return toast(`Couldn't cancel: ${r.error}`);
    const restore = (r.value as { restore?: unknown } | undefined)?.restore;
    toast("Activity cancelled", () => {
      void run(a.todoId, "restore_activity", { activity: restore }).then((x) => !x.ok && toast(`Couldn't undo: ${x.error}`));
    });
  };

  const done = async (a: Act, feedback: string, next: boolean) => {
    const r = await run(a.todoId, "mark_activity_done", { activity_id: Number(a.id), feedback, schedule_next: next });
    if (!r.ok) return r.error;
    const n = (r.value as { next?: { activity_type_id: number; summary: string; date_deadline: string; user_id: number } } | undefined)?.next;
    if (next && n) {
      setError(undefined);
      setDialog({ todoId: a.todoId, title: "Schedule the next activity", initial: { typeId: String(n.activity_type_id), summary: n.summary, deadline: n.date_deadline, userId: String(n.user_id), noteText: "" } });
    }
    return undefined;
  };

  const handlersFor = (todoId: string): ActHandlers => ({
    onDone: (a, f) => done(a, f, false),
    onDoneNext: (a, f) => done(a, f, true),
    onEdit: edit,
    onCancel: (a) => void cancel(a),
    onSchedule: () => schedule(todoId),
  });

  async function save(v: ActValues, markDone: boolean) {
    if (!dialog) return;
    setBusy(markDone ? "done" : "save");
    setError(undefined);
    let r: RunResult;
    if (dialog.actId) {
      const args: Record<string, unknown> = { activity_id: Number(dialog.actId), activity_type_id: Number(v.typeId), summary: v.summary, date_deadline: v.deadline, user_id: Number(v.userId) };
      if (!dialog.formattedNote) args.note_text = v.noteText;
      r = await run(dialog.todoId, "edit_activity", args);
      if (r.ok && markDone) r = await run(dialog.todoId, "mark_activity_done", { activity_id: Number(dialog.actId) });
    } else {
      r = await run(dialog.todoId, "schedule_activity", { activity_type_id: Number(v.typeId), summary: v.summary, date_deadline: v.deadline, user_id: Number(v.userId), note_text: v.noteText, done: markDone });
    }
    setBusy(null);
    if (!r.ok) setError(r.error);
    else setDialog(null);
  }

  async function addTodo(v: { summary: string; deadline: string; noteText: string }) {
    const r = db.run.create_todo_from_anywhere.start({ summary: v.summary, date_deadline: v.deadline, note_text: v.noteText });
    const out = await r.done;
    if (!out.ok) return plainError(r.error?.message, "Couldn't add the to-do");
    const res = out.value as { id?: number | string; message?: string };
    setAdding(false);
    toast(res.message ?? "Your to-do has been successfully added to your pipeline.", () => navigate(res.id === undefined ? viewPath("board") : todoPath(res.id)), { label: "Open" });
    return undefined;
  }

  // Alt+Shift+T (Ctrl+Shift+T on a Mac) on every screen, as Odoo.
  useEffect(() => {
    const mac = isMac();
    const onKey = (e: KeyboardEvent) => {
      if (!isAddTodoKey(e, mac)) return;
      e.preventDefault();
      setAdding(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const hub: Hub = { types, allTypes, names, toAct, handlersFor, schedule, addTodo: () => setAdding(true) };
  return (
    <Ctx.Provider value={hub}>
      {children}
      {dialog && (
        <ScheduleActivityDialog
          open
          title={dialog.title}
          types={types}
          assignees={assigneesOf(dialog.todoId)}
          meId={me}
          initial={dialog.initial}
          formattedNote={dialog.formattedNote}
          today={todayYmd()}
          error={error}
          busy={busy}
          onSave={(v) => void save(v, false)}
          onMarkDone={(v) => void save(v, true)}
          onCancelActivity={
            dialog.actId
              ? () => {
                  const id = dialog.actId!;
                  const tid = dialog.todoId;
                  setDialog(null);
                  void cancel({ id, todoId: tid } as Act);
                }
              : undefined
          }
          onClose={() => setDialog(null)}
          phone={phone}
        />
      )}
      <AddTodoDialog open={adding} meName={names.get(me) ?? ""} onAdd={addTodo} onClose={() => setAdding(false)} phone={phone} />
    </Ctx.Provider>
  );
});
