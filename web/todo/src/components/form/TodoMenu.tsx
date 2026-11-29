import { useState } from "react";
import { Archive, ArchiveRestore, Copy, EllipsisVertical, FolderInput, History, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export type MenuProps = {
  archived: boolean;
  hasHistory: boolean;
  onDuplicate: () => void;
  onArchive: () => void;
  onUnarchive: () => void;
  onDelete: () => void;
  onHistory: () => void;
  // Chunk 09: "Convert to Task", for Project users only (as Odoo); absent hides it.
  onConvert?: () => void;
  defaultOpen?: boolean; // the gallery shows it open
};

type Entry = { key: string; label: string; icon: typeof Copy; note?: string; disabled?: boolean; danger?: boolean; divider?: boolean; run?: () => void };

function entries(p: MenuProps): Entry[] {
  const list: Entry[] = [
    { key: "dup", label: "Duplicate", icon: Copy, run: p.onDuplicate },
    p.archived
      ? { key: "unarchive", label: "Unarchive", icon: ArchiveRestore, run: p.onUnarchive }
      : { key: "archive", label: "Archive", icon: Archive, run: p.onArchive },
    { key: "delete", label: "Delete", icon: Trash2, danger: true, run: p.onDelete },
    { key: "history", label: "Version history", icon: History, run: p.onHistory, disabled: !p.hasHistory, note: p.hasHistory ? undefined : "no earlier versions yet" },
  ];
  // After Version History, below a divider, as Odoo (chunk 09).
  if (p.onConvert) list.push({ key: "convert", label: "Convert to Task", icon: FolderInput, divider: true, run: p.onConvert });
  return list;
}

// The open menu drawn in place (the gallery shows it this way; the live one is a dropdown).
export function MenuPreview(p: MenuProps) {
  return (
    <div className="w-72 rounded-md border bg-popover p-1 text-sm shadow-md" aria-label="To-do actions (preview)">
      {entries(p).map((e) => (
        <div key={e.key} className={cn("flex items-center gap-2 rounded-sm px-2 py-2", e.disabled && "opacity-50", e.danger && "text-destructive", e.divider && "mt-1 rounded-none border-t")}>
          <e.icon className="size-4" /> {e.label} {e.note && <i className="text-xs text-muted-foreground">({e.note})</i>}
        </div>
      ))}
    </div>
  );
}

// The form's ⋮ menu (Odoo's: Duplicate, Archive/Unarchive, Delete, Version History, Convert to
// Task). A dropdown on a computer, a bottom sheet on a phone.
export function TodoMenu(p: MenuProps & { phone: boolean }) {
  const [sheet, setSheet] = useState(false);
  const list = entries(p);
  if (p.phone) {
    return (
      <>
        <Button variant="ghost" size="icon" className="size-11" aria-label="To-do actions" onClick={() => setSheet(true)}>
          <EllipsisVertical className="size-5" />
        </Button>
        <Dialog open={sheet} onOpenChange={setSheet}>
          <DialogContent className="top-auto bottom-0 left-0 w-full max-w-none translate-x-0 translate-y-0 rounded-b-none p-0">
            <DialogTitle className="sr-only">To-do actions</DialogTitle>
            {list.map((e) => (
              <button
                key={e.key}
                disabled={e.disabled}
                onClick={() => {
                  setSheet(false);
                  e.run?.();
                }}
                className={cn("flex min-h-12 w-full items-center gap-3 border-b px-4 text-left disabled:opacity-50", e.danger && "text-destructive", e.divider && "border-t-2")}
              >
                <e.icon className="size-4" /> {e.label} {e.note && <i className="text-sm text-muted-foreground">({e.note})</i>}
              </button>
            ))}
            <button className="min-h-12 w-full px-4 text-left" onClick={() => setSheet(false)}>
              Cancel
            </button>
          </DialogContent>
        </Dialog>
      </>
    );
  }
  return (
    <DropdownMenu defaultOpen={p.defaultOpen} modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-8" aria-label="To-do actions">
          <EllipsisVertical className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="z-[60] w-72">
        {list.map((e) => (
          <DropdownMenuItem
            key={e.key}
            disabled={e.disabled}
            className={cn(e.danger && "text-destructive", e.divider && "mt-1 rounded-none border-t pt-2")}
            title={e.key === "history" && e.disabled ? "No earlier versions of the description yet" : undefined}
            onSelect={() => e.run?.()}
          >
            <e.icon className="size-4" /> {e.label} {e.note && <i className="text-xs text-muted-foreground">({e.note})</i>}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
