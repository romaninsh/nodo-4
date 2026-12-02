import { useState } from "react";
import { cn } from "@/lib/utils";
import { tagClass } from "@/lib/palette";
import { cardTags } from "@/lib/tags";

// Parts every board card shares (to-do and project cards; P01 review #8).

// Key C on a focused card (the board) asks that card to open its colours.
export const COLOUR_EVENT = "nodo:card-colour";
export function openCardColours(id: string) {
  window.dispatchEvent(new CustomEvent(COLOUR_EVENT, { detail: id }));
}

// Key D on a to-do card or list row: the same as clicking its round done check (DoneCheck's
// label), so the card stays, dimmed, and D again undoes it.
export function clickDone(id: string) {
  document.querySelector<HTMLButtonElement>(`[data-card-id="${id}"] button[aria-label^="Mark as"], [data-row-id="${id}"] button[aria-label^="Mark as"]`)?.click();
}

// A card's tag chips (card-tags.md): colour-0 tags ("Hide on cards") left off; more than 8
// show 7 and "+N", which shows them all on this card (until the board reloads). A chip click
// opens the card, as the rest of the card; "+N" doesn't.
export function CardTagChips({ tags }: { tags: { id: string; label: string | null; color: number | null }[] }) {
  const [all, setAll] = useState(false);
  const { shown, more } = cardTags(tags, all);
  if (!shown.length) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1">
      {shown.map((t) => (
        <span key={t.id} className={cn("rounded-full px-2 py-0.5 text-xs", tagClass(t.color))}>
          {t.label}
        </span>
      ))}
      {more > 0 && (
        <button
          type="button"
          title="Click to show more"
          aria-label={`Show ${more} more tags`}
          className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground hover:bg-accent"
          onClick={(e) => {
            e.stopPropagation();
            setAll(true);
          }}
          onKeyDown={(e) => e.stopPropagation()}
        >
          +{more}
        </button>
      )}
    </div>
  );
}
