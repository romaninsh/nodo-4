import { Frown, Meh, Smile } from "lucide-react";
import { useCollection } from "@vantage-ui/client/react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { MOOD_LABEL, ratingLine, ratingMood, type RatingMood, type RatingRow } from "@/lib/rating";
import { useDb } from "../../db";

// Customer ratings, read-only (P03 ratings.md): the smiley of an average (task cards, the
// projects overview, chips) and the task's "Last rating" chip with its list of ratings. Shared by
// project, task and later helpdesk screens. Answering is the customer's.

const ICON: Record<RatingMood, typeof Smile> = { happy: Smile, neutral: Meh, unhappy: Frown };
const TONE: Record<RatingMood, string> = { happy: "text-green-600", neutral: "text-amber-600", unhappy: "text-red-600" };

export function RatingSmiley({ mood, className }: { mood: RatingMood; className?: string }) {
  const Icon = ICON[mood];
  return <Icon className={cn("size-3.5", TONE[mood], className)} aria-hidden />;
}

// The card's smiley: shown by TaskCard when showsCardSmiley() says so.
export function CardRating({ avg }: { avg: number | string | null | undefined }) {
  const mood = ratingMood(avg);
  if (!mood) return null;
  return (
    <span className="flex items-center" title={`Average rating: ${MOOD_LABEL[mood]}`} aria-label={`Average rating: ${MOOD_LABEL[mood]}`}>
      <RatingSmiley mood={mood} className="size-4" />
    </span>
  );
}

// The list itself, for the chip's popover and the gallery.
export function RatingList({ rows, loading }: { rows: RatingRow[]; loading?: boolean }) {
  if (loading && !rows.length) return <p className="px-3 py-2 text-sm text-muted-foreground">Loading…</p>;
  if (!rows.length) return <p className="px-3 py-2 text-sm text-muted-foreground">No ratings yet.</p>;
  return (
    <ul className="max-h-72 divide-y overflow-y-auto text-sm" aria-label="Ratings">
      {rows.map((r) => {
        const l = ratingLine(r);
        return (
          <li key={r.id} className="px-3 py-2">
            <div className="flex items-center gap-2">
              {l.mood ? <RatingSmiley mood={l.mood} className="size-4" /> : <span className="size-4 rounded-full border border-dashed" aria-hidden />}
              <span className="min-w-0 flex-1 truncate font-medium">{l.who}</span>
              {l.when && <span className="shrink-0 text-xs text-muted-foreground">{l.when}</span>}
            </div>
            <p className={cn("pl-6 text-xs", l.mood ? "text-foreground/80" : "text-muted-foreground")}>{l.text}</p>
            {l.comment && <p className="pl-6 text-xs italic text-foreground/80 break-words">“{l.comment}”</p>}
          </li>
        );
      })}
    </ul>
  );
}

// "Last rating" in the task's chip row (Odoo's smart button): the average's smiley and word, or
// "Rating asked" while only an open request exists. Clicking opens the task's ratings.
export function RatingChip({ taskId, avg, count, open }: { taskId: string | number; avg: number | string | null | undefined; count: number; open: number }) {
  if (count <= 0 && open <= 0) return null;
  const mood = ratingMood(avg);
  const label = mood && count > 0 ? `Last rating: ${MOOD_LABEL[mood]}` : "Rating asked";
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs text-foreground/80 hover:bg-accent" aria-label={`${label}, show ratings`}>
          {mood && count > 0 ? <RatingSmiley mood={mood} /> : <Smile className="size-3 text-muted-foreground" aria-hidden />}
          {label}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-0">
        <p className="border-b px-3 py-2 text-xs font-medium text-muted-foreground">Customer ratings</p>
        <TaskRatings taskId={taskId} />
      </PopoverContent>
    </Popover>
  );
}

function TaskRatings({ taskId }: { taskId: string | number }) {
  const db = useDb();
  const found = useCollection(db.ratings.where({ res_id: Number(taskId) } as never).sort("create_date", "desc"));
  return <RatingList rows={found.items as unknown as RatingRow[]} loading={found.loadState === "loading"} />;
}
