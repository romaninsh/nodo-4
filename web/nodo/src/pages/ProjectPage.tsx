import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { observer, useCollection, useRecord } from "@vantage-ui/client/react";
import { Archive, ArchiveRestore, Check, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ActivityHub } from "@/components/activities/ActivityHub";
import { Chatter, askUnfollowProject } from "@/components/chatter/Chatter";
import { NO_DRAFT, type Draft } from "@/components/chatter/types";
import { useConfirm } from "@/components/Confirm";
import { useToast } from "@/components/Toast";
import { ActionMenu, type MenuEntry } from "@/components/ActionMenu";
import { SaveChangesPrompt } from "@/components/form/SaveChangesPrompt";
import { ProjectShell } from "@/components/project/ProjectShell";
import { ProjectForm, type ProjectTab } from "@/components/project/ProjectForm";
import { TagsProvider } from "@/components/tags/TagsProvider";
import { useTagOptions } from "@/components/tags/useTagOptions";
import { safeBody } from "@/lib/chatter";
import { idList } from "@/lib/format";
import { plainError } from "@/lib/errors";
import { colleagueOptions } from "@/lib/people";
import { projectDates, statusOf } from "@/lib/project";
import {
  archiveText,
  deleteText,
  projectValues,
  sameProject,
  saveArgs,
  saveQuestions,
  teamOnly,
  unarchiveText,
  visibilityLabel,
  type ProjectValues,
} from "@/lib/projectForm";
import { useFavorite } from "@/lib/useFavorite";
import { useRecordForm } from "@/lib/useRecordForm";
import { runOnRecord } from "@/lib/recordActions";
import { PROJECT_HOME, projectPath } from "@/lib/routes";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";
import { useDb } from "../db";

export const ProjectPage = observer(({ uid, onSignedOut }: { uid: number; onSignedOut: () => void }) => (
  <ActivityHub uid={uid}>
    <TagsProvider uid={uid}>
      <ProjectPageCore uid={uid} onSignedOut={onSignedOut} />
    </TagsProvider>
  </ActivityHub>
));

