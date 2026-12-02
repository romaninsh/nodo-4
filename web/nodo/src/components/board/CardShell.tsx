import { useState, type DragEvent, type HTMLAttributes, type ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { colorHex } from "@/lib/palette";

// The drag payload of a board card (To-do's name, kept so a drag between old and new code
// never breaks).
export const CARD_DRAG = "text/todo";

// The card colour as a 4 px line down the left edge, inside the rounded corner (none for
// "No colour"). Its parent is `relative overflow-hidden`.
export function ColorLine({ color, className }: { color: number | null | undefined; className?: string }) {
  const hex = colorHex(color);
  if (!hex) return null;
  return <span aria-hidden data-color-line className={cn("pointer-events-none absolute inset-y-0 left-0 w-1", className)} style={{ backgroundColor: hex }} />;
}

// What every board card shares (P01, shared-board.md): focus ring, drag source, the drop-after
// line, the colour line, dimming of closed cards and the "just added" highlight. A click or
// Enter on the card (not on its buttons or menus) opens it. The card's own lines are
// `children` (dimmed with it) and its footer `footer` (dims its own parts).
export function CardShell({
  id,
  label,
  color,
  dim,
  fresh,
  focused,
  onFocusCard,
  onOpen,
  onDropAfter,
  extra,
  children,
  footer,
}: {
  id: string;
  label: string;
  color: number | null | undefined;
  dim: boolean;
  fresh: boolean;
  focused?: boolean;
  onFocusCard?: () => void;
  onOpen?: () => void;
  onDropAfter?: (dragged: string, after: string) => void;
  extra?: HTMLAttributes<HTMLDivElement>; // a long press on a phone
  children: ReactNode;
  footer: ReactNode;
}) {
  const [over, setOver] = useState(false);
  return (
    <Card
      data-card-id={id}
      tabIndex={0}
      role="article"
      aria-label={label}
      onFocus={onFocusCard}
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target === e.currentTarget) onOpen?.();
      }}
      // A click on the card opens it (not on its stars, buttons or menus).
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("button,a,input,[role=menu],[role=menuitem]")) return;
        onOpen?.();
      }}
      {...extra}
      draggable
      onDragStart={(e: DragEvent) => e.dataTransfer.setData(CARD_DRAG, id)}
      onDragOver={(e: DragEvent) => {
        if (!onDropAfter) return;
        e.preventDefault();
        e.stopPropagation();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e: DragEvent) => {
        if (!onDropAfter) return;
        e.preventDefault();
        e.stopPropagation();
        setOver(false);
        const dragged = e.dataTransfer.getData(CARD_DRAG);
        if (dragged && dragged !== id) onDropAfter(dragged, id);
      }}
      className={cn(
        // shrink-0: overflow-hidden (for the colour line's corners) would let a full column squash cards.
        "group relative shrink-0 overflow-hidden p-3 outline-none focus-visible:ring-2 focus-visible:ring-ring",
        focused && "ring-2 ring-ring",
        over && "shadow-[0_3px_0_0_var(--ring)]",
        fresh && "animate-[fresh_1.6s_ease-out] border-primary/40",
      )}
    >
      <ColorLine color={color} className={cn(dim && "opacity-50")} />
      <div className={cn(dim && "opacity-50")}>{children}</div>
      {footer}
    </Card>
  );
}
