import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { ColumnTitle } from "@/components/columns/ColumnTitle";
import { AddColumn } from "@/components/columns/AddColumn";
import { DeleteColumnDialog, EditColumnDialog } from "@/components/columns/ColumnDialogs";

// Chunk 07, my columns: the approved mockups (agents/chunks/07-columns/mockups/columns.html).

describe("rename in place (section 2)", () => {
  it("double-click opens the input; Enter saves the trimmed name", async () => {
    const onRename = vi.fn(async () => undefined);
    render(<ColumnTitle name="This Week" canRename onRename={onRename} />);
    fireEvent.doubleClick(screen.getByText("This Week"));
    const input = screen.getByLabelText("Rename column This Week");
    fireEvent.change(input, { target: { value: "  Next week " } });
    await act(async () => fireEvent.keyDown(input, { key: "Enter" }));
    expect(onRename).toHaveBeenCalledWith("Next week");
    expect(screen.queryByLabelText("Rename column This Week")).toBeNull();
  });
  it("Enter on the focused name opens it; Esc puts the old name back without saving", () => {
    const onRename = vi.fn(async () => undefined);
    render(<ColumnTitle name="Today" canRename onRename={onRename} />);
    fireEvent.keyDown(screen.getByText("Today"), { key: "Enter" });
    const input = screen.getByLabelText("Rename column Today");
    fireEvent.change(input, { target: { value: "Soon" } });
    fireEvent.keyDown(input, { key: "Escape" });
    expect(onRename).not.toHaveBeenCalled();
    expect(screen.getByText("Today")).toBeTruthy();
  });
  it("an empty name is refused and the input stays open", async () => {
    const onRename = vi.fn(async () => undefined);
    render(<ColumnTitle name="Today" canRename onRename={onRename} />);
    fireEvent.doubleClick(screen.getByText("Today"));
    const input = screen.getByLabelText("Rename column Today");
    fireEvent.change(input, { target: { value: "  " } });
    await act(async () => fireEvent.keyDown(input, { key: "Enter" }));
    expect(onRename).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toBe("Give the column a name");
    expect(screen.getByLabelText("Rename column Today")).toBeTruthy();
  });
  it("keys typed in the input don't reach the board's shortcuts", () => {
    const board = vi.fn();
    window.addEventListener("keydown", board);
    render(<ColumnTitle name="Today" canRename onRename={async () => undefined} />);
    fireEvent.doubleClick(screen.getByText("Today"));
    fireEvent.keyDown(screen.getByLabelText("Rename column Today"), { key: "n" });
    window.removeEventListener("keydown", board);
    expect(board).not.toHaveBeenCalled();
  });
});

describe("+ Add column (section 6)", () => {
  it("Enter adds and keeps the input open for another; spaces only are refused", async () => {
    const onAdd = vi.fn(async () => undefined);
    render(<AddColumn onAdd={onAdd} />);
    fireEvent.click(screen.getByText("Add column"));
    const input = screen.getByLabelText("New column name");
    fireEvent.change(input, { target: { value: " Waiting " } });
    await act(async () => fireEvent.keyDown(input, { key: "Enter" }));
    expect(onAdd).toHaveBeenCalledWith("Waiting");
    expect((screen.getByLabelText("New column name") as HTMLInputElement).value).toBe("");
    fireEvent.change(input, { target: { value: "   " } });
    await act(async () => fireEvent.keyDown(input, { key: "Enter" }));
    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("alert").textContent).toBe("Give the column a name");
    fireEvent.keyDown(input, { key: "Escape" });
    expect(screen.queryByLabelText("New column name")).toBeNull();
  });
});

describe("Edit column (section 3)", () => {
  it("saves the name and Fold by default", async () => {
    const onSave = vi.fn(async () => undefined);
    render(<EditColumnDialog open name="This Week" fold={false} onSave={onSave} onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Next week" } });
    fireEvent.click(screen.getByRole("switch", { name: "Fold by default" }));
    await act(async () => fireEvent.click(screen.getByText("Save")));
    expect(onSave).toHaveBeenCalledWith({ name: "Next week", fold: true });
  });
  it("closing with changes asks first; Keep editing keeps them", () => {
    const onClose = vi.fn();
    render(<EditColumnDialog open name="This Week" fold={false} onSave={async () => undefined} onClose={onClose} />);
    fireEvent.click(screen.getByRole("switch", { name: "Fold by default" }));
    fireEvent.click(screen.getByLabelText("Close"));
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText('Save your changes to "This Week"?')).toBeTruthy();
    fireEvent.click(screen.getByText("Keep editing"));
    expect(screen.getByRole("switch", { name: "Fold by default" }).getAttribute("aria-checked")).toBe("true");
  });
  it("closing without changes just closes; an empty name is refused under the field", async () => {
    const onClose = vi.fn();
    const onSave = vi.fn(async () => undefined);
    render(<EditColumnDialog open name="Today" fold={false} onSave={onSave} onClose={onClose} />);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "" } });
    await act(async () => fireEvent.keyDown(screen.getByLabelText("Name"), { key: "s", altKey: true }));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toBe("Give the column a name");
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Today" } });
    fireEvent.click(screen.getByLabelText("Close"));
    expect(onClose).toHaveBeenCalled();
  });
});

describe("Delete column (sections 4-5)", () => {
  it("says where the to-dos go; Cancel has the focus", () => {
    const onDelete = vi.fn();
    render(<DeleteColumnDialog open name="This Week" count={2} to={{ name: "Today", first: false }} onDelete={onDelete} onAddColumn={() => {}} onClose={() => {}} />);
    expect(screen.getByText('Delete column "This Week"?')).toBeTruthy();
    expect(screen.getByText('Its 2 to-dos move to "Today".')).toBeTruthy();
    expect(document.activeElement?.textContent).toBe("Cancel");
    fireEvent.click(screen.getByText("Delete"));
    expect(onDelete).toHaveBeenCalled();
  });
  it("refuses my only column and offers Add a column", () => {
    const onAddColumn = vi.fn();
    render(<DeleteColumnDialog open name="Inbox" count={1} onDelete={() => {}} onAddColumn={onAddColumn} onClose={() => {}} />);
    expect(screen.getByText("You can't delete your only column")).toBeTruthy();
    expect(screen.queryByText("Delete")).toBeNull();
    fireEvent.click(screen.getByText("Add a column"));
    expect(onAddColumn).toHaveBeenCalled();
  });
});
