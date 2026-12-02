import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { observer, useCollection } from "@vantage-ui/client/react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { idList } from "@/lib/format";
import { plainError } from "@/lib/errors";
import type { ConvertPreview, ConvertResult } from "@/lib/task";
import { useTagOptions } from "@/components/tags/useTagOptions";
import { useConfirm } from "@/components/Confirm";
import { NewProjectDialog } from "@/components/project/NewProjectDialog";
import { useDb } from "../../db";
import { AssigneeField, TagField, type NewTag, type PersonOption } from "./ChipFields";

type Props = {
  todoId: string;
  title: string;
  userIds: string[];
  tagIds: string[];
  meId: string;
  people: PersonOption[];
  phone: boolean;
  onClose: () => void;
  onConverted: (r: ConvertResult) => void;
};

type RunOut = { ok: boolean; value?: unknown };
// The picker's "+ New project…" entry.
const NEW = "__new__";
type Runner = { start: (a: unknown) => { done: Promise<RunOut>; error?: { message?: string } } };

// "Convert to Task" (chunk 09): Odoo's dialog (Project, Assignees, Tags; Convert to Task /
// Discard), plus the line saying what will happen and the project's tags first.
// Spec: agents/chunks/09-convert/mockups/convert.html (approved), notes/convert.md. P06 (Q-P6-5):
// project managers get "+ New project…", the New project dialog, then the new project picked.
export const ConvertDialog = observer((p: Props) => {
  const db = useDb();
  const confirm = useConfirm();
  const projects = useCollection(db.projects.sort("rank", "asc"));
  const allTags = useTagOptions();
  const [projectId, setProjectId] = useState("");
  const [users, setUsers] = useState<string[]>(p.userIds);
  const [tags, setTags] = useState<string[]>(p.tagIds);
  const [newTags, setNewTags] = useState<NewTag[]>([]);
  const [preview, setPreview] = useState<ConvertPreview | undefined>();
  const [error, setError] = useState<{ text: string; field?: "project" } | undefined>();
  const [busy, setBusy] = useState(false);
  const project = projects.items.find((x) => x.id === projectId);
  const people = useCollection(db.people.sort("login", "asc"));
  // P07 (P06 review #10, #15): the server's verdict, from the same session flag create_project checks.
  const manager = people.items.find((x) => x.id === p.meId)?.can_create_project === true;
  const [creating, setCreating] = useState(false);
  // A project just created shows in the picker before the live list catches up.
  const [made, setMade] = useState<{ id: string; name: string } | undefined>();
  const changed = !!projectId || users.join() !== p.userIds.join() || tags.join() !== p.tagIds.join() || newTags.length > 0;

  const runner = async (): Promise<Runner | undefined> => {
    const ref = db.todos.ref(p.todoId);
    const model = ref.value ?? (await ref.load());
    return model ? ((model.$run as unknown as Record<string, Runner>).convert_to_task) : undefined;
  };

  // The consequence line, from the server's own rule (stage, customer, sales item, email).
  useEffect(() => {
    setPreview(undefined);
    if (!projectId) return;
    let live = true;
    void (async () => {
      const r = await runner();
      if (!r) return;
      const run = r.start({ project_id: Number(projectId), preview: true });
      const out = await run.done;
      if (!live) return;
      if (out.ok) setPreview(out.value as ConvertPreview);
      else setError({ text: plainError(run.error?.message), field: "project" });
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  // The chosen project's tags first ("In this project"), then the others.
  const projectTags = useMemo(() => new Set(idList(project?.tag_ids)), [project?.tag_ids]);
  const tagOptions = allTags.options.map((t) => ({ ...t, onMyTodos: projectTags.has(t.id) }));

  async function convert() {
    if (!projectId) return setError({ text: "Choose a project", field: "project" });
    setBusy(true);
    setError(undefined);
    const r = await runner();
    if (!r) {
      setBusy(false);
      return setError({ text: "This to-do isn't on your board any more" });
    }
    const args: Record<string, unknown> = { project_id: Number(projectId) };
    if (users.join() !== p.userIds.join()) args.user_ids = users.map(Number);
    if (tags.join() !== p.tagIds.join() || newTags.length) args.tag_ids = tags.map(Number);
    if (newTags.length) args.new_tags = newTags;
    const run = r.start(args);
    const out = await run.done;
    setBusy(false);
    if (out.ok) p.onConverted(out.value as ConvertResult);
    else {
      const text = plainError(run.error?.message);
      setError({ text, field: /project/i.test(text) ? "project" : undefined });
    }
  }

  async function discard() {
    if (busy) return;
    if (changed && !(await confirm({ title: "Discard the conversion?", body: "The project, assignees and tags you picked here are dropped. The to-do stays as it is.", confirm: "Discard", cancel: "Keep editing" }))) return;
    p.onClose();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && void discard()}>
      <DialogContent
        className={cn("max-w-xl p-0", p.phone && "top-auto bottom-0 left-0 w-full max-w-none translate-x-0 translate-y-0 rounded-b-none")}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !(e.target instanceof HTMLTextAreaElement) && !(e.target as HTMLElement).closest("[role=combobox],[role=listbox]")) {
            e.preventDefault();
            void convert();
          }
        }}
      >
        <div className="flex items-center border-b px-4 py-3">
          <DialogTitle className="text-base font-semibold">Convert to Task</DialogTitle>
          <button type="button" className="ml-auto rounded p-1 hover:bg-accent" aria-label="Close" onClick={() => void discard()}>
            <X className="size-4" />
          </button>
        </div>
        <DialogDescription className="sr-only">Turn "{p.title}" into a task of a project.</DialogDescription>
        <div className="flex flex-col gap-3 px-4 py-3">
          <label className={cn("grid items-start gap-x-3 gap-y-1 text-sm", p.phone ? "grid-cols-1" : "grid-cols-[6rem_1fr]")}>
            <span className="pt-2 font-medium">
              Project <span className="text-destructive">*</span>
            </span>
            <span className="flex flex-col gap-1">
              <select
                autoFocus
                aria-label="Project"
                aria-invalid={error?.field === "project" || undefined}
                disabled={busy}
                value={projectId}
                onChange={(e) => {
                  if (e.target.value === NEW) return setCreating(true);
                  setProjectId(e.target.value);
                  setError(undefined);
                }}
                className={cn("rounded-md border bg-background px-2 py-2 text-sm", p.phone && "h-11 text-base", error?.field === "project" && "border-2 border-destructive")}
              >
                <option value="">Choose a project…</option>
                {projects.items.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.label}
                  </option>
                ))}
                {made && !projects.items.some((x) => x.id === made.id) && <option value={made.id}>{made.name}</option>}
                {manager && <option value={NEW}>+ New project…</option>}
              </select>
              {error?.field === "project" && (
                <span role="alert" className="text-destructive">
                  {error.text}
                </span>
              )}
              {preview && <span className="text-muted-foreground" data-testid="convert-consequence">{preview.text}</span>}
              {projects.loadState !== "loading" && !projects.items.length && <span className="text-muted-foreground">No project you may use yet.</span>}
            </span>
          </label>
          <AssigneeField
            ids={users}
            people={p.people}
            meId={p.meId}
            confirmingSelf={false}
            onChange={setUsers}
            onRemoveSelf={() => setUsers((u) => u.filter((x) => x !== p.meId))}
            onConfirmSelf={() => {}}
            onKeepSelf={() => {}}
            phone={p.phone}
          />
          <TagField
            ids={tags}
            newTags={newTags}
            tags={tagOptions}
            onChange={(ids, n) => {
              setTags(ids);
              setNewTags(n);
            }}
            phone={p.phone}
            firstHeading={project ? "In this project" : undefined}
            placeholder="Choose tags from the selected project"
          />
          {error && error.field !== "project" && (
            <p role="alert" className="text-sm text-destructive">
              {error.text}
            </p>
          )}
        </div>
        {creating && (
          <NewProjectDialog
            open
            phone={p.phone}
            onClose={() => setCreating(false)}
            onCreated={(np) => {
              setCreating(false);
              setMade(np);
              setProjectId(np.id);
              setError(undefined);
            }}
          />
        )}
        <div className="flex items-center gap-2 border-t px-4 py-3">
          <Button disabled={busy} onClick={() => void convert()} className={cn(p.phone && "h-11")}>
            {busy ? "Converting…" : "Convert to Task"}
          </Button>
          <Button variant="outline" disabled={busy} onClick={() => void discard()} className={cn(p.phone && "h-11")}>
            Discard
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
});
