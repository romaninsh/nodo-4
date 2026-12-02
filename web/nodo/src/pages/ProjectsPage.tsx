import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { observer, useCollection } from "@vantage-ui/client/react";
import { Archive, Plus, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useFavorite } from "@/lib/useFavorite";
import { useMedia } from "@/lib/useMedia";
import { projectAboutPath, projectPath } from "@/lib/routes";
import { useToast } from "@/components/Toast";
import { NewProjectDialog } from "@/components/project/NewProjectDialog";
import { ProjectShell } from "@/components/project/ProjectShell";
import { GRID, ProjectRow, type ProjectLookups } from "@/components/project/ProjectRow";
import type { Projects } from "../vantage.gen";
import { useDb } from "../db";

type Chip = "mine" | "favourites" | "followed" | "late" | "archived";
const CHIPS: { key: Chip; label: string; managers?: boolean }[] = [
  { key: "mine", label: "My projects" },
  { key: "favourites", label: "Favourites" },
  { key: "followed", label: "Followed" },
  { key: "late", label: "Late" },
  // P06: archived projects, for project managers (who may unarchive them).
  { key: "archived", label: "Archived", managers: true },
];

// The projects overview (/project, P01, mockups/projects-overview.html): one row per project,
// favourites first then the rest in Odoo's order; chips My projects, Favourites, Followed,
// Late; search by name or customer. The server filters and orders (entity `projects`).
// P06: "New project" (project managers; N) opens the dialog and lands on the new project's
// board; the Archived chip lists archived projects (project_records, active false).
export const ProjectsPage = observer(({ uid, onSignedOut }: { uid: number; onSignedOut: () => void }) => {
  const db = useDb();
  const navigate = useNavigate();
  const toast = useToast();
  const phone = useMedia("(max-width: 900px)");
  const [error, setError] = useState<string | undefined>();
  const [search, setSearch] = useState("");
  const [chips, setChips] = useState<Set<Chip>>(new Set());
  const [creating, setCreating] = useState(false);
  const where: [string, "eq" | "like", unknown][] = [];
  if (chips.has("mine")) where.push(["user_id", "eq", uid]);
  if (chips.has("favourites")) where.push(["is_favorite", "eq", true]);
  if (chips.has("followed")) where.push(["is_followed", "eq", true]);
  if (chips.has("late")) where.push(["is_late", "eq", true]);
  if (search.trim()) where.push(["search_text", "like", search.trim()]);
  const projects = useCollection(db.projects.where(where).sort("overview_rank", "asc"));
  const people = useCollection(db.people.sort("login", "asc"));
  // P07 (P06 review #10, #15): the server's verdict, from the same session flag create_project checks.
  const manager = people.items.find((x) => x.id === String(uid))?.can_create_project === true;
  const archivedOn = manager && chips.has("archived");
  // N opens New project (managers), outside a field.
  useEffect(() => {
    if (!manager) return;
    const onKey = (e: KeyboardEvent) => {
      const inField = e.target instanceof HTMLElement && !!e.target.closest("input,textarea,select,[contenteditable=true],[role=dialog]");
      if (!inField && !e.altKey && !e.ctrlKey && !e.metaKey && (e.key === "n" || e.key === "N")) {
        e.preventDefault();
        setCreating(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [manager]);
  const tags = useCollection(db.tags.sort("name_local", "asc"));
  const lookups: ProjectLookups = {
    nameById: new Map(people.items.map((p) => [p.id, p["partner.name"]] as const)),
    tagById: new Map(tags.items.map((t) => [t.id, { label: t.name_local ?? t.label, color: t.color }] as const)),
  };
  // The rows group by the server's star; a click flips the row's own star at once (useFavorite).
  const rows = projects.items.map((p) => ({ p, fav: !!p.is_favorite }));
  const favs = rows.filter((r) => r.fav);
  const rest = rows.filter((r) => !r.fav);
  const filtered = chips.size > 0 || !!search.trim();
  const loading = projects.loadState !== "complete" && projects.loadState !== "partial";

  const group = (label: ReactNode, list: typeof rows) =>
    list.length > 0 && (
      <>
        <div className="flex items-center gap-1 border-b bg-muted/60 px-3 py-1.5 text-sm font-semibold">{label}</div>
        {list.map(({ p }) => (
          <StarredRow key={p.id} p={p} lookups={lookups} phone={phone} onError={setError} />
        ))}
      </>
    );

  return (
    <ProjectShell
      uid={uid}
      title="Projects"
      search={search}
      onSearch={setSearch}
      searchPlaceholder="Search projects or customers…"
      error={error}
      onDismiss={() => setError(undefined)}
      onSignedOut={onSignedOut}
    >
      <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2">
        {manager && (
          <Button size="sm" className={cn(phone && "h-11")} onClick={() => setCreating(true)} title="New project (N)">
            <Plus className="size-4" /> New project
          </Button>
        )}
        {CHIPS.filter((c) => !c.managers || manager).map((c) => (
          <button
            key={c.key}
            type="button"
            aria-pressed={chips.has(c.key)}
            onClick={() =>
              setChips((s) => {
                const n = new Set(s);
                if (n.has(c.key)) n.delete(c.key);
                else n.add(c.key);
                return n;
              })
            }
            className={cn("min-h-9 rounded-full border px-3 text-sm", chips.has(c.key) ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent")}
          >
            {c.label}
          </button>
        ))}
        <span className="ml-auto text-sm text-muted-foreground">Favourites first</span>
      </div>
      {creating && (
        <NewProjectDialog
          open
          phone={phone}
          onClose={() => setCreating(false)}
          onCreated={(p) => {
            setCreating(false);
            toast(`${p.name} created.`);
            navigate(projectPath(p.id));
          }}
        />
      )}
      {archivedOn ? (
        <ArchivedProjects search={search} lookups={lookups} />
      ) : (
      <div className="min-h-0 flex-1 overflow-auto">
        {!phone && (
          <div className={cn(GRID, "sticky top-0 z-10 border-b bg-card px-3 py-2 text-sm font-medium text-muted-foreground")}>
            <span />
            <span>Project</span>
            <span>Status</span>
            <span>Progress</span>
            <span>Open</span>
            <span>Milestones</span>
            <span>Dates</span>
            <span>Team</span>
            <span />
          </div>
        )}
        {loading ? (
          <div aria-busy className="flex flex-col">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="m-3 h-12 animate-pulse rounded bg-muted" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="p-6 text-center text-muted-foreground">
            {filtered ? (
              <>
                <p>No project matches these filters.</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2"
                  onClick={() => {
                    setChips(new Set());
                    setSearch("");
                  }}
                >
                  Clear filters
                </Button>
              </>
            ) : (
              <p>No projects yet.</p>
            )}
          </div>
        ) : (
          <>
            {group(
              <>
                <Star className="size-4 fill-current" /> Favourites ({favs.length})
              </>,
              favs,
            )}
            {group(favs.length ? `All projects (${rest.length} more)` : "All projects", rest)}
          </>
        )}
      </div>
      )}
    </ProjectShell>
  );
});

// One overview row with its own star (lib/useFavorite.ts).
const StarredRow = observer(({ p, lookups, phone, onError }: { p: Projects; lookups: ProjectLookups; phone: boolean; onError: (m: string) => void }) => {
  const star = useFavorite(p, onError);
  return <ProjectRow p={p} favorite={star.favorite} lookups={lookups} phone={phone} onStar={() => void star.toggle()} to={projectPath(p.id)} />;
});

// The Archived chip (P06, managers): archived projects, each opening its page (read-only, with
// Unarchive). Read from project_records (Odoo's read rule; `projects` keeps active ones only).
const ArchivedProjects = observer(({ search, lookups }: { search: string; lookups: ProjectLookups }) => {
  const db = useDb();
  const rows = useCollection(db.project_records.where({ active: false }).sort("label", "asc"));
  const t = search.trim().toLowerCase();
  const items = rows.items.filter((p) => p.is_template !== true && (!t || `${p.label ?? ""} ${p.partner_name ?? ""}`.toLowerCase().includes(t)));
  if (rows.loadState === "loading") return <div aria-busy className="m-3 h-12 animate-pulse rounded bg-muted" />;
  return (
    <div className="min-h-0 flex-1 overflow-auto">
      <div className="flex items-center gap-1 border-b bg-muted/60 px-3 py-1.5 text-sm font-semibold">
        <Archive className="size-4" /> Archived projects ({items.length})
      </div>
      {items.length === 0 ? (
        <p className="p-6 text-center text-muted-foreground">No archived projects.</p>
      ) : (
        items.map((p) => (
          <Link key={p.id} to={projectAboutPath(p.id)} className="flex items-center gap-3 border-b px-3 py-2 hover:bg-accent">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{p.label}</span>
              {p.partner_name && <span className="block truncate text-xs text-muted-foreground">{p.partner_name}</span>}
            </span>
            <span className="text-sm text-muted-foreground">{lookups.nameById.get(String(p.user_id ?? "")) ?? ""}</span>
          </Link>
        ))
      )}
    </div>
  );
});
