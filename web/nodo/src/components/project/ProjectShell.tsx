import { type ReactNode, type RefObject } from "react";
import { observer, useCollection } from "@vantage-ui/client/react";
import { ChevronDown, LogOut, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { AreaSwitcher } from "@/components/AreaSwitcher";
import { useMedia } from "@/lib/useMedia";
import { useDb } from "../../db";
import { auth } from "../../auth";

// The Project area's frame (P01, project-area.md): the area switcher, New (on a board), the
// title or breadcrumb, the search, the person and Sign out; the alert bar; the page below.
export const ProjectShell = observer(
  ({
    uid,
    title,
    onNew,
    onNewPage,
    search,
    onSearch,
    searchPlaceholder,
    searchRef,
    error,
    onDismiss,
    onSignedOut,
    children,
  }: {
    uid: number;
    title: ReactNode;
    onNew?: () => void;
    onNewPage?: () => void;
    search: string;
    onSearch: (v: string) => void;
    searchPlaceholder: string;
    searchRef?: RefObject<HTMLInputElement | null>;
    error?: string;
    onDismiss: () => void;
    onSignedOut: () => void;
    children: ReactNode;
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
      <div className="flex h-dvh flex-col">
        <header className="flex flex-wrap items-center gap-2 border-b bg-card px-3 py-2">
          <AreaSwitcher current="project" show phone={phone} />
          {onNew && (
            <span className="flex items-center">
              <Button size="sm" className={cn("max-md:h-11", onNewPage && "rounded-r-none")} onClick={onNew}>
                <Plus className="size-4" /> New
              </Button>
              {/* P02 (Q-F1): New stays the quick add; the menu opens a blank full page. */}
              {onNewPage && (
                <DropdownMenu modal={false}>
                  <DropdownMenuTrigger asChild>
                    <Button size="sm" className="rounded-l-none border-l border-primary-foreground/30 px-1.5 max-md:h-11" aria-label="More ways to add">
                      <ChevronDown className="size-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="z-[60]">
                    <DropdownMenuItem onSelect={onNewPage}>New task on its own page</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </span>
          )}
          <h1 className="flex min-w-0 items-center gap-1 text-lg font-semibold">{title}</h1>
          <label className="relative min-w-40 flex-1 md:max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input ref={searchRef as RefObject<HTMLInputElement>} value={search} onChange={(e) => onSearch(e.target.value)} placeholder={searchPlaceholder} aria-label={searchPlaceholder} className="h-9 pl-8 max-md:h-11" />
          </label>
          <span className="ml-auto hidden text-sm text-muted-foreground lg:inline">{me?.["partner.name"] ?? auth.login()}</span>
          <Button variant="ghost" size="icon" onClick={signOut} aria-label="Sign out" title="Sign out">
            <LogOut className="size-4" />
          </Button>
        </header>
        {error && (
          <div role="alert" className="flex items-center gap-2 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
            <button className="ml-auto underline" onClick={onDismiss}>
              Dismiss
            </button>
          </div>
        )}
        {children}
      </div>
    );
  },
);
