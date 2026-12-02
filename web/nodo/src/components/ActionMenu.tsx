import { useState, type KeyboardEvent } from "react";
import { EllipsisVertical, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetItem } from "@/components/Sheet";
import { cn } from "@/lib/utils";

// A ⋮ menu (P02 review #7): a dropdown on a computer, a bottom sheet on a phone. The to-do's
// TodoMenu and the task's TaskMenu only build their entries; the card menus (CardMenu) draw
// theirs with the same MenuItems / SheetItems (P04 review #4).
export type MenuEntry = {
  key: string;
  label: string;
  icon: LucideIcon;
  note?: string; // a short muted reason after the label
  title?: string; // the hover text
  disabled?: boolean;
  danger?: boolean;
  divider?: boolean; // a line above it
  run?: () => void;
};

// The entries inside an open dropdown. `onLastArrowDown`: ↓ from the last entry (a card menu
// moves into its colours).
export function MenuItems({ entries, onLastArrowDown }: { entries: MenuEntry[]; onLastArrowDown?: (e: KeyboardEvent<HTMLDivElement>) => void }) {
  return (
    <>
      {entries.map((e, i) => (
        <DropdownMenuItem
          key={e.key}
          disabled={e.disabled}
          title={e.title}
          className={cn(e.danger && "text-destructive", e.divider && "mt-1 rounded-none border-t pt-2")}
          onSelect={() => e.run?.()}
          onKeyDown={i === entries.length - 1 && onLastArrowDown ? (ev) => ev.key === "ArrowDown" && onLastArrowDown(ev) : undefined}
        >
          <e.icon className="size-4" /> {e.label} {e.note && <i className="text-xs text-muted-foreground">({e.note})</i>}
        </DropdownMenuItem>
      ))}
    </>
  );
}

// The entries inside a phone sheet; `onPick` closes it before the entry runs.
export function SheetItems({ entries, onPick }: { entries: MenuEntry[]; onPick: () => void }) {
  return (
    <>
      {entries.map((e) => (
        <SheetItem key={e.key} danger={e.danger} disabled={e.disabled} className={cn(e.divider && "border-t-2")} onClick={() => (onPick(), e.run?.())}>
          <e.icon className="size-4" /> {e.label} {e.note && <i className="text-sm text-muted-foreground">({e.note})</i>}
        </SheetItem>
      ))}
    </>
  );
}

export function ActionMenu({
  label,
  entries,
  phone,
  align = "start",
  variant = "ghost",
  width = "w-72",
  defaultOpen,
}: {
  label: string; // the trigger's accessible name ("To-do actions")
  entries: MenuEntry[];
  phone: boolean;
  align?: "start" | "end";
  variant?: "ghost" | "outline";
  width?: string;
  defaultOpen?: boolean; // the gallery shows it open
}) {
  const [sheet, setSheet] = useState(false);
  if (phone) {
    return (
      <>
        <Button variant="ghost" size="icon" className="size-11" aria-label={label} onClick={() => setSheet(true)}>
          <EllipsisVertical className="size-5" />
        </Button>
        <Sheet open={sheet} onClose={() => setSheet(false)} title={label}>
          <SheetItems entries={entries} onPick={() => setSheet(false)} />
          <SheetItem onClick={() => setSheet(false)}>Cancel</SheetItem>
        </Sheet>
      </>
    );
  }
  return (
    <DropdownMenu defaultOpen={defaultOpen} modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant={variant} size="icon" className="size-8" aria-label={label}>
          <EllipsisVertical className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className={cn("z-[60]", width)}>
        <MenuItems entries={entries} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// The open menu drawn in place (the gallery shows it this way; the live one is a dropdown).
export function MenuPreview({ entries, label, width = "w-72" }: { entries: MenuEntry[]; label: string; width?: string }) {
  return (
    <div className={cn("rounded-md border bg-popover p-1 text-sm shadow-md", width)} aria-label={`${label} (preview)`}>
      {entries.map((e) => (
        <div key={e.key} className={cn("flex items-center gap-2 rounded-sm px-2 py-2", e.disabled && "opacity-50", e.danger && "text-destructive", e.divider && "mt-1 rounded-none border-t")}>
          <e.icon className="size-4" /> {e.label} {e.note && <i className="text-xs text-muted-foreground">({e.note})</i>}
        </div>
      ))}
    </div>
  );
}
