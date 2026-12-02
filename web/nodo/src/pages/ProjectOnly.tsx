import { useEffect, type ReactNode } from "react";
import { Navigate } from "react-router";
import { observer, useCollection } from "@vantage-ui/client/react";
import { TODO_HOME } from "@/lib/routes";
import { useToast } from "@/components/Toast";
import { useDb } from "../db";

// Only Project users have the Project area; others land on To-do with a word why
// (project-area.md). Its own small module (P04 performance pass): every Project page waits for
// it, so it must not pull the projects overview's chunk along.
export const ProjectOnly = observer(({ uid, children }: { uid: number; children: ReactNode }) => {
  const db = useDb();
  const toast = useToast();
  const people = useCollection(db.people.sort("login", "asc"));
  const me = people.items.find((p) => p.id === String(uid));
  const refused = people.loadState === "complete" && (!me || me.is_project_user !== true);
  useEffect(() => {
    if (refused) toast("Project is for project users");
  }, [refused, toast]);
  if (refused) return <Navigate to={TODO_HOME} replace />;
  return <>{children}</>;
});
