import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { plainError } from "@/lib/errors";
import { useBlocker, useNavigate } from "react-router";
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
import { EMPTY, changed, unsaved, fieldOf, revisionsOf, same, toArgs, type Edits, type Field, type FormValues, type Revision, type SaveState } from "@/lib/todoForm";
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
  // it read (mark_read on the panel's record), and the board hides the mark at once.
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
      void d.$run.mark_read.start({ message_id: Number(mid) }).done;
    }
  }, [rid, d, notices.items, emailNotices.items]);

  // edits: what the user changed and the server hasn't confirmed; echo: what it confirmed,
  // shown until its own copy arrives (no flicker back to the old value).
  // `edits` lives in a ref too, so a save right after a change (Remove me, Esc) sends it.
  const [edits, setEditsState] = useState<Edits>({});
  const editsRef = useRef<Edits>({});
  const setEdits = (next: Edits | ((cur: Edits) => Edits)) => {
    editsRef.current = typeof next === "function" ? next(editsRef.current) : next;
    setEditsState(editsRef.current);
  };
  const [echo, setEcho] = useState<Edits>({});
  const [save, setSave] = useState<SaveState>({ kind: "saved" });
  const [confirmingSelf, setConfirmingSelf] = useState(false);
  const [prompt, setPrompt] = useState<{ then: () => void; cancel?: () => void } | undefined>();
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
  const [history, setHistory] = useState(false);
  const [savedDescription, setSavedDescription] = useState(false); // a version was made here
  const [editorKey, setEditorKey] = useState(0);
  const flying = useRef<Promise<boolean> | null>(null);
  const again = useRef(false);

  // Another to-do in the panel (pager, duplicate): start clean.
  const shown = useRef(rid);
  useEffect(() => {
    if (shown.current === rid) return;
    const fromNew = shown.current === undefined && rid === created;
    shown.current = rid;
    draftOf.current = rid;
    if (fromNew) return; // the new to-do just got its id: keep what is on screen
    setEdits({});
    setEcho({});
    setSave({ kind: "saved" });
    setConfirmingSelf(false);
    setPrompt(undefined);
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

  // A saved value stays on screen until the server's copy changes (ours arriving, or a
  // newer one). Records read by id don't always follow changes live (a to-do that left the
  // board's filter, the description: FEEDBACK.md), so there is no timeout.
  const echoBase = useRef<Partial<Record<Field, unknown>>>({});
  useEffect(() => {
    const keys = Object.keys(echo) as Field[];
    if (!keys.length) return;
    const left: Edits = {};
    for (const k of keys) {
      const base = k === "new_tags" ? echoBase.current.tag_ids : echoBase.current[k];
      const field = k === "new_tags" ? "tag_ids" : k;
      const moved = !same(field, base, server[field]);
      if (!moved) (left as Record<string, unknown>)[k] = echo[k];
    }
    if (Object.keys(left).length !== keys.length) setEcho(left);
  }, [echo, server]);

  const values: FormValues = { ...server, ...echo, ...edits };
  void edits;
  const peopleOpts = colleagueOptions(people.items);
  // Assignees already on it stay shown even when they couldn't be picked now.
  const allPeople = people.items.map(personOption);

  // Latest state for the timers and key handlers.
  const live = useRef({ server, isNew, rid, echo, follower });
  live.current = { server, isNew, rid, echo, follower };
  const current = (): FormValues => ({ ...live.current.server, ...live.current.echo, ...editsRef.current });

  // One save: the changed fields only. Returns whether everything is saved.
  const flush = useCallback(async (): Promise<boolean> => {
    if (flying.current) {
      again.current = true;
      await flying.current;
      return flush();
    }
    const { server: s, isNew: fresh, rid: r, follower: readOnly } = live.current;
    if (readOnly) return true; // a follower changes nothing here (Q-S1)
    const e = editsRef.current;
    const v = current();
    // Compared with what is shown as saved (the server's copy may lag behind our last save).
    const send = fresh ? e : changed({ ...s, ...live.current.echo }, e);
    if (!Object.keys(send).length) {
      if (Object.keys(e).length) setEdits({});
      setSave({ kind: "saved" });
      return true;
    }
    if (fresh && !v.name.trim()) {
      // Created on Save, and the title is required then (Q-F4).
      setSave({ kind: "error", message: "Give the to-do a title", field: "name" });
      return false;
    }
    setSave({ kind: "saving" });
    const job = (async () => {
      let ok: boolean;
      let message = "";
      let newId: string | undefined;
      if (fresh) {
        const args = toArgs({ ...v, stage_id: v.stage_id ?? undefined, description: v.description || undefined } as Edits);
        if (!v.date_deadline) delete args.date_deadline;
        const run = db.run.create_todo.start(args as never);
        const out = await run.done;
        ok = out.ok;
        if (out.ok) newId = String((out.value as { id: number | string }).id);
        else message = plainError(run.error?.message, "That didn't work");
      } else {
        const model = db.todos.ref(r!).value;
        if (!model) {
          ok = false;
          message = "This to-do isn't on your board any more";
        } else {
          const run = model.$run.save_todo.start(toArgs(send) as never);
          const out = await run.done;
          ok = out.ok;
          if (!out.ok) message = plainError(run.error?.message, "That didn't work");
        }
      }
      if (ok) {
        // Keep what the user typed meanwhile; what was sent becomes an echo.
        setEdits((cur) => {
          const left: Edits = {};
          for (const k of Object.keys(cur) as Field[]) if (!same(k, cur[k], (send as Edits)[k])) (left as Record<string, unknown>)[k] = cur[k];
          return left;
        });
        for (const k of Object.keys(send) as Field[]) echoBase.current[k] = live.current.server[k];
        if ((send as Edits).new_tags) echoBase.current.tag_ids = live.current.server.tag_ids;
        setEcho((cur) => ({ ...cur, ...(send as Edits) }));
        if ((send as Edits).description !== undefined && !fresh) setSavedDescription(true);
        if (newId) {
          setCreated(newId);
          onOpenId(newId);
        }
        setSave({ kind: "saved" });
        // Remove me (Q-F2) was confirmed and is part of this save: the to-do leaves my board.
        const sentUsers = (send as Edits).user_ids;
        if (sentUsers && !fresh && !sentUsers.includes(me)) {
          toast(`Removed you from "${v.name}"`);
          onClose();
        }
      } else {
        setSave({ kind: "error", message, ...fieldOf(message, allPeople) });
      }
      return ok;
    })();
    flying.current = job;
    const ok = await job;
    flying.current = null;
    if (again.current) {
      again.current = false;
      return flush();
    }
    return ok;
  }, [db, onOpenId, onClose, allPeople, me, toast]);

  const flushRef = useRef(flush);
  flushRef.current = flush;

  function change(patch: Partial<FormValues>) {
    setEdits((cur) => ({ ...cur, ...patch }));
    setSave((s) => (s.kind === "saving" ? s : { kind: "pending" }));
  }

  function discard() {
    setEdits({});
    setSave({ kind: "saved" });
    setConfirmingSelf(false);
    setEditorKey((k) => k + 1);
  }

  const hasContent = (v: FormValues) =>
    !!(v.name.trim() || v.description || v.tag_ids.length || v.new_tags.length || v.date_deadline || v.priority !== "0" || v.done || v.user_ids.some((x) => x !== me));

  // Changes Save would send. A new to-do counts once anything was typed.
  const isDirty = (): boolean => {
    const v = current();
    if (live.current.isNew) return hasContent(v);
    return unsaved({ ...live.current.server, ...live.current.echo }, editsRef.current);
  };
  const dirty = isDirty();

  // Leaving (Esc, ×, the board, paging, New, Duplicate) never saves silently: with changes it
  // asks first. An unsent chatter message stays as the to-do's draft, so it doesn't ask for it.
  const leave = useCallback((then: () => void) => {
    if (isDirty()) setPrompt({ then });
    else then();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The browser's Back (and Forward) asks too: the router holds the move until the answer.
  const blocker = useBlocker(({ historyAction }) => historyAction === "POP" && isDirty());
  useEffect(() => {
    if (blocker.state === "blocked") setPrompt({ then: () => blocker.proceed?.(), cancel: () => blocker.reset?.() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocker.state]);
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

  // Keys: Esc closes (asking first), Alt+S or Ctrl/Cmd+S saves, Alt+J discards, Alt+N / Alt+P pager.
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
      } else if ((e.altKey || e.ctrlKey || e.metaKey) && e.code === "KeyS") {
        e.preventDefault();
        void flushRef.current();
      } else if (e.altKey && e.code === "KeyJ") {
        e.preventDefault();
        discard();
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

  // Reloading or closing the tab with changes: the browser's own "Leave site?" prompt.
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (!isDirty()) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    setEdits({});
    const out = await t.delete_todo();
    if (out.ok) onClose();
    else setSave({ kind: "error", message: plainError(out.error.message) });
  }
  // The version list, read fresh when Version history opens (see the echo note above).
  const [versionList, setVersionList] = useState<
    { revisions: Revision[]; created: string | null; createdBy: string; first?: { revision: number; html: string } } | undefined
  >();
  async function openHistory() {
    if (!t) return;
    setVersionList(undefined);
    setHistory(true);
    const run = t.$run.description_version.start({} as never);
    const out = await run.done;
    if (out.ok) {
      const v = out.value as { revisions: Revision[]; create_date: string | null; create_user_name: string | null; first_html: string | null };
      const revs = v.revisions ?? [];
      setVersionList({
        revisions: revs,
        created: v.create_date ?? null,
        createdBy: v.create_user_name ?? "",
        first: revs.length && v.first_html != null ? { revision: Number(revs[0]!.revision_id), html: v.first_html } : undefined,
      });
    } else {
      setHistory(false);
      setSave({ kind: "error", message: plainError(run.error?.message, "That didn't work") });
    }
  }
  async function loadVersion(revision: number, compare: boolean) {
    if (!t) return { error: "This to-do isn't on your board any more" };
    const run = t.$run.description_version.start({ revision_id: revision, compare });
    const out = await run.done;
    return out.ok ? { html: (out.value as { html: string }).html } : { error: plainError(run.error?.message, "That didn't work") };
  }

  const chatterOn = !isNew && !!rid && (chatterOpen || phoneScreen);
  const chatter = chatterOn ? <Chatter todoId={rid!} uid={uid} draft={draft} onDraft={setDraft} phone={phoneScreen} follower={follower} /> : undefined;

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
          then?.();
        }}
        onSave={async () => {
          const p = prompt;
          setPrompt(undefined);
          if (await flushRef.current()) p?.then();
          else p?.cancel?.();
        }}
      />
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
          load={loadVersion}
          onRestore={(html) => {
            change({ description: html });
            setEditorKey((k) => k + 1);
          }}
        />
      )}
    </>
  );
});
