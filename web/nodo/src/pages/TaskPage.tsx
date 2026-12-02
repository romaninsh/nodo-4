import { useParams } from "react-router";
import { observer, useCollection } from "@vantage-ui/client/react";
import { TagsProvider } from "@/components/tags/TagsProvider";
import { ActivityHub } from "@/components/activities/ActivityHub";
import { TaskForm } from "@/components/task/TaskForm";
import { useDb } from "../db";

// A project task's full page (/project/task/:id; chunk 09, P01, P02): where a conversion lands
// and where "Open full page" goes; P02 (Q-F1): the blank page /project/:projectId/task/new,
// whose Save lands on the new task. The form is shared with the board's side panel
// (components/task/TaskForm.tsx); here it edits the description too.
// Spec: agents/chunks/09-convert/notes/task-screen.md; agents/chunks/P01-boards/notes/task-panel.md;
// agents/chunks/P02-task-form/notes/task-page.md, new-task.md.
export const TaskPage = observer(({ uid, creating }: { uid: number; creating?: boolean }) => {
  const { id = "0", projectId = "0" } = useParams();
  // P05: the chatter's activities (plan, edit, done) need the activity dialogs.
  return (
    <ActivityHub uid={uid}>
      <TagsProvider uid={uid}>{creating ? <NewTask key={`new-${projectId}`} projectId={projectId} uid={uid} /> : <TaskForm key={id} id={id} uid={uid} />}</TagsProvider>
    </ActivityHub>
  );
});

// A new task's stage bar comes from its project's stages (a task has its own).
const NewTask = observer(({ projectId, uid }: { projectId: string; uid: number }) => {
  const db = useDb();
  const cols = useCollection(db.project_columns.where({ project_id: Number(projectId), active: true }).sort("rank", "asc"));
  const stages = cols.items.map((c) => ({ id: Number(c.type_id), name: c.name_local ?? c.label ?? "", fold: !!c.fold }));
  return <TaskForm projectId={projectId} newColumns={stages} uid={uid} />;
});
