import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { ColumnTitle } from "@/components/columns/ColumnTitle";
import { AddColumn } from "@/components/columns/AddColumn";
import { DeleteColumnDialog, EditColumnDialog } from "@/components/columns/ColumnDialogs";
import { ColumnMenu } from "@/components/columns/ColumnMenu";
import { removeText } from "@/lib/columns";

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

// P07: a project board's columns (mockups/project-columns.html).
const EMAILS = [
  { id: 28, name: "Request acknowledgment" },
  { id: 29, name: "Task rating request" },
];
const STAGE = { mail_template_id: 0, rating_active: false, rating_template_id: 0, auto_validation_state: false };

describe("project column: Edit (P07 §2)", () => {
  it("shows the shared note and saves the email, fold and rating settings", async () => {
    const onSave = vi.fn(async () => undefined);
    render(
      <EditColumnDialog
        open
        name="Done"
        fold={false}
        stage={{ note: "Also used by Research & Development and 9 other projects. Changes here show on all of them.", emails: EMAILS, values: STAGE, showRating: true }}
        onSave={onSave}
        onClose={() => {}}
      />,
    );
    expect(screen.getByText(/Also used by Research & Development/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Email the customer when a task arrives"), { target: { value: "28" } });
    fireEvent.click(screen.getByRole("switch", { name: "Ask the customer for a rating when a task arrives" }));
    // a rating needs its email
    await act(async () => fireEvent.click(screen.getByText("Save")));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toBe("Pick the rating email");
    fireEvent.change(screen.getByLabelText("Rating email"), { target: { value: "29" } });
    fireEvent.click(screen.getByLabelText(/Set the task's state/));
    await act(async () => fireEvent.click(screen.getByText("Save")));
    expect(onSave).toHaveBeenCalledWith({ name: "Done", fold: false, mail_template_id: 28, rating_active: true, rating_template_id: 29, auto_validation_state: true });
  });
  it("hides Customer rating when no billable project uses the column", () => {
    render(<EditColumnDialog open name="AP7 Development" fold stage={{ emails: EMAILS, values: STAGE, showRating: false }} onSave={async () => undefined} onClose={() => {}} />);
    expect(screen.queryByText("Customer rating")).toBeNull();
    expect(screen.queryByText(/Also used by/)).toBeNull();
  });
});

describe("project column: menu and Delete… (P07 §1, §3)", () => {
  it("a project user's menu holds Fold only", async () => {
    render(<ColumnMenu name="In Progress" manage={false} defaultOpen canLeft canRight onFold={() => {}} onEdit={() => {}} onLeft={() => {}} onRight={() => {}} onDelete={() => {}} />);
    expect(screen.getByText("Fold")).toBeTruthy();
    expect(screen.queryByText("Edit…")).toBeNull();
    expect(screen.queryByText("Delete…")).toBeNull();
  });
  it("the archive dialog's button says what happens; Cancel has the focus", () => {
    const onDelete = vi.fn();
    render(<DeleteColumnDialog open name="Tests" count={2} project={removeText("archive", "Tests", 2, 0, "P", undefined)} onDelete={onDelete} onAddColumn={() => {}} onClose={() => {}} />);
    expect(screen.getByText('Archive column "Tests"?')).toBeTruthy();
    expect(document.activeElement?.textContent).toBe("Cancel");
    fireEvent.click(screen.getByText("Archive column and 2 tasks"));
    expect(onDelete).toHaveBeenCalled();
  });
});
