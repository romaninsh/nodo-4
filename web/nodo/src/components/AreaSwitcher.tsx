import { useEffect } from "react";
import { Link } from "react-router";
import { ChevronDown } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PROJECT_HOME, TODO_HOME, rememberArea, type Area } from "@/lib/routes";

// The areas, in menu order. A new area (CRM) is one more entry here and in `Area`.
export const AREAS: { area: Area; label: string; to: string }[] = [
  { area: "todo", label: "To-do", to: TODO_HOME },
  { area: "project", label: "Project", to: PROJECT_HOME },
];

// The area switcher (P01, the user's change): one dropdown just before "New" naming only the
// current area ("Project ▾"); opening it lists the other areas. Shown to Project users only
// (others have To-do alone and see its header unchanged). The area shown is remembered: "/"
// goes back to it. Keyboard: Enter or Space opens, arrows move, Enter picks, Esc closes.
export function AreaSwitcher({ current, show, phone }: { current: Area; show: boolean; phone?: boolean }) {
  useEffect(() => rememberArea(current), [current]);
  if (!show) return null;
  const here = AREAS.find((a) => a.area === current)!;
  const others = AREAS.filter((a) => a.area !== current);
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className={cn("gap-1 px-2 text-base font-semibold", phone && "h-11")} aria-label={`Area: ${here.label}. Switch area`} title="Switch area">
          {here.label} <ChevronDown className="size-4 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-40">
        {others.map((a) => (
          <DropdownMenuItem key={a.area} asChild className={cn(phone && "min-h-11")}>
            <Link to={a.to}>{a.label}</Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
