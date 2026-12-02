import { beforeAll, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { TagField } from "@/components/form/ChipFields";
import { TagCell } from "@/components/TagCell";
import { MyTagsView } from "@/components/tags/MyTagsView";
import { TagsContext, type TagsApi } from "@/components/tags/TagsContext";
import type { TagOption } from "./tags";

// Chunk 06: the Tags field's order and entries, who gets the colour popover, the list's
// Tags cell, and My tags' locked rows.
beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

const TAGS: TagOption[] = [
  { id: "19", label: "Analyst2Tag", color: 7, createUid: 2 },
  { id: "18", label: "AnalystNewTag", color: 8, createUid: 2, onMyTodos: true },
  { id: "11", label: "Office", color: 4, createUid: 1, creatorName: "OdooBot", onMyTodos: true },
  { id: "40", label: "Marc's list", color: 3, createUid: 5, todoCount: 1 },
  { id: "41", label: "Marc's project tag", color: 6, createUid: 5, onProject: true },
];

const api = (me: string, isManager: boolean, more: Partial<TagsApi> = {}): TagsApi => ({
  me,
  isManager,
  recolour: vi.fn(async () => undefined),
  rename: vi.fn(async () => undefined),
  remove: vi.fn(async () => undefined),
  openMyTags: vi.fn(),
  ...more,
});

describe("the Tags field", () => {
  it("lists my to-dos' tags first, 'Other tags', Create, then Manage my tags", async () => {
    const a = api("2", true);
    render(
      <TagsContext.Provider value={a}>
        <TagField ids={[]} newTags={[]} tags={TAGS} onChange={() => {}} phone={false} defaultText="ana" />
      </TagsContext.Provider>,
    );
    const list = screen.getByRole("listbox");
    const options = within(list).getAllByRole("option").map((o) => o.textContent?.trim());
    expect(options).toEqual(["AnalystNewTag", "Analyst2Tag", 'Create "ana"', "Manage my tags…"]);
    expect(within(list).getByText("Other tags")).toBeTruthy();
    await act(async () => {
      fireEvent.mouseDown(within(list).getByText("Manage my tags…"));
    });
    expect(a.openMyTags).toHaveBeenCalled();
  });

  it("offers the colour popover only on tags I may change", () => {
    render(
      <TagsContext.Provider value={api("5", false)}>
        <TagField ids={["11", "40"]} newTags={[]} tags={TAGS} onChange={() => {}} phone={false} />
      </TagsContext.Provider>,
    );
    expect(screen.getByRole("button", { name: "Marc's list: change the colour" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Office: change the colour" })).toBeNull();
    expect(screen.getByText("Office").getAttribute("title")).toBe("Created by OdooBot; only they or a project manager can change its colour");
  });

  it("recolours at once from the popover", async () => {
    const a = api("5", false);
    render(
      <TagsContext.Provider value={a}>
        <TagField ids={["40"]} newTags={[]} tags={TAGS} onChange={() => {}} phone={false} />
      </TagsContext.Provider>,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Marc's list: change the colour" }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("radio", { name: "Teal" }));
    });
    expect(a.recolour).toHaveBeenCalledWith(expect.objectContaining({ id: "40" }), 7);
  });
});

describe("the list's Tags cell", () => {
  it("saves only on Save, with the new set", async () => {
    const onSave = vi.fn(async () => undefined);
    render(
      <TagsContext.Provider value={api("2", true)}>
        <TagCell ids={["18", "11"]} tags={TAGS} onSave={onSave} />
      </TagsContext.Provider>,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /^Tags:/ }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Remove Office" }));
    });
    expect(onSave).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Save/ }));
    });
    expect(onSave).toHaveBeenCalledWith(["18"], []);
  });
});

describe("My tags", () => {
  it("locks the rows Marc may not change and renames in place", async () => {
    const a = api("5", false, { rename: vi.fn(async () => "A tag named office already exists") });
    render(
      <TagsContext.Provider value={a}>
        <MyTagsView rows={TAGS.filter((t) => t.createUid === 5 || t.id === "11")} mode="all" query="" onMode={() => {}} onQuery={() => {}} onClose={() => {}} phone={false} />
      </TagsContext.Provider>,
    );
    expect(screen.getByText(/Used by a project; only a project manager can change it/)).toBeTruthy();
    expect(screen.getByText(/Created by OdooBot/)).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Rename" })).toHaveLength(1);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Rename" }));
    });
    const box = screen.getByRole("textbox", { name: "New name for Marc's list" });
    fireEvent.change(box, { target: { value: "office" } });
    await act(async () => {
      fireEvent.keyDown(box, { key: "Enter" });
    });
    expect(screen.getByRole("alert").textContent).toBe("A tag named office already exists.");
  });

  it("says when there are no tags yet", () => {
    render(
      <TagsContext.Provider value={api("8", false)}>
        <MyTagsView rows={[]} mode="mine" query="" onMode={() => {}} onQuery={() => {}} onClose={() => {}} phone />
      </TagsContext.Provider>,
    );
    expect(screen.getByText("You haven't created any tags yet.")).toBeTruthy();
  });
});
