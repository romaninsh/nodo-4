// My columns (chunk 07): pure helpers for the board's column menu, rename, Edit dialog, delete
// confirmation, reorder and the folds remembered in this browser.
// Spec: agents/chunks/07-columns/notes/*.md, mockups/columns.html (approved).

export type ColumnLite = { id: string; sequence: number | null };

/** A column's name as the reader reads it (name_local), falling back to the English one. */
export const stageName = (s: { name_local?: string | null; label?: string | null } | undefined) => s?.name_local || s?.label || "";

/** The refusal for a typed column name, or undefined. Odoo has no unique rule on names. */
export const nameError = (name: string) => (name.trim() ? undefined : "Give the column a name");

/** Board order: sequence, then id (as the server sorts and Odoo shows). */
export function ordered<T extends ColumnLite>(cols: readonly T[]): T[] {
  return [...cols].sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0) || Number(a.id) - Number(b.id));
}

/**
 * Where a deleted column's cards go (Odoo's _prepare_personal_stages_deletion): the column
 * before it (highest sequence below, ties by id), else the first remaining one. `first` tells
 * the confirmation to say "the next column". Undefined when it is my only column.
 */
export function neighbour<T extends ColumnLite>(cols: readonly T[], id: string): { column: T; first: boolean } | undefined {
  const me = cols.find((c) => c.id === id);
  const rest = ordered(cols.filter((c) => c.id !== id));
  if (!me || !rest.length) return undefined;
  const seq = me.sequence ?? 0;
  const before = rest.filter((c) => (c.sequence ?? 0) < seq);
  return before.length ? { column: before[before.length - 1]!, first: false } : { column: rest[0]!, first: true };
}

/** The delete confirmation's sentence (Q-C1, mockups section 4). */
export function deleteSentence(count: number, to: string, first: boolean) {
  if (count === 0) return "It has no to-dos.";
  const what = count === 1 ? "Its 1 to-do moves" : `Its ${count} to-dos move`;
  return `${what} to "${to}"${first ? ", the next column" : ""}.`;
}

/** The toast after a delete. */
export function deletedToast(name: string, count: number, to: string) {
  if (count === 0) return `Column "${name}" deleted.`;
  return `Column "${name}" deleted. ${count === 1 ? "1 to-do moved" : `${count} to-dos moved`} to "${to}".`;
}

/**
 * move_column's after_id for Move left / Move right: undefined puts it first; null means it
 * can't move that way (already at the end).
 */
export function stepAfter(ids: readonly string[], id: string, dir: -1 | 1): string | undefined | null {
  const i = ids.indexOf(id);
  if (i < 0) return null;
  if (dir === -1) return i === 0 ? null : i === 1 ? undefined : ids[i - 2];
  return i === ids.length - 1 ? null : ids[i + 1];
}

/**
 * move_column's after_id for a header dropped in gap `gap` (0 = before the first column,
 * ids.length = after the last), as drawn with the dragged column still in place. null when
 * the drop leaves it where it was.
 */
export function dropAfter(ids: readonly string[], id: string, gap: number): string | undefined | null {
  const from = ids.indexOf(id);
  if (from < 0 || gap === from || gap === from + 1) return null;
  const rest = ids.filter((x) => x !== id);
  const at = gap > from ? gap - 1 : gap; // index in `rest` where it lands
  return at === 0 ? undefined : rest[at - 1];
}

// ---- A project board's columns (P07, agents/chunks/P07-columns/mockups/project-columns.html) ----

const tasks = (n: number) => (n === 1 ? "1 task" : `${n} tasks`);

/**
 * The other projects using a shared column, in words (Q-P7-1): up to three names I can read
 * ("|"-separated, from project_column.other_project_names), then the rest counted:
 * "Research & Development, Renovations and 9 other projects". Undefined when none.
 */
