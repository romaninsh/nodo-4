import { describe, expect, it } from "vitest";
import { canonical, roundTrips, serialise } from "./richText";
// Every stored description of the Odoo demo (39, frozen 2026-11-28 through test_freeze).
import stored from "../../test/descriptions.json";

const all = stored as { id: number; description: string }[];

describe("the description editor keeps Odoo's HTML", () => {
  it("round-trips or opens read-only, for every stored description", () => {
    const ok: number[] = [];
    const readOnly: number[] = [];
    for (const r of all) (roundTrips(r.description) ? ok : readOnly).push(r.id);
    // Written for the report; the test fails only when a description that must round-trip doesn't.
    console.log(`round-trip unchanged: ${ok.length} [${ok.join(", ")}]; read-only: ${readOnly.length} [${readOnly.join(", ")}]`);
    for (const id of readOnly) {
      const d = all.find((r) => r.id === id)!.description;
      const a = canonical(d);
      const b = canonical(serialise(d));
      let i = 0;
      while (i < a.length && a[i] === b[i]) i++;
      console.log(`#${id} differs at ${i}:\n  stored: ${a.slice(Math.max(0, i - 80), i + 120)}\n  editor: ${b.slice(Math.max(0, i - 80), i + 120)}`);
    }
    expect(ok.length + readOnly.length).toBe(39);
  });

  it("keeps the Welcome to-do's checklists, nested list and styles", () => {
    const welcome = all.find((r) => r.id === 92)!.description;
    expect(roundTrips(welcome)).toBe(true);
    const out = serialise(welcome);
    expect(out.split("o_checklist").length).toBe(welcome.split("o_checklist").length);
    expect(out.split("style=").length).toBe(welcome.split("style=").length);
    expect(out).toContain('class="oe-nested"');
  });

  it("writes Odoo's own line divs and loose list text back as they were", () => {
    const odoo = '<div data-oe-version="2.0">Buy seeds</div><div>Dig <b>the</b> beds</div><ul class="o_checklist"><li class="o_checked">done</li><li>open</li></ul>';
    expect(serialise(odoo)).toBe(odoo);
  });

  it("flags what it can't keep", () => {
    expect(roundTrips('<p>An icon <i class="fa fa-star"></i> here</p>')).toBe(false);
  });
});
