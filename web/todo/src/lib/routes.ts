import type { View } from "../App";

// The web app's addresses, one area per Odoo app: To-do under /todo, Project under /project.
// The old root addresses (/list, /calendar, /activity, /task/:id) redirect here (App.tsx).
export const TODO_HOME = "/todo";

/** A to-do view: the board is /todo, the others /todo/<view>. */
export const viewPath = (view: View) => (view === "board" ? TODO_HOME : `${TODO_HOME}/${view}`);

/** The to-do form panel (over the view it was opened from). */
export const todoPath = (id: string | number) => `${TODO_HOME}/${id}`;

/** A project task's screen. */
export const taskPath = (id: string | number) => `/project/task/${id}`;
