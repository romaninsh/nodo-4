import type { ReactNode } from "react";
import { observer, useCollection } from "@vantage-ui/client/react";
import { ChevronDown, LogOut, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AreaNav, AreaSwitcher } from "@/components/AreaSwitcher";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";
import type { Area } from "@/lib/routes";
import { useDb } from "../db";
import { auth } from "../auth";

// The one app header (P04, shared-pieces.md #1; To-do's Shell and Project's ProjectShell had
// their own): the area switcher (the areas this person may open, from AREAS), the area's nav
// (AREAS too), New (with an optional "on its own page" menu), the title, the search, the
// area's extra buttons, the person and Sign out.
export const AppHeader = observer(
  ({
    uid,
    area,
    onNew,
    onNewPage,
    newPageLabel,
    title,
    search,
    extras,
    onSignedOut,
  }: {
    uid: number;
    area: Area;
    onNew?: () => void;
    onNewPage?: () => void;
    newPageLabel?: string; // the New ▾ entry, with onNewPage
    title?: ReactNode;
    search: ReactNode;
    extras?: ReactNode;
    onSignedOut: () => void;
  }) => {
    const db = useDb();
    const phone = useMedia("(max-width: 767px)");
    const people = useCollection(db.people.sort("login", "asc"));
    const me = people.items.find((p) => p.id === String(uid));
    async function signOut() {
      await db.run.sign_out.start({}).done;
      auth.clear();
      await db.reconnect();
      onSignedOut();
    }
    return (
      <header className="flex flex-wrap items-center gap-2 border-b bg-card px-3 py-2">
        <AreaSwitcher current={area} me={me} phone={phone} />
        <AreaNav area={area} />
        {onNew && (
          <span className="flex items-center">
            <Button size="sm" className={cn("max-md:h-11", onNewPage && "rounded-r-none")} onClick={onNew}>
              <Plus className="size-4" /> New
            </Button>
            {/* P02 (Q-F1): New stays the quick add; the menu opens a blank full page. */}
            {onNewPage && newPageLabel && (
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <Button size="sm" className="rounded-l-none border-l border-primary-foreground/30 px-1.5 max-md:h-11" aria-label="More ways to add">
                    <ChevronDown className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="z-[60]">
                  <DropdownMenuItem onSelect={onNewPage}>{newPageLabel}</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </span>
        )}
        {title}
        {search}
        {extras}
        <span className="ml-auto hidden text-sm text-muted-foreground lg:inline">{me?.["partner.name"] ?? auth.login()}</span>
        <Button variant="ghost" size="icon" onClick={signOut} aria-label="Sign out" title="Sign out">
          <LogOut className="size-4" />
        </Button>
      </header>
    );
  },
);
