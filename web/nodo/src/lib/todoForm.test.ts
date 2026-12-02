import { describe, expect, it } from "vitest";
import { EMPTY, changed, fieldOf, toArgs, unsaved } from "./todoForm";
import { versionsOf } from "@/components/form/VersionHistory";

const server = { ...EMPTY, name: "Call the plumber", user_ids: ["2"], tag_ids: ["15"], stage_id: "6" };

describe("the form's save", () => {
  it("sends only the fields that differ from the stored ones", () => {
    const e = changed(server, { name: "Call the plumber", priority: "2", tag_ids: ["15"], user_ids: ["2", "5"] });
    expect(e).toEqual({ priority: "2", user_ids: ["2", "5"] });
  });

  it("has unsaved changes only while an edit differs from the stored value (Save enabled)", () => {
    expect(unsaved(server, {})).toBe(false);
    expect(unsaved(server, { priority: "0", name: "Call the plumber" })).toBe(false); // changed back
    expect(unsaved(server, { priority: "2" })).toBe(true);
  });

  it("sends a star and a title in one save (one save_todo, one history line)", () => {
    expect(toArgs(changed(server, { priority: "2", name: "Call the plumber today" }))).toEqual({ priority: "2", name: "Call the plumber today" });
  });

  it("treats a set in another order as unchanged", () => {
    expect(changed({ ...server, user_ids: ["2", "5"] }, { user_ids: ["5", "2"] })).toEqual({});
  });

  it("turns values into save_todo's args", () => {
    expect(toArgs({ user_ids: ["2", "5"], date_deadline: null, stage_id: "7", new_tags: [{ name: "Repairs" }, { name: "Teal one", color: 7 }] })).toEqual({
      user_ids: [2, 5],
      date_deadline: "",
      stage_id: 7,
      new_tags: ["Repairs", { name: "Teal one", color: 7 }],
    });
  });

  it("sees a colour picked on a new tag's chip as a change", () => {
    expect(changed({ ...server, new_tags: [{ name: "Garden" }] }, { new_tags: [{ name: "Garden", color: 3 }] })).toEqual({ new_tags: [{ name: "Garden", color: 3 }] });
  });

  it("marks the field a refusal names", () => {
    const people = [{ id: "7", name: "Joel Willis" }];
    expect(fieldOf("Joel Willis can't be assigned", people)).toEqual({ field: "user_ids", badId: "7" });
    expect(fieldOf("Give the to-do a title", people)).toEqual({ field: "name" });
    expect(fieldOf("That column is not one of yours", people)).toEqual({ field: "stage_id" });
  });
});

describe("version history", () => {
  it("lists the current text, then the text before each revision (Odoo's timeline)", () => {
    const v = versionsOf(
      [
        { revision_id: 2, create_date: "2026-11-28T10:28:38.906006", create_uid: 2, create_user_name: "Mitchell Admin" },
        { revision_id: 1, create_date: "2026-11-28T10:26:16.738113", create_uid: 5, create_user_name: "Marc Demo" },
      ],
      "2026-11-28T10:26:03Z",
      "OdooBot",
    );
    // the oldest entry is the to-do's creator's
    expect(v.map((x) => [x.key, x.revision, x.by])).toEqual([
      ["current", undefined, "Mitchell Admin"],
      ["r2", 2, "Marc Demo"],
      ["r1", 1, "OdooBot"],
    ]);
    expect(v[2]!.at?.toISOString()).toBe("2026-11-28T10:26:03.000Z");
  });

  it("has nothing to show without revisions", () => {
    expect(versionsOf([], null)).toEqual([]);
  });
});
