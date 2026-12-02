import { useEffect, useState, type ReactNode } from "react";
import { Navigate } from "react-router";
import { observer, useCollection } from "@vantage-ui/client/react";
import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useFavorite } from "@/lib/useFavorite";
import { useMedia } from "@/lib/useMedia";
import { projectPath, TODO_HOME } from "@/lib/routes";
import { useToast } from "@/components/Toast";
import { ProjectShell } from "@/components/project/ProjectShell";
import { GRID, ProjectRow, type ProjectLookups } from "@/components/project/ProjectRow";
import type { Projects } from "../vantage.gen";
import { useDb } from "../db";

// Only Project users have the Project area; others land on To-do with a word why
// (project-area.md).
export const ProjectOnly = observer(({ uid, children }: { uid: number; children: ReactNode }) => {
  const db = useDb();
  const toast = useToast();
  const people = useCollection(db.people.sort("login", "asc"));
  const me = people.items.find((p) => p.id === String(uid));
  const refused = people.loadState === "complete" && (!me || me.is_project_user !== true);
  useEffect(() => {
    if (refused) toast("Project is for project users");
  }, [refused, toast]);
  if (refused) return <Navigate to={TODO_HOME} replace />;
  return <>{children}</>;
});

type Chip = "mine" | "favourites" | "followed" | "late";
const CHIPS: { key: Chip; label: string }[] = [
  { key: "mine", label: "My projects" },
  { key: "favourites", label: "Favourites" },
  { key: "followed", label: "Followed" },
  { key: "late", label: "Late" },
];

// The projects overview (/project, P01, mockups/projects-overview.html): one row per project,
// favourites first then the rest in Odoo's order; chips My projects, Favourites, Followed,
// Late; search by name or customer. The server filters and orders (entity `projects`).
export const ProjectsPage = observer(({ uid, onSignedOut }: { uid: number; onSignedOut: () => void }) => {
  const db = useDb();
  const phone = useMedia("(max-width: 900px)");
  const [error, setError] = useState<string | undefined>();
  const [search, setSearch] = useState("");
  const [chips, setChips] = useState<Set<Chip>>(new Set());
  const where: [string, "eq" | "like", unknown][] = [];
  if (chips.has("mine")) where.push(["user_id", "eq", uid]);
  if (chips.has("favourites")) where.push(["is_favorite", "eq", true]);
  if (chips.has("followed")) where.push(["is_followed", "eq", true]);
  if (chips.has("late")) where.push(["is_late", "eq", true]);
  if (search.trim()) where.push(["search_text", "like", search.trim()]);
  const projects = useCollection(db.projects.where(where).sort("overview_rank", "asc"));
  const people = useCollection(db.people.sort("login", "asc"));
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
        {CHIPS.map((c) => (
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
    </ProjectShell>
  );
});

// One overview row with its own star (lib/useFavorite.ts).
const StarredRow = observer(({ p, lookups, phone, onError }: { p: Projects; lookups: ProjectLookups; phone: boolean; onError: (m: string) => void }) => {
  const star = useFavorite(p, onError);
  return <ProjectRow p={p} favorite={star.favorite} lookups={lookups} phone={phone} onStar={() => void star.toggle()} to={projectPath(p.id)} />;
});