// A project's own page (/project/:projectId/about, P05 Q-H1): its details on the left, its
// chatter on the right from 1400 px, below on narrower screens. P06 (mockups/
// project-page-edit.approved.png): for a project manager the details are a form with an
// explicit Save / Discard (useRecordForm), tabs Description and Settings, and a ⋮ menu
// (Archive / Unarchive, Delete); an archived project is read-only with a banner and Unarchive.
// What I may do comes from the server's verdicts (project_records.can_*).
// Spec: agents/chunks/P05-project-chatter/notes/project-page.md; P06-project-edit/notes/*.md.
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
  const [tab, setTab] = useState<ProjectTab>("description");
  const [customerName, setCustomerName] = useState<string | null | undefined>();
  const [pageError, setPageError] = useState<string | undefined>();
  const ref = useMemo(() => db.project_records.ref(projectId), [db, projectId]);
  const rec = useRecord(ref);
  const p = rec.value;
  // The star reads the overview's row (active projects only).
  const starRef = useMemo(() => db.projects.ref(projectId), [db, projectId]);
  const starRow = useRecord(starRef).value;
  const star = useFavorite(starRow ?? undefined, setPageError);
  const people = useCollection(db.people.sort("login", "asc"));
  const tagOptions = useTagOptions();
  const companies = useCollection(db.companies.where({ is_mine: true }).sort("name", "asc"));
  const editable = p?.can_edit === true;

  const server = useMemo(() => projectValues(p ?? undefined), [p, p?.label, p?.partner_id, p?.user_id, p?.date_start, p?.date, p?.project_tag_ids, p?.description, p?.label_tasks_local, p?.company_id, p?.privacy_visibility, p?.member_ids, p?.allow_recurring_tasks, p?.allow_task_dependencies, p?.allow_milestones, p?.allow_timesheets]);
  const form = useRecordForm<ProjectValues>({
    server,
    same: sameProject,
    readOnly: !editable,
    block: "path",
    echoOf: { new_tags: "tag_ids" },
    onDiscard: () => setCustomerName(undefined),
    submit: async (send, values) => {
      if (!p) return { ok: false, message: "You can't open this project" };
      if (send.name !== undefined && !values.name.trim()) return { ok: false, message: "Give the project a name", field: "name" };
      const company = companies.items.find((c) => c.id === values.company_id)?.name;
      for (const q of saveQuestions(send, form.saved, { name: p.label ?? "", waiting: p.waiting_task_count ?? 0, recurring: p.recurring_task_count ?? 0, collaborators: p.collaborator_names, company })) {
        if (!(await confirm({ ...q, cancel: "Back" }))) return { ok: false, message: "Not saved yet: your changes are still here." };
      }
      const run = db.run.save_project.start(saveArgs(projectId, send, values));
      const out = await run.done;
      if (!out.ok) {
        const text = plainError(run.error?.message, "That didn't work");
        const field = /name/i.test(text) ? "name" : /date/i.test(text) ? "date" : /manager/i.test(text) ? "user_id" : undefined;
        return { ok: false, message: text, field: field as keyof ProjectValues | undefined };
      }
      const events = (out.value as { events?: string[] } | undefined)?.events ?? [];
      const manager = colleagueOptions(people.items).find((x) => x.id === values.user_id)?.name ?? people.items.find((x) => x.id === values.user_id)?.["partner.name"];
      toast(events.includes("notify") && manager ? `Saved. ${manager} is told they manage it now.` : "Saved.");
      setCustomerName(undefined);
      return { ok: true };
    },
  });
  const { values, dirty, save } = form;

  // Another project in the same page: start clean.
  useEffect(() => {
    form.reset();
    setCustomerName(undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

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
  const tagNames = idList(p?.project_tag_ids).map((id) => tagOptions.options.find((t) => t.id === id)?.label ?? "").filter(Boolean);
  const dates = p ? projectDates(p.date_start, p.date, 0) : undefined;
  const status = statusOf(p?.last_update_status);
  const followed = p?.is_followed === true;
  const archived = p?.active === false;
  // Internal, active people for the manager and team pickers.
  const internal = people.items.filter((x) => x.active === true && x.share !== true).map((x) => ({ id: x.id, name: x["partner.name"] ?? x.login ?? x.id, login: x.login ?? "" }));

  async function toggleFollow() {
    if (!p) return;
    if (followed && !(await askUnfollowProject(confirm, name, p.my_followed_task_count ?? 0))) return;
    setBusy(true);
    const out = await runOnRecord(db, { model: "project.project", resId: projectId }, followed ? "unfollow" : "follow", {});
    setBusy(false);
    if (!out.ok) toast(out.error ?? "That didn't work");
  }

  async function lifecycle(action: "archive_project" | "unarchive_project" | "delete_project") {
    if (!p) return;
    const n = p.all_task_count ?? 0;
    const ask = action === "archive_project" ? archiveText(name, n) : action === "unarchive_project" ? unarchiveText(name, n, p.archived_task_count ?? 0) : deleteText(name, n);
    if (!(await confirm({ ...ask, danger: action === "delete_project" }))) return;
    if (dirty) form.discard();
    setBusy(true);
    const args = { id: Number(projectId) };
    const run = action === "archive_project" ? db.run.archive_project.start(args) : action === "unarchive_project" ? db.run.unarchive_project.start(args) : db.run.delete_project.start(args);
    const out = await run.done;
    setBusy(false);
    if (!out.ok) return setPageError(plainError(run.error?.message, "That didn't work"));
    if (action === "delete_project") {
      toast(`${name} deleted.`);
      navigate(PROJECT_HOME, { replace: true });
    } else {
      // Read the record again at once: opened from the Archived list, the live copy can lag
      // behind a row that just left that list.
      await ref.load();
      toast(action === "archive_project" ? `${name} archived.` : `${name} is back.`);
    }
  }

  // The server's sentence (project_records.delete_blocker), the one place it is written.
  const blocker = p?.delete_blocker ?? undefined;
  const menu: MenuEntry[] = [];
  if (p?.can_archive) menu.push({ key: "archive", label: "Archive", icon: Archive, run: () => void lifecycle("archive_project") });
  if (p?.can_unarchive) menu.push({ key: "unarchive", label: "Unarchive", icon: ArchiveRestore, run: () => void lifecycle("unarchive_project") });
  if (p?.can_archive || p?.can_unarchive) {
    menu.push({ key: "delete", label: "Delete", icon: Trash2, danger: !blocker, disabled: !!blocker, note: blocker, title: blocker, divider: true, run: () => void lifecycle("delete_project") });
  }

  const row = (label: string, value: React.ReactNode) => (
    <div className="grid grid-cols-[10rem_1fr] gap-2 py-0.5 text-sm max-sm:grid-cols-[8rem_1fr]">
      <span className="text-muted-foreground">{label}</span>
      <span>{value}</span>
    </div>
  );

  const err = save.kind === "error" ? save : undefined;
  const saveBar = editable && (dirty || err) && (
    <div role="status" className={cn("flex flex-wrap items-center gap-2 border-b px-4 py-2 text-sm", err ? "bg-destructive/10" : "bg-amber-50")}>
      <span className="min-w-0 flex-1">{err ? err.message : "Unsaved changes"}</span>
      <Button size="sm" className={cn(phone && "h-11")} disabled={!dirty || save.kind === "saving"} onClick={() => void form.flush()} title="Save (Ctrl+S)">
        {save.kind === "saving" ? "Saving…" : "Save"}
      </Button>
      <Button size="sm" variant="outline" className={cn(phone && "h-11")} disabled={save.kind === "saving"} onClick={form.discard} title="Discard (Alt+J)">
        Discard
      </Button>
    </div>
  );

  const readOnly = p && (
    <>
      <h2 className="mb-3 text-2xl font-semibold">{name}</h2>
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
      {row("Who can see it", visibilityLabel(p.privacy_visibility))}
      {teamOnly(p.privacy_visibility) && row("Team members", members.join(", ") || "—")}
      {row("Status", <span className={cn("rounded px-1.5 py-0.5 text-xs font-medium", status.className)}>{status.label}</span>)}
      <div className="mt-4 min-h-24 rounded-md border p-3 text-sm">
        {p.description ? <div className="safe-html prose-todo" dangerouslySetInnerHTML={{ __html: safeBody(p.description) }} /> : <p className="text-muted-foreground italic">No description.</p>}
      </div>
    </>
  );

  const details = (
    <section aria-label="Project details" className="min-w-0 flex-1">
      {archived && (
        <div role="status" className="flex flex-wrap items-center gap-2 border-b bg-red-50 px-4 py-2 text-sm font-medium">
          <span className="flex-1">This project is archived.</span>
          {p?.can_unarchive && (
            <Button size="sm" className={cn(phone && "h-11")} disabled={busy} onClick={() => void lifecycle("unarchive_project")}>
              Unarchive
            </Button>
          )}
        </div>
      )}
      {saveBar}
      {pageError && (
        <p role="alert" className="border-b bg-destructive/10 px-4 py-2 text-sm">
          {pageError}{" "}
          <button type="button" className="underline" onClick={() => setPageError(undefined)}>
            Dismiss
          </button>
        </p>
      )}
      {editable && p ? (
        <div className="py-3">
          <ProjectForm
            values={values}
            onChange={form.change}
            onCustomerName={setCustomerName}
            customerPicked={values.partner_id !== form.saved.partner_id && !!values.partner_id}
            info={{
              customerName: customerName !== undefined ? customerName : p.partner_name,
              phone: customerName !== undefined ? undefined : p.partner_phone,
              email: customerName !== undefined ? undefined : p.partner_email,
              allocatedHours: p.allocated_hours,
              billable: p.allow_billable === true || !!values.partner_id,
              saleLine: p.sale_line_label,
              companyName: p.company_name,
            }}
            people={internal}
            tags={tagOptions.options}
            companies={companies.items.map((c) => ({ id: c.id, name: c.name ?? "" }))}
            tab={tab}
            onTab={setTab}
            phone={phone}
            disabled={save.kind === "saving" || busy}
            errorField={err?.field}
          />
        </div>
      ) : (
        <div className="p-4">{readOnly}</div>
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
      project={{
        canPost: p.can_post === true,
        canManageFollowers: p.can_manage_followers === true,
        canFiles: p.can_files === true,
        canAssignOthers: p.can_assign_others === true,
        name,
        allowDependencies: p.allow_task_dependencies === true,
        followedTasks: p.my_followed_task_count ?? 0,
      }}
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
          {starRow && (
            <button type="button" aria-pressed={star.favorite} aria-label={star.favorite ? "Remove from favourites" : "Add to favourites"} className="rounded p-1 hover:bg-accent" onClick={() => void star.toggle()}>
              <Star className={cn("size-4", star.favorite ? "fill-amber-400 text-amber-400" : "text-muted-foreground")} />
            </button>
          )}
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
            {menu.length > 0 && <ActionMenu label="Project actions" entries={menu} phone={phone} align="end" variant="outline" />}
          </span>
        )
      }
    >
      <div className={cn("flex min-h-0 flex-1 overflow-y-auto", wide ? "flex-row" : "flex-col")}>
        {details}
        <div className={cn(wide ? "w-[480px] shrink-0 overflow-y-auto border-l" : "border-t")}>{chatter}</div>
      </div>
      <SaveChangesPrompt {...form.promptProps()} />
    </ProjectShell>
  );
});
