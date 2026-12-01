import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { ODOO_COLORS, colorValue, gridMove } from "@/lib/palette";

// The calendar's small dot in the card colour before a title (chunk 10, Q-L3); none for
// "No colour". `hex` is the event's `cardColor`.
export function CardColorDot({ hex, className }: { hex?: string; className?: string }) {
  if (!hex) return null;
  const name = ODOO_COLORS.find((c) => c.hex === hex)?.name;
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

// Odoo's colours as round swatches, the one picker for card and tag colours. The current one
// carries a ✓. One click picks; arrows move, Enter or Space picks.
// - `menu` (chunk 10, mockups/colour.html): all 12, 4 per row, 28 px, inside a card's or a list
//   row's ⋯ menu; NULL ticks "No colour"; ↑ from the top row goes back to the menu's items.
// - `sheet`: the phone's bottom sheet, 6 per row, 40 px with the names under them.
// - `popover` (chunk 06, recolour.md): a tag's colours 1-11 (no "No colour" swatch; the popover
//   has "Hide on cards" for that), 3 per row, 32 px (44 px on a phone), radio buttons.
export function ColorGrid({
  value,
  onPick,
  variant = "menu",
  autoFocus,
  label = "Colour",
}: {
  value: number | null | undefined;
  onPick: (value: number) => void;
  variant?: "menu" | "sheet" | "popover";
  autoFocus?: boolean; // focus the current swatch on mount (key C)
  label?: string; // the group's name ("Colour of Office")
}) {
  const popover = variant === "popover";
  const colors = popover ? ODOO_COLORS.slice(1) : ODOO_COLORS;
  const current = colorValue(value);
  const currentIndex = Math.max(0, colors.findIndex((c) => c.value === current));
  const cols = variant === "sheet" ? 6 : popover ? 3 : 4;
  const [focus, setFocus] = useState(currentIndex);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => {
    if (!autoFocus) return;
    // After the menu's own focus handling on open.
    const t = window.setTimeout(() => refs.current[currentIndex]?.focus(), 0);
    return () => window.clearTimeout(t);
  }, [autoFocus, currentIndex]);

  function onKey(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      e.stopPropagation();
      onPick(colors[i]!.value);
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
    const next = gridMove(i, e.key, cols, colors.length);
    setFocus(next);
    refs.current[next]?.focus();
  }

  return (
    <div
      role={popover ? "radiogroup" : "group"}
      aria-label={label}
      className={cn(
        "grid",
        variant === "sheet" ? "grid-cols-6 gap-2 px-3 py-2" : popover ? "grid-cols-3 gap-2" : "grid-cols-4 gap-2.5 px-2 pt-1 pb-2",
      )}
    >
      {colors.map((c, i) => {
        const on = c.value === current;
        return (
          <button
            key={c.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role={popover ? "radio" : "menuitemradio"}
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
                variant === "sheet" ? "size-10" : popover ? "size-8 max-md:size-11" : "size-7",
                c.hex ? "text-white" : "text-foreground shadow-[inset_0_0_0_1px_#adb5bd]",
              )}
              style={c.hex ? { backgroundColor: c.hex } : undefined}
            >
              {on && <Check className={cn(variant === "sheet" ? "size-5" : "size-4", popover && "drop-shadow")} strokeWidth={popover ? 2 : 3} aria-hidden />}
            </span>
            {variant === "sheet" && <span>{c.name}</span>}
          </button>
        );
      })}
    </div>
  );
}
