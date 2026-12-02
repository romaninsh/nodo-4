// One form over a record that saves explicitly (README Decisions: "forms save explicitly"):
// the server's values, the user's edits and the saved values shown until the server's copy
// catches up (echo); dirty; Save (one at a time, a save asked for meanwhile runs after it);
// Discard; Ctrl/Alt+S and Alt+J; the browser's "Leave site?"; the router blocker and the
// Save / Discard / Keep editing prompt. The to-do panel and the task form both use it
// (P01 review #10, P02 task-page.md).
import { useCallback, useEffect, useRef, useState } from "react";
import { useBlocker } from "react-router";

export type SaveStatus<F extends string = string> =
  | { kind: "saved" }
  | { kind: "pending" }
  | { kind: "saving" }
  | { kind: "error"; message: string; field?: F; badId?: string };

export type SubmitResult<F extends string = string> = { ok: true } | { ok: false; message: string; field?: F; badId?: string };

export type RecordFormOptions<V extends object> = {
  // The record's values as the server has them.
  server: V;
  // Is a field's value the same (sets compare as sets, dates as instants)?
  same: (field: keyof V, a: unknown, b: unknown) => boolean;
  // Sends one save: `send` holds the changed fields (every edit on a new record). Runs one
  // at a time.
  submit: (send: Partial<V>, values: V) => Promise<SubmitResult<Extract<keyof V, string>>>;
  // A new record: everything typed is sent, and it is dirty once `hasContent` says so.
  fresh?: boolean;
  hasContent?: (values: V) => boolean;
  // Changes kept outside the fields (the task's picked stage and state) and whether they
  // count as unsaved; `extraSend` says they alone are worth a save.
  extraDirty?: boolean;
  // Nothing is saved (a follower's read-only form): Save does nothing.
  readOnly?: boolean;
  // Which router moves ask first: "pop" (Back / Forward, the panel's frames) or "path" (any
  // move to another page, the full page). Off by default.
  block?: "pop" | "path";
  // Field pairs whose echo follows another field (new tags follow the tag ids).
  echoOf?: Partial<Record<keyof V, keyof V>>;
  // After Discard (the button, Alt+J, the prompt): what the form keeps outside the fields
  // (an editor's key, a picked stage) goes back too.
  onDiscard?: () => void;
};

type Prompt = { then: () => void; cancel?: () => void };

