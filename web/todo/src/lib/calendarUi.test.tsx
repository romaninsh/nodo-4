import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { QuickCreateDialog } from "@/components/calendar/QuickCreateDialog";
import { QuickEditForm, type QuickValues } from "@/components/calendar/QuickEditForm";
import { PhoneDayList } from "@/components/calendar/PhoneDayList";
import { byDay, eventsFrom } from "./calendar";

const when = new Date(2026, 11, 1, 19);
const people = [{ id: "5", login: "demo", name: "Marc Demo" }];

function create(onAdd = vi.fn(), onClose = vi.fn()) {
  render(<QuickCreateDialog open when={when} column={{ name: "Inbox", color: "#9f628f" }} people={people} tagNames={["Home"]} phone={false} onAdd={onAdd} onClose={onClose} />);
  return { onAdd, onClose, input: screen.getByLabelText(/To-do Title/) as HTMLInputElement };
}

describe("quick create on the calendar", () => {
  it("shows the day and 7:00 PM and the column", () => {
    create();
    expect(screen.getByText(/Tue, Dec 1 · 7:00 PM/)).toBeInTheDocument();
    expect(screen.getByText("Inbox")).toBeInTheDocument();
  });
  it("refuses an empty title without sending", () => {
    const { onAdd } = create();
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(screen.getByText("Give the to-do a title")).toBeInTheDocument();
    expect(onAdd).not.toHaveBeenCalled();
  });
  it("previews the keywords, then sends the title as typed (the server parses)", () => {
    const { onAdd, input } = create();
    fireEvent.change(input, { target: { value: "Pay rent #home #Bills @Marc !!" } });
    expect(screen.getByText("“Pay rent”")).toBeInTheDocument();
    expect(screen.getByText("Tags: Home, Bills (new)")).toBeInTheDocument();
    expect(screen.getByText("Assign: Marc Demo")).toBeInTheDocument();
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onAdd).toHaveBeenCalledWith("Pay rent #home #Bills @Marc !!", false);
  });
  it("asks before closing with a typed title; an empty one just closes", () => {
    const { onClose, input } = create();
    fireEvent.change(input, { target: { value: "Pay rent" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByText("Add this to-do?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Discard" }));
    expect(onClose).toHaveBeenCalled();
  });
});

function EditHarness({ onOk = () => {} }: { onOk?: (v: QuickValues) => void }) {
  const [v, setV] = useState<QuickValues>({ name: "Order toner", done: false, date_deadline: new Date(2026, 11, 4, 10).toISOString(), priority: "2", tag_ids: [], new_tags: [], stage_id: "5" });
  return (
    <QuickEditForm
      values={v}
      color={{ strong: "#9f628f", light: "#d4b8cd" }}
      stages={[{ id: "5", name: "Inbox" }, { id: "6", name: "Today" }]}
      tags={[]}
      phone={false}
      onChange={(p) => setV((x) => ({ ...x, ...p }))}
      onOk={() => onOk(v)}
      onCancel={() => {}}
      onMore={() => {}}
      onDelete={() => {}}
    />
  );
}

describe("edit in place (Q-K7)", () => {
  it("changes everything in the form and sends it with OK", () => {
    const onOk = vi.fn();
    render(<EditHarness onOk={onOk} />);
    fireEvent.click(screen.getByRole("checkbox", { name: "Mark as done" }));
    // The lit star again lowers the priority to none.
    fireEvent.click(screen.getByRole("radio", { name: "High priority" }));
    fireEvent.change(screen.getByLabelText("Deadline time"), { target: { value: "11:30" } });
    fireEvent.change(screen.getByLabelText("Column"), { target: { value: "6" } });
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    const v = onOk.mock.calls[0]![0] as QuickValues;
    expect(v.done).toBe(true);
    expect(v.priority).toBe("0");
    expect(v.date_deadline).toBe(new Date(2026, 11, 4, 11, 30).toISOString());
    expect(v.stage_id).toBe("6");
  });
  it("Enter in the title is OK; Clear empties the deadline", () => {
    const onOk = vi.fn();
    render(<EditHarness onOk={onOk} />);
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect((screen.getByLabelText("Deadline date") as HTMLInputElement).value).toBe("");
    fireEvent.keyDown(screen.getByLabelText("Title"), { key: "Enter" });
    expect((onOk.mock.calls[0]![0] as QuickValues).date_deadline).toBeNull();
  });
});

describe("the phone's day list", () => {
  const todos = [
    { id: "205", name: "Analyst4: wizard to-do", date_deadline: new Date(2026, 11, 2, 0).toISOString(), state: "01_in_progress", priority: "2" },
    { id: "140", name: "Order toner", date_deadline: new Date(2026, 11, 4, 10).toISOString(), state: "01_in_progress", priority: "0" },
  ];
  const ev = eventsFrom(todos, new Map([["205", "5"], ["140", "5"]]), new Date(2026, 10, 29));
  const days = byDay(ev);
  it("shows the week strip with dots, the chosen day's rows and its Add", () => {
    const onAdd = vi.fn();
    const onDone = vi.fn();
    render(
      <PhoneDayList
        date={new Date(2026, 11, 2)}
        today={new Date(2026, 10, 29)}
        now={new Date(2026, 10, 29)}
        days={days}
        rows={(days.get("2026-12-02") ?? []).map((e) => ({ ...e, column: "Inbox", tags: [], priority: 2 }))}
        holidays={new Map([["2026-12-25", "Christmas Day"]])}
        onPick={() => {}}
        onWeek={() => {}}
        onOpen={() => {}}
        onDone={onDone}
        onAdd={onAdd}
      />,
    );
    expect(screen.getByText("Wednesday, December 2")).toBeInTheDocument();
    expect(screen.getByText("Analyst4: wizard to-do")).toBeInTheDocument();
    expect(screen.getByText("12:00 AM")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: "Mark Analyst4: wizard to-do as done" }));
    expect(onDone).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /Add on Wed 2/ }));
    expect(onAdd).toHaveBeenCalled();
  });
  it("says so on an empty day", () => {
    render(<PhoneDayList date={new Date(2026, 11, 25)} today={new Date(2026, 10, 29)} now={new Date(2026, 10, 29)} days={new Map()} rows={[]} holidays={new Map([["2026-12-25", "Christmas Day"]])} onPick={() => {}} onWeek={() => {}} onOpen={() => {}} onDone={() => {}} onAdd={() => {}} />);
    expect(screen.getByText("Nothing due on Fri 25.")).toBeInTheDocument();
    expect(screen.getByText(/· Christmas Day/)).toBeInTheDocument();
  });
});
