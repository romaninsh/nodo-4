import { describe, expect, it } from "vitest";
import { canChange, cardTags, deleteBlock, deleteBody, lockReason, pickerOrder, rememberColor, restoreColor, type TagOption } from "./tags";

const tag = (id: string, label: string, more: Partial<TagOption> = {}): TagOption => ({ id, label, color: 1, ...more });

describe("who may change a tag", () => {
  const marcs = tag("40", "Marc's list", { createUid: 5 });
  const office = tag("11", "Office", { createUid: 1, creatorName: "OdooBot" });
  const project = tag("41", "Marc's project tag", { createUid: 5, onProject: true });
  it("lets the creator change a tag no project lists", () => {
    expect(canChange(marcs, "5", false)).toBe(true);
    expect(canChange(office, "5", false)).toBe(false);
    expect(canChange(project, "5", false)).toBe(false);
  });
  it("lets a project manager change any tag", () => {
    expect(canChange(office, "2", true)).toBe(true);
    expect(canChange(project, "2", true)).toBe(true);
  });
  it("says why a tag is locked", () => {
    expect(lockReason(office, "5", false)).toBe("Created by OdooBot; only they or a project manager can change its colour");
    expect(lockReason(project, "5", false)).toMatch(/^Used by a project/);
    expect(lockReason(marcs, "5", false)).toBeUndefined();
  });
  it("blocks deleting a tag project tasks use", () => {
    expect(deleteBlock(tag("1", "Bug", { projectTaskCount: 1 }))).toBe("Used by 1 project task, so it can't be deleted here yet.");
    expect(deleteBlock(tag("2", "New Feature", { projectTaskCount: 4 }))).toMatch(/^Used by 4 project tasks/);
    expect(deleteBlock(marcs)).toBeUndefined();
  });
  it("counts the to-dos in the delete confirmation", () => {
    expect(deleteBody(tag("44", "Errands", { todoCount: 4, myTodoCount: 2 }))).toBe(
      "It is on 4 to-dos, 2 of them other people's. They keep everything else; only the tag goes. This can't be undone.",
    );
    expect(deleteBody(tag("42", "Hidden", { todoCount: 0 }))).toBe("No to-do uses it. This can't be undone.");
  });
});

describe("the picker's order", () => {
  const tags = [
    tag("19", "Analyst2Tag"),
    tag("23", "Analyst6Tag", { onMyTodos: true }),
    tag("18", "AnalystNewTag", { onMyTodos: true }),
    tag("8", "Architecture"),
    tag("11", "Office", { onMyTodos: true }),
  ];
  it("puts the tags on my to-dos first, then the others, with the divider between", () => {
    const r = pickerOrder(tags, "ana", []);
    expect(r.list.map((t) => t.label)).toEqual(["Analyst6Tag", "AnalystNewTag", "Analyst2Tag"]);
    expect(r.firstOther).toBe(2);
  });
  it("hides chosen tags and has no divider with one group", () => {
    const r = pickerOrder(tags, "office", ["18"]);
    expect(r.list.map((t) => t.id)).toEqual(["11"]);
    expect(r.firstOther).toBe(-1);
  });
  it("lists every match, not just 8", () => {
    const many = Array.from({ length: 30 }, (_, i) => tag(String(i), `T${i}`));
    expect(pickerOrder(many, "", []).list).toHaveLength(30);
  });
});

describe("a card's chips", () => {
  const n = (k: number, hidden = 0) => [...Array.from({ length: k }, (_, i) => tag(String(i), `T${i}`)), ...Array.from({ length: hidden }, (_, i) => tag(`h${i}`, `H${i}`, { color: 0 }))];
  it("leaves hidden (colour 0) tags off", () => {
    expect(cardTags(n(0, 1))).toEqual({ shown: [], more: 0 });
  });
  it("shows 8 when there are 8, and 7 + '+2' for 9", () => {
    expect(cardTags(n(8)).shown).toHaveLength(8);
    expect(cardTags(n(9))).toMatchObject({ more: 2 });
    expect(cardTags(n(9)).shown).toHaveLength(7);
  });
  it("counts only the visible ones, and shows all once expanded", () => {
    expect(cardTags(n(8, 2)).more).toBe(0);
    expect(cardTags(n(12), true).shown).toHaveLength(12);
  });
});

describe("unhiding", () => {
  it("restores the remembered colour, else Red", () => {
    expect(restoreColor("77")).toBe(1);
    rememberColor("77", 7);
    rememberColor("77", 0);
    expect(restoreColor("77")).toBe(7);
  });
});
