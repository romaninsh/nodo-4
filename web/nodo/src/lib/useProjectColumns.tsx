import { useState } from "react";
import { useCollection } from "@vantage-ui/client/react";
import { plainError } from "@/lib/errors";
import { useToast } from "@/components/Toast";
import { DeleteColumnDialog, EditColumnDialog, type EditValues, type StageSection } from "@/components/columns/ColumnDialogs";
import { emailChoiceName, otherProjects, removeCase, removeText, removedToast, sharedNote, stageName, type RemoveCase } from "@/lib/columns";
import { resultText } from "@/lib/runResult";
import { useColumnTools } from "@/lib/useColumnTools";
import type { ProjectColumns } from "../vantage.gen";
import { useDb } from "../db";

// A project board's column as the board draws it: its key is the stage id.
export type ProjectColumn = { key: string; label: string; fold: boolean; stage?: ProjectColumns };

// Odoo's periods for a column already asking for ratings on a schedule (kept as it is).
const PERIODS: Record<string, string> = {
  daily: "every day",
  weekly: "every week",
  bimonthly: "twice a month",
  monthly: "every month",
  quarterly: "every three months",
  yearly: "every year",
};

// The columns of a project board and their tools (P07, agents/chunks/P07-columns/notes/):
// the shared header, ⋯ menu, drag and "+ Add column" (lib/useColumnTools.tsx, as To-do's), with
// the project's actions (add_stage, save_stage, move_stage, delete_stage / archive_stage and
// the Undo, unarchive_stage) and its dialogs. `manage`: me.can_manage_columns (project
// managers); everyone else gets Fold only.
export function useProjectColumns(
  projectId: string,
  projectName: string,
  columns: readonly ProjectColumn[],
  byStage: boolean,
  manage: boolean,
  onError: (m: string) => void,
) {
  const db = useDb();
  const toast = useToast();
  const [editing, setEditing] = useState<string | undefined>();
  const [removing, setRemoving] = useState<string | undefined>();
  const col = (key: string) => columns.find((c) => c.key === key && c.stage);

  async function save(c: ProjectColumn | undefined, v: Parameters<ProjectColumns["save_stage"]>[0]): Promise<string | undefined> {
    if (!c?.stage) return undefined;
    const out = await c.stage.save_stage(v);
    return out.ok ? undefined : plainError(out.error.message, "Could not save the column");
  }

  // `kind` and `count` are what the open dialog showed (project_column_counts); the server
  // checks the same facts again.
  async function remove(c: ProjectColumn, kind: RemoveCase, count: number) {
    const s = c.stage!;
    if (kind === "delete") {
      const out = await s.delete_stage();
      if (!out.ok) return onError(plainError(out.error.message, "Could not delete the column"));
      return toast(removedToast(kind, c.label, 0));
    }
    // The run (not the row method, which answers with the row) carries the body's answer.
    const run = s.$run.archive_stage.start({});
    const out = await run.done;
    if (!out.ok) return onError(plainError(run.error?.message, "Could not archive the column"));
    const token = resultText(out.value, "undo");
    // Q-P7-3: Undo right after, by the server's token (the column and exactly those tasks back).
    toast(removedToast(kind, c.label, count), async () => {
      const r = db.run.unarchive_stage.start({ project_id: Number(projectId), undo: token });
      const back = await r.done;
      if (!back.ok) onError(plainError(r.error?.message, "Could not bring the column back"));
      else toast(`Column "${c.label}" is back.`);
    });
  }

  const tools = useColumnTools(
    columns.filter((c) => c.stage),
    byStage,
    manage,
    {
      add: async (name) => {
        const r = db.run.add_stage.start({ project_id: Number(projectId), label: name });
        const out = await r.done;
        if (!out.ok) return { error: plainError(r.error?.message, "Could not add the column") };
        return { id: resultText(out.value, "id") };
      },
      rename: (key, name) => save(col(key), { label: name }),
      move: async (key, after) => {
        const s = col(key)?.stage;
        if (!s) return;
        const out = await s.move_stage(after === undefined ? {} : { after_id: Number(after) });
        if (!out.ok) onError(plainError(out.error.message, "Could not move the column"));
      },
      edit: setEditing,
      remove: setRemoving,
    },
  );

  const editCol = manage ? col(editing ?? "") : undefined;
  const removeCol = manage ? col(removing ?? "") : undefined;
  const phone = tools.phone;

  const dialogs = (
    <>
      {editCol?.stage && (
        <ProjectEditDialog
          column={editCol}
          phone={phone}
          onClose={() => setEditing(undefined)}
          onSave={async (v) => {
            const e = await save(editCol, v);
            if (!e) setEditing(undefined);
            return e;
          }}
        />
      )}
      {removeCol?.stage && (
        <ProjectRemoveDialog
          column={removeCol}
          projectName={projectName}
          phone={phone}
          onClose={() => setRemoving(undefined)}
          onRemove={(kind, count) => void remove(removeCol, kind, count)}
        />
      )}
    </>
  );

  return { parts: tools.parts, dialogs, showCol: tools.showCol, openAdd: () => tools.setAddOpen(true), addOpen: tools.addOpen, add: tools.add };
}

