import { describe, expect, it } from "vitest";
import { projectPerms, safeBody } from "./chatter";
import {
  archiveText,
  createArgs,
  customerNote,
  dateProblem,
  newProjectProblem,
  projectValues,
  sameProject,
  saveArgs,
  saveQuestions,
  unarchiveText,
  visibilityLabel,
} from "./projectForm";

describe("project form (P06)", () => {
  it("names the four visibility values in nodo's words", () => {
    expect(visibilityLabel("followers")).toBe("Team members only");
    expect(visibilityLabel("invited_users")).toBe("Team members and invited customers");
    expect(visibilityLabel("employees")).toBe("Everyone in the company");
    expect(visibilityLabel("portal")).toBe("Everyone in the company and invited customers");
  });

  it("keeps the dates together, the end not before the start", () => {
    expect(dateProblem("", "")).toBeUndefined();
    expect(dateProblem("2026-12-07", "")).toEqual({ field: "date", text: "Pick both dates, or neither" });
    expect(dateProblem("", "2026-12-07")?.field).toBe("date_start");
    expect(dateProblem("2026-12-31", "2026-12-07")?.text).toBe("The end date can't be before the start date");
    expect(dateProblem("2026-12-07", "2026-12-07")).toBeUndefined();
  });

  it("sends the New project dialog's fields only when given", () => {
    expect(createArgs({ name: "  Kitchen refit ", partner_id: null, date_start: "", date: "" })).toEqual({ name: "Kitchen refit" });
    expect(createArgs({ name: "K", partner_id: "12", date_start: "2026-12-07", date: "2026-12-31" })).toEqual({ name: "K", partner_id: 12, date_start: "2026-12-07", date: "2026-12-31" });
    expect(newProjectProblem({ name: " ", partner_id: null, date_start: "", date: "" })?.text).toBe("Give the project a name");
  });

  it("says what picking a customer does", () => {
    expect(customerNote("Ready Mat", "portal")).toContain("Ready Mat is invited");
    expect(customerNote("Ready Mat", "employees")).toBe("Picking a customer marks the project billable.");
    expect(customerNote(null, "portal")).toBeUndefined();
  });

  it("sends only the changed fields, ids as numbers and the dates together", () => {
    const v = projectValues({ label: "Renovations", user_id: 2, date_start: "2026-09-28", date: "2026-11-23", project_tag_ids: [3, 5], privacy_visibility: "employees" });
    expect(saveArgs("3", { user_id: "5" }, { ...v, user_id: "5" })).toEqual({ id: 3, user_id: 5 });
    expect(saveArgs("3", { partner_id: null }, v)).toEqual({ id: 3, partner_id: 0 });
    expect(saveArgs("3", { date: "" }, { ...v, date: "" })).toEqual({ id: 3, date_start: "2026-09-28", date: "" });
    expect(saveArgs("3", { new_tags: [{ name: "Kitchens" }] }, v)).toEqual({ id: 3, new_tags: [{ name: "Kitchens" }], tag_ids: [3, 5] });
    expect(sameProject("tag_ids", ["5", "3"], ["3", "5"])).toBe(true);
    expect(sameProject("name", "Renovations ", "Renovations")).toBe(true);
  });

  it("asks before a save that changes tasks, access or the company", () => {
    const before = projectValues({ label: "Office Design", privacy_visibility: "portal", allow_task_dependencies: true, allow_recurring_tasks: true });
    const qs = saveQuestions({ allow_task_dependencies: false, allow_recurring_tasks: false, privacy_visibility: "followers", company_id: "2" }, before, { name: "Office Design", waiting: 3, recurring: 8, collaborators: "Joel Willis", company: "My US Company" });
    expect(qs.map((q) => q.title)).toEqual([
      "Stop using task dependencies on Office Design?",
      "Stop repeating tasks on Office Design?",
      "Make Office Design visible to its team only?",
      "Move Office Design to My US Company?",
    ]);
    expect(qs[0]!.body).toBe("Its 3 waiting tasks go back to In Progress.");
    expect(qs[2]!.body).toBe("Joel Willis loses access to it, and its shared task links stop working.");
    expect(saveQuestions({ allow_task_dependencies: false }, before, { name: "x", waiting: 0, recurring: 0, collaborators: null, company: null })).toEqual([]);
  });

  it("words archive, unarchive and delete", () => {
    expect(archiveText("Renovations", 4).body).toBe("Its 4 tasks are archived too. Unarchive brings them all back.");
    expect(unarchiveText("Renovations", 5, 1).body).toBe("Renovations and all its tasks come back, including 1 archived before.");
  });

  it("shows a stored description safely (the description editor and version history use safeBody)", () => {
    const out = safeBody('<ul class="o_checklist"><li>Paint</li></ul><p style="color: red">Hi <a href="javascript:alert(1)">x</a> <a href="  JavaScript:alert(2)">y</a><img src="x" onerror="alert(3)"></p><script>alert(4)</script>');
    expect(out).toContain('class="o_checklist"');
    expect(out).toContain('style="color: red"');
    expect(out).not.toMatch(/javascript:/i);
    expect(out).not.toContain("onerror");
    expect(out).not.toContain("<script");
  });

  it("builds a project's chatter from the server's verdicts", () => {
    expect(projectPerms({ post: false, manageFollowers: false, files: false })).toMatchObject({ post: false, activities: false, manageFollowers: false, follow: true, postReason: "Only project managers can post on this project" });
    expect(Object.values(projectPerms({ post: true, manageFollowers: true, files: true })).every(Boolean)).toBe(true);
  });
});
