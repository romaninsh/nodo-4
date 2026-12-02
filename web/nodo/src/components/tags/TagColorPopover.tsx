import { useState, type ReactNode } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ColorGrid } from "@/components/ColorGrid";
import { colorValue } from "@/lib/palette";

// The colour popover (recolour.md): Odoo's 11 colours with their names (ColorGrid's popover
// variant), a check on the current one, and "Hide on cards" (colour 0, Q-T5). Picking closes
// it. `hide: false` leaves the checkbox out (a new tag's chip). Opened by the child, the chip or
// a dot.
export function TagColorPopover({
  color,
  onPick,
  hide = true,
  children,
  label,
  defaultOpen,
  restoreTo,
  open: openProp,
  onOpenChange,
}: {
  color: number | null;
  onPick: (color: number) => void;
  hide?: boolean;
  children: ReactNode;
  label: string; // "Colour of Office"
  defaultOpen?: boolean;
  restoreTo?: number; // unticking "Hide on cards" gives this colour back (else Red)
  open?: boolean; // controlled (My tags' phone menu opens it)
  onOpenChange?: (open: boolean) => void;
}) {
  const [own, setOwn] = useState(!!defaultOpen);
  const open = openProp ?? own;
  const setOpen = (o: boolean) => (onOpenChange ? onOpenChange(o) : setOwn(o));
  const current = colorValue(color);
  const pick = (c: number) => {
    setOpen(false);
    if (c !== current) onPick(c);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent aria-label={label} className="w-auto p-3" onClick={(e) => e.stopPropagation()}>
        <ColorGrid variant="popover" value={current} onPick={pick} label={label} />
        {hide && (
          <label className="mt-3 flex min-h-9 cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" className="size-4" checked={current === 0} onChange={(e) => pick(e.target.checked ? 0 : (restoreTo ?? 1))} />
            Hide on cards
          </label>
        )}
      </PopoverContent>
    </Popover>
  );
}
