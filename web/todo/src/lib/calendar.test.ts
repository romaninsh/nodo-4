import { describe, expect, it } from "vitest";
import {
  byDay,
  colorIndex,
  createDeadline,
  eventsFrom,
  firstColumn,
  isoWeek,
  joinDeadline,
  monthWeeks,
  newDeadline,
  rangeFor,
  readCal,
  splitDeadline,
  stageColor,
  step,
  title,
  whenText,
  withoutCal,
  writeCal,
  ymd,
} from "./calendar";

const local = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min);

describe("address", () => {
  it("opens on month and today on a desktop, the day list on a phone", () => {
    const today = local(2026, 11, 29, 15);
    expect(readCal(new URLSearchParams(), false, today)).toEqual({ scale: "month", date: local(2026, 11, 29) });
    expect(readCal(new URLSearchParams(), true, today).scale).toBe("list");
  });
  it("keeps scale and date, and refuses nonsense", () => {
    const q = new URLSearchParams("open=1&scale=week&date=2026-12-02");
    expect(readCal(q, false)).toEqual({ scale: "week", date: local(2026, 12, 2) });
    expect(readCal(new URLSearchParams("scale=decade&date=122026-01-01"), false, local(2026, 11, 29)).scale).toBe("month");
    expect(ymd(readCal(new URLSearchParams("date=122026-01-01"), false, local(2026, 11, 29)).date)).toBe("2026-11-29");
  });
  it("a phone shows week and day as the day list; a desktop shows the list as the week", () => {
    expect(readCal(new URLSearchParams("scale=week"), true).scale).toBe("list");
    expect(readCal(new URLSearchParams("scale=list"), false).scale).toBe("week");
  });
  it("writes beside the filters and strips for the other views", () => {
    const q = writeCal(new URLSearchParams("open=1&tag=Home"), "year", local(2026, 2, 13));
    expect(q.toString()).toBe("open=1&tag=Home&scale=year&date=2026-02-13");
    expect(withoutCal(q).toString()).toBe("open=1&tag=Home");
  });
});

describe("ranges", () => {
  it("month is the six-week grid from the Sunday before the 1st", () => {
    const [s, e] = rangeFor("month", local(2026, 11, 29));
    expect(ymd(s)).toBe("2026-11-01");
    expect(ymd(e)).toBe("2026-12-13");
    const [s2] = rangeFor("month", local(2026, 12, 15));
    expect(ymd(s2)).toBe("2026-11-29");
  });
  it("week and the day list run Sunday to Sunday; day and year", () => {
    expect(rangeFor("week", local(2026, 12, 2)).map(ymd)).toEqual(["2026-11-29", "2026-12-06"]);
    expect(rangeFor("list", local(2026, 12, 5)).map(ymd)).toEqual(["2026-11-29", "2026-12-06"]);
    expect(rangeFor("day", local(2026, 12, 2)).map(ymd)).toEqual(["2026-12-02", "2026-12-03"]);
    expect(rangeFor("year", local(2026, 6, 1)).map(ymd)).toEqual(["2026-01-01", "2027-01-01"]);
  });
  it("steps by the scale; a month step never skips a short month", () => {
    expect(ymd(step("month", local(2026, 1, 31), 1))).toBe("2026-02-28");
    expect(ymd(step("week", local(2026, 11, 29), -1))).toBe("2026-11-22");
    expect(ymd(step("year", local(2026, 11, 29), 1))).toBe("2027-11-28");
  });
  it("titles", () => {
    expect(title("month", local(2026, 11, 29))).toBe("November 2026");
    expect(title("week", local(2026, 11, 29))).toBe("Nov 29 – Dec 5, 2026");
    expect(title("week", local(2026, 12, 30))).toBe("Dec 27, 2026 – Jan 2, 2027");
    expect(title("week", local(2026, 12, 9))).toBe("Dec 6 – 12, 2026");
    expect(title("day", local(2026, 11, 29))).toBe("Sunday, November 29, 2026");
    expect(title("year", local(2026, 11, 29))).toBe("2026");
    expect(isoWeek(local(2026, 11, 30))).toBe(49);
  });
  it("month weeks for the small grids", () => {
    const w = monthWeeks(local(2026, 11, 1));
    expect(w.length).toBe(5);
    expect(ymd(w[0]![0]!)).toBe("2026-11-01");
    expect(ymd(w[4]![6]!)).toBe("2026-12-05");
    expect(monthWeeks(local(2026, 2, 1)).length).toBe(4);
  });
});

