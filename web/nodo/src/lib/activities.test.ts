import { describe, expect, it } from "vitest";
import { defaultsFor, dueLabel, isAddTodoKey, matchesActFilter, menuCounts, noteHtml, offeredTypes, plainNote, rowOrder, stateOf, validDay, type ActType, type Cell } from "./activities";
import { plainError, SOMETHING_WRONG } from "./errors";

const T = (o: Partial<ActType>): ActType => ({
  id: "4", label: "To-Do", summary: "To-Do", sequence: 2, delayCount: 5, delayUnit: "days", delayFrom: "previous_activity",
  icon: "check", category: "default", resModel: null, active: true, suggestedNextId: null, defaultUserId: null, defaultNote: null, ...o,
});

describe("activity rules (mirror lib/board.rhai and lib/odoo_mail.rhai)", () => {
  it("offers active to-do types, no Meeting, by sequence", () => {
    const types = [T({ id: "2", label: "Call", sequence: 6 }), T({ id: "3", label: "Meeting", sequence: 9, category: "meeting" }), T({ id: "7", sequence: 10, resModel: "fleet.x" }), T({ id: "6", active: false }), T({})];
    expect(offeredTypes(types).map((t) => t.id)).toEqual(["4", "2"]);
  });
  it("defaults: delay from today or the previous deadline; a 0-day type is due today", () => {
    expect(defaultsFor(T({}), "2026-11-28").deadline).toBe("2026-12-03");
    expect(defaultsFor(T({}), "2026-11-28", "2026-12-02").deadline).toBe("2026-12-07");
    expect(defaultsFor(T({ delayFrom: "current_date" }), "2026-11-28", "2026-12-02").deadline).toBe("2026-12-03");
    expect(defaultsFor(T({ delayCount: 0 }), "2026-11-28", "2026-12-02").deadline).toBe("2026-11-28");
    expect(defaultsFor(T({ delayUnit: "months", delayCount: 1 }), "2026-01-31").deadline).toBe("2026-02-28");
  });
  it("state and Odoo's due words", () => {
    expect(stateOf("2026-11-27", "2026-11-28")).toBe("overdue");
    expect(dueLabel("2026-11-27", "2026-11-28")).toBe("Yesterday:");
    expect(dueLabel("2026-11-25", "2026-11-28")).toBe("3 days overdue:");
    expect(dueLabel("2026-11-29", "2026-11-28")).toBe("Tomorrow:");
    expect(dueLabel("2026-12-02", "2026-11-28")).toBe("Due in 4 days:");
  });
  it("notes: one block per line, as Odoo's editor; only our own shape is editable", () => {
    expect(noteHtml("Line one & <a>\nLine two\nLine three")).toBe('<div data-oe-version="2.0">Line one &amp; &lt;a&gt;</div><div>Line two</div><div>Line three</div>');
    expect(noteHtml("  ")).toBeNull();
    expect(plainNote('<div data-oe-version="2.0">Ask about &lt;the&gt; leak &amp; price</div>')).toBe("Ask about <the> leak & price");
    expect(plainNote('<div data-oe-version="2.0">a</div><div><br></div><div>b</div>')).toBe("a\n\nb");
    expect(plainNote('<div data-oe-version="2.0">Line two<br>Line two b</div>')).toBeNull();
    expect(plainNote('<div data-oe-version="2.0"><b>Bring:</b></div>')).toBeNull();
    expect(plainNote(null)).toBe("");
  });
  it("activity view rows: the most urgent first", () => {
    const c = (todoId: string, date: string) => ({ id: todoId, todoId, date }) as Cell;
    expect(rowOrder([c("75", "2026-12-18"), c("205", "2026-11-27"), c("72", "2026-11-28")])).toEqual(["205", "72", "75"]);
  });
  it("header counts and the list filter", () => {
    expect(menuCounts(["overdue", "today", "planned", "planned"])).toEqual({ late: 1, today: 1, future: 2 });
    expect(matchesActFilter("due", "today")).toBe(true);
    expect(matchesActFilter("due", "planned")).toBe(false);
  });
  it("dates: a real day between 1900 and 2100 only", () => {
    expect(validDay("2026-11-30")).toBe(true);
    expect(validDay("122026-11-30")).toBe(false);
    expect(validDay("1800-01-01")).toBe(false);
    expect(validDay("2026-02-30")).toBe(false);
    expect(validDay("")).toBe(false);
  });
  it("raw error codes never reach the person", () => {
    expect(plainError("the action failed (error 7d0d1df8)")).toBe(SOMETHING_WRONG);
    expect(plainError(undefined, "Could not add the to-do")).toBe("Could not add the to-do");
    expect(plainError("Pick a date between 1900 and 2100")).toBe("Pick a date between 1900 and 2100");
  });
  it("Alt+Shift+T, Ctrl+Shift+T on a Mac", () => {
    const k = { key: "T", code: "KeyT", shiftKey: true, metaKey: false };
    expect(isAddTodoKey({ ...k, altKey: true, ctrlKey: false }, false)).toBe(true);
    expect(isAddTodoKey({ ...k, altKey: false, ctrlKey: true }, true)).toBe(true);
    expect(isAddTodoKey({ ...k, altKey: false, ctrlKey: true }, false)).toBe(false);
  });
});
