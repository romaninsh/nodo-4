import { TaskForm } from "./TaskForm";

// A task opened from a project's board (P01, task-panel.md; route
// /project/:projectId/task/:taskId): the task form in its side-panel frame over the board,
// the pager in board order, "Open full page" to /project/task/:id.
export function TaskPanel({
  id,
  uid,
  projectName,
  order,
  onOpenId,
  onClose,
}: {
  id: string;
  uid: number;
  projectName: string;
  order: string[];
  onOpenId: (id: string) => void;
  onClose: () => void;
}) {
  return <TaskForm id={id} uid={uid} panel={{ projectName, order, onOpenId, onClose }} />;
}
