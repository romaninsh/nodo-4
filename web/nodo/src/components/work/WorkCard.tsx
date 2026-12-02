import { observer } from "@vantage-ui/client/react";
import { TodoCard, type Lookups, type TodoCardData } from "@/components/TodoCard";
import { TaskCard, type TaskCardData } from "@/components/task/TaskCard";
import { KindLine } from "@/components/board/KindLine";
import type { Res, TaskActions, TodoActions } from "@/lib/cardActions";
import { plainError } from "@/lib/errors";
import { nextOccurrenceText } from "@/lib/project";
import { stateLabel } from "@/lib/task";
import { useToast } from "@/components/Toast";

// A My Tasks / All Tasks card (`work_cards` row) as plain values, so the gallery can draw it.
export type WorkCardData = TodoCardData &
  TaskCardData & { kind: string | null; project_name: string | null; parent_name: string | null; my_stage_id?: number | null };

// One card of either kind (P04, my-tasks-board.md "Our design"): a to-do as on the To-do board,
// a project task as on its project's board, each with the kind line on top. Each click runs
// through the kind's own actions (lib/cardActions.ts).
export const WorkCard = observer(
  ({
    card,
    lookups,
    todo,
    task,
    stageId,
    focused,
    onFocusCard,
    onOpen,
    onDropAfter,
    onFullPage,
    kindLine = true,
  }: {
    kindLine?: boolean; // off where the column already says it (All Tasks grouped by project)
    card: WorkCardData;
    lookups: Lookups;
    todo: TodoActions;
    task: TaskActions;
    stageId?: string; // grouped by my columns: the to-do's "Move to" menu
    focused?: boolean;
    onFocusCard?: () => void;
    onOpen?: () => void;
    onDropAfter?: (dragged: string, after: string) => void;
    onFullPage?: () => void;
  }) => {
    const toast = useToast();
    if (card.kind === "todo")
      return (
        <TodoCard
          todo={card}
          actions={todo}
          stageId={stageId}
          lookups={lookups}
          kindLine={kindLine ? <KindLine kind="todo" /> : undefined}
          focused={focused}
          onFocusCard={onFocusCard}
          onOpen={onOpen}
          onDropAfter={onDropAfter}
        />
      );
    const say = async (p: Promise<Res>) => {
      const out = await p;
      if (!out.ok) lookups.onError(plainError(out.error?.message, "That didn't work"));
      return out;
    };
    return (
      <TaskCard
        task={card}
        lookups={lookups}
        kindLine={kindLine ? <KindLine kind="task" project={card.project_name} parent={card.parent_name} /> : undefined}
        focused={focused}
        onFocusCard={onFocusCard}
        onOpen={onOpen}
        onDropAfter={onDropAfter}
        // Closing a repeating task says when the next one is due (the user's Q-R2).
        onState={(s) =>
          void say(task.state(s)).then((out) => {
            const next = (out.value as { next?: { deadline?: string | null } | null } | undefined)?.next;
            if (out.ok && next) toast(nextOccurrenceText(stateLabel(s), next.deadline, undefined));
          })
        }
        onPriority={(star) => void say(task.priority(String(star)))}
        onColour={(c) => void say(task.colour(c))}
        onFullPage={onFullPage}
      />
    );
  },
);
