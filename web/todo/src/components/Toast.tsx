import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";

type Options = {
  focus?: boolean; // move the keyboard focus to Undo when the toast appears
  onClose?: (undone: boolean) => void; // when it goes: by Undo, by ×, or by time
  label?: string; // the action button's word: "Undo" by default ("Open" after Add a To-Do)
};
type Toast = { id: number; text: string; undo?: () => void } & Options;
type Show = (text: string, undo?: () => void, options?: Options) => void;
const Ctx = createContext<Show>(() => {});

const PLAIN_MS = 5000;
const UNDO_MS = 10000; // a toast with Undo stays 10 s, and longer while Undo has the focus

// Short notices with an optional Undo, bottom centre (a polite live region).
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(1);
  const show = useCallback<Show>((text, undo, options) => {
    const id = next.current++;
    setToasts((t) => [...t.slice(-2), { id, text, undo, ...options }]);
  }, []);
  const close = useCallback((t: Toast, undone: boolean) => {
    setToasts((all) => all.filter((x) => x.id !== t.id));
    t.onClose?.(undone);
  }, []);
  return (
    <Ctx.Provider value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-[70] flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <ToastView key={t.id} toast={t} onClose={(undone) => close(t, undone)} />
        ))}
      </div>
    </Ctx.Provider>
  );
}

function ToastView({ toast: t, onClose }: { toast: Toast; onClose: (undone: boolean) => void }) {
  const undoRef = useRef<HTMLButtonElement>(null);
  const [expired, setExpired] = useState(false);
  const [focused, setFocused] = useState(false);
  const closed = useRef(false);
  const finish = (undone: boolean) => {
    if (closed.current) return;
    closed.current = true;
    onClose(undone);
  };
  useEffect(() => {
    if (t.focus) undoRef.current?.focus();
    const h = window.setTimeout(() => setExpired(true), t.undo ? UNDO_MS : PLAIN_MS);
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (expired && !focused) finish(false);
  });
  return (
    <div role="status" className="pointer-events-auto flex items-center gap-3 rounded-md bg-foreground px-4 py-2 text-sm text-background shadow-lg">
      <span>{t.text}</span>
      {t.undo && (
        <button
          ref={undoRef}
          type="button"
          className="min-h-9 rounded px-2 font-semibold underline outline-none focus-visible:ring-2 focus-visible:ring-background"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={(e) => e.key === "Escape" && finish(false)}
          onClick={() => {
            t.undo!();
            finish(true);
          }}
        >
          {t.label ?? "Undo"}
        </button>
      )}
      {t.undo && (
        <button type="button" aria-label="Dismiss" title="Dismiss" className="flex size-9 items-center justify-center rounded opacity-70 hover:opacity-100" onClick={() => finish(false)}>
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}

export const useToast = () => useContext(Ctx);
