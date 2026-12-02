import { useEffect, useState } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { MENU_STATES, STATE_STYLE, stateLabel as stateWord } from "@/lib/task";
import { useMedia } from "@/lib/useMedia";
import { Sheet, SheetItem } from "@/components/chatter/bits";

// Key D on a focused project card asks that card to open its state menu (the user's Q-B8).
export const STATE_EVENT = "nodo:card-state";
export function openCardState(id: string) {
  window.dispatchEvent(new CustomEvent(STATE_EVENT, { detail: id }));
}

// The state circle (Odoo's project_task_state_selection): one mark per state.
export function StateMark({ state, size = "md" }: { state: string | null | undefined; size?: "md" | "sm" }) {
  const s = STATE_STYLE[state ?? "01_in_progress"] ?? STATE_STYLE["01_in_progress"]!;
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full border-2 font-bold leading-none",
        size === "md" ? "size-6 text-xs" : "size-5 text-[10px]",
        s.ring,
      )}
    >
      {s.mark}
    </span>
  );
}

// The card's state button and its menu (In Progress, Changes Requested, Approved, Cancelled,
// Done): a dropdown on a computer, a bottom sheet on a phone. `onPick` writes at once (a
// board click) or marks the panel dirty (the panel). `cardId` lets key D open it.
export function TaskStateButton({
  state,
  onPick,
  cardId,
  disabled,
  labelled,
}: {
  state: string | null | undefined;
  onPick: (next: string) => void;
  cardId?: string;
  disabled?: boolean;
  labelled?: boolean; // the panel: the word beside the circle
}) {
  const phone = useMedia("(max-width: 767px)");
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!cardId) return;
    const h = (e: Event) => {
      if ((e as CustomEvent<string>).detail === cardId) setOpen(true);
    };
    window.addEventListener(STATE_EVENT, h);
    return () => window.removeEventListener(STATE_EVENT, h);
  }, [cardId]);
  const word = stateWord(state);
  const trigger = (
    <button
      type="button"
      disabled={disabled}
      aria-label={`State: ${word}`}
      title={`State: ${word}`}
      onClick={phone ? () => setOpen(true) : undefined}
      className={cn("flex items-center gap-1.5 rounded-full", labelled ? "border px-2 py-1 text-sm" : "size-11 justify-center md:size-7", disabled && "opacity-60")}
    >
      <StateMark state={state} />
      {labelled && <span>{word}</span>}
    </button>
  );
  const pick = (s: string) => {
    setOpen(false);
    if (s !== state) onPick(s);
  };
  if (disabled) return trigger;
  if (phone)
    return (
      <>
        {trigger}
        <Sheet open={open} onClose={() => setOpen(false)} title="State">
          <p className="border-b px-4 py-3 font-semibold">State</p>
          {MENU_STATES.map((s) => (
            <SheetItem key={s} onClick={() => pick(s)}>
              <StateMark state={s} /> {stateWord(s)} {s === state && "✓"}
            </SheetItem>
          ))}
        </Sheet>
      </>
    );
  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {MENU_STATES.map((s) => (
          <DropdownMenuItem key={s} onSelect={() => pick(s)} aria-checked={s === state} role="menuitemradio">
            <StateMark state={s} size="sm" /> {stateWord(s)} {s === state && <span className="ml-auto">✓</span>}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// The state menu drawn open (the gallery).
export function StateMenuPreview({ state }: { state: string }) {
  return (
    <div role="menu" className="w-56 rounded-md border bg-popover p-1 shadow-sm">
      {MENU_STATES.map((s) => (
        <div key={s} role="menuitemradio" aria-checked={s === state} className="flex items-center gap-2 rounded px-2 py-1.5 text-sm">
          <StateMark state={s} size="sm" /> {stateWord(s)} {s === state && <span className="ml-auto">✓</span>}
        </div>
      ))}
    </div>
  );
}
