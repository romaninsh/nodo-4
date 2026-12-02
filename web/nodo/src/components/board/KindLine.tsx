import { CornerDownRight, Folder, Lock } from "lucide-react";
import { cn } from "@/lib/utils";

// What a card is, as its first muted line (P04, the user's Q-P4; shared-pieces.md #3): a lock
// and "To-do", or a folder and the project's name; a sub-task adds "↳ parent" under it. Only on
// the mixed screens (My Tasks, All Tasks): the To-do board and a project's board don't show it.
export function KindLine({ kind, project, parent, className }: { kind: string | null | undefined; project?: string | null; parent?: string | null; className?: string }) {
  const todo = kind === "todo";
  return (
    <div className={cn("mb-0.5 text-xs text-muted-foreground", className)}>
      <p className="flex items-center gap-1">
        {todo ? <Lock className="size-3 shrink-0" aria-hidden /> : <Folder className="size-3 shrink-0" aria-hidden />}
        <span className="truncate">{todo ? "To-do" : project || "No project"}</span>
      </p>
      {!todo && parent && (
        <p className="flex items-center gap-1 pl-1">
          <CornerDownRight className="size-3 shrink-0" aria-hidden />
          <span className="truncate">{parent}</span>
        </p>
      )}
    </div>
  );
}
