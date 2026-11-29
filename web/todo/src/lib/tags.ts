// Tags (chunk 06): who may change a tag, the picker's order, the chips a card shows.
// Spec: agents/chunks/06-tags/notes/recolour.md, picker-order.md, card-tags.md, my-tags.md.

export type TagOption = {
  id: string;
  label: string; // the name in my language (name_local), English when untranslated
  color: number | null;
  createUid?: number | null;
  creatorName?: string | null;
  onProject?: boolean | null;
  onMyTodos?: boolean | null;
  todoCount?: number | null;
  myTodoCount?: number | null;
  projectTaskCount?: number | null;
};

// A tag typed in the Tags field, created by the save (Q-F3); `color` when picked on its chip.
export type NewTag = { name: string; color?: number };

// Odoo's colour names, by index (ColorList); 0 is "Hide on cards".
export const COLOR_NAMES = ["No colour", "Red", "Orange", "Yellow", "Cyan", "Purple", "Almond", "Teal", "Blue", "Raspberry", "Green", "Violet"];

// Odoo's tags_own_write_rule / tags_manager_rule: project managers any tag; others only tags
// they created that no project lists. The server checks the same in every action.
export function canChange(tag: TagOption, me: string, isManager: boolean): boolean {
  if (isManager) return true;
  return !tag.onProject && tag.createUid != null && String(tag.createUid) === me;
}

// Why a tag is locked for me, as the row and the chip's tooltip say it; undefined when I may.
export function lockReason(tag: TagOption, me: string, isManager: boolean): string | undefined {
  if (canChange(tag, me, isManager)) return undefined;
  if (tag.onProject) return "Used by a project; only a project manager can change it";
  return `Created by ${tag.creatorName ?? "someone else"}; only they or a project manager can change its colour`;
}

// Nobody deletes a tag a project task uses (nodo-4 never changes project tasks).
export function deleteBlock(tag: TagOption): string | undefined {
  const n = tag.projectTaskCount ?? 0;
  if (n <= 0) return undefined;
  return `Used by ${n} project ${n === 1 ? "task" : "tasks"}: delete it in Odoo's Project app.`;
}

export const todosText = (n: number | null | undefined) => `on ${n ?? 0} ${n === 1 ? "to-do" : "to-dos"}`;

// The delete confirmation's body (my-tags.md).
export function deleteBody(tag: TagOption): string {
  const all = tag.todoCount ?? 0;
  if (all === 0) return "No to-do uses it. This can't be undone.";
  const others = Math.max(0, all - (tag.myTodoCount ?? 0));
  const whose = others === 0 ? "all of them yours" : others === all ? (all === 1 ? "someone else's" : "all of them other people's") : `${others} of them other people's`;
  return `It is on ${all} ${all === 1 ? "to-do" : "to-dos"}, ${whose}. They keep everything else; only the tag goes. This can't be undone.`;
}

const has = (text: string, label: string) => {
  const t = text.trim().toLowerCase();
  return !t || label.toLowerCase().includes(t);
};

// The picker (Q-T3, Q-T4 B): every tag that matches and isn't chosen; those on my to-dos first,
// then the others, each group in the server's order (A-Z by name). `firstOther` is the index of
// the first "Other tags" entry when both groups show (the divider goes before it), else -1.
export function pickerOrder(tags: TagOption[], text: string, chosen: string[]): { list: TagOption[]; firstOther: number } {
  const hits = tags.filter((t) => !chosen.includes(t.id) && has(text, t.label));
  const mine = hits.filter((t) => t.onMyTodos);
  const others = hits.filter((t) => !t.onMyTodos);
  return { list: [...mine, ...others], firstOther: mine.length && others.length ? mine.length : -1 };
}

// A card's chips (card-tags.md): colour-0 tags are left off; more than 8 show 7 and "+N".
export const CARD_TAG_LIMIT = 8;
export function cardTags<T extends { color: number | null }>(tags: T[], expanded = false): { shown: T[]; more: number } {
  const visible = tags.filter((t) => (t.color ?? 0) !== 0);
  if (expanded || visible.length <= CARD_TAG_LIMIT) return { shown: visible, more: 0 };
  return { shown: visible.slice(0, CARD_TAG_LIMIT - 1), more: visible.length - (CARD_TAG_LIMIT - 1) };
}

// The colour to restore when "Hide on cards" is unticked: the one it had before in this
// browser session, else Red (Odoo's previousColorsMap).
const remembered = new Map<string, number>();
export function rememberColor(id: string, color: number | null | undefined) {
  if (color && color > 0) remembered.set(id, color);
}
export const restoreColor = (id: string) => remembered.get(id) ?? 1;
