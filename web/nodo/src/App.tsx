import { Suspense, lazy, useState } from "react";
import { Navigate, Route, Routes, useLocation, useParams } from "react-router";
import { observer, useConnection } from "@vantage-ui/client/react";
import { auth } from "./auth";
import { SignIn } from "./pages/SignIn";
import { Shell } from "./pages/Shell";
import { PROJECT_HOME, TODO_HOME, lastArea, newTaskPath, projectPath, projectTaskPanelPath, taskPath, viewPath } from "./lib/routes";
const TaskPage = lazy(() => import("./pages/TaskPage").then((m) => ({ default: m.TaskPage })));
// The Project area loads only when opened (the To-do board stays light on a phone).
const ProjectsPage = lazy(() => import("./pages/ProjectsPage").then((m) => ({ default: m.ProjectsPage })));
const ProjectOnly = lazy(() => import("./pages/ProjectsPage").then((m) => ({ default: m.ProjectOnly })));
const ProjectBoard = lazy(() => import("./pages/ProjectBoard").then((m) => ({ default: m.ProjectBoard })));
const Gallery = lazy(() => import("./pages/Gallery").then((m) => ({ default: m.Gallery })));

// Where the form panel was opened from (board or list, with their filters), so closing it
// goes back there. A link opened directly has none: the board.
export type View = "board" | "list" | "calendar" | "activity";
export type PanelFrom = { from?: string; view?: View };

export const App = observer(() => {
  const { status, error } = useConnection();
  const [, rerender] = useState(0);
  const refresh = () => rerender((n) => n + 1);
  const location = useLocation();
  const behind = ((location.state as PanelFrom | null)?.view ?? "board") as View;

  // The component gallery runs on sample data: no sign-in.
  if (location.pathname === "/gallery")
    return (
      <Suspense fallback={<p className="p-6">Loading…</p>}>
        <Gallery />
      </Suspense>
    );
  if (status === "protocol_mismatch") {
    return <p role="alert" className="p-6">This page is out of date. Reload it. ({error})</p>;
  }
  const uid = auth.uid();
  if (!auth.token() || uid === undefined || status === "refused") {
    const why = status === "refused" && auth.token() ? "Your session ended. Sign in again." : undefined;
    return <SignIn notice={why} onSignedIn={refresh} />;
  }
  return (
    <Routes>
      <Route path={TODO_HOME} element={<Shell uid={uid} view="board" onSignedOut={refresh} />} />
      <Route path={viewPath("list")} element={<Shell uid={uid} view="list" onSignedOut={refresh} />} />
      <Route path={viewPath("calendar")} element={<Shell uid={uid} view="calendar" onSignedOut={refresh} />} />
      <Route path={viewPath("activity")} element={<Shell uid={uid} view="activity" onSignedOut={refresh} />} />
      <Route path={`${TODO_HOME}/:id`} element={<Shell uid={uid} view={behind} onSignedOut={refresh} panel />} />
      {/* Chunk 09: the first task screen, where a conversion lands; Project's area. */}
      <Route
        path={taskPath(":id")}
        element={
          <Suspense fallback={<p className="p-6">Loading…</p>}>
            <TaskPage uid={uid} />
          </Suspense>
        }
      />
      {/* P01: the projects overview and a project's board (with a task's side panel). */}
      <Route path={PROJECT_HOME} element={<Suspense fallback={<p className="p-6">Loading…</p>}><ProjectOnly uid={uid}><ProjectsPage uid={uid} onSignedOut={refresh} /></ProjectOnly></Suspense>} />
      <Route path={projectPath(":projectId")} element={<Suspense fallback={<p className="p-6">Loading…</p>}><ProjectOnly uid={uid}><ProjectBoard uid={uid} onSignedOut={refresh} /></ProjectOnly></Suspense>} />
      {/* P02 (Q-F1): a blank task page in a project (a static "new" wins over :taskId). */}
      <Route path={newTaskPath(":projectId")} element={<Suspense fallback={<p className="p-6">Loading…</p>}><ProjectOnly uid={uid}><TaskPage uid={uid} creating /></ProjectOnly></Suspense>} />
      <Route path={projectTaskPanelPath(":projectId", ":taskId")} element={<Suspense fallback={<p className="p-6">Loading…</p>}><ProjectOnly uid={uid}><ProjectBoard uid={uid} onSignedOut={refresh} /></ProjectOnly></Suspense>} />
      {/* The old addresses (before the areas), kept for links and bookmarks. */}
      <Route path="/list" element={<Moved to={viewPath("list")} />} />
      <Route path="/calendar" element={<Moved to={viewPath("calendar")} />} />
      <Route path="/activity" element={<Moved to={viewPath("activity")} />} />
      <Route path="/task/:id" element={<MovedTask />} />
      {/* `/`: the area used last (P01); anything unknown: To-do. */}
      <Route path="/" element={<Moved to={lastArea() === "project" ? PROJECT_HOME : TODO_HOME} />} />
      <Route path="*" element={<Moved to={TODO_HOME} />} />
    </Routes>
  );
});

// A redirect that keeps the query, the hash and the history state (filters, PanelFrom).
const Moved = ({ to }: { to: string }) => {
  const { search, hash, state } = useLocation();
  return <Navigate to={`${to}${search}${hash}`} state={state} replace />;
};

const MovedTask = () => <Moved to={taskPath(useParams().id ?? "")} />;
