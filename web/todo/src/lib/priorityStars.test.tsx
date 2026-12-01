import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { PriorityStars } from "@/components/PriorityStars";

describe("PriorityStars", () => {
  it("interactive: three named toggle buttons, lit up to the value", () => {
    render(<PriorityStars value="2" onChange={() => {}} />);
    expect(screen.getByRole("group", { name: "Priority" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Medium priority" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "High priority" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Urgent" })).toHaveAttribute("aria-pressed", "false");
  });
  it("a click gives the star; the lit top star gives 0 (clears)", () => {
    const onChange = vi.fn();
    render(<PriorityStars value={2} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Urgent" }));
    expect(onChange).toHaveBeenLastCalledWith(3, 3);
    fireEvent.click(screen.getByRole("button", { name: "High priority" }));
    expect(onChange).toHaveBeenLastCalledWith(0, 2);
  });
  it("hover lights the stars up to the pointer, and lets go on leave", () => {
    const { container } = render(<PriorityStars value={1} onChange={() => {}} hover />);
    const lit = () => container.querySelectorAll("svg.fill-amber-400").length;
    expect(lit()).toBe(1);
    fireEvent.mouseEnter(screen.getByRole("button", { name: "Urgent" }));
    expect(lit()).toBe(3);
    fireEvent.mouseLeave(screen.getByRole("group", { name: "Priority" }));
    expect(lit()).toBe(1);
  });
  it("radio: a radiogroup with the current one checked; disabled while saving", () => {
    render(<PriorityStars value={2} onChange={() => {}} radio disabled />);
    expect(screen.getByRole("radiogroup", { name: "Priority" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "High priority" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "Medium priority" })).toHaveAttribute("aria-checked", "false");
    expect(screen.getByRole("radio", { name: "Urgent" })).toBeDisabled();
  });
  it("read-only: only the lit stars, nothing for 0", () => {
    const { container, rerender } = render(<PriorityStars value={2} />);
    expect(screen.getByLabelText("2 stars").querySelectorAll("svg")).toHaveLength(2);
    expect(screen.queryByRole("button")).toBeNull();
    rerender(<PriorityStars value={0} />);
    expect(container).toBeEmptyDOMElement();
  });
});
