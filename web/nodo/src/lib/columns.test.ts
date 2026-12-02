import { describe, expect, it } from "vitest";
import {
  deleteSentence,
  deletedToast,
  dropAfter,
  emailChoiceName,
  isFolded,
  loadFolds,
  nameError,
  neighbour,
  otherProjects,
  removeCase,
  removeText,
  removedToast,
  saveFolds,
  setFold,
  stageName,
  stepAfter,
} from "./columns";

describe("a project board's columns (P07)", () => {
  it("names the other projects, counts the rest", () => {
    expect(otherProjects("Research & Development|Renovations", 11)).toBe("Research & Development, Renovations and 9 other projects");
    expect(otherProjects("Renovations", 1)).toBe("Renovations");
    expect(otherProjects("A|B", 2)).toBe("A and B");
    expect(otherProjects(null, 2)).toBe("2 other projects");
    expect(otherProjects("A", 2)).toBe("A and 1 other project");
    expect(otherProjects(null, 0)).toBeUndefined();
  });
  it("shows an email without the app prefix", () => {
    expect(emailChoiceName("Project: Request Acknowledgment")).toBe("Request acknowledgment");
    expect(emailChoiceName("Project: Task Rating Request")).toBe("Task rating request");
  });
  it("picks Delete or Archive as delete_stage / archive_stage decide", () => {
    expect(removeCase({ task_count_all: 0, other_projects: 3 })).toBe("delete");
    expect(removeCase({ task_count_all: 2, other_projects: 0, other_task_count: 0 })).toBe("archive");
    expect(removeCase({ task_count_all: 2, other_projects: 0, other_task_count: 1 })).toBe("archive-shared");
    expect(removeCase({ task_count_all: 2, other_projects: 1 })).toBe("archive-shared");
  });
  it("words each dialog and toast as the wireframe", () => {
    expect(removeText("delete", "AP7 Waiting", 0, 0, "P", undefined)).toEqual({ title: 'Delete column "AP7 Waiting"?', text: "It has no tasks.", button: "Delete" });
    expect(removeText("archive", "Tests", 2, 0, "P", undefined).text).toBe(
      "A column that holds tasks can't be deleted. Archiving it archives its 2 tasks too. You can bring them back with Undo.",
    );
    const shared = removeText("archive-shared", "In Progress", 15, 0, "Office Design", "Research & Development, Renovations and 9 other projects", 11);
    expect(shared.title).toBe('Archive column "In Progress" on this board?');
    expect(shared.text).toBe(
      "Its 15 tasks in Office Design will be archived and the column leaves this board. Research & Development, Renovations and 9 other projects keep the column and their tasks.",
    );
    expect(shared.button).toBe("Archive column and 15 tasks");
    expect(removeText("archive-shared", "X", 1, 0, "P", "Renovations", 1).text).toMatch(/Renovations keeps the column and its tasks\.$/);
    expect(removedToast("archive", "Tests", 2)).toBe('Column "Tests" and 2 tasks archived.');
  });
});

// Mitchell's seven columns (tests/fixtures/columns.json).
const COLS = [
  { id: "5", sequence: 1 },
  { id: "6", sequence: 2 },
  { id: "7", sequence: 3 },
  { id: "8", sequence: 4 },
  { id: "9", sequence: 5 },
  { id: "10", sequence: 6 },
  { id: "11", sequence: 7 },
];
const IDS = COLS.map((c) => c.id);

describe("column names", () => {
  it("reads the name in my language, else English", () => {
    expect(stageName({ name_local: "Boîte", label: "Inbox" })).toBe("Boîte");
    expect(stageName({ name_local: null, label: "Inbox" })).toBe("Inbox");
    expect(stageName(undefined)).toBe("");
  });
  it("refuses only an empty name (Odoo has no unique rule)", () => {
    expect(nameError("   ")).toBe("Give the column a name");
    expect(nameError("Today")).toBeUndefined();
  });
});

describe("delete: where the cards go (Odoo's rule)", () => {
  it("to the column before", () => {
    expect(neighbour(COLS, "7")).toEqual({ column: { id: "6", sequence: 2 }, first: false });
  });
  it("to the next one when it is the first", () => {
    expect(neighbour(COLS, "5")).toEqual({ column: { id: "6", sequence: 2 }, first: true });
  });
  it("by sequence, ties by id", () => {
    const tied = [
      { id: "3", sequence: 1 },
      { id: "2", sequence: 1 },
      { id: "4", sequence: 2 },
    ];
    expect(neighbour(tied, "4")?.column.id).toBe("3");
  });
  it("nowhere for my only column", () => {
    expect(neighbour([{ id: "50", sequence: 1 }], "50")).toBeUndefined();
  });
  it("says so in the confirmation and the toast", () => {
    expect(deleteSentence(2, "Today", false)).toBe('Its 2 to-dos move to "Today".');
    expect(deleteSentence(12, "Today", true)).toBe('Its 12 to-dos move to "Today", the next column.');
    expect(deleteSentence(1, "Today", false)).toBe('Its 1 to-do moves to "Today".');
    expect(deleteSentence(0, "Done", false)).toBe("It has no to-dos.");
    expect(deletedToast("This Week", 2, "Today")).toBe('Column "This Week" deleted. 2 to-dos moved to "Today".');
    expect(deletedToast("Cancelled", 0, "Done")).toBe('Column "Cancelled" deleted.');
  });
});

describe("move: move_column's after_id", () => {
  it("Move left / Move right", () => {
    expect(stepAfter(IDS, "9", -1)).toBe("7"); // Later before This Month: after This Week
    expect(stepAfter(IDS, "6", -1)).toBeUndefined(); // Today to the front
    expect(stepAfter(IDS, "5", -1)).toBeNull(); // already first
    expect(stepAfter(IDS, "9", 1)).toBe("10");
    expect(stepAfter(IDS, "11", 1)).toBeNull(); // already last
  });
  it("a dropped header", () => {
    expect(dropAfter(IDS, "9", 2)).toBe("6"); // Later between Today and This Week (columns.yaml#move-column)
    expect(dropAfter(IDS, "11", 0)).toBeUndefined(); // Cancelled to the very front
    expect(dropAfter(IDS, "5", 7)).toBe("11"); // Inbox to the end
    expect(dropAfter(IDS, "7", 2)).toBeNull(); // dropped where it was
    expect(dropAfter(IDS, "7", 3)).toBeNull();
  });
});

describe("folds remembered in this browser (Q-C5)", () => {
  it("override the saved Fold by default, and drop back to it", () => {
    let f = setFold({}, "5", true, false);
    expect(isFolded(f, "5", false)).toBe(true);
    f = setFold(f, "5", false, false);
    expect(f).toEqual({});
    f = setFold(f, "10", false, true); // Done opened
    expect(isFolded(f, "10", true)).toBe(false);
    expect(isFolded(f, "11", true)).toBe(true); // Cancelled as saved
  });
  it("are kept per person", () => {
    saveFolds(2, { "5": true });
    expect(loadFolds(2)).toEqual({ "5": true });
    expect(loadFolds(5)).toEqual({});
    localStorage.setItem("nodo.columnFolds.2", "not json");
    expect(loadFolds(2)).toEqual({});
  });
});
