import { type ReactNode, type RefObject } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { AppHeader } from "@/components/AppHeader";

// The Project area's frame (P01, project-area.md; P04 on the shared AppHeader): the area
// switcher, the nav Projects · My Tasks · All Tasks, New (on a board), the title or breadcrumb,
// the search, the page's extra buttons (a view switch), the person and Sign out; the alert bar;
// the page below.
export function ProjectShell({
  uid,
  title,
  onNew,
  onNewPage,
  search,
  onSearch,
  searchPlaceholder,
  searchRef,
  extras,
  error,
  onDismiss,
  onSignedOut,
  children,
}: {
  uid: number;
  title?: ReactNode;
  onNew?: () => void;
  onNewPage?: () => void;
  // No search on a page without a list (P05's project page).
  search?: string;
  onSearch?: (v: string) => void;
  searchPlaceholder?: string;
  searchRef?: RefObject<HTMLInputElement | null>;
  extras?: ReactNode;
  error?: string;
  onDismiss: () => void;
  onSignedOut: () => void;
  children: ReactNode;
}) {
  return (
    <div className="flex h-dvh flex-col">
      <AppHeader
        uid={uid}
        area="project"
        onNew={onNew}
        onNewPage={onNewPage}
        newPageLabel="New task on its own page"
        title={title ? <h1 className="flex min-w-0 items-center gap-1 text-lg font-semibold">{title}</h1> : undefined}
        search={
          onSearch ? (
            <label className="relative min-w-40 flex-1 md:max-w-md">
              <Search className="pointer-events-none absolute top-1/2 left-2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input ref={searchRef as RefObject<HTMLInputElement>} value={search ?? ""} onChange={(e) => onSearch(e.target.value)} placeholder={searchPlaceholder} aria-label={searchPlaceholder} className="h-9 pl-8 max-md:h-11" />
            </label>
          ) : undefined
        }
        extras={extras}
        onSignedOut={onSignedOut}
      />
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
}
