// A card's one-click actions by kind, one place (P04, shared-pieces.md "Card actions by kind").
// The To-do card and the task card call these instead of a model's methods, so the same card
// works on its own board (the model is at hand) and on My Tasks / All Tasks, where the row is a
// `work_cards` card: there the click runs on the kind's own entity (todos.*, board_tasks.*),
// read by id once and kept by the client, and the move between my columns is the card's own
// `move_my_card` (the user's Q-M1).
import type { BoardTasks, Todos, WorkCards } from "../vantage.gen";
import type { useDb } from "../db";
import { plainError } from "./errors";
import { clickDone, openCardColours } from "@/components/board/cardParts";
import { openCardState } from "@/components/task/TaskStateButton";

export type Res = { ok: boolean; value?: unknown; error?: { message: string } };

type Started = { start: (a: unknown) => { done: Promise<{ ok: boolean; value?: unknown }>; error?: { message?: string } } };

// Run a row action as a run: its value on success, its refusal in words.
async function runOn(model: { $run: unknown }, name: string, args: unknown): Promise<Res> {
  const run = (model.$run as Record<string, Started>)[name]!.start(args);
  const out = await run.done;
  return out.ok ? { ok: true, value: out.value } : { ok: false, error: { message: plainError(run.error?.message, "That didn't work") } };
}

export type TodoActions = {
  done(): Promise<Res>;
  priority(p: string, exact?: boolean): Promise<Res>;
  colour(c: number): Promise<Res>;
  // To one of my columns (To-do's move_card; on My Tasks, move_my_card), below `afterId`.
  move(stageId: number, includeClosed: boolean, afterId?: number): Promise<Res>;
  archive(): Promise<Res>;
  unarchive(): Promise<Res>;
  remove(): Promise<Res>;
  duplicate(): Promise<Res>; // value: { id }
};

export type TaskActions = {
  state(s: string): Promise<Res>;
  priority(p: string, exact?: boolean): Promise<Res>;
  colour(c: number): Promise<Res>;
};

// On the To-do board: the to-do's own model.
export function todoActions(t: Todos): TodoActions {
  return {
    done: () => runOn(t, "toggle_done", {}),
    priority: (priority, exact) => runOn(t, "set_priority", exact ? { priority, exact } : { priority }),
    colour: (color) => runOn(t, "set_color", { color }),
    move: (stage_id, include_closed, after_id) => runOn(t, "move_card", { stage_id, include_closed, after_id }),
    archive: () => runOn(t, "archive", {}),
    unarchive: () => runOn(t, "unarchive", {}),
    remove: () => runOn(t, "delete_todo", {}),
    duplicate: () => runOn(t, "duplicate", {}),
  };
}

// On a project's board: the card's own model.
export function taskActions(t: BoardTasks): TaskActions {
  return {
    state: (state) => runOn(t, "set_task_state", { state }),
    priority: (priority, exact) => runOn(t, "set_task_priority", exact ? { priority, exact } : { priority }),
    colour: (color) => runOn(t, "set_task_color", { color }),
  };
}

type Db = ReturnType<typeof useDb>;
const gone = (what: string): Res => ({ ok: false, error: { message: `This ${what} isn't available any more` } });

// On My Tasks / All Tasks: a work card of either kind. The kind's model is read by id at the
// first click (one get, then kept); the column move is the work card's own action.
export function workTodoActions(db: Db, card: WorkCards): TodoActions {
  const on = async (name: string, args: unknown = {}) => {
    const ref = db.todos.ref(card.id);
    const m = ref.value ?? (await ref.load());
    return m ? runOn(m, name, args) : gone("to-do");
  };
  return {
    done: () => on("toggle_done"),
    priority: (priority, exact) => on("set_priority", exact ? { priority, exact } : { priority }),
    colour: (color) => on("set_color", { color }),
    move: (stage_id, include_closed, after_id) => moveMyCard(card, stage_id, include_closed, after_id),
    archive: () => on("archive"),
    unarchive: () => on("unarchive"),
    remove: () => on("delete_todo"),
    duplicate: () => on("duplicate"),
  };
}

// A card of either kind into one of my columns, below `afterId` (Q-M1: a task keeps its
// project's order): the work card's own action.
export const moveMyCard = (card: WorkCards, stage_id: number, include_closed: boolean, after_id?: number) =>
  runOn(card, "move_my_card", { stage_id, include_closed, after_id });

// A project quick add (the project board, My Tasks, All Tasks): quick_add_task, its new id and
// the customer events, or the refusal in words.
export type AddTaskArgs = { project_id: number; stage_id?: number; personal_stage_id?: number; name: string; user_ids?: number[] };
export async function addTask(db: Db, args: AddTaskArgs): Promise<{ ok: true; id: string; events: string[] } | { ok: false; message: string }> {
  const run = db.run.quick_add_task.start(args);
  const out = await run.done;
  if (!out.ok) return { ok: false, message: plainError(run.error?.message, "Could not add the task") };
  const v = out.value as { id?: number | string; events?: string[] } | undefined;
  return { ok: true, id: String(v?.id ?? ""), events: v?.events ?? [] };
}

// The board keys of a mixed board (My Tasks, All Tasks): D ticks a to-do (as its check) and
// opens a task's state menu at Done (Q-B8); 0-3 the stars; C the colours.
export function workKeys(actionsFor: (c: WorkCards) => { todo: TodoActions; task: TaskActions }, onError: (m: string) => void) {
  return {
    done: (c: WorkCards) => (c.kind === "todo" ? clickDone(c.id) : openCardState(c.id)),
    priority: (c: WorkCards, k: string) => {
      const a = actionsFor(c);
      void (c.kind === "todo" ? a.todo.priority(k, true) : a.task.priority(k, true)).then((out) => {
        if (!out.ok) onError(out.error?.message ?? "That didn't work");
      });
    },
    colour: (c: WorkCards) => openCardColours(c.id),
  };
}

export function workTaskActions(db: Db, card: WorkCards): TaskActions {
  const on = async (name: string, args: unknown) => {
    const ref = db.board_tasks.ref(card.id);
    const m = ref.value ?? (await ref.load());
    return m ? runOn(m, name, args) : gone("task");
  };
  return {
    state: (state) => on("set_task_state", { state }),
    priority: (priority, exact) => on("set_task_priority", exact ? { priority, exact } : { priority }),
    colour: (color) => on("set_task_color", { color }),
  };
}
