import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { eventsToast, hours, nextOccurrenceText, projectDates, projectWhere, statusOf, PROJECT_DEFAULT } from "./project";
import { MemoryRouter } from "react-router";
import { TODO_HOME, lastArea, rememberArea } from "./routes";
import { AreaSwitcher } from "@/components/AreaSwitcher";
import { deadlineLabel, shortDate } from "./format";
import { convertToast } from "./task";
import { sendAgainOutcome } from "./email";
import { Board } from "@/components/board/Board";
import type { BoardSource } from "@/components/board/types";
import { TaskCard, type TaskCardData } from "@/components/task/TaskCard";

// jsdom has no matchMedia: a computer-sized screen.
if (!window.matchMedia)
  window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, onchange: null, dispatchEvent: () => false })) as unknown as typeof window.matchMedia;

if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => {};

const task: TaskCardData = {
  id: "30",
  name: "Energy Certificate",
  priority: "1",
  state: "01_in_progress",
  active: true,
  color: 1,
  partner_name: "Joel Willis",
  milestone_name: "Final Phase",
  milestone_deadline: "2028-11-28",
  milestone_late: true,
  allow_milestones: true,
  date_deadline: null,
  subtask_count: 1,
  closed_subtask_count: 0,
  remaining_hours: -35,
  allocated_hours: 15,
  allow_timesheets: true,
  tag_ids: [],
  assignee_ids: ["2"],
};
const lookups = { tagById: new Map(), nameById: new Map([["2", "Mitchell Admin"]]) };

describe("project helpers (P01)", () => {
  it("builds the board's server conditions", () => {
    const now = new Date("2026-12-02T10:00:00Z");
    expect(projectWhere("1", PROJECT_DEFAULT, now)).toContainEqual(["state", "not_in", ["1_done", "1_canceled"]]);
    const w = projectWhere("1", { ...PROJECT_DEFAULT, closed: true, mine: true, starred: true, late: true, title: "oak" }, now);
    expect(w).not.toContainEqual(["state", "not_in", ["1_done", "1_canceled"]]);
    expect(w).toContainEqual(["is_mine", "eq", true]);
    expect(w).toContainEqual(["priority", "in", ["1", "2", "3"]]);
    expect(w).toContainEqual(["date_deadline", "lt", now.toISOString()]);
    expect(w).toContainEqual(["name", "like", "oak"]);
  });
  it("words the status, dates and hours", () => {
    expect(statusOf("on_track").label).toBe("On Track");
    expect(statusOf(null).label).toBe("No status");
    const now = new Date(2026, 11, 2);
    expect(projectDates("2026-09-26", "2026-12-11", 22, now)).toEqual({ range: "Sep 26 → Dec 11", hint: "ends in 9 days", late: false });
    expect(projectDates("2026-09-28", "2026-11-23", 3, now)).toMatchObject({ hint: "ended 9 days ago, 3 open", late: true });
    expect(projectDates(null, null, 0, now).range).toBe("no dates");
    expect(hours(-184.5)).toBe("-184h 30m");
    expect(hours(24)).toBe("24h");
  });
  it("keeps the panel's deadline and milestone dates short", () => {
    const now = new Date(2026, 11, 2, 10, 0);
    expect(deadlineLabel(new Date(2026, 10, 30, 0, 44).toISOString(), now).label).toBe("2 days ago · Nov 30, 12:44 AM");
    expect(deadlineLabel(new Date(2027, 0, 5, 9, 0).toISOString(), now).label).toBe("Next month · Jan 5, 2027, 9:00 AM");
    expect(shortDate("2028-11-28", now)).toBe("Nov 28, 2028");
    expect(shortDate("2026-12-24", now)).toBe("Dec 24");
  });
  it("says what a move queued for the customer (Q-B6)", () => {
    expect(eventsToast(["rating_request"], "Done", "Joel Willis")).toBe("Moved to Done. Joel Willis will be asked for a rating.");
    expect(eventsToast([], "In Progress", "Joel Willis")).toBeUndefined();
    // Q-R2: closing a repeating task says when the next one is due
    expect(nextOccurrenceText("Done", "2026-12-24T09:00:00Z", "New")).toBe("Done. The next one is due Dec 24.");
    expect(nextOccurrenceText("Cancelled", null, "New")).toBe("Cancelled. The next one is in New.");
    expect(convertToast({ task_id: 1, project: "Office Design", email: "queued", email_to: "Joel Willis" }).text).toBe("Converted to a task in Office Design. Joel Willis will be emailed.");
    expect(sendAgainOutcome({ queued: 1, partner_ids: [6] })).toEqual({ ok: true, text: "We'll send it again" });
  });
  it("remembers the last area", () => {
    rememberArea("project");
    expect(lastArea()).toBe("project");
    rememberArea("todo");
    expect(lastArea()).toBe("todo");
  });
});

