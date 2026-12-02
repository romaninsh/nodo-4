import { describe, expect, it } from "vitest";
import { hoursText, linesOf, moveLine, sameTask, taskArgs } from "./taskForm";

describe("task form values", () => {
  it("sends the project and customer as numbers, 0 clearing the customer", () => {
    expect(taskArgs({ project_id: "2", partner_id: null, name: "X" })).toEqual({ project_id: 2, partner_id: 0, name: "X" });
    expect(taskArgs({ partner_id: "12" })).toEqual({ partner_id: 12 });
    expect(taskArgs({ done: true, stage_id: "3" })).toEqual({});
  });

  it("compares ids as text", () => {
    expect(sameTask("project_id", "2", 2)).toBe(true);
    expect(sameTask("partner_id", null, "")).toBe(true);
    expect(sameTask("user_ids", ["1", "2"], ["2", "1"])).toBe(true);
  });

  it("says what a move does before Save (change-project.md)", () => {
    expect(moveLine({ project: "Research & Development", stageKept: true, stageNow: "New", firstStage: "New", stateResets: false, billable: false, hadCustomer: true, projectCustomer: null })).toBe(
      "Moves to Research & Development · stage stays New · customer removed (not billable)",
    );
    expect(moveLine({ project: "Internal", stageKept: false, stageNow: "In Progress", firstStage: "Internal", stateResets: true, billable: false, hadCustomer: false, projectCustomer: null })).toBe(
      "Moves to Internal · stage becomes Internal · state back to In Progress",
    );
    expect(moveLine({ project: "AGR", stageKept: true, stageNow: "New", firstStage: "New", stateResets: false, billable: true, hadCustomer: false, projectCustomer: "Acme Corporation" })).toBe(
      "Moves to AGR · stage stays New · customer Acme Corporation",
    );
  });

  it("shows hours as Odoo does", () => {
    expect(hoursText(5)).toBe("5h");
    expect(hoursText(3.5)).toBe("3h 30m");
    expect(hoursText(null)).toBe("0h");
  });

  it("reads the tab rows from JSON", () => {
    expect(linesOf('[{"id":1,"name":"a","state":"1_done"}]')).toHaveLength(1);
    expect(linesOf(null)).toEqual([]);
  });
});