export function useRecordForm<V extends object>(o: RecordFormOptions<V>) {
  type K = keyof V;
  type Edits = Partial<V>;
  const [edits, setEditsState] = useState<Edits>({});
  const editsRef = useRef<Edits>({});
  const setEdits = useCallback((next: Edits | ((cur: Edits) => Edits)) => {
    editsRef.current = typeof next === "function" ? (next as (c: Edits) => Edits)(editsRef.current) : next;
    setEditsState(editsRef.current);
  }, []);
  const [echo, setEcho] = useState<Edits>({});
  const [save, setSave] = useState<SaveStatus<Extract<K, string>>>({ kind: "saved" });
  const [prompt, setPrompt] = useState<Prompt | undefined>();
  const flying = useRef<Promise<boolean> | null>(null);
  const again = useRef(false);
  // The server value each echoed field had when it was saved: the echo goes once it moves.
  const echoBase = useRef<Partial<Record<K, unknown>>>({});

  const live = useRef(o);
  live.current = o;
  const echoRef = useRef(echo);
  echoRef.current = echo;

  const changedOf = (base: V, e: Edits): Edits => {
    const out: Edits = {};
    for (const k of Object.keys(e) as K[]) if (!live.current.same(k, e[k], base[k])) (out as Record<K, unknown>)[k] = e[k];
    return out;
  };
  const saved = (): V => ({ ...live.current.server, ...echoRef.current });
  const current = (): V => ({ ...saved(), ...editsRef.current });

  useEffect(() => {
    const keys = Object.keys(echo) as K[];
    if (!keys.length) return;
    const left: Edits = {};
    for (const k of keys) {
      const field = (o.echoOf?.[k] ?? k) as K;
      const moved = !o.same(field, echoBase.current[field], o.server[field]);
      if (!moved) (left as Record<K, unknown>)[k] = echo[k];
    }
    if (Object.keys(left).length !== keys.length) setEcho(left);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [echo, o.server]);

  const isDirty = (): boolean => {
    const opts = live.current;
    if (opts.readOnly) return false;
    if (opts.fresh) return opts.hasContent ? opts.hasContent(current()) : Object.keys(editsRef.current).length > 0;
    return Object.keys(changedOf(saved(), editsRef.current)).length > 0 || !!opts.extraDirty;
  };
  const dirty = isDirty();

  // The changed fields Save would send now.
  const pending = (): Edits => (live.current.fresh ? editsRef.current : changedOf(saved(), editsRef.current));

  const change = useCallback((patch: Edits) => {
    setEdits((cur) => ({ ...cur, ...patch }));
    setSave((s) => (s.kind === "saving" ? s : { kind: "pending" }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const discard = useCallback(() => {
    setEdits({});
    setSave({ kind: "saved" });
    live.current.onDiscard?.();
  }, [setEdits]);

  // Another record in the same form: start clean.
  const reset = useCallback(() => {
    setEdits({});
    setEcho({});
    echoBase.current = {};
    setSave({ kind: "saved" });
    setPrompt(undefined);
  }, [setEdits]);

  const flush = useCallback(async (): Promise<boolean> => {
    if (flying.current) {
      again.current = true;
      await flying.current;
      return flushRef.current();
    }
    const opts = live.current;
    if (opts.readOnly) return true;
    const send = pending();
    if (!Object.keys(send).length && !opts.extraDirty) {
      if (Object.keys(editsRef.current).length) setEdits({});
      setSave({ kind: "saved" });
      return true;
    }
    setSave({ kind: "saving" });
    const values = current();
    const job = (async () => {
      const out = await opts.submit(send, values);
      if (out.ok) {
        // Keep what the user typed meanwhile; what was sent becomes an echo.
        setEdits((cur) => {
          const left: Edits = {};
          for (const k of Object.keys(cur) as K[]) if (!live.current.same(k, cur[k], send[k])) (left as Record<K, unknown>)[k] = cur[k];
          return left;
        });
        for (const k of Object.keys(send) as K[]) {
          const field = (live.current.echoOf?.[k] ?? k) as K;
          echoBase.current[field] = live.current.server[field];
        }
        setEcho((cur) => ({ ...cur, ...send }));
        setSave({ kind: "saved" });
      } else {
        setSave({ kind: "error", message: out.message, field: out.field, badId: out.badId });
      }
      return out.ok;
    })();
    flying.current = job;
    const ok = await job;
    flying.current = null;
    if (again.current) {
      again.current = false;
      return flushRef.current();
    }
    return ok;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setEdits]);
  const flushRef = useRef(flush);
  flushRef.current = flush;

  // Leaving (close, page, another record) never saves silently: with changes it asks first.
  const leave = useCallback((then: () => void) => {
    if (isDirty()) setPrompt({ then });
    else then();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keys: Alt+S or Ctrl/Cmd+S saves, Alt+J discards. The browser's own prompt on reload.
  const discardRef = useRef(discard);
  discardRef.current = discard;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.altKey || e.ctrlKey || e.metaKey) && e.code === "KeyS") {
        e.preventDefault();
        void flushRef.current();
      } else if (e.altKey && e.code === "KeyJ") {
        e.preventDefault();
        discardRef.current();
      }
    };
    const onUnload = (e: BeforeUnloadEvent) => {
      if (!isDirty()) return;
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
  }, []);

  // The router holds a move until the prompt is answered.
  const blocker = useBlocker(({ historyAction, currentLocation, nextLocation }) => {
    const mode = live.current.block;
    if (!mode || !isDirty()) return false;
    if (mode === "pop") return historyAction === "POP";
    return currentLocation.pathname !== nextLocation.pathname;
  });
  useEffect(() => {
    if (blocker.state === "blocked") setPrompt({ then: () => blocker.proceed?.(), cancel: () => blocker.reset?.() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocker.state]);

  // The props of <SaveChangesPrompt>.
  const promptProps = () => ({
    open: !!prompt,
    saving: save.kind === "saving",
    onKeepEditing: () => {
      prompt?.cancel?.();
      setPrompt(undefined);
    },
    onDiscard: () => {
      const then = prompt?.then;
      setPrompt(undefined);
      discard();
      then?.();
    },
    onSave: async () => {
      const p = prompt;
      setPrompt(undefined);
      if (await flushRef.current()) p?.then();
      else p?.cancel?.();
    },
  });

  return {
    values: { ...o.server, ...echo, ...edits } as V,
    saved: { ...o.server, ...echo } as V,
    edits,
    editsRef,
    setEdits,
    current,
    pending,
    change,
    discard,
    reset,
    flush,
    flushRef,
    dirty,
    isDirty,
    save,
    setSave,
    leave,
    prompt,
    setPrompt,
    promptProps,
  };
}