describe("colours by column", () => {
  it("follows Odoo's ((id - 1) % 55) + 1", () => {
    expect(colorIndex(5)).toBe(5);
    expect(colorIndex("56")).toBe(1);
    expect(colorIndex(null)).toBe(0);
    expect(stageColor("5")).toEqual({ strong: "#9f628f", light: "#d4b8cd" });
    expect(stageColor("6")).toEqual({ strong: "#db8865", light: "#efc9ba" });
    expect(stageColor("11")).toEqual({ strong: "#9872e6", light: "#d1c0f4" });
    expect(stageColor(undefined)).toEqual({ strong: "#a2a2a2", light: "#d5d5d5" });
  });
});

describe("events", () => {
  const todos = [
    { id: "140", name: "Order printer toner", date_deadline: local(2026, 12, 4, 10).toISOString(), state: "01_in_progress", priority: "2" },
    { id: "71", name: "Review emails", date_deadline: local(2026, 11, 28, 2, 44).toISOString(), state: "1_done", priority: "0" },
    { id: "9", name: "No deadline", date_deadline: null, state: "01_in_progress", priority: "0" },
  ];
  const now = local(2026, 11, 29, 3, 20);
  const ev = eventsFrom(todos, new Map([["140", "5"], ["71", "6"]]), now);
  it("one hour at the deadline, coloured by my column, past and closed marked, none without a deadline", () => {
    expect(ev.map((e) => e.id)).toEqual(["71", "140"]);
    expect(ev[1]!.end.getTime() - ev[1]!.start.getTime()).toBe(3_600_000);
    expect(ev[1]!.strong).toBe("#9f628f");
    expect(ev[0]!.past).toBe(true);
    expect(ev[0]!.closed).toBe(true);
    expect(ev[1]!.past).toBe(false);
  });
  it("groups by local day", () => {
    expect([...byDay(ev).keys()]).toEqual(["2026-11-28", "2026-12-04"]);
  });
});

describe("moves and creates", () => {
  it("a month drop keeps the time of day; a slot drop takes the slot", () => {
    const old = local(2026, 12, 4, 10).toISOString();
    expect(newDeadline(old, local(2026, 11, 30), true)).toBe(local(2026, 11, 30, 10).toISOString());
    expect(newDeadline(old, local(2026, 12, 3, 11), false)).toBe(local(2026, 12, 3, 11).toISOString());
  });
  it("a whole day gets 7:00 PM, a slot its time", () => {
    expect(createDeadline(local(2026, 12, 1), true)).toEqual(local(2026, 12, 1, 19));
    expect(createDeadline(local(2026, 12, 2, 16, 15), false)).toEqual(local(2026, 12, 2, 16, 15));
    expect(whenText(local(2026, 12, 1, 19))).toBe("Tue, Dec 1 · 7:00 PM");
  });
  it("my first column by sequence, then id", () => {
    expect(firstColumn([{ id: "8", sequence: 2 }, { id: "6", sequence: 1 }, { id: "5", sequence: 1 }])?.id).toBe("5");
    expect(firstColumn([])).toBeUndefined();
  });
  it("splits a deadline into the form's inputs and back", () => {
    const iso = local(2026, 12, 4, 10).toISOString();
    expect(splitDeadline(iso)).toEqual({ date: "2026-12-04", time: "10:00" });
    expect(joinDeadline("2026-12-04", "10:00")).toBe(iso);
    expect(joinDeadline("2026-12-04", "")).toBe(local(2026, 12, 4, 9).toISOString());
    expect(joinDeadline("", "10:00")).toBeNull();
    expect(splitDeadline(null)).toEqual({ date: "", time: "" });
  });
});
