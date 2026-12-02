import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { plainError } from "@/lib/errors";
import { useNavigate } from "react-router";
import { observer, useCollection, useRecord } from "@vantage-ui/client/react";
import { useMedia } from "@/lib/useMedia";
import { Chatter } from "@/components/chatter/Chatter";
import { NO_DRAFT, draftDirty, type Draft } from "@/components/chatter/types";

// The unsent chatter message of a to-do, kept in this browser until it is sent or emptied.
const DRAFT_KEY = (id: string) => `nodo.chatterDraft.${id}`;
function loadDraft(id: string | undefined): Draft {
  if (!id) return NO_DRAFT;
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY(id)) ?? "null") as Draft | null;
    return d && d.mode && typeof d.text === "string" ? { mode: d.mode, text: d.text, picked: Array.isArray(d.picked) ? d.picked : [] } : NO_DRAFT;
  } catch {
    return NO_DRAFT;
  }
}
function saveDraft(id: string | undefined, d: Draft) {
  if (!id) return;
  if (draftDirty(d)) localStorage.setItem(DRAFT_KEY(id), JSON.stringify(d));
  else localStorage.removeItem(DRAFT_KEY(id));
}
import { cn } from "@/lib/utils";
import { stageName } from "@/lib/columns";
import { idList } from "@/lib/format";
import { EMPTY, fieldOf, revisionsOf, same, toArgs, type Edits, type FormValues, type Revision } from "@/lib/todoForm";
import { useRecordForm } from "@/lib/useRecordForm";
import { useVersionHistory } from "@/lib/useVersionHistory";
import { TodoFormView, TodoGone, TodoLoading } from "@/components/form/TodoFormView";
import { VersionHistory, versionsOf } from "@/components/form/VersionHistory";
import { SaveChangesPrompt } from "@/components/form/SaveChangesPrompt";
import { deleteText, useConfirm } from "./Confirm";
import { useToast } from "./Toast";
import { useDb } from "../db";
import { markSeen } from "@/lib/seen";
import { useTagOptions } from "@/components/tags/useTagOptions";
import { ConvertDialog } from "@/components/form/ConvertDialog";
import { convertToast, convertedNote, type ConvertResult } from "@/lib/task";
import { Button } from "@/components/ui/button";
import { colleagueOptions, personOption } from "@/lib/people";
import { taskPath } from "@/lib/routes";
import { runOnRecord } from "@/lib/recordActions";


type Props = {
  id: string; // a to-do id, or "new"
  uid: number;
  order: string[]; // the board's or the list's cards, for the pager
  onOpenId: (id: string) => void; // show another to-do in the panel
  onClose: () => void;
  focus?: boolean; // opened by the quick add's "Edit": the cursor goes to the title
  select?: boolean; // opened as a copy just made: the title is selected too
  onDuplicated?: (ids: string[]) => void; // the panel's ⋮ Duplicate: the shell opens the copy
};


