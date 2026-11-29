import { Suspense, lazy, useState } from "react";
import { Route, Routes, useLocation } from "react-router";
import { observer, useConnection } from "@vantage-ui/client/react";
import { auth } from "./auth";
import { SignIn } from "./pages/SignIn";
import { Shell } from "./pages/Shell";
const TaskPage = lazy(() => import("./pages/TaskPage").then((m) => ({ default: m.TaskPage })));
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
      <Route path="/list" element={<Shell uid={uid} view="list" onSignedOut={refresh} />} />
      <Route path="/calendar" element={<Shell uid={uid} view="calendar" onSignedOut={refresh} />} />
      <Route path="/activity" element={<Shell uid={uid} view="activity" onSignedOut={refresh} />} />
      {/* Chunk 09: the first task screen, where a conversion lands. */}
      <Route
        path="/task/:id"
        element={
          <Suspense fallback={<p className="p-6">Loading…</p>}>
            <TaskPage uid={uid} />
          </Suspense>
        }
      />
      <Route path="/todo/:id" element={<Shell uid={uid} view={behind} onSignedOut={refresh} panel />} />
      <Route path="*" element={<Shell uid={uid} view="board" onSignedOut={refresh} />} />
    </Routes>
  );
});
