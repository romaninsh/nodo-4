import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { CARD_COLORS, colorValue, gridMove } from "@/lib/cardColors";

// The calendar's small dot in the card colour before a title (chunk 10, Q-L3); none for
// "No color". `hex` is the event's `cardColor`.
export function CardColorDot({ hex, className }: { hex?: string; className?: string }) {
  if (!hex) return null;
  const name = CARD_COLORS.find((c) => c.hex === hex)?.name;
  return (
    <span
      data-card-dot
      title={name}
      aria-label={name ? `Colour ${name}` : undefined}
      role="img"
      className={cn("inline-block size-2 shrink-0 rounded-full ring-1 ring-white/80", className)}
      style={{ backgroundColor: hex }}
    />
  );
}

// Odoo's 12 card colours as round swatches (chunk 10, mockups/colour.html). `menu`: 4 per row,
// 28 px, inside a card's or a list row's ⋯ menu. `sheet`: the phone's bottom sheet, 6 per row,
// 40 px with the names under them. The current one carries a ✓ (NULL ticks "No color"). One
// click picks; arrows move, Enter or Space picks, Esc closes the menu around it.
export function ColorGrid({
  value,
  onPick,
  variant = "menu",
  autoFocus,
}: {
  value: number | null | undefined;
  onPick: (value: number) => void;
  variant?: "menu" | "sheet";
  autoFocus?: boolean; // focus the current swatch on mount (key C)
}) {
  const current = colorValue(value);
  const cols = variant === "sheet" ? 6 : 4;
  const [focus, setFocus] = useState(current);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => {
    if (!autoFocus) return;
    // After the menu's own focus handling on open.
    const t = window.setTimeout(() => refs.current[current]?.focus(), 0);
    return () => window.clearTimeout(t);
  }, [autoFocus, current]);

  function onKey(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      e.stopPropagation();
      onPick(CARD_COLORS[i]!.value);
      return;
    }
    if (!["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    // In a menu, ↑ from the top row goes back to the menu's items above the grid.
    if (variant === "menu" && e.key === "ArrowUp" && i < cols) {
      const items = e.currentTarget.closest("[role=menu]")?.querySelectorAll<HTMLElement>("[role=menuitem]");
      const last = items?.[items.length - 1];
      if (last) return last.focus();
    }
    const next = gridMove(i, e.key, cols);
    setFocus(next);
    refs.current[next]?.focus();
  }

  return (
    <div
      role="group"
      aria-label="Colour"
      className={cn("grid", variant === "sheet" ? "grid-cols-6 gap-2 px-3 py-2" : "grid-cols-4 gap-2.5 px-2 pt-1 pb-2")}
    >
      {CARD_COLORS.map((c, i) => {
        const on = c.value === current;
        return (
          <button
            key={c.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="menuitemradio"
            aria-checked={on}
            aria-label={c.name}
            title={c.name}
            tabIndex={i === focus ? 0 : -1}
            data-color={c.value}
            onFocus={() => setFocus(i)}
            onKeyDown={(e) => onKey(e, i)}
            onClick={(e) => {
              e.stopPropagation();
              onPick(c.value);
            }}
            className={cn(
              "flex flex-col items-center gap-1 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              variant === "sheet" && "rounded-md text-[10px] leading-tight text-muted-foreground",
            )}
          >
            <span
              className={cn(
                "flex items-center justify-center rounded-full",
                variant === "sheet" ? "size-10" : "size-7",
                c.hex ? "text-white" : "text-foreground shadow-[inset_0_0_0_1px_#adb5bd]",
              )}
              style={c.hex ? { backgroundColor: c.hex } : undefined}
            >
              {on && <Check className={variant === "sheet" ? "size-5" : "size-4"} strokeWidth={3} aria-hidden />}
            </span>
            {variant === "sheet" && <span>{c.name}</span>}
          </button>
        );
      })}
    </div>
  );
}
