import { Archive, ArchiveRestore, Copy, FolderInput, History, Trash2 } from "lucide-react";
import { ActionMenu, MenuPreview as Preview, type MenuEntry } from "@/components/ActionMenu";

export type MenuProps = {
  archived: boolean;
  hasHistory: boolean;
  onDuplicate: () => void;
  onArchive: () => void;
  onUnarchive: () => void;
  onDelete: () => void;
  onHistory: () => void;
  // Chunk 09: "Convert to Task", for Project users only (as Odoo); absent hides it.
  onConvert?: () => void;
  defaultOpen?: boolean; // the gallery shows it open
};

// Odoo's to-do ⋮ entries: Duplicate, Archive/Unarchive, Delete, Version History, Convert to Task.
function entries(p: MenuProps): MenuEntry[] {
  const list: MenuEntry[] = [
    { key: "dup", label: "Duplicate", icon: Copy, run: p.onDuplicate },
    p.archived
      ? { key: "unarchive", label: "Unarchive", icon: ArchiveRestore, run: p.onUnarchive }
      : { key: "archive", label: "Archive", icon: Archive, run: p.onArchive },
    { key: "delete", label: "Delete", icon: Trash2, danger: true, run: p.onDelete },
    {
      key: "history",
      label: "Version history",
      icon: History,
      run: p.onHistory,
      disabled: !p.hasHistory,
      note: p.hasHistory ? undefined : "no earlier versions yet",
      title: p.hasHistory ? undefined : "No earlier versions of the description yet",
    },
  ];
  // After Version History, below a divider, as Odoo (chunk 09).
  if (p.onConvert) list.push({ key: "convert", label: "Convert to Task", icon: FolderInput, divider: true, run: p.onConvert });
  return list;
}

// The open menu drawn in place (the gallery shows it this way; the live one is a dropdown).
export function MenuPreview(p: MenuProps) {
  return <Preview entries={entries(p)} label="To-do actions" />;
}

// The form's ⋮ menu (components/ActionMenu.tsx renders it).
export function TodoMenu(p: MenuProps & { phone: boolean }) {
  return <ActionMenu label="To-do actions" entries={entries(p)} phone={p.phone} defaultOpen={p.defaultOpen} />;
}
