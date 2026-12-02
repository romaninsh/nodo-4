import { MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

// The column's "⋯" menu (mockups section 1): always visible and focusable (Odoo shows it only
// on hover). Fold (not on a phone), Edit…, Move left / Move right (greyed at the ends),
// Delete… (red). Rename is on the header itself, so it isn't here. `manage` false (P07: a
// project user on a project board): Fold only, still the same ⋯ so every header looks alike.
export function ColumnMenu({
  name,
  phone,
  manage = true,
  canLeft,
  canRight,
  onFold,
  onEdit,
  onLeft,
  onRight,
  onDelete,
  defaultOpen,
}: {
  name: string;
  phone?: boolean;
  manage?: boolean;
  canLeft: boolean;
  canRight: boolean;
  onFold: () => void;
  onEdit: () => void;
  onLeft: () => void;
  onRight: () => void;
  onDelete: () => void;
  defaultOpen?: boolean;
}) {
  return (
    <DropdownMenu defaultOpen={defaultOpen} modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className={cn(phone ? "size-11" : "size-9")} aria-label={`Column actions for ${name}`}>
          <MoreHorizontal className="size-5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className={cn(phone && "min-w-[12rem]")}>
        {!phone && <DropdownMenuItem onSelect={onFold}>Fold</DropdownMenuItem>}
        {manage && (
          <>
            <DropdownMenuItem onSelect={onEdit}>Edit…</DropdownMenuItem>
            <DropdownMenuItem disabled={!canLeft} onSelect={onLeft}>
              Move left
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!canRight} onSelect={onRight}>
              Move right
            </DropdownMenuItem>
            <div role="separator" className="my-1 h-px bg-border" />
            <DropdownMenuItem className="text-destructive" onSelect={onDelete}>
              Delete…
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
