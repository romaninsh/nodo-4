// The web app's addresses, one place (architecture review #7). To-do lives under /todo,
// Project under /project (P01).
import type { View } from "../App";

export const TODO_HOME = "/todo";

// The To-do views: the board is the area's home, the others sit under it.
export const viewPath = (view: View) => (view === "board" ? TODO_HOME : `${TODO_HOME}/${view}`);

// A to-do's panel over the board (or the view it was opened from).
export const todoPath = (id: string | number) => `${TODO_HOME}/${id}`;

// A project task's full page (chunk 09; P02 extends it).
export const taskPath = (id: string | number) => `/project/task/${id}`;

// P01: the projects overview, a project's board, and the board with a task's side panel.
export const PROJECT_HOME = "/project";
export const projectPath = (id: string | number) => `${PROJECT_HOME}/${id}`;
// P05 (Q-H1): a project's own page, its details and its chatter (P06 makes it editable).
export const projectAboutPath = (id: string | number) => `${PROJECT_HOME}/${id}/about`;
// P02 (Q-F1): a blank task page in a project; Save lands on the new task.
export const newTaskPath = (projectId: string | number) => `${PROJECT_HOME}/${projectId}/task/new`;
export const projectTaskPanelPath =(projectId: string | number, taskId: string | number) => `${PROJECT_HOME}/${projectId}/task/${taskId}`;

// P04: My Tasks (board, list) and All Tasks (list, board), each with a card's panel over it:
// a project task in the task side panel, a to-do in the to-do panel.
export const MY_TASKS = `${PROJECT_HOME}/my-tasks`;
export const ALL_TASKS = `${PROJECT_HOME}/tasks`;
export type WorkView = "board" | "list";
export type WorkPage = "my" | "all";
const workHome = (page: WorkPage) => (page === "my" ? MY_TASKS : ALL_TASKS);
// My Tasks' home is its board, All Tasks' its list.
export const workPath = (page: WorkPage, view: WorkView) =>
  (page === "my" ? view === "board" : view === "list") ? workHome(page) : `${workHome(page)}/${view}`;
export const workPanelPath = (page: WorkPage, kind: "task" | "todo", id: string | number) => `${workHome(page)}/${kind}/${id}`;

// The last area used ("/" goes there; project-area.md).
const AREA_KEY = "nodo:last-area";
// The areas (components/AreaSwitcher.tsx AREAS holds each one's label, home, nav and access).
export const AREA_KEYS = ["todo", "project"] as const;
export type Area = (typeof AREA_KEYS)[number];
export function lastArea(): Area {
  try {
    const a = localStorage.getItem(AREA_KEY);
    return (AREA_KEYS as readonly string[]).includes(a ?? "") ? (a as Area) : "todo";
  } catch {
    return "todo";
  }
}
export function rememberArea(a: Area) {
  try {
    localStorage.setItem(AREA_KEY, a);
  } catch {
    // private mode: "/" goes to To-do
  }
}

