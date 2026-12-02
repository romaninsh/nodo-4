import { Archive, ArchiveRestore, Copy, History, Link2, Trash2 } from "lucide-react";
import { ActionMenu, type MenuEntry } from "@/components/ActionMenu";

// The task form's ⋮ (P02, duplicate-archive-delete.md): Duplicate, Archive or Unarchive,
// Version history, Copy link, Delete. Rendered by components/ActionMenu.tsx (dropdown or phone
// sheet, as the to-do's TodoMenu). Absent handlers leave their entry out (people who only read).
export type TaskMenuProps = {
  archived: boolean;
  onDuplicate?: () => void;
  onArchive?: () => void;
  onUnarchive?: () => void;
  onDelete?: () => void;
  onHistory?: () => void; // the full page only (it edits the description)
  onCopyLink: () => void;
  defaultOpen?: boolean; // the gallery shows it open
};

export function taskMenuEntries(p: TaskMenuProps): MenuEntry[] {
  const list: MenuEntry[] = [];
  if (p.onDuplicate) list.push({ key: "dup", label: "Duplicate", icon: Copy, run: p.onDuplicate });
  if (p.archived && p.onUnarchive) list.push({ key: "unarchive", label: "Unarchive", icon: ArchiveRestore, run: p.onUnarchive });
  if (!p.archived && p.onArchive) list.push({ key: "archive", label: "Archive", icon: Archive, run: p.onArchive });
  if (p.onHistory) list.push({ key: "history", label: "Version history", icon: History, run: p.onHistory });
  list.push({ key: "link", label: "Copy link", icon: Link2, run: p.onCopyLink });
  if (p.onDelete) list.push({ key: "delete", label: "Delete…", icon: Trash2, danger: true, divider: true, run: p.onDelete });
  return list;
}

export function TaskMenu(p: TaskMenuProps & { phone: boolean }) {
  return <ActionMenu label="Task actions" entries={taskMenuEntries(p)} phone={p.phone} align="end" variant="outline" width="w-56" defaultOpen={p.defaultOpen} />;
}
