// Odoo's 12-colour list (its ColorList), the one source for every colour by number: a to-do's
// card colour (`project_task.color`, chunk 10), a tag's colour (`project_tags.color`, chunk 06)
// and the first 12 calendar column colours. 0 is "No colour". The names and swatch hexes are
// Odoo's, so a colour picked in one app is the same in the other.
// Specs: agents/chunks/10-colour/notes/colour-picker.md, 06-tags/notes/recolour.md.

export type OdooColor = {
  value: number;
  name: string;
  hex: string | null; // the swatch, card line and calendar dot; none for "No colour"
  light: string; // the calendar's light tint of the colour (an event's background)
  chip: string; // a tag chip: Tailwind classes, a light background with dark text
  dot: string; // a solid tag dot (My tags, the colour popover): the swatch as a class
};

// Tailwind reads class names from the source, so `dot` spells out each hex.
export const ODOO_COLORS: readonly OdooColor[] = [
  { value: 0, name: "No colour", hex: null, light: "#d5d5d5", chip: "bg-muted text-muted-foreground", dot: "border border-dashed border-muted-foreground bg-transparent" },
  { value: 1, name: "Red", hex: "#ee2d2d", light: "#f7a1a1", chip: "bg-red-100 text-red-800", dot: "bg-[#ee2d2d]" },
  { value: 2, name: "Orange", hex: "#dc8534", light: "#efc8a4", chip: "bg-orange-100 text-orange-800", dot: "bg-[#dc8534]" },
  { value: 3, name: "Yellow", hex: "#e8bb1d", light: "#f5e099", chip: "bg-yellow-100 text-yellow-800", dot: "bg-[#e8bb1d]" },
  { value: 4, name: "Cyan", hex: "#5794dd", light: "#b3cff0", chip: "bg-sky-100 text-sky-800", dot: "bg-[#5794dd]" },
  { value: 5, name: "Purple", hex: "#9f628f", light: "#d4b8cd", chip: "bg-purple-100 text-purple-800", dot: "bg-[#9f628f]" },
  { value: 6, name: "Almond", hex: "#db8865", light: "#efc9ba", chip: "bg-amber-100 text-amber-900", dot: "bg-[#db8865]" },
  { value: 7, name: "Teal", hex: "#41a9a2", light: "#aad8d5", chip: "bg-teal-100 text-teal-800", dot: "bg-[#41a9a2]" },
  { value: 8, name: "Blue", hex: "#304be0", light: "#a2aef1", chip: "bg-blue-100 text-blue-800", dot: "bg-[#304be0]" },
  { value: 9, name: "Raspberry", hex: "#ee2f8a", light: "#f7a1ca", chip: "bg-pink-100 text-pink-800", dot: "bg-[#ee2f8a]" },
  { value: 10, name: "Green", hex: "#61c36e", light: "#b8e4be", chip: "bg-green-100 text-green-800", dot: "bg-[#61c36e]" },
  { value: 11, name: "Violet", hex: "#9872e6", light: "#d1c0f4", chip: "bg-violet-100 text-violet-800", dot: "bg-[#9872e6]" },
];

// The colour a value means: NULL (a new to-do or tag) and anything outside 0-11 are "No colour".
export function colorValue(color: number | null | undefined): number {
  return color != null && Number.isInteger(color) && color >= 0 && color < ODOO_COLORS.length ? color : 0;
}

const colorOf = (color: number | null | undefined) => ODOO_COLORS[colorValue(color)]!;

// The line's colour on a card, a list row or a calendar dot; undefined for "No colour".
export const colorHex = (color: number | null | undefined): string | undefined => colorOf(color).hex ?? undefined;
export const colorName = (color: number | null | undefined): string => colorOf(color).name;
// A tag chip's classes; "No colour" is a plain grey chip.
export const tagClass = (color: number | null | undefined): string => colorOf(color).chip;
// A tag's solid dot; "No colour" is an empty dashed circle.
export const tagDot = (color: number | null | undefined): string => colorOf(color).dot;

// Arrow keys over a grid of `n` swatches, `cols` per row: the index focus moves to.
export function gridMove(index: number, key: string, cols: number, n: number = ODOO_COLORS.length): number {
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