export function otherProjects(names: string | null | undefined, count: number | null | undefined): string | undefined {
  const total = Number(count ?? 0);
  if (total <= 0) return undefined;
  const named = (names ?? "").split("|").filter(Boolean).slice(0, total);
  const rest = total - named.length;
  const parts = rest > 0 ? [...named, `${rest} other project${rest === 1 ? "" : "s"}`] : named;
  return parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/** The Edit dialog's note under the name of a shared column. */
export const sharedNote = (others: string) => `Also used by ${others}. Changes here show on all of them.`;

/** An email's name as the column's picker shows it: the app prefix off, sentence case
 * ("Project: Request Acknowledgment" → "Request acknowledgment"). */
export function emailChoiceName(name: string | null | undefined): string {
  const bare = (name ?? "").replace(/^[^:]{1,30}:\s*/, "").trim();
  return bare ? bare[0]!.toUpperCase() + bare.slice(1).toLowerCase() : "";
}

/** What Delete… does to a project column (delete-and-archive.md "Our design"). */
export type RemoveCase = "delete" | "archive" | "archive-shared";

export function removeCase(c: { task_count_all?: number | null; other_projects?: number | null; other_task_count?: number | null }): RemoveCase {
  if (!Number(c.task_count_all ?? 0)) return "delete";
  return Number(c.other_projects ?? 0) > 0 || Number(c.other_task_count ?? 0) > 0 ? "archive-shared" : "archive";
}

/** The project column's Delete… dialog: title, sentence and button, for each case. */
export function removeText(
  kind: RemoveCase,
  name: string,
  count: number,
  archived: number,
  project: string,
  others: string | undefined, // otherProjects(…)
  otherCount = 0, // how many other projects use it (one: "keeps", more: "keep")
): { title: string; text: string; button: string } {
  const kept = archived > 0 ? ` (${archived === 1 ? "1 task already archived stays" : `${archived} tasks already archived stay`} archived)` : "";
  if (kind === "delete") return { title: `Delete column "${name}"?`, text: "It has no tasks.", button: "Delete" };
  if (kind === "archive") {
    return {
      title: `Archive column "${name}"?`,
      text: `A column that holds tasks can't be deleted. Archiving it archives its ${tasks(count)} too${kept}. You can bring them back with Undo.`,
      button: count ? `Archive column and ${tasks(count)}` : "Archive column",
    };
  }
  const keep = others && otherCount === 1 ? `${others} keeps the column and its tasks.` : `${others ?? "Other projects"} keep the column and their tasks.`;
  return {
    title: `Archive column "${name}" on this board?`,
    text: count
      ? `Its ${tasks(count)} in ${project} will be archived${kept} and the column leaves this board. ${keep}`
      : `The column leaves this board${kept}. ${keep}`,
    button: count ? `Archive column and ${tasks(count)}` : "Take it off this board",
  };
}

/** The toast after a project column was removed. */
export function removedToast(kind: RemoveCase, name: string, count: number): string {
  if (kind === "delete") return `Column "${name}" deleted.`;
  if (!count) return kind === "archive" ? `Column "${name}" archived.` : `Column "${name}" taken off this board.`;
  return `Column "${name}" and ${tasks(count)} archived.`;
}

// Folds remembered in this browser (Q-C5): column id → true (folded) / false (open), over the
// saved "Fold by default". Per person, so two people on one browser keep theirs apart.
export type Folds = Record<string, boolean>;
// `uid` is the person's id (To-do) or a board's own key ("project.<id>.<uid>", P01).
const FOLDS_KEY = (uid: number | string) => `nodo.columnFolds.${uid}`;

export function loadFolds(uid: number | string): Folds {
  try {
    const v = JSON.parse(localStorage.getItem(FOLDS_KEY(uid)) ?? "{}") as unknown;
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Folds) : {};
  } catch {
    return {};
  }
}

export function saveFolds(uid: number | string, folds: Folds) {
  try {
    localStorage.setItem(FOLDS_KEY(uid), JSON.stringify(folds));
  } catch {
    // private mode or full storage: folds last until the page reloads
  }
}

/** Folded now: the browser's choice when there is one, else the saved Fold by default. */
export const isFolded = (folds: Folds, id: string, foldByDefault: boolean) => folds[id] ?? foldByDefault;

/** The new folds after the person folds (true) or opens (false) a column. Dropping the entry
 * when it equals the default keeps a later change of "Fold by default" in charge. */
export function setFold(folds: Folds, id: string, folded: boolean, foldByDefault: boolean): Folds {
  const next = { ...folds };
  if (folded === foldByDefault) delete next[id];
  else next[id] = folded;
  return next;
}
