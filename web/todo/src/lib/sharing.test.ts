import { describe, expect, it } from "vitest";
import { assigneeDelta } from "@/components/AssigneeCell";
import { sharedLabel } from "@/lib/seen";

// Chunk 05: the multi-edit's Add / Remove lines and the "New · shared by" words.
describe("assigneeDelta", () => {
  it("adds and removes as Odoo's LINK / UNLINK commands", () => {
    expect(assigneeDelta(["2"], ["2", "5"])).toEqual({ add: ["5"], remove: [] });
    expect(assigneeDelta(["2", "5"], ["2"])).toEqual({ add: [], remove: ["5"] });
    expect(assigneeDelta(["2", "5"], ["5", "8"])).toEqual({ add: ["8"], remove: ["2"] });
    expect(assigneeDelta(["2"], ["2"])).toEqual({ add: [], remove: [] });
  });
});

describe("sharedLabel", () => {
  it("names who shared it", () => {
    expect(sharedLabel("Marc Demo")).toBe("New · shared by Marc Demo");
  });
});