describe("AreaSwitcher", () => {
  it("names the current area and lists the others", async () => {
    render(<MemoryRouter><AreaSwitcher current="project" me={{ is_project_user: true }} /></MemoryRouter>);
    const trigger = screen.getByRole("button", { name: /Area: Project/ });
    expect(trigger.textContent).toBe("Project ");
    fireEvent.keyDown(trigger, { key: "Enter" });
    const items = await screen.findAllByRole("menuitem");
    expect(items.map((i) => i.textContent)).toEqual(["To-do"]);
    expect(items[0]!.getAttribute("href")).toBe(TODO_HOME);
    expect(lastArea()).toBe("project");
  });
  it("is hidden from people without Project", () => {
    const { container } = render(<MemoryRouter><AreaSwitcher current="todo" me={{ is_project_user: false }} /></MemoryRouter>);
    expect(container.textContent).toBe("");
  });
});

describe("TaskCard", () => {
  it("shows Odoo's lines and writes the state from its menu", () => {
    render(<TaskCard task={task} lookups={lookups} onState={() => {}} onPriority={() => {}} onColour={() => {}} />);
    expect(screen.getByText("Joel Willis")).toBeTruthy();
    expect(screen.getByText(/Final Phase/).className).toContain("text-red-600");
    expect(screen.getByText("-35h")).toBeTruthy();
    expect(screen.getByText("0/1")).toBeTruthy();
    expect(screen.getByLabelText("State: In Progress")).toBeTruthy();
  });
  it("dims a closed task and hides its deadline", () => {
    const { container } = render(<TaskCard task={{ ...task, state: "1_done", date_deadline: "2026-11-30T00:00:00Z" }} lookups={lookups} onState={() => {}} onPriority={() => {}} onColour={() => {}} />);
    expect(container.querySelector(".opacity-50")).toBeTruthy();
    expect(screen.queryByText(/days ago/)).toBeNull();
  });
});

function BoardHost({ source }: { source: BoardSource<TaskCardData> }) {
  const ref = useRef<HTMLInputElement>(null);
  return <Board source={source} searchRef={ref} onError={() => {}} onHelp={() => {}} newSignal={0} onOpen={() => {}} onOrder={() => {}} />;
}

describe("shared Board with a project source", () => {
  const make = (move = vi.fn(async () => ({ ok: true }))): BoardSource<TaskCardData> => ({
    columns: [
      { key: "1", label: "New", fold: false, cards: [task], canAdd: true, droppable: true, remember: false },
      { key: "4", label: "Cancelled", fold: true, cards: [], canAdd: true, droppable: true, remember: false },
    ],
    loading: false,
    noun: "task",
    foldKey: "test.project",
    segments: () => ({ all: [{ key: "01_in_progress", label: "In Progress", colour: "bg-muted", count: 1 }], of: () => "01_in_progress" }),
    move,
    findCard: (id) => (id === task.id ? task : undefined),
    renderCard: (t, ctx) => <TaskCard task={t} lookups={lookups} onOpen={ctx.onOpen} onState={() => {}} onPriority={() => {}} onColour={() => {}} />,
    renderQuickAdd: () => <p>quick add</p>,
    keys: {},
  });
  it("draws open and folded columns with the source's noun", () => {
    render(<BoardHost source={make()} />);
    expect(screen.getByLabelText("Add a task in New")).toBeTruthy();
    expect(screen.getByTitle("Show Cancelled")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Add a task in New"));
    expect(screen.getByText("quick add")).toBeTruthy();
  });
  it("moves a card dropped on another column through the source", () => {
    const move = vi.fn(async () => ({ ok: true }));
    render(<BoardHost source={make(move)} />);
    const data = { getData: () => "30", setData: () => {} };
    fireEvent.drop(screen.getByTitle("Show Cancelled"), { dataTransfer: data });
    expect(move).toHaveBeenCalledWith(task, expect.objectContaining({ key: "4" }), undefined);
  });
  it("shows the empty-board slot and the no-columns message", () => {
    const s = make();
    render(<BoardHost source={{ ...s, columns: [], noColumns: <p>This project has no stages yet.</p> }} />);
    expect(screen.getByText("This project has no stages yet.")).toBeTruthy();
  });
});
