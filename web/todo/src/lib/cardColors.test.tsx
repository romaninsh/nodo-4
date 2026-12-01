import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { CardColorDot, ColorGrid } from "@/components/ColorGrid";
import { ColorLine } from "@/components/TodoCard";
import { eventsFrom } from "./calendar";
import { CARD_COLORS, cardColorHex, cardColorName, colorValue, gridMove } from "./cardColors";

describe("the 12 card colours (Odoo's names and swatches)", () => {
  it("are Odoo's, in Odoo's order, value = index", () => {
    expect(CARD_COLORS.map((c) => c.name)).toEqual([
      "No color", "Red", "Orange", "Yellow", "Cyan", "Purple", "Almond", "Teal", "Blue", "Raspberry", "Green", "Violet",
    ]);
    CARD_COLORS.forEach((c, i) => expect(c.value).toBe(i));
    expect(cardColorHex(7)).toBe("#41a9a2");
    expect(cardColorHex(9)).toBe("#ee2f8a");
  });
  it("NULL, 0 and anything outside 0-11 mean No color (no line, no dot)", () => {
    expect(colorValue(null)).toBe(0);
    expect(colorValue(undefined)).toBe(0);
    expect(colorValue(12)).toBe(0);
    expect(colorValue(-1)).toBe(0);
    expect(cardColorHex(0)).toBeUndefined();
    expect(cardColorHex(null)).toBeUndefined();
    expect(cardColorName(null)).toBe("No color");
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
  it("ticks No color on a new to-do (NULL)", () => {
    render(<ColorGrid value={null} onPick={() => {}} />);
    expect(screen.getByRole("menuitemradio", { name: "No color" })).toHaveAttribute("aria-checked", "true");
  });
  it("one click picks; Enter picks the focused swatch after arrows", () => {
    const onPick = vi.fn();
    render(<ColorGrid value={0} onPick={onPick} />);
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Teal" }));
    expect(onPick).toHaveBeenLastCalledWith(7);
    const none = screen.getByRole("menuitemradio", { name: "No color" });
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
});

describe("the line and the dot", () => {
  it("a card's line takes the swatch colour; No color draws none", () => {
    const { container, rerender } = render(<ColorLine color={7} />);
    expect(container.querySelector("[data-color-line]")).toHaveStyle({ backgroundColor: "#41a9a2" });
    rerender(<ColorLine color={0} />);
    expect(container.querySelector("[data-color-line]")).toBeNull();
    rerender(<ColorLine color={null} />);
    expect(container.querySelector("[data-color-line]")).toBeNull();
  });
  it("calendar events carry the card colour for the dot; none for No color", () => {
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
