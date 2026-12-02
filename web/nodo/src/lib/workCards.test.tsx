import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { WORK_DEFAULT, groupCards, isPristine, toggleChip, workWhere } from "./workCards";
import { useOptimistic } from "./useOptimistic";
import { MY_TASKS, ALL_TASKS, workPath, workPanelPath } from "./routes";
import { KindLine } from "@/components/board/KindLine";
import { AvatarStack } from "@/components/Avatar";
import { AREAS, AreaNav } from "@/components/AreaSwitcher";
import { DoneCheck } from "@/components/DoneCheck";
import { clickDone } from "@/components/board/cardParts";
import { stateSegments } from "./task";
import { WorkCard, type WorkCardData } from "@/components/work/WorkCard";
import { WorkToolbar } from "@/components/work/WorkToolbar";
import type { Lookups } from "@/components/TodoCard";
import type { TaskActions, TodoActions } from "./cardActions";

// jsdom has no matchMedia: a computer-sized screen.
if (!window.matchMedia)
  window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, onchange: null, dispatchEvent: () => false })) as unknown as typeof window.matchMedia;

const NOW = new Date("2026-12-02T12:00:00Z");

describe("My Tasks and All Tasks filters (P04)", () => {
  it("My Tasks reads my open cards of both kinds", () => {
    expect(workWhere("my", WORK_DEFAULT, NOW)).toEqual([
      ["active", "eq", true],
      ["is_mine", "eq", true],
      ["state", "not_in", ["1_done", "1_canceled"]],
    ]);
  });
  it("a chip turned off asks for the other kind only, and the last chip stays on", () => {
    const tasksOnly = toggleChip(WORK_DEFAULT, "todos");
    expect(workWhere("my", tasksOnly, NOW)).toContainEqual(["kind", "eq", "task"]);
    expect(toggleChip(tasksOnly, "tasks")).toBe(tasksOnly);
    expect(workWhere("my", toggleChip(WORK_DEFAULT, "tasks"), NOW)).toContainEqual(["kind", "eq", "todo"]);
  });
  it("All Tasks hides sub-tasks unless asked and has its own chips and search", () => {
    const w = workWhere("all", { ...WORK_DEFAULT, followed: true, unassigned: true, search: "Oak" }, NOW);
    expect(w).toContainEqual(["display_in_project", "eq", true]);
    expect(w).toContainEqual(["is_followed", "eq", true]);
    expect(w).toContainEqual(["unassigned", "eq", true]);
    expect(w).toContainEqual(["search_text", "like", "oak"]);
    expect(w).not.toContainEqual(["is_mine", "eq", true]);
    expect(workWhere("all", { ...WORK_DEFAULT, subtasks: true }, NOW)).not.toContainEqual(["display_in_project", "eq", true]);
  });
  it("deadline, priority, favourites and closed", () => {
    const w = workWhere("my", { ...WORK_DEFAULT, open: false, closed: true, deadline: "overdue", starred: true, favourites: true }, NOW);
    expect(w).toContainEqual(["state", "in", ["1_done", "1_canceled"]]);
    expect(w).toContainEqual(["date_deadline", "lt", NOW.toISOString()]);
    expect(w).toContainEqual(["priority", "in", ["1", "2", "3"]]);
    expect(w).toContainEqual(["is_favorite_project", "eq", true]);
    expect(isPristine(WORK_DEFAULT)).toBe(true);
  });
});

const card = (o: Partial<WorkCardData> & { id: string }): WorkCardData => ({
  kind: "task",
  name: o.id,
  priority: "0",
  state: "01_in_progress",
  active: true,
  color: null,
  project_name: null,
  parent_name: null,
  partner_name: null,
  milestone_name: null,
  milestone_deadline: null,
  milestone_late: false,
  allow_milestones: false,
  date_deadline: null,
  subtask_count: 0,
  closed_subtask_count: 0,
  remaining_hours: 0,
  allocated_hours: 0,
  allow_timesheets: false,
  tag_ids: [],
  assignee_ids: [],
  ...o,
});
const rows = [
  { ...card({ id: "1", project_name: "Office Design", assignee_ids: ["2", "5"] }), project_id: 1, stage_name: "New" },
  { ...card({ id: "2", kind: "todo" }), project_id: null, stage_name: null },
  { ...card({ id: "3", project_name: "AGR", priority: "2" }), project_id: 13, stage_name: "New" },
  { ...card({ id: "4", project_name: "Office Design" }), project_id: 1, stage_name: "In Progress" },
];
const names = new Map([
  ["2", "Mitchell Admin"],
  ["5", "Marc Demo"],
]);

describe("groups", () => {
  it("by project: To-do first, then projects by name, each in server order", () => {
    const g = groupCards(rows, "project", names);
    expect(g.map((x) => `${x.label}:${x.cards.map((c) => c.id).join(",")}`)).toEqual(["To-do:2", "AGR:3", "Office Design:1,4"]);
    expect(g[1]!.projectId).toBe(13);
  });
  it("by assignee: a shared card under each person, Unassigned last", () => {
    const g = groupCards(rows, "assignee", names);
    expect(g.map((x) => `${x.label}:${x.cards.length}`)).toEqual(["Marc Demo:1", "Mitchell Admin:1", "Unassigned:3"]);
  });
  it("by stage across projects: one group per stage name", () => {
    expect(groupCards(rows, "taskstage", names).map((x) => x.label)).toEqual(["In Progress", "New", "No stage"]);
  });
  it("by priority, Odoo's order", () => {
    expect(groupCards(rows, "priority", names).map((x) => x.key)[0]).toBe("p2");
  });
});

