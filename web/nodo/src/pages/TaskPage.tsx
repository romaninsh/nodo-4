import { useParams } from "react-router";
import { observer } from "@vantage-ui/client/react";
import { TagsProvider } from "@/components/tags/TagsProvider";
import { TaskForm } from "@/components/task/TaskForm";

// A project task's full page (/project/task/:id; chunk 09, P01): where a conversion lands and
// where "Open full page" goes. The form is shared with the board's side panel
// (components/task/TaskForm.tsx); here it edits the description too.
// Spec: agents/chunks/09-convert/notes/task-screen.md; agents/chunks/P01-boards/notes/task-panel.md.
export const TaskPage = observer(({ uid }: { uid: number }) => {
  const { id = "0" } = useParams();
  return (
    <TagsProvider uid={uid}>
      <TaskForm id={id} uid={uid} />
    </TagsProvider>
  );
});
