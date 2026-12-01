// A to-do's card colour: Odoo's `project_task.color`, 0-11, NULL on a new to-do. The names and
// swatches are Odoo's (its colour list), so a colour picked in one app is the same in the other.
// Spec: agents/chunks/10-colour/notes/colour-picker.md.

export type CardColor = { value: number; name: string; hex: string | null };

export const CARD_COLORS: readonly CardColor[] = [
  { value: 0, name: "No color", hex: null },
  { value: 1, name: "Red", hex: "#ee2d2d" },
  { value: 2, name: "Orange", hex: "#dc8534" },
  { value: 3, name: "Yellow", hex: "#e8bb1d" },
  { value: 4, name: "Cyan", hex: "#5794dd" },
  { value: 5, name: "Purple", hex: "#9f628f" },
  { value: 6, name: "Almond", hex: "#db8865" },
  { value: 7, name: "Teal", hex: "#41a9a2" },
  { value: 8, name: "Blue", hex: "#304be0" },
  { value: 9, name: "Raspberry", hex: "#ee2f8a" },
  { value: 10, name: "Green", hex: "#61c36e" },
  { value: 11, name: "Violet", hex: "#9872e6" },
];

// The value the grid ticks: NULL (a new to-do) and anything outside 0-11 tick "No color".
export function colorValue(color: number | null | undefined): number {
  return color != null && Number.isInteger(color) && color >= 0 && color <= 11 ? color : 0;
}

// The line's colour on a card, a list row or a calendar dot; undefined for "No color".
export function cardColorHex(color: number | null | undefined): string | undefined {
  return CARD_COLORS[colorValue(color)]!.hex ?? undefined;
}

export function cardColorName(color: number | null | undefined): string {
  return CARD_COLORS[colorValue(color)]!.name;
}

// Arrow keys over the grid (`cols` per row, 12 swatches): the index focus moves to.
export function gridMove(index: number, key: string, cols: number): number {
  const n = CARD_COLORS.length;
  switch (key) {
    case "ArrowRight":
      return (index + 1) % n;
    case "ArrowLeft":
      return (index + n - 1) % n;
    case "ArrowDown":
      return index + cols < n ? index + cols : index % cols;
    case "ArrowUp":
      return index - cols >= 0 ? index - cols : index % cols + Math.floor((n - 1 - (index % cols)) / cols) * cols;
    case "Home":
      return 0;
    case "End":
      return n - 1;
    default:
      return index;
  }
}
