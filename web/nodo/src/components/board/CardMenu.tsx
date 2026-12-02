import { useEffect, useState } from "react";
import { EllipsisVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useMedia } from "@/lib/useMedia";
import { useLongPress } from "@/lib/useLongPress";
import { MenuItems, SheetItems, type MenuEntry } from "@/components/ActionMenu";
import { ColorGrid } from "@/components/ColorGrid";
import { Sheet } from "@/components/Sheet";
import { COLOUR_EVENT } from "./cardParts";

// A board card's ⋮ menu, one place (P04, shared-pieces.md #2; the To-do card's and the task
// card's copies before): a dropdown on a computer, a bottom sheet on a phone (⋮ or a long
// press), the card's entries then Odoo's colours at the end; C on a focused card opens it with
// the focus on the current colour (COLOUR_EVENT). The entries are drawn by ActionMenu's
// MenuItems / SheetItems (review #4); only the open state, the colours and ↓ are its own.
export function useCardMenu(id: string) {
  const phone = useMedia("(max-width: 767px)");
  const [open, setOpen] = useState(false);
  const [focusColours, setFocusColours] = useState(false);
  const [sheet, setSheet] = useState(false);
  const longPress = useLongPress(() => setSheet(true), { enabled: phone });
  useEffect(() => {
    const h = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== id) return;
      if (phone) return setSheet(true);
      setFocusColours(true);
      setOpen(true);
    };
    window.addEventListener(COLOUR_EVENT, h);
    return () => window.removeEventListener(COLOUR_EVENT, h);
  }, [id, phone]);
  const close = () => {
    setOpen(false);
    setSheet(false);
  };
  return { phone, open, setOpen, focusColours, setFocusColours, sheet, setSheet, longPress, close };
}

export type CardMenuState = ReturnType<typeof useCardMenu>;

type Props = {
  menu: CardMenuState;
  label: string; // "To-do actions" | "Task actions"
  entries: MenuEntry[];
  color: number | null | undefined;
  onColour: (c: number) => void;
};

// The trigger and the dropdown, inside the card (hidden on a phone: the sheet's trigger shows).
export function CardMenu({ menu, label, entries, color, onColour }: Props) {
  const pick = (c: number) => {
    menu.close();
    onColour(c);
  };
  if (menu.phone)
    return (
      <Button variant="ghost" size="icon" className="-mt-1 -mr-1 size-11 shrink-0" aria-label={label} onClick={() => menu.setSheet(true)}>
        <EllipsisVertical className="size-4" />
      </Button>
    );
  return (
    <DropdownMenu
      open={menu.open}
      onOpenChange={(o) => {
        menu.setOpen(o);
        if (!o) menu.setFocusColours(false);
      }}
    >
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="-mt-1 -mr-1 size-11 shrink-0 md:size-8 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 md:data-[state=open]:opacity-100"
          aria-label={label}
        >
          <EllipsisVertical className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <MenuItems
          entries={entries}
          // ↓ from the last entry goes into the colours.
          onLastArrowDown={(ev) => {
            const sw = ev.currentTarget.closest("[role=menu]")?.querySelector<HTMLElement>("[role=menuitemradio][tabindex='0']");
            if (!sw) return;
            ev.preventDefault();
            ev.stopPropagation();
            sw.focus();
          }}
        />
        {/* Odoo's place: the colours end the card's menu ("Set Cover Image" waits: files rule). */}
        <DropdownMenuLabel className={cn(entries.length > 0 && "mt-1 border-t pt-2")}>Colour</DropdownMenuLabel>
        <ColorGrid value={color ?? null} onPick={pick} autoFocus={menu.focusColours} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// The phone's sheet, rendered OUTSIDE the card: events from the sheet's portal must not reach
// the card's handlers.
export function CardMenuSheet({ menu, label, title, entries, color, onColour }: Props & { title: string | null }) {
  if (!menu.phone) return null;
  return (
    <Sheet open={menu.sheet} onClose={() => menu.setSheet(false)} title={label}>
      <div className="mx-auto mt-2 mb-1 h-1 w-10 rounded-full bg-muted-foreground/30" aria-hidden />
      <p className="border-b px-4 py-3 font-semibold break-words">{title}</p>
      <SheetItems entries={entries} onPick={() => menu.setSheet(false)} />
      <p className="px-4 pt-3 text-xs font-medium text-muted-foreground">Colour</p>
      <ColorGrid
        value={color ?? null}
        onPick={(c) => {
          menu.close();
          onColour(c);
        }}
        variant="sheet"
      />
    </Sheet>
  );
}