// The to-do form as a side panel over the board (a full screen on a phone). Nothing saves
// until Save (Alt+S, Ctrl/Cmd+S); leaving with changes asks "Save changes?" (Q-F1, changed
// by the user 2026-11-28; Q-F5). One Save = one save_todo = one history line.
// Spec: agents/chunks/02-form/notes/open-and-save.md and the approved wireframes.
export const TodoPanel = observer(({ id, uid, order, onOpenId, onClose, focus: focusFromLink, select: selectFromLink, onDuplicated }: Props) => {
  const [focusTitle, setFocusTitle] = useState(1);
  const startNewRef = useRef<() => void>(() => {});
  const db = useDb();
  const confirm = useConfirm();
  const toast = useToast();
  const me = String(uid);

  // A new to-do keeps this panel when it is created: `created` holds its id meanwhile.
  const [created, setCreated] = useState<string | undefined>();
  const isNew = id === "new" && !created;
  const rid = id === "new" ? created : id;

  // A new to-do reads nothing yet ("0" is never a to-do).
  const todoRef = useMemo(() => db.todos.ref(rid ?? "0"), [db, rid]);
  const detailRef = useMemo(() => db.todo_detail.ref(rid ?? "0"), [db, rid]);
  const todo = useRecord(todoRef);
  const detail = useRecord(detailRef);
  const mine = useCollection(db.my_assignments.where({ task_id: Number(rid ?? 0), user_id: uid }));
  const stages = useCollection(db.stages.sort("sequence", "asc"));
  const people = useCollection(db.people.sort("login", "asc"));
  const tags = useTagOptions();

  const t = rid ? todo.value : undefined;
  const d = rid ? detail.value : undefined;
  const navigate = useNavigate();
  const [converting, setConverting] = useState(false);
  // Chunk 09: a to-do that became a project task (here, elsewhere, or in Odoo). Its card leaves
  // `todos` live; the detail record (read by id) is read again to learn its project.
  const seenTodo = useRef(false);
  if (t) seenTodo.current = true;
  useEffect(() => {
    if (rid && !isNew && (todo.status === "missing" || todo.status === "error")) void detailRef.load();
  }, [rid, isNew, todo.status, detailRef]);
  const converted = !isNew && !!rid && !t && d?.project_id != null;
  // Opened by its old link: straight to the task, with a line saying what happened.
  useEffect(() => {
    if (converted && !seenTodo.current && !converting) navigate(taskPath(rid), { replace: true, state: { note: convertedNote(d?.project_name) } });
  }, [converted, rid, d?.project_name, navigate, converting]);
  const isProjectUser = people.items.find((x) => x.id === me)?.is_project_user === true;
  // Q-S1 A (chunk 05): not on my board, but readable by its link: I follow it without being
  // an assignee. The panel opens read-only from the detail record; the chatter stays usable.
  const follower = !isNew && !!rid && !t && (todo.status === "missing" || todo.status === "error") && !!d && !idList(d.assignee_ids).includes(me);
  const src = t ?? (follower ? d : undefined);
  const server: FormValues = useMemo(() => {
    if (!rid || !src) return { ...EMPTY, user_ids: [me] };
    return {
      name: src.name ?? "",
      priority: src.priority ?? "0",
      done: src.state === "1_done",
      date_deadline: src.date_deadline,
      user_ids: idList(src.assignee_ids),
      tag_ids: idList(src.tag_ids),
      new_tags: [],
      stage_id: mine.items[0]?.stage_id != null ? String(mine.items[0]!.stage_id) : null,
      description: d?.description ?? "",
    };
  }, [rid, src, src?.name, src?.priority, src?.state, src?.date_deadline, src?.assignee_ids, src?.tag_ids, mine.items, d?.description, me]);

  // "New · shared by <name>" (Q-S2 A): opening the to-do marks my unread assignment notice on
  // it read (mark_read on the to-do, P05's top-level action), and the board hides the mark at once.
  // The board's own collection (the same query, so no second read).
  const notices = useCollection(db.shared_notices.where({ unread: true }));
  // P01: the same notices for people who read them by email (nodo's events).
  const emailNotices = useCollection(db.email_notices.where({ unread: true }));
  const marked = useRef(new Set<string>());
  useEffect(() => {
    const mineHere = [
      ...notices.items.filter((n) => String(n.task_id) === rid).map((n) => n.mail_message_id),
      ...emailNotices.items.filter((n) => String(n.res_id) === rid).map((n) => n.message_id),
    ];
    if (!rid || !d || !mineHere.length) return;
    markSeen(rid);
    for (const mid of mineHere) {
      const key = `${rid}:${mid}`;
      if (marked.current.has(key) || mid == null) continue;
      marked.current.add(key);
      void runOnRecord(db, { model: "project.task", resId: rid }, "mark_read", { message_id: Number(mid) });
    }
  }, [rid, d, notices.items, emailNotices.items]);

  const [confirmingSelf, setConfirmingSelf] = useState(false);
  // The chatter (chunk 03): an unsent message is kept as a draft per to-do in local storage and
  // restored when the panel reopens (the UX review's fix; it no longer asks on leaving). The
  // chatter's place is remembered (Alt+D), open by default; a right-hand column at 1400 px and
  // wider; always under the form on a phone (Q-C5).
  const [draft, setDraftState] = useState<Draft>(() => loadDraft(id === "new" ? undefined : id));
  const draftOf = useRef(id === "new" ? undefined : id);
  const setDraft = (d: Draft) => {
    saveDraft(draftOf.current, d);
    setDraftState(d);
  };
  const [chatterOpen, setChatterOpen] = useState(() => localStorage.getItem("nodo.chatterOpen") !== "false");
  const toggleChatter = () =>
    setChatterOpen((o) => {
      localStorage.setItem("nodo.chatterOpen", String(!o));
      return !o;
    });
  const wide = useMedia("(min-width: 1400px)");
  const phoneScreen = useMedia("(max-width: 559px)");
  const [savedDescription, setSavedDescription] = useState(false); // a version was made here
  const [editorKey, setEditorKey] = useState(0);
  // Assignees already on it stay shown even when they couldn't be picked now.
  const allPeople = people.items.map(personOption);
  const peopleRef = useRef(allPeople);
  peopleRef.current = allPeople;

  // The form's values, edits, echo, Save, Discard, keys and leave prompt (lib/useRecordForm.ts).
  const hasContent = (v: FormValues) =>
    !!(v.name.trim() || v.description || v.tag_ids.length || v.new_tags.length || v.date_deadline || v.priority !== "0" || v.done || v.user_ids.some((x) => x !== me));
  const form = useRecordForm<FormValues>({
    server,
    same,
    fresh: isNew,
    hasContent,
    readOnly: follower,
    block: "pop",
    echoOf: { new_tags: "tag_ids" },
    onDiscard: () => {
      setConfirmingSelf(false);
      setEditorKey((k) => k + 1);
    },
    // One save: the changed fields only (every field on a new to-do).
    submit: async (send, v) => {
      const fresh = isNew;
      if (fresh && !v.name.trim()) return { ok: false, message: "Give the to-do a title", field: "name" }; // created on Save, the title is required then (Q-F4)
      let message = "";
      let newId: string | undefined;
      if (fresh) {
        const args = toArgs({ ...v, stage_id: v.stage_id ?? undefined, description: v.description || undefined } as Edits);
        if (!v.date_deadline) delete args.date_deadline;
        const run = db.run.create_todo.start(args as never);
        const out = await run.done;
        if (out.ok) newId = String((out.value as { id: number | string }).id);
        else message = plainError(run.error?.message, "That didn't work");
      } else {
        const model = db.todos.ref(rid!).value;
        if (!model) message = "This to-do isn't on your board any more";
        else {
          const run = model.$run.save_todo.start(toArgs(send) as never);
          const out = await run.done;
          if (!out.ok) message = plainError(run.error?.message, "That didn't work");
        }
      }
      if (message) return { ok: false, message, ...fieldOf(message, peopleRef.current) };
      if (send.description !== undefined && !fresh) setSavedDescription(true);
      if (newId) {
        setCreated(newId);
        onOpenId(newId);
      }
      // Remove me (Q-F2) was confirmed and is part of this save: the to-do leaves my board.
      if (send.user_ids && !fresh && !send.user_ids.includes(me)) {
        toast(`Removed you from "${v.name}"`);
        onClose();
      }
      return { ok: true };
    },
  });
  const { save, setSave, change, discard, leave } = form;
  const current = form.current;

  // Another to-do in the panel (pager, duplicate): start clean.
  const shown = useRef(rid);
  useEffect(() => {
    if (shown.current === rid) return;
    const fromNew = shown.current === undefined && rid === created;
    shown.current = rid;
    draftOf.current = rid;
    if (fromNew) return; // the new to-do just got its id: keep what is on screen
    form.reset();
    setConfirmingSelf(false);
    setSavedDescription(false);
    setHistory(false);
    setEditorKey((k) => k + 1);
    setDraftState(loadDraft(rid));
  }, [rid, created]);

  // Opened with the cursor in the title (quick add's Edit, a copy): also when the panel was
  // already open on another to-do.
  useEffect(() => {
    if (focusFromLink) setFocusTitle((n) => n + 1);
  }, [rid, focusFromLink]);

  const values: FormValues = form.values;
  const peopleOpts = colleagueOptions(people.items);
  const dirty = form.dirty;
  const flushRef = form.flushRef;
  const close = useCallback(() => leave(onClose), [leave, onClose]);

  // Pager over the board's order (asks first when there are changes).
  const index = rid ? order.indexOf(rid) : -1;
  const go = useCallback(
    (step: number) => {
      if (!order.length || index < 0) return;
      leave(() => onOpenId(order[(index + step + order.length) % order.length]!));
    },
    [order, index, onOpenId, leave],
  );
  const pager = index >= 0 ? { index, total: order.length, onPrev: () => void go(-1), onNext: () => void go(1) } : undefined;

  // Keys: Esc closes (asking first), Alt+N / Alt+P pager (Save and Discard keys: useRecordForm).
  // The board's own keys stay off while the panel is open (it is a dialog).
  const panelRef = useRef<HTMLDivElement>(null);
  const overlayOpen = useRef(false);
  const toggleChatterRef = useRef(toggleChatter);
  toggleChatterRef.current = toggleChatter;
  useEffect(() => {
    const capture = () => {
      const dialogs = [...document.querySelectorAll("[role=dialog]")].filter((d) => d !== panelRef.current);
      overlayOpen.current = dialogs.length > 0 || !!document.querySelector("[data-radix-popper-content-wrapper]");
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (overlayOpen.current || e.defaultPrevented) return;
        e.preventDefault();
        void close();
      } else if (e.altKey && e.code === "KeyN") {
        e.preventDefault();
        void go(1);
      } else if (e.altKey && e.code === "KeyP") {
        e.preventDefault();
        void go(-1);
      } else if (e.altKey && e.code === "KeyC") {
        e.preventDefault();
        startNewRef.current();
      } else if (e.altKey && e.code === "KeyD") {
        e.preventDefault();
        toggleChatterRef.current();
      }
    };
    window.addEventListener("keydown", capture, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", capture, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [close, go]);

  // Phone: swipe left / right moves through the pager.
  const touch = useRef<{ x: number; y: number } | undefined>(undefined);

  // Remove me (Q-F2): confirmed inline, then part of the pending changes; Save sends it.
  function removeMe() {
    setConfirmingSelf(false);
    const rest = current().user_ids.filter((x) => x !== me);
    if (!rest.length) return setSave({ kind: "error", message: "A to-do needs at least one assignee", field: "user_ids" });
    change({ user_ids: rest });
  }

  startNewRef.current = () => startNew();
  function startNew() {
    leave(() => {
      setCreated(undefined);
      onOpenId("new");
      setFocusTitle((n) => n + 1);
    });
  }

  function duplicate() {
    leave(() => void duplicateNow());
  }
  async function duplicateNow() {
    if (!t) return;
    const run = t.$run.duplicate.start({});
    const out = await run.done;
    const copy = out.ok ? String((out.value as { id: number | string }).id) : undefined;
    if (copy && onDuplicated) onDuplicated([copy]);
    else if (copy) onOpenId(copy);
    else setSave({ kind: "error", message: plainError(run.error?.message, "That didn't work") });
  }
  async function archive(on: boolean) {
    if (!t) return;
    const out = on ? await t.archive() : await t.unarchive();
    if (!out.ok) setSave({ kind: "error", message: plainError(out.error.message) });
    else if (on) toast(`Archived "${t.name ?? ""}"`, () => void t.unarchive());
  }
  async function remove() {
    if (!t) return;
    if (!(await confirm({ title: "Delete to-do", body: deleteText(t.name), confirm: "Delete", cancel: "Keep it", danger: true }))) return;
    form.setEdits({});
    const out = await t.delete_todo();
    if (out.ok) onClose();
    else setSave({ kind: "error", message: plainError(out.error.message) });
  }
  // The version list, read fresh when Version history opens (see the echo note above).
  const versions = useVersionHistory((a) => t?.$run.description_version.start(a as never), (message) => setSave({ kind: "error", message }), "This to-do isn't on your board any more");
  const openHistory = versions.openHistory;
  const versionList = versions.list;
  const history = versions.open;
  const setHistory = (open: boolean) => {
    if (!open) versions.close();
  };

  const chatterOn = !isNew && !!rid && (chatterOpen || phoneScreen);
  const chatter = chatterOn ? <Chatter resId={rid!} uid={uid} draft={draft} onDraft={setDraft} phone={phoneScreen} follower={follower} /> : undefined;

  const revisions = revisionsOf(detail.value?.revisions);
  const detailGone = detail.status === "missing" || detail.status === "error";
  const gone = !isNew && (todo.status === "missing" || todo.status === "error") && !follower && (detailGone || !!d);
  const loading = !isNew && !gone && (!src || detail.status === "loading" || detail.status === "none");

  return (
    <>
      {/* The board stays visible, dimmed; a click on it closes the panel (saving first). */}
      <div className="fixed inset-0 z-30 bg-black/25 max-md:hidden" onClick={close} aria-hidden />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="false"
        aria-label={values.name || "New to-do"}
        className={cn("fixed inset-y-0 right-0 z-40 flex w-full flex-col shadow-2xl md:border-l", wide && chatterOn ? "md:w-[min(1180px,92vw)]" : "md:w-[min(760px,92vw)]")}
        onTouchStart={(e) => {
          const el = e.target as HTMLElement;
          touch.current = el.closest("input,textarea,[contenteditable=true],button,select") ? undefined : { x: e.touches[0]!.clientX, y: e.touches[0]!.clientY };
        }}
        onTouchEnd={(e) => {
          const s = touch.current;
          touch.current = undefined;
          if (!s) return;
          const dx = e.changedTouches[0]!.clientX - s.x;
          const dy = e.changedTouches[0]!.clientY - s.y;
          if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy)) go(dx < 0 ? 1 : -1);
        }}
      >
        {converted ? (
          <div className="flex h-full flex-col bg-card">
            <div className="flex items-center border-b px-3 py-2">
              <h2 className="font-semibold">{d?.name ?? "To-do"}</h2>
            </div>
            <div role="alert" className="mx-4 my-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              <p>{convertedNote(d?.project_name)}</p>
              {dirty && <p className="mt-1">Your changes can't be saved: it is a project task now.</p>}
              <div className="mt-2 flex gap-2">
                <Button size="sm" onClick={() => navigate(taskPath(rid))}>
                  Open the task
                </Button>
                <Button size="sm" variant="outline" onClick={() => (discard(), onClose())}>
                  Discard
                </Button>
              </div>
            </div>
          </div>
        ) : gone ? (
          <TodoGone onBack={onClose} />
        ) : loading ? (
          <TodoLoading />
        ) : (
          <TodoFormView
            isNew={isNew}
            readOnly={follower}
            values={values}
            archived={src?.active === false}
            save={save}
            stages={stages.items.map((s) => ({ id: s.id, label: stageName(s), fold: !!s.fold }))}
            people={peopleOpts.length ? peopleOpts : allPeople}
            tags={tags.options}
            meId={me}
            confirmingSelf={confirmingSelf}
            dirty={dirty}
            pager={pager}
            menu={{
              archived: t?.active === false,
              hasHistory: revisions.length > 0 || savedDescription,
              onDuplicate: () => void duplicate(),
              onArchive: () => void archive(true),
              onUnarchive: () => void archive(false),
              onDelete: () => void remove(),
              onHistory: () => void openHistory(),
              // Project users only, as Odoo; unsaved changes are asked about first (explicit save).
              onConvert: isProjectUser && t ? () => leave(() => setConverting(true)) : undefined,
            }}
            onChange={change}
            onRemoveSelf={() => setConfirmingSelf(true)}
            onConfirmSelf={removeMe}
            onKeepSelf={() => setConfirmingSelf(false)}
            onDiscard={discard}
            onSave={() => void flushRef.current()}
            onClose={close}
            editorKey={`${rid ?? "new"}-${editorKey}`}
            onNew={startNew}
            focusTitle={isNew || focusFromLink ? focusTitle : undefined}
            selectTitle={!isNew && !!selectFromLink}
            chatter={isNew ? undefined : { open: chatterOpen, onToggle: toggleChatter }}
            below={isNew ? <p className="px-4 py-3 text-sm text-muted-foreground">The chatter appears once the to-do has a title.</p> : chatterOn && !wide ? chatter : undefined}
            aside={chatterOn && wide ? chatter : undefined}
          />
        )}
      </div>
      <SaveChangesPrompt {...form.promptProps()} />
      {converting && t && rid && (
        <ConvertDialog
          todoId={rid}
          title={t.name ?? ""}
          userIds={idList(t.assignee_ids)}
          tagIds={idList(t.tag_ids)}
          meId={me}
          people={peopleOpts.length ? peopleOpts : allPeople}
          phone={phoneScreen}
          onClose={() => setConverting(false)}
          onConverted={(r: ConvertResult) => {
            const msg = convertToast(r);
            toast(msg.warn ? `⚠ ${msg.text}` : msg.text);
            navigate(taskPath(r.task_id), { state: { converted: true } });
          }}
        />
      )}
      {t && versionList && (
        <VersionHistory
          open={history}
          onClose={() => setHistory(false)}
          versions={versionsOf(versionList.revisions, versionList.created, versionList.createdBy)}
          preloaded={versionList.first}
          current={values.description}
          load={versions.loadVersion}
          onRestore={(html) => {
            change({ description: html });
            setEditorKey((k) => k + 1);
          }}
        />
      )}
    </>
  );
});
