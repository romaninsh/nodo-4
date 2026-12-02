import type { ReactNode } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { cn } from "@/lib/utils";

// The one bottom sheet on a phone (long-press actions, ⋮ menus, followers; P04 architecture
// review #4 made it the only one): full width, big targets.
export function Sheet({ open, onClose, title, children, full }: { open: boolean; onClose: () => void; title: string; children: ReactNode; full?: boolean }) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <DialogPrimitive.Content
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 overflow-y-auto rounded-t-xl border bg-card pb-[env(safe-area-inset-bottom)] shadow-lg outline-none",
            full ? "top-0 rounded-none" : "max-h-[85dvh]",
          )}
        >
          <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function SheetItem({ children, onClick, danger, disabled, className }: { children: ReactNode; onClick: () => void; danger?: boolean; disabled?: boolean; className?: string }) {
  return (
    <button
      type="button"
      disabled={disabled}
      className={cn("flex min-h-12 w-full items-center gap-3 border-b px-4 text-left text-base disabled:opacity-50", danger && "font-semibold text-destructive", className)}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
