import { describe, expect, it } from "vitest";
import { convertToast, convertedNote, stagesOf, stateLabel, timeInStage } from "./task";

describe("task screen helpers", () => {
  it("names Odoo's states", () => {
    expect(stateLabel("01_in_progress")).toBe("In Progress");
    expect(stateLabel("1_done")).toBe("Done");
    expect(stateLabel(null)).toBe("In Progress");
  });

  it("reads the stage bar", () => {
    expect(stagesOf([{ id: 1, name: "New", fold: false }, { id: 4, name: "Cancelled", fold: true }])).toEqual([
      { id: 1, name: "New", fold: false },
      { id: 4, name: "Cancelled", fold: true },
    ]);
    expect(stagesOf(null)).toEqual([]);
  });

  it("says how long the task has been in its stage", () => {
    const now = new Date("2026-11-29T05:10:00Z");
    expect(timeInStage({ s: 1, d: "2026-11-29 05:09:30", "0": 3 }, now)).toBe("1 min");
    expect(timeInStage({ s: 1, d: "2026-11-29 02:00:00" }, now)).toBe("3 h");
    expect(timeInStage({ s: 1, d: "2026-11-27 05:00:00", "1": 0 }, now)).toBe("2 days");
    expect(timeInStage({ s: 2, d: "2026-11-29 05:00:00", "2": 60 }, now)).toBe("1 h");
    expect(timeInStage(null, now)).toBeUndefined();
  });

  it("words the conversion's outcome", () => {
    expect(convertToast({ task_id: 1, project: "Office Design", email: "sent", email_to: "Joel Willis" })).toEqual({
      text: "Converted to a task in Office Design. Email sent to Joel Willis.",
      warn: false,
    });
    expect(convertToast({ task_id: 1, project: "Office Design", email: "failed", email_to: "Joel Willis", email_error: "server responded 503" })).toEqual({
      text: "Converted to a task in Office Design. The email to Joel Willis wasn't sent: server responded 503.",
      warn: true,
    });
    expect(convertToast({ task_id: 1, project: "Research & Development", email: "none" }).text).toBe("Converted to a task in Research & Development.");
    expect(convertedNote("Office Design")).toBe("This to-do was converted into a task in Office Design.");
  });
});
