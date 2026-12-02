import { Suspense, lazy, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { DuplicatedContext } from "@/lib/duplicated";
import { workPanelPath, type WorkPage, type WorkView } from "@/lib/routes";

// The panels load only when a card is opened.
const TaskPanel = lazy(() => import("@/components/task/TaskPanel").then((m) => ({ default: m.TaskPanel })));
const TodoPanel = lazy(() => import("@/components/TodoPanel").then((m) => ({ default: m.TodoPanel })));

const Fallback = () => <div className="fixed inset-y-0 right-0 z-40 w-full bg-card md:w-[min(760px,92vw)]" />;

// My Tasks' and All Tasks' card panels, one place (P04 architecture review #3): a project task in
// the task side panel, a to-do in the to-do panel, both over the page; a copy made from the to-do
// panel or a card menu opens in the to-do panel with its title selected (DuplicatedContext).
export function WorkPanels({
  page,
  view,
  panelKind,
  panelId,
  uid,
  order,
  todoOrder,
  projectName,
  onOpenId,
  onClose,
  children,
}: {
  page: WorkPage;
  view: WorkView;
  panelKind?: "task" | "todo";
  panelId?: string;
  uid: number;
  order: string[]; // the cards in the order shown, for the pager
  todoOrder?: string[]; // the to-do panel's pager when it differs (All Tasks' list)
  projectName: string;
  onOpenId: (id: string) => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { focus?: boolean; select?: boolean } | null;
  return (
    <DuplicatedContext.Provider value={(ids) => ids[0] && navigate(workPanelPath(page, "todo", ids[0]), { state: { view, focus: true, select: true } })}>
      {children}
      {panelId && panelKind === "task" && (
        <Suspense fallback={<Fallback />}>
          <TaskPanel id={panelId} uid={uid} projectName={projectName} order={order} onOpenId={onOpenId} onClose={onClose} />
        </Suspense>
      )}
      {panelId && panelKind === "todo" && (
        <Suspense fallback={<Fallback />}>
          <TodoPanel id={panelId} uid={uid} order={todoOrder ?? order} onOpenId={onOpenId} onClose={onClose} focus={!!state?.focus} select={!!state?.select} />
        </Suspense>
      )}
    </DuplicatedContext.Provider>
  );
}
