import { useState } from "react";
import { Card } from "@/components/ui/card";
import { CardColorDot, ColorGrid } from "@/components/ColorGrid";
import { ColorLine } from "@/components/TodoCard";
import { CARD_COLORS, cardColorHex, cardColorName } from "@/lib/cardColors";

// /gallery#colour (chunk 10): the colour grid in every state, the card's and the list row's
// line, the calendar's dot. Sample data only. Spec: agents/chunks/10-colour/mockups/colour.html.

const CARDS = [
  { name: "Analyst10: card colour", color: 9 },
  { name: "Order printer toner (2 boxes)", color: 7 },
  { name: "Analyst4: wizard to-do", color: null },
  { name: "Analyst: plain quick add (done)", color: 10, done: true },
  { name: "Picked No color (stored 0): no line", color: 0 },
];

export function ColourGallery() {
  const [picked, setPicked] = useState<number | null>(null);
  return (
    <section id="colour" className="mb-10">
      <h2 className="text-lg font-semibold">Card colour (chunk 10)</h2>
      <p className="mb-3 text-sm text-muted-foreground">
        Odoo's 12 colours, names on hover. ✓ on the current one (empty ticks No color). One click saves; arrows, Enter, Esc.
      </p>
      <div className="flex flex-wrap items-start gap-6">
        {([null, 0, 7, 9] as const).map((v) => (
          <div key={String(v)} className="rounded-md border bg-popover p-1 shadow-sm">
            <p className="px-2 py-1.5 text-xs font-medium text-muted-foreground">Current: {v === null ? "empty (new to-do)" : cardColorName(v)}</p>
            <ColorGrid value={v} onPick={() => {}} />
          </div>
        ))}
        <div className="rounded-md border bg-popover p-1 shadow-sm">
          <p className="px-2 py-1.5 text-xs font-medium text-muted-foreground">Try it: {picked === null ? "nothing picked" : cardColorName(picked)}</p>
          <ColorGrid value={picked} onPick={setPicked} />
        </div>
      </div>

      <h3 className="mt-6 mb-2 font-medium">Phone: the sheet's grid (6 per row, names)</h3>
      <div className="w-[375px] rounded-t-xl border bg-card shadow-sm">
        <p className="px-4 pt-3 text-xs font-medium text-muted-foreground">Colour</p>
        <ColorGrid value={9} onPick={() => {}} variant="sheet" />
      </div>

      <h3 className="mt-6 mb-2 font-medium">Cards: the 4 px line (none for No color); done cards fade with it</h3>
      <div className="flex w-[290px] flex-col gap-2">
        {CARDS.map((c) => (
          <Card key={c.name} className="relative overflow-hidden p-3">
            <ColorLine color={c.color} className={c.done ? "opacity-50" : undefined} />
            <p className={c.done ? "font-semibold opacity-50" : "font-semibold"}>{c.name}</p>
          </Card>
        ))}
      </div>

      <h3 className="mt-6 mb-2 font-medium">List rows: the line at the row's start</h3>
      <table className="w-[520px] border-collapse text-sm">
        <tbody>
          {CARDS.slice(0, 3).map((c) => (
            <tr key={c.name} className="border-b">
              <td className="relative w-9 px-2 py-1.5">
                <ColorLine color={c.color} />
                <input type="checkbox" className="size-4" aria-label={`Select ${c.name}`} />
              </td>
              <td className="px-2">{c.name}</td>
              <td className="px-2 text-right text-muted-foreground">⋮</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3 className="mt-6 mb-2 font-medium">Calendar: the dot before a title (column colour stays the fill)</h3>
      <div className="flex w-[260px] flex-col gap-1">
        {CARD_COLORS.map((c) => (
          <span key={c.value} className="flex items-center gap-1 rounded border-l-4 border-l-[#6aa84f] bg-[#d9ead3] px-1 text-xs">
            <CardColorDot hex={cardColorHex(c.value)} />
            <span className="truncate">{c.value === 0 ? "No color: no dot" : `${c.name} to-do`}</span>
          </span>
        ))}
      </div>
    </section>
  );
}