describe("routes", () => {
  it("My Tasks' home is its board, All Tasks' its list", () => {
    expect(workPath("my", "board")).toBe(MY_TASKS);
    expect(workPath("my", "list")).toBe(`${MY_TASKS}/list`);
    expect(workPath("all", "list")).toBe(ALL_TASKS);
    expect(workPath("all", "board")).toBe(`${ALL_TASKS}/board`);
    expect(workPanelPath("my", "todo", 68)).toBe(`${MY_TASKS}/todo/68`);
  });
});

describe("shared pieces", () => {
  it("useOptimistic shows the pick until the server agrees", () => {
    const { result, rerender } = renderHook(({ v }) => useOptimistic(v), { initialProps: { v: 1 } });
    act(() => result.current[1](5));
    expect(result.current[0]).toBe(5);
    rerender({ v: 5 });
    rerender({ v: 7 });
    expect(result.current[0]).toBe(7);
  });
  it("the avatar stack shows two, or the first and +n", () => {
    const { container } = render(<AvatarStack people={[{ id: "1", name: "Mitchell Admin" }, { id: "2", name: "Marc Demo" }, { id: "3", name: "Joel Willis" }]} />);
    expect(container.textContent).toBe("MA+2");
  });
  it("the kind line names a to-do or the project and parent", () => {
    render(<KindLine kind="task" project="Office Design" parent="Chair Cabinet" />);
    expect(screen.getByText("Office Design")).toBeTruthy();
    expect(screen.getByText("Chair Cabinet")).toBeTruthy();
  });
  it("the Project nav marks the page", () => {
    render(
      <MemoryRouter initialEntries={[`${MY_TASKS}/list`]}>
        <AreaNav area="project" />
      </MemoryRouter>,
    );
    expect(screen.getByRole("link", { name: "My Tasks" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "All Tasks" }).getAttribute("aria-current")).toBeNull();
  });
});

const lookups: Lookups = { stages: [], tagById: new Map(), nameById: names, activityById: new Map(), showClosed: false, onError: () => {} };
const todoActs = (): TodoActions => ({
  done: vi.fn(async () => ({ ok: true })),
  priority: vi.fn(async () => ({ ok: true })),
  colour: vi.fn(async () => ({ ok: true })),
  move: vi.fn(async () => ({ ok: true })),
  archive: vi.fn(async () => ({ ok: true })),
  unarchive: vi.fn(async () => ({ ok: true })),
  remove: vi.fn(async () => ({ ok: true })),
  duplicate: vi.fn(async () => ({ ok: true, value: { id: 9 } })),
});
const taskActs = (): TaskActions => ({ state: vi.fn(async () => ({ ok: true })), priority: vi.fn(async () => ({ ok: true })), colour: vi.fn(async () => ({ ok: true })) });

describe("the mixed card", () => {
  it("a to-do: lock + To-do, the round check runs the to-do's toggle", () => {
    const t = todoActs();
    render(<WorkCard card={card({ id: "68", kind: "todo", name: "Change left screen cable" })} lookups={lookups} todo={t} task={taskActs()} />);
    expect(screen.getByText("To-do")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Mark as done" }));
    expect(t.done).toHaveBeenCalled();
  });
  it("a task: the project line and the state button, stars run the task's action", () => {
    const k = taskActs();
    render(<WorkCard card={card({ id: "53", name: "Planning and budget", project_name: "Research & Development", can_edit: true })} lookups={lookups} todo={todoActs()} task={k} />);
    expect(screen.getByText("Research & Development")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Mark as done" })).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: /star|priority/i })[0]!);
    expect(k.priority).toHaveBeenCalled();
  });
});

describe("review #3-#5 pieces", () => {
  it("stateSegments counts a column by state in the bar's order", () => {
    const s = stateSegments([{ state: "1_done" }, { state: null }, { state: "01_in_progress" }]);
    expect(s.all[0]).toMatchObject({ key: "1_done", count: 1 });
    expect(s.all.find((x) => x.key === "01_in_progress")?.count).toBe(2);
    expect(s.of({ state: null })).toBe("01_in_progress");
  });
  it("DoneCheck carries the label clickDone looks for", () => {
    const on = vi.fn();
    render(
      <div data-card-id="7">
        <DoneCheck done={false} onToggle={on} />
      </div>,
    );
    clickDone("7");
    expect(on).toHaveBeenCalled();
  });
  it("AREAS: Project only for project users; its nav comes from the registry", () => {
    expect(AREAS.filter((a) => a.allowed({ is_project_user: false })).map((a) => a.area)).toEqual(["todo"]);
    expect(AREAS.find((a) => a.area === "project")?.nav?.map((n) => n.label)).toEqual(["Projects", "My Tasks", "All Tasks"]);
  });
});

describe("the toolbar", () => {
  it("the chips toggle the kinds and Clear filters resets", () => {
    const on = vi.fn();
    render(<WorkToolbar page="my" filters={{ ...WORK_DEFAULT, starred: true }} onFilters={on} group="stage" groups={["stage"]} onGroup={() => {}} counts={{ tasks: 45, todos: 33 }} />);
    fireEvent.click(screen.getByRole("button", { name: /To-dos/ }));
    expect(on).toHaveBeenLastCalledWith(expect.objectContaining({ todos: false, tasks: true }));
    fireEvent.click(screen.getByRole("button", { name: /Clear filters/ }));
    expect(on).toHaveBeenLastCalledWith(expect.objectContaining({ starred: false }));
    expect(screen.queryByRole("button", { name: "Mine" })).toBeNull();
  });
});
