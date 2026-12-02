import { useEffect } from "react";
import { Link } from "react-router";
import { ChevronDown } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PROJECT_HOME, TODO_HOME, rememberArea, type Area } from "@/lib/routes";

const AREAS: { area: Area; label: string; to: string }[] = [
  { area: "todo", label: "To-do", to: TODO_HOME },
  { area: "project", label: "Project", to: PROJECT_HOME },
];

// The area switcher (P01, project-area.md): To-do | Project, left of the title, for Project
// users only (others see To-do's header unchanged). A segmented control on a computer, a menu
// on a phone. The area shown is remembered: "/" goes back to it.
export function AreaSwitcher({ current, show, phone }: { current: Area; show: boolean; phone?: boolean }) {
  useEffect(() => rememberArea(current), [current]);
  if (!show) return null;
  if (phone)
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="h-11" aria-label={`Area: ${AREAS.find((a) => a.area === current)?.label}`}>
            {AREAS.find((a) => a.area === current)?.label} <ChevronDown className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {AREAS.map((a) => (
            <DropdownMenuItem key={a.area} asChild className="min-h-11">
              <Link to={a.to}>{a.label}</Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  return (
    <nav aria-label="Area" className="flex overflow-hidden rounded-md border text-sm">
      {AREAS.map((a) => (
        <Link
          key={a.area}
          to={a.to}
          aria-current={a.area === current ? "page" : undefined}
          className={cn("px-3 py-1.5", a.area === current ? "bg-primary text-primary-foreground" : "hover:bg-accent")}
        >
          {a.label}
        </Link>
      ))}
    </nav>
  );
}
