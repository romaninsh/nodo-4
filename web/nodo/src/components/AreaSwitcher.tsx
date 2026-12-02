import { useEffect } from "react";
import { Link, useLocation } from "react-router";
import { ChevronDown } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ALL_TASKS, MY_TASKS, PROJECT_HOME, TODO_HOME, rememberArea, type Area } from "@/lib/routes";

// Who may open an area: the signed-in person's row (people entity) or undefined while loading.
type Me = { is_project_user?: boolean | null } | undefined;
export type AreaNavItem = { to: string; label: string; match: (path: string) => boolean };

// The areas, in menu order, each with its home, its nav (P04, review #5) and who may open it.
// A new area (CRM) is one more entry here and in `Area` (lib/routes.ts).
export const AREAS: { area: Area; label: string; home: string; nav?: AreaNavItem[]; allowed: (me: Me) => boolean }[] = [
  { area: "todo", label: "To-do", home: TODO_HOME, allowed: () => true },
  {
    area: "project",
    label: "Project",
    home: PROJECT_HOME,
    allowed: (me) => me?.is_project_user === true,
    nav: [
      { to: PROJECT_HOME, label: "Projects", match: (p) => p === PROJECT_HOME || /^\/project\/\d+/.test(p) },
      { to: MY_TASKS, label: "My Tasks", match: (p) => p.startsWith(MY_TASKS) },
      { to: ALL_TASKS, label: "All Tasks", match: (p) => p.startsWith(ALL_TASKS) },
    ],
  },
];

// The area switcher (P01, the user's change): one dropdown just before "New" naming only the
// current area ("Project ▾"); opening it lists the other areas this person may open. Hidden
// when they may open only one (To-do alone). The area shown is remembered: "/" goes back to
// it. Keyboard: Enter or Space opens, arrows move, Enter picks, Esc closes.
export function AreaSwitcher({ current, me, phone }: { current: Area; me: Me; phone?: boolean }) {
  useEffect(() => rememberArea(current), [current]);
  const open = AREAS.filter((a) => a.allowed(me));
  if (open.length < 2) return null;
  const here = AREAS.find((a) => a.area === current)!;
  const others = open.filter((a) => a.area !== current);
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
            <Link to={a.home}>{a.label}</Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// An area's own nav (Project: Projects · My Tasks · All Tasks), from AREAS. On a phone it takes
// its own row.
export function AreaNav({ area }: { area: Area }) {
  const { pathname } = useLocation();
  const items = AREAS.find((a) => a.area === area)?.nav;
  if (!items?.length) return null;
  const label = AREAS.find((a) => a.area === area)!.label;
  return (
    <nav aria-label={label} className="flex items-center gap-1 max-md:order-last max-md:w-full">
      {items.map((n) => {
        const here = n.match(pathname);
        return (
          <Link
            key={n.to}
            to={n.to}
            aria-current={here ? "page" : undefined}
            className={cn("rounded-md px-2 py-1.5 text-sm max-md:min-h-11 max-md:flex-1 max-md:text-center max-md:leading-8", here ? "bg-secondary font-semibold" : "hover:bg-accent")}
          >
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}
