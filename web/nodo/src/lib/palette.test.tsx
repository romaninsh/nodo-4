import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { CardColorDot, ColorGrid } from "@/components/ColorGrid";
import { ColorLine } from "@/components/board/CardShell";
import { eventsFrom } from "./calendar";
import { ODOO_COLORS, colorHex, colorName, colorValue, gridMove, tagClass, tagDot } from "./palette";
import { stageColor } from "./calendar";
import { CLOSED_STATES, isClosed } from "./task";

describe("the palette: Odoo's 12 colours (names and swatches)", () => {
  it("are Odoo's, in Odoo's order, value = index", () => {
    expect(ODOO_COLORS.map((c) => c.name)).toEqual([
      "No colour", "Red", "Orange", "Yellow", "Cyan", "Purple", "Almond", "Teal", "Blue", "Raspberry", "Green", "Violet",
    ]);
    ODOO_COLORS.forEach((c, i) => expect(c.value).toBe(i));
    expect(colorHex(7)).toBe("#41a9a2");
    expect(colorHex(9)).toBe("#ee2f8a");
  });
  it("NULL, 0 and anything outside 0-11 mean No colour (no line, no dot)", () => {
    expect(colorValue(null)).toBe(0);
    expect(colorValue(undefined)).toBe(0);
    expect(colorValue(12)).toBe(0);
    expect(colorValue(-1)).toBe(0);
    expect(colorHex(0)).toBeUndefined();
    expect(colorHex(null)).toBeUndefined();
    expect(colorName(null)).toBe("No colour");
  });
  it("arrow keys move over 4 per row (menu) and 6 per row (sheet)", () => {
    expect(gridMove(0, "ArrowRight", 4)).toBe(1);
    expect(gridMove(0, "ArrowLeft", 4)).toBe(11);
    expect(gridMove(1, "ArrowDown", 4)).toBe(5);
    expect(gridMove(9, "ArrowDown", 4)).toBe(1);
    expect(gridMove(1, "ArrowUp", 4)).toBe(9);
    expect(gridMove(2, "ArrowDown", 6)).toBe(8);
    expect(gridMove(8, "ArrowDown", 6)).toBe(2);
    expect(gridMove(3, "Home", 4)).toBe(0);
    expect(gridMove(3, "End", 4)).toBe(11);
  });
  it("the popover's 11 swatches, 3 per row", () => {
    expect(gridMove(10, "ArrowRight", 3, 11)).toBe(0);
    expect(gridMove(9, "ArrowDown", 3, 11)).toBe(0);
    expect(gridMove(1, "ArrowUp", 3, 11)).toBe(10);
    expect(gridMove(3, "End", 3, 11)).toBe(10);
  });
  it("tag chips, tag dots and the calendar read the same colours", () => {
    expect(tagClass(7)).toBe("bg-teal-100 text-teal-800");
    expect(tagClass(null)).toBe("bg-muted text-muted-foreground");
    expect(tagClass(-1)).toBe("bg-muted text-muted-foreground"); // a tag not loaded yet
    for (const c of ODOO_COLORS.slice(1)) {
      expect(tagDot(c.value)).toBe(`bg-[${c.hex}]`);
      expect(stageColor(c.value)).toEqual({ strong: c.hex, light: c.light });
    }
    expect(tagDot(0)).toContain("border-dashed");
    expect(stageColor(null)).toEqual({ strong: "#a2a2a2", light: "#d5d5d5" });
    expect(stageColor(12)).toEqual({ strong: "#aa4b6b", light: "#d9aebc" });
  });
});

describe("closed states", () => {
  it("Done and Cancelled are closed", () => {
    expect(CLOSED_STATES).toEqual(["1_done", "1_canceled"]);
    expect(isClosed("1_canceled")).toBe(true);
    expect(isClosed("01_in_progress")).toBe(false);
    expect(isClosed(null)).toBe(false);
  });
});

