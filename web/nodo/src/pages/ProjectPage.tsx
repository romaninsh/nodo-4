import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { observer, useCollection, useRecord } from "@vantage-ui/client/react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ActivityHub } from "@/components/activities/ActivityHub";
import { Chatter, askUnfollowProject } from "@/components/chatter/Chatter";
import { NO_DRAFT, type Draft } from "@/components/chatter/types";
import { useConfirm } from "@/components/Confirm";
import { useToast } from "@/components/Toast";
import { ProjectShell } from "@/components/project/ProjectShell";
import { safeBody } from "@/lib/chatter";
import { idList } from "@/lib/format";
import { projectDates, statusOf } from "@/lib/project";
import { runOnRecord } from "@/lib/recordActions";
import { PROJECT_HOME, projectPath } from "@/lib/routes";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";
import { useDb } from "../db";

// Who can see a project, in words (privacy_visibility).
const PRIVACY: Record<string, string> = {
  followers: "Invited team members only",
  employees: "All internal users",
  portal: "Customers too",
};

export const ProjectPage = observer(({ uid, onSignedOut }: { uid: number; onSignedOut: () => void }) => (
  <ActivityHub uid={uid}>
    <ProjectPageCore uid={uid} onSignedOut={onSignedOut} />
  </ActivityHub>
));

// A project's own page (/project/:projectId/about, P05 Q-H1, mockups/project-page.approved.png):
// its details read-only on the left (P06 makes the same page editable), its chatter on the
// right from 1400 px, below on narrower screens. Reached from the board's header, the
// overview row's menu, message links and a task's preferences hint.
// Spec: agents/chunks/P05-project-chatter/notes/project-page.md, project-messages.md.
const ProjectPageCore = observer(({ uid, onSignedOut }: { uid: number; onSignedOut: () => void }) => {
  const { projectId = "0" } = useParams();
  const db = useDb();
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const wide = useMedia("(min-width: 1400px)");
  const phone = useMedia("(max-width: 767px)");
  const [draft, setDraft] = useState<Draft>(NO_DRAFT);
  const [busy, setBusy] = useState(false);
  const ref = useMemo(() => db.project_records.ref(projectId), [db, projectId]);
  const rec = useRecord(ref);
  const p = rec.value;
  const people = useCollection(db.people.sort("login", "asc"));
  const tags = useCollection(db.tags.sort("name_local", "asc"));

  if (rec.status === "missing" || rec.status === "error") {
    return (
      <ProjectShell uid={uid} onSignedOut={onSignedOut} onDismiss={() => {}}>
        <div className="mx-auto max-w-3xl p-4">
          <div role="alert" className="rounded-md border bg-accent/40 p-3 text-sm">
            <p>You can't open this project.</p>
            <Button size="sm" className="mt-2" onClick={() => navigate(PROJECT_HOME)}>
              Back to Projects
            </Button>
          </div>
        </div>
      </ProjectShell>
    );
  }

  const name = p?.label ?? "…";
  const nameOf = (id: string) => people.items.find((x) => x.id === id)?.["partner.name"] ?? "";
  const members = idList(p?.member_ids).map(nameOf).filter(Boolean);
  const tagNames = idList(p?.project_tag_ids).map((id) => tags.items.find((t) => t.id === id)?.name_local ?? "").filter(Boolean);
  const dates = p ? projectDates(p.date_start, p.date, 0) : undefined;
  const status = statusOf(p?.last_update_status);
  const followed = p?.is_followed === true;

  async function toggleFollow() {
    if (!p) return;
    if (followed && !(await askUnfollowProject(confirm, name, p.my_followed_task_count ?? 0))) return;
    setBusy(true);
    const out = await runOnRecord(db, { model: "project.project", resId: projectId }, followed ? "unfollow" : "follow", {});
    setBusy(false);
    if (!out.ok) toast(out.error ?? "That didn't work");
  }

  const row = (label: string, value: React.ReactNode) => (
    <div className="grid grid-cols-[10rem_1fr] gap-2 py-0.5 text-sm max-sm:grid-cols-[8rem_1fr]">
      <span className="text-muted-foreground">{label}</span>
      <span>{value}</span>
    </div>
  );

  const details = (
    <section aria-label="Project details" className="min-w-0 flex-1 p-4">
      <h2 className="mb-3 text-2xl font-semibold">{name}</h2>
      {p && (
        <>
          {row("Customer", p.partner_name || "—")}
          {row("Project manager", p.manager_name || "—")}
          {row("Planned dates", dates?.range || "—")}
          {tagNames.length > 0 &&
            row(
              "Tags",
              <span className="flex flex-wrap gap-1">
                {tagNames.map((t) => (
                  <span key={t} className="rounded-full bg-amber-100 px-2 text-xs text-amber-900">
                    {t}
                  </span>
                ))}
              </span>,
            )}
          {row("Who can see it", PRIVACY[p.privacy_visibility ?? ""] ?? "—")}
          {p.privacy_visibility === "followers" && row("Team members", members.join(", ") || "—")}
          {row("Status", <span className={cn("rounded px-1.5 py-0.5 text-xs font-medium", status.className)}>{status.label}</span>)}
          {p.active === false && row("Archived", "Yes")}
          <div className="mt-4 min-h-24 rounded-md border p-3 text-sm">
            {p.description ? <div className="prose-todo" dangerouslySetInnerHTML={{ __html: safeBody(p.description) }} /> : <p className="text-muted-foreground italic">No description.</p>}
          </div>
        </>
      )}
    </section>
  );

  const chatter = p ? (
    <Chatter
      model="project.project"
      resId={projectId}
      uid={uid}
      draft={draft}
      onDraft={setDraft}
      phone={phone}
      project={{ canPost: p.can_post === true, name, allowDependencies: p.allow_task_dependencies === true, followedTasks: p.my_followed_task_count ?? 0 }}
    />
  ) : null;

  return (
    <ProjectShell
      uid={uid}
      onSignedOut={onSignedOut}
      onDismiss={() => {}}
      title={
        <>
          <Link to={PROJECT_HOME} className="text-sm font-normal text-muted-foreground hover:underline">
            Projects /
          </Link>
          <span className="truncate">{name}</span>
        </>
      }
      extras={
        p && (
          <span className="flex items-center gap-1.5">
            <Button variant="outline" size="sm" className="max-md:h-11" asChild>
              <Link to={projectPath(projectId)}>
                {p.label_tasks_local ?? "Tasks"} {p.task_count ?? 0}
              </Link>
            </Button>
            <Button variant="outline" size="sm" className="max-md:h-11" disabled={busy} aria-pressed={followed} onClick={() => void toggleFollow()}>
              {followed ? (
                <>
                  <Check className="size-4" /> Following
                </>
              ) : (
                "Follow"
              )}
            </Button>
          </span>
        )
      }
    >
      <div className={cn("flex min-h-0 flex-1 overflow-y-auto", wide ? "flex-row" : "flex-col")}>
        {details}
        <div className={cn(wide ? "w-[480px] shrink-0 overflow-y-auto border-l" : "border-t")}>{chatter}</div>
      </div>
    </ProjectShell>
  );
});
