import { useCollection } from "@vantage-ui/client/react";
import type { Tags } from "../../vantage.gen";
import { useDb } from "../../db";
import type { TagOption } from "@/lib/tags";

export const toTagOption = (t: Tags): TagOption => ({
  id: t.id,
  label: t.name_local ?? t.label ?? "",
  color: t.color,
  createUid: t.create_uid,
  creatorName: t.creator_name,
  onProject: t.on_project,
  onMyTodos: t.on_my_todos,
  todoCount: t.todo_count,
  myTodoCount: t.my_todo_count,
  projectTaskCount: t.project_task_count,
});

// Every tag, A-Z by the name in my language (one shared collection for the whole page: the
// board, the list, the form and My tags open the same query). Call inside an observer.
export function useTagOptions() {
  const db = useDb();
  const tags = useCollection(db.tags.sort("name_local", "asc"));
  return { collection: tags, options: tags.items.map(toTagOption) };
}
