import { useCollection } from "@vantage-ui/client/react";
import type { Activity } from "@/components/TodoCard";
import { useSeen } from "@/lib/seen";
import type { TagOption } from "@/lib/tags";
import { toTagOption } from "@/components/tags/useTagOptions";
import { colleaguePeople } from "./people";
import { useDb } from "../db";

// What every card reads besides its own row (the To-do board, the list, My Tasks, All Tasks;
// P04 moved it out of useBoardData): tags and people by id, the to-dos' next activity, and
// "New · shared by <name>" (chunk 05 Q-S2 A, P01's email notices). Call inside an observer.
export function useCardLookups() {
  const db = useDb();
  const tags = useCollection(db.tags.sort("name_local", "asc"));
  const people = useCollection(db.people.sort("login", "asc"));
  const activities = useCollection(db.activities.sort("next_title", "asc"));
  const tagById = new Map<string, TagOption>();
  tags.items.forEach((t) => tagById.set(t.id, toTagOption(t)));
  const nameById = new Map<string, string | null>();
  people.items.forEach((p) => nameById.set(p.id, p["partner.name"]));
  // My unread assignment notices, minus the to-dos opened here since; people who read their
  // notices by email have no inbox row, nodo's events say the same (email_notices).
  const notices = useCollection(db.shared_notices.where({ unread: true }));
  const emailNotices = useCollection(db.email_notices.where({ unread: true }));
  const seen = useSeen();
  const sharedBy = new Map<string, string>();
  notices.items.forEach((n) => {
    const id = n.task_id != null ? String(n.task_id) : undefined;
    if (id && !seen.has(id) && !sharedBy.has(id)) sharedBy.set(id, n.shared_by ?? "someone");
  });
  emailNotices.items.forEach((n) => {
    const id = n.res_id != null ? String(n.res_id) : undefined;
    const by = n.shared_by_uid != null ? nameById.get(String(n.shared_by_uid)) : undefined;
    if (id && !seen.has(id) && !sharedBy.has(id)) sharedBy.set(id, by ?? "someone");
  });
  const activityById = new Map<string, Activity>();
  activities.items.forEach((a) => activityById.set(a.id, { state: a.activity_state, icon: a.next_icon, title: a.next_title }));
  return {
    tagById,
    nameById,
    activityById,
    sharedBy,
    // The quick add's @user matches the server's list.
    people: colleaguePeople(people.items),
    tags: [...tagById.values()],
    tagNames: tags.items.map((t) => t.name_local ?? t.label ?? ""),
  };
}