// The Delete… dialog of a project column (P07 review #2): its task counts are read only while it
// is open (project_column_counts follows task writes; the board's column list doesn't).
function ProjectRemoveDialog({
  column,
  projectName,
  phone,
  onClose,
  onRemove,
}: {
  column: ProjectColumn;
  projectName: string;
  phone: boolean;
  onClose: () => void;
  onRemove: (kind: RemoveCase, count: number) => void;
}) {
  const db = useDb();
  const s = column.stage!;
  const counts = useCollection(db.project_column_counts.where({ project_id: Number(s.project_id), type_id: Number(s.type_id) }));
  const n = counts.items[0];
  if (!n) return null; // a moment while the counts load
  const kind = removeCase({ task_count_all: n.task_count_all, other_task_count: n.other_task_count, other_projects: s.other_projects });
  const count = Number(n.task_count ?? 0);
  const others = otherProjects(s.other_project_names, s.other_projects);
  const words = removeText(kind, column.label, count, Number(n.archived_task_count ?? 0), projectName, others, Number(s.other_projects ?? 0));
  return (
    <DeleteColumnDialog
      open
      phone={phone}
      name={column.label}
      count={count}
      project={words}
      onClose={onClose}
      onDelete={() => onRemove(kind, count)}
      onAddColumn={() => {}}
    />
  );
}

// The Edit dialog of a project column: To-do's EditColumnDialog with the stage section. The
// task emails load only when it opens.
function ProjectEditDialog({
  column,
  phone,
  onClose,
  onSave,
}: {
  column: ProjectColumn;
  phone: boolean;
  onClose: () => void;
  onSave: (v: Parameters<ProjectColumns["save_stage"]>[0]) => Promise<string | undefined>;
}) {
  const db = useDb();
  const emails = useCollection(db.task_emails.where({ model: "project.task" }).sort("label", "asc"));
  const s = column.stage!;
  const others = otherProjects(s.other_project_names, s.other_projects);
  const periodic = s.rating_active && s.rating_status === "periodic" ? `Asks the customer for a rating ${PERIODS[s.rating_status_period ?? ""] ?? "regularly"} (set elsewhere).` : undefined;
  const section: StageSection = {
    note: others ? sharedNote(others) : undefined,
    emails: emails.items.map((m) => ({ id: Number(m.id), name: emailChoiceName(m.label) })),
    values: {
      mail_template_id: Number(s.mail_template_id ?? 0),
      rating_active: s.rating_active === true,
      rating_template_id: Number(s.rating_template_id ?? 0),
      auto_validation_state: s.auto_validation_state === true,
    },
    showRating: s.show_rating_active === true,
    periodic,
  };
  return (
    <EditColumnDialog
      open
      phone={phone}
      name={column.label || stageName(s)}
      fold={column.fold}
      stage={section}
      onClose={onClose}
      onSave={(v: EditValues) => {
        const rating = section.showRating && !periodic;
        return onSave({
          label: v.name,
          fold: v.fold,
          mail_template_id: v.mail_template_id ?? 0,
          ...(rating
            ? {
                rating_active: !!v.rating_active,
                auto_validation_state: !!v.auto_validation_state,
                ...(v.rating_template_id ? { rating_template_id: v.rating_template_id } : {}),
              }
            : {}),
        });
      }}
    />
  );
}
