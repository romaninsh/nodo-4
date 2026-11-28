import { beforeAll, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { AssigneeCell } from "@/components/AssigneeCell";

// Sharing UX review fix: the list's Assignees popover opens in the Add box, Enter there never
// removes anyone, a chip's Remove acts only on click (or Space), and a name that matches no
// colleague says so.
beforeAll(() => {
  // Radix's popper measures with ResizeObserver, which jsdom lacks.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

const PEOPLE = [
  { id: "2", name: "Mitchell Admin", login: "admin" },
  { id: "5", name: "Marc Demo", login: "demo" },
];
const NAMES = new Map(PEOPLE.map((p) => [p.id, p.name] as const));

async function open(onSave = vi.fn(async () => undefined)) {
  render(<AssigneeCell ids={["2", "5"]} names={NAMES} people={PEOPLE} meId="2" onSave={onSave} />);
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /^Assignees:/ }));
  });
  return onSave;
}

describe("the list's Assignees cell", () => {
  it("opens with the focus in the Add box, not on a Remove button", async () => {
    await open();
    expect(document.activeElement).toBe(screen.getByRole("combobox"));
  });

  it("Enter in the empty Add box removes nobody", async () => {
    const onSave = await open();
    await act(async () => {
      fireEvent.keyDown(screen.getByRole("combobox"), { key: "Enter" });
    });
    // Nothing changed, so nothing is sent; reopened, both are still there.
    expect(onSave).not.toHaveBeenCalled();
    if (!screen.queryByRole("button", { name: "Remove Marc Demo" })) {
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: /^Assignees:/ }));
      });
    }
    expect(screen.getByRole("button", { name: "Remove Marc Demo" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove Mitchell Admin" })).toBeInTheDocument();
  });

  it("Enter on a focused Remove button doesn't remove", async () => {
    await open();
    const remove = screen.getByRole("button", { name: "Remove Marc Demo" });
    remove.focus();
    const ev = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
    remove.dispatchEvent(ev);
    // Default prevented: the browser won't turn this Enter into a click.
    expect(ev.defaultPrevented).toBe(true);
    expect(screen.getByRole("button", { name: "Remove Marc Demo" })).toBeInTheDocument();
  });

  it("a click on Remove removes, and Save sends the rest", async () => {
    const onSave = await open();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Remove Marc Demo" }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Save/ }));
    });
    expect(onSave).toHaveBeenCalledWith(["2"]);
  });

  it("says when no colleague matches", async () => {
    await open();
    await act(async () => {
      fireEvent.change(screen.getByRole("combobox"), { target: { value: "Monica" } });
    });
    expect(screen.getByText('No colleague named "Monica"')).toBeInTheDocument();
  });
});
