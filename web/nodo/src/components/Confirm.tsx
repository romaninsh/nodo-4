import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

// `alone`: one button only (a refusal to read, P02).
type Ask = { title: string; body: ReactNode; confirm: string; cancel?: string; danger?: boolean; alone?: boolean };
const Ctx = createContext<(a: Ask) => Promise<boolean>>(async () => false);

// One confirmation dialog for the app: `const ok = await confirm({...})`.
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [ask, setAsk] = useState<(Ask & { resolve: (v: boolean) => void }) | undefined>();
  const confirm = useCallback((a: Ask) => new Promise<boolean>((resolve) => setAsk({ ...a, resolve })), []);
  const close = (v: boolean) => {
    ask?.resolve(v);
    setAsk(undefined);
  };
  return (
    <Ctx.Provider value={confirm}>
      {children}
      <Dialog open={!!ask} onOpenChange={(o) => !o && close(false)}>
        <DialogContent>
          <DialogTitle className="text-lg font-semibold">{ask?.title}</DialogTitle>
          <DialogDescription asChild>
            <div className="mt-2 text-sm text-muted-foreground">{ask?.body}</div>
          </DialogDescription>
          <div className="mt-5 flex justify-end gap-2">
            {!ask?.alone && (
              <Button variant="ghost" onClick={() => close(false)}>
                {ask?.cancel ?? "Cancel"}
              </Button>
            )}
            <Button
              autoFocus
              className={ask?.danger ? "bg-destructive text-white hover:bg-destructive/90" : undefined}
              onClick={() => close(true)}
            >
              {ask?.confirm}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Ctx.Provider>
  );
}

export const useConfirm = () => useContext(Ctx);

// Our delete wording (Q10).
export const deleteText = (title: string | null) =>
  `Delete "${title ?? ""}"? This removes the to-do and its history for everyone on it. You can't undo this.`;