describe("ColorGrid", () => {
  it("ticks the current colour and names every swatch", () => {
    render(<ColorGrid value={9} onPick={() => {}} />);
    const items = screen.getAllByRole("menuitemradio");
    expect(items).toHaveLength(12);
    expect(screen.getByRole("menuitemradio", { name: "Raspberry" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("menuitemradio", { name: "Teal" })).toHaveAttribute("aria-checked", "false");
    expect(screen.getByRole("menuitemradio", { name: "Raspberry" })).toHaveAttribute("title", "Raspberry");
  });
  it("ticks No colour on a new to-do (NULL)", () => {
    render(<ColorGrid value={null} onPick={() => {}} />);
    expect(screen.getByRole("menuitemradio", { name: "No colour" })).toHaveAttribute("aria-checked", "true");
  });
  it("one click picks; Enter picks the focused swatch after arrows", () => {
    const onPick = vi.fn();
    render(<ColorGrid value={0} onPick={onPick} />);
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Teal" }));
    expect(onPick).toHaveBeenLastCalledWith(7);
    const none = screen.getByRole("menuitemradio", { name: "No colour" });
    none.focus();
    fireEvent.keyDown(none, { key: "ArrowDown" });
    expect(document.activeElement).toBe(screen.getByRole("menuitemradio", { name: "Cyan" }));
    fireEvent.keyDown(document.activeElement!, { key: "Enter" });
    expect(onPick).toHaveBeenLastCalledWith(4);
  });
  it("the sheet shows the names under the circles", () => {
    render(<ColorGrid value={7} onPick={() => {}} variant="sheet" />);
    expect(screen.getByText("Almond")).toBeInTheDocument();
    expect(screen.getByRole("menuitemradio", { name: "Teal" })).toHaveAttribute("aria-checked", "true");
  });
  it("the tag popover's variant: 11 radios from Red, no No colour, arrows and Enter pick", () => {
    const onPick = vi.fn();
    render(<ColorGrid value={3} onPick={onPick} variant="popover" label="Colour of Office" />);
    expect(screen.getByRole("radiogroup", { name: "Colour of Office" })).toBeInTheDocument();
    expect(screen.getAllByRole("radio")).toHaveLength(11);
    expect(screen.queryByRole("radio", { name: "No colour" })).toBeNull();
    const yellow = screen.getByRole("radio", { name: "Yellow" });
    expect(yellow).toHaveAttribute("aria-checked", "true");
    expect(yellow).toHaveAttribute("tabindex", "0");
    yellow.focus();
    fireEvent.keyDown(yellow, { key: "ArrowDown" });
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: "Almond" }));
    fireEvent.keyDown(document.activeElement!, { key: "Enter" });
    expect(onPick).toHaveBeenLastCalledWith(6);
  });
  it("the popover variant ticks nothing for a hidden tag (0)", () => {
    render(<ColorGrid value={0} onPick={() => {}} variant="popover" />);
    expect(screen.getAllByRole("radio").filter((r) => r.getAttribute("aria-checked") === "true")).toHaveLength(0);
  });
});

describe("the line and the dot", () => {
  it("a card's line takes the swatch colour; No colour draws none", () => {
    const { container, rerender } = render(<ColorLine color={7} />);
    expect(container.querySelector("[data-color-line]")).toHaveStyle({ backgroundColor: "#41a9a2" });
    rerender(<ColorLine color={0} />);
    expect(container.querySelector("[data-color-line]")).toBeNull();
    rerender(<ColorLine color={null} />);
    expect(container.querySelector("[data-color-line]")).toBeNull();
  });
  it("calendar events carry the card colour for the dot; none for No colour", () => {
    const ev = eventsFrom(
      [
        { id: "1", name: "Pink", date_deadline: "2026-12-01T10:00:00Z", state: "01_in_progress", priority: "0", color: 9 },
        { id: "2", name: "Plain", date_deadline: "2026-12-01T11:00:00Z", state: "01_in_progress", priority: "0", color: 0 },
      ],
      new Map(),
    );
    expect(ev.find((e) => e.id === "1")!.cardColor).toBe("#ee2f8a");
    expect(ev.find((e) => e.id === "2")!.cardColor).toBeUndefined();
    const { container } = render(<CardColorDot hex={ev[0]!.cardColor} />);
    expect(screen.getByRole("img", { name: "Colour Raspberry" })).toBeInTheDocument();
    render(<CardColorDot hex={undefined} />);
    expect(container.querySelectorAll("[data-card-dot]")).toHaveLength(1);
  });
});
