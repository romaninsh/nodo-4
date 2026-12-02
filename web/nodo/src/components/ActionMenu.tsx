import { useState } from "react";
import { EllipsisVertical, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

// A form's ⋮ menu (P02 review #7): a dropdown on a computer, a bottom sheet on a phone. The
// to-do's TodoMenu and the task's TaskMenu only build their entries; P04's card menus can
// render through it too.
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
        <Dialog open={sheet} onOpenChange={setSheet}>
          <DialogContent className="top-auto bottom-0 left-0 w-full max-w-none translate-x-0 translate-y-0 rounded-b-none p-0">
            <DialogTitle className="sr-only">{label}</DialogTitle>
            {entries.map((e) => (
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
    <DropdownMenu defaultOpen={defaultOpen} modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant={variant} size="icon" className="size-8" aria-label={label}>
          <EllipsisVertical className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className={cn("z-[60]", width)}>
        {entries.map((e) => (
          <DropdownMenuItem key={e.key} disabled={e.disabled} title={e.title} className={cn(e.danger && "text-destructive", e.divider && "mt-1 rounded-none border-t pt-2")} onSelect={() => e.run?.()}>
            <e.icon className="size-4" /> {e.label} {e.note && <i className="text-xs text-muted-foreground">({e.note})</i>}
          </DropdownMenuItem>
        ))}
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
