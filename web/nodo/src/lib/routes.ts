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
// P02 (Q-F1): a blank task page in a project; Save lands on the new task.
export const newTaskPath = (projectId: string | number) => `${PROJECT_HOME}/${projectId}/task/new`;
export const projectTaskPanelPath =(projectId: string | number, taskId: string | number) => `${PROJECT_HOME}/${projectId}/task/${taskId}`;

// The last area used ("/" goes there; project-area.md).
const AREA_KEY = "nodo:last-area";
export type Area = "todo" | "project";
export function lastArea(): Area {
  try {
    return localStorage.getItem(AREA_KEY) === "project" ? "project" : "todo";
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

