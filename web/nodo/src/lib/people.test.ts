import { describe, expect, it } from "vitest";
import { COLLEAGUE_WHERE, colleagueOptions, colleaguePeople, isColleague, personOption } from "./people";

const row = (id: string, over: Partial<{ login: string | null; name: string | null; active: boolean | null; share: boolean | null; is_regular: boolean | null }> = {}) => ({
  id,
  login: over.login === undefined ? `user${id}` : over.login,
  "partner.name": over.name === undefined ? `Person ${id}` : over.name,
  active: over.active === undefined ? true : over.active,
  share: over.share === undefined ? false : over.share,
  is_regular: over.is_regular === undefined ? true : over.is_regular,
});

describe("colleagues", () => {
  const rows = [row("2"), row("3", { active: false }), row("4", { share: true }), row("5", { is_regular: false }), row("6", { name: null })];

  it("active, internal users with the To-do app only", () => {
    expect(rows.filter(isColleague).map((r) => r.id)).toEqual(["2", "6"]);
    expect(isColleague(row("7", { active: null }))).toBe(false);
    expect(COLLEAGUE_WHERE).toEqual({ active: true, share: false, is_regular: true });
  });
  it("picker options fall back to the login, then the id", () => {
    expect(colleagueOptions(rows)).toEqual([
      { id: "2", name: "Person 2", login: "user2" },
      { id: "6", name: "user6", login: "user6" },
    ]);
    expect(personOption(row("8", { name: null, login: null }))).toEqual({ id: "8", name: "8", login: "" });
  });
  it("the quick add's people keep the raw name and login", () => {
    expect(colleaguePeople(rows)).toEqual([
      { id: "2", login: "user2", name: "Person 2" },
      { id: "6", login: "user6", name: null },
    ]);
  });
});
