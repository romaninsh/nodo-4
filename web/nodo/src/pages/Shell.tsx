import { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import { useToast } from "@/components/Toast";
import { DuplicatedContext } from "@/lib/duplicated";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router";
// The form (with its rich-text editor) loads only when a to-do is opened: the board stays
// light on a phone.
const TodoPanel = lazy(() => import("@/components/TodoPanel").then((m) => ({ default: m.TodoPanel })));
import type { PanelFrom, View } from "../App";
import { observer, useCollection } from "@vantage-ui/client/react";
import { CalendarDays, Clock, Keyboard, Kanban, List, LogOut, Plus } from "lucide-react";
import { ActivityHub } from "@/components/activities/ActivityHub";
import { LiveActivitiesMenu } from "@/components/activities/live";
import { useMedia } from "@/lib/useMedia";
// The activity view loads only when opened (the board stays light on a phone).
const ActivityPage = lazy(() => import("./ActivityPage").then((m) => ({ default: m.ActivityPage })));
// The calendar and its library (FullCalendar) load only when /calendar is opened.
const CalendarPage = lazy(() => import("./CalendarPage").then((m) => ({ default: m.CalendarPage })));
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { SearchBar } from "@/components/SearchBar";
import { KeysHelp } from "@/components/Overlays";
import { cn } from "@/lib/utils";
import { fromQuery, toQuery, type Filters } from "@/lib/filters";
import { CAL_KEYS, withoutCal } from "@/lib/calendar";
import { useDb } from "../db";
import { auth } from "../auth";
import { TodoBoard } from "./TodoBoard";
import { AreaSwitcher } from "@/components/AreaSwitcher";
import { TagsProvider } from "@/components/tags/TagsProvider";
import { TodoList } from "./TodoList";
import { todoPath, viewPath } from "@/lib/routes";

// The view switcher: Kanban, List, Calendar (chunk 08), Activity, in Odoo's order.
const VIEWS: { view: View; path: string; title: string; icon: typeof Kanban }[] = [
  { view: "board", path: viewPath("board"), title: "Kanban", icon: Kanban },
  { view: "list", path: viewPath("list"), title: "List", icon: List },
  { view: "calendar", path: viewPath("calendar"), title: "Calendar", icon: CalendarDays },
  { view: "activity", path: viewPath("activity"), title: "Activity", icon: Clock },
];

export type PageProps = {
  uid: number;
  filters: Filters;
  searchRef: React.RefObject<HTMLInputElement | null>;
  onError: (m: string) => void;
  onHelp: () => void;
  newSignal: number; // bumped by the toolbar's "New"
  onOpen: (id: string, opts?: { focus?: boolean }) => void; // open the to-do's form panel
  onOrder: (ids: string[]) => void; // the cards in the order shown, for the form's pager
};

// The control panel (title, search, view switch) above the board or the list, and the
// to-do form panel over them (/todo/:id, /todo/new).
export const Shell = observer((p: { uid: number; view: View; onSignedOut: () => void; panel?: boolean }) => (
  <ActivityHub uid={p.uid}>
    <ShellCore {...p} />
  </ActivityHub>
));

const ShellCore = observer(({ uid, view, onSignedOut, panel }: { uid: number; view: View; onSignedOut: () => void; panel?: boolean }) => {
  const phone = useMedia("(max-width: 767px)");
  const db = useDb();
  const [q, setQ] = useSearchParams();
  const navigate = useNavigate();
  const { id: panelId } = useParams();
  const [order, setOrder] = useState<string[]>([]);
  const onOrder = useCallback((ids: string[]) => setOrder(ids), []);
  const search = q.toString() ? `?${q.toString()}` : "";
  const location = useLocation();
  const onOpen = useCallback(
    (id: string, opts?: { focus?: boolean }) => navigate(`${todoPath(id)}${search}`, { state: { view, focus: opts?.focus } satisfies PanelFrom & { focus?: boolean } }),
    [navigate, search, view],
  );
  // Copies made by Duplicate (card ⋮, list Actions, panel ⋮): the first opens in the panel with
  // its title selected; closing its panel scrolls to the copy and highlights it.
  const toast = useToast();
  const copies = useRef(new Set<string>());
  const [flash, setFlash] = useState<string | undefined>();
  const onDuplicated = useCallback(
    (ids: string[]) => {
      if (!ids.length) return;
      for (const id of ids) copies.current.add(id);
      if (ids.length > 1) toast(`${ids.length} copies made`);
      navigate(`${todoPath(ids[0]!)}${search}`, { state: { view, focus: true, select: true } satisfies PanelFrom & { focus?: boolean; select?: boolean } });
    },
    [navigate, search, view, toast],
  );
  const closePanel = useCallback(() => {
    if (panelId && copies.current.has(panelId)) setFlash(panelId);
    navigate(`${viewPath(view)}${search}`);
  }, [navigate, search, view, panelId]);
  useEffect(() => {
    if (!flash) return;
    let tries = 0;
    const find = () => {
      const el = document.querySelector<HTMLElement>(`[data-card-id="${flash}"], [data-row-id="${flash}"]`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
        el.animate([{ boxShadow: "0 0 0 3px var(--primary)", backgroundColor: "var(--accent)" }, { boxShadow: "0 0 0 0 transparent" }], { duration: 2000, easing: "ease-out" });
        setFlash(undefined);
      } else if (tries++ < 20) h = window.setTimeout(find, 100);
      else setFlash(undefined);
    };
    let h = window.setTimeout(find, 50);
    return () => clearTimeout(h);
  }, [flash]);
  // The calendar keeps its scale and date beside the filters (scale=, date=).
  const filters = fromQuery(withoutCal(q));
  const setFilters = (f: Filters) => {
    const next = toQuery(f);
    for (const k of CAL_KEYS) if (view === "calendar" && q.get(k)) next.set(k, q.get(k)!);
    setQ(next, { replace: true });
  };
  const searchRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | undefined>();
  const [help, setHelp] = useState(false);
  const [newSignal, setNewSignal] = useState(0);
  const plain = withoutCal(q);
  const query = plain.toString() ? `?${plain.toString()}` : "";
  // The person's name, as Odoo's header shows it (the partner name, not the login).
  const people = useCollection(db.people.sort("login", "asc"));
  const me = people.items.find((p) => p.id === String(uid));
  const myName = me?.["partner.name"] ?? auth.login();

  async function signOut() {
    await db.run.sign_out.start({}).done;
    auth.clear();
    await db.reconnect();
    onSignedOut();
  }
  const page: PageProps = { uid, filters, searchRef, onError: setError, onHelp: () => setHelp(true), newSignal, onOpen, onOrder };

  return (
    <DuplicatedContext.Provider value={onDuplicated}>
    <TagsProvider uid={uid}>
    <div className="flex h-dvh flex-col">
      <header className="flex flex-wrap items-center gap-2 border-b bg-card px-3 py-2">
        {/* P01: To-do | Project, for Project users only. */}
        <AreaSwitcher current="todo" show={me?.is_project_user === true} phone={phone} />
        {/* "New", top left as in Odoo: the quick add in the first column (N / Alt+C). */}
        <Button size="sm" className="max-md:h-11" onClick={() => setNewSignal((n) => n + 1)}>
          <Plus className="size-4" /> New
        </Button>
        {/* On a phone the area dropdown already says "To-do": the title gives its room to search. */}
        <h1 className={cn("text-lg font-semibold", phone && me?.is_project_user === true && "sr-only")}>To-dos</h1>
        <SearchBar ref={searchRef} filters={filters} onChange={setFilters} />
        {phone ? (
          // On a phone the four views fold into one menu (chunk 08, phone.md).
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" className="size-11" aria-label={`View: ${VIEWS.find((v) => v.view === view)?.title}`} title="View">
                {(() => {
                  const Icon = VIEWS.find((v) => v.view === view)?.icon ?? Kanban;
                  return <Icon className="size-4" />;
                })()}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {VIEWS.map((v) => (
                <DropdownMenuItem key={v.view} className="min-h-11" onSelect={() => navigate(`${v.path}${query}`)}>
                  <v.icon className="size-4" /> {v.title}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <nav className="flex rounded-md border" aria-label="View">
            {VIEWS.map((v) => (
              <Link key={v.view} to={`${v.path}${query}`} aria-current={view === v.view ? "page" : undefined} className={cn("p-2", view === v.view && "bg-secondary")} title={v.title}>
                <v.icon className="size-4" />
              </Link>
            ))}
          </nav>
        )}
        <LiveActivitiesMenu phone={phone} />
        <Button variant="ghost" size="icon" className="hidden md:inline-flex" onClick={() => setHelp(true)} aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)">
          <Keyboard className="size-4" />
        </Button>
        <span className="hidden text-sm text-muted-foreground lg:inline">{myName}</span>
        <Button variant="ghost" size="icon" onClick={signOut} aria-label="Sign out" title="Sign out">
          <LogOut className="size-4" />
        </Button>
      </header>
      {error && (
        <div role="alert" className="flex items-center gap-2 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
          <button className="ml-auto underline" onClick={() => setError(undefined)}>
            Dismiss
          </button>
        </div>
      )}
      {view === "board" ? <TodoBoard {...page} /> : view === "calendar" ? (
        <Suspense fallback={<p className="p-4 text-sm text-muted-foreground">Loading…</p>}>
          <CalendarPage {...page} />
        </Suspense>
      ) : view === "activity" ? (
        <Suspense fallback={<p className="p-4 text-sm text-muted-foreground">Loading…</p>}>
          <ActivityPage {...page} />
        </Suspense>
      ) : <TodoList {...page} />}
      <KeysHelp open={help} onClose={() => setHelp(false)} />
      {panel && panelId && (
        <Suspense fallback={<div className="fixed inset-y-0 right-0 z-40 w-full bg-card md:w-[min(760px,92vw)]" />}>
          <TodoPanel
            id={panelId}
            uid={uid}
            order={order}
            onOpenId={(id) => navigate(`${todoPath(id)}${search}`, { state: { view } satisfies PanelFrom, replace: true })}
            onClose={closePanel}
            focus={!!(location.state as { focus?: boolean } | null)?.focus}
            select={!!(location.state as { select?: boolean } | null)?.select}
            onDuplicated={onDuplicated}
          />
        </Suspense>
      )}
    </div>
    </TagsProvider>
    </DuplicatedContext.Provider>
  );
});
