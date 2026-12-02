// Customer ratings, read-only (P03 ratings.md): the smiley Odoo shows for an average of answered
// ratings (rating_mixin: Happy from 3.66, Neutral from 2.33, else Unhappy) and the words for one
// rating row. Answering is the customer's (the Customer portal, later).
import { fromServer } from "./format";

export type RatingMood = "happy" | "neutral" | "unhappy";

export const MOOD_LABEL: Record<RatingMood, string> = { happy: "Happy", neutral: "Neutral", unhappy: "Unhappy" };

// The mood of an average (1-5), or null when there is nothing answered (0 / none).
export function ratingMood(avg: number | string | null | undefined): RatingMood | null {
  const v = Number(avg ?? 0);
  if (!Number.isFinite(v) || v < 1) return null;
  if (v >= 3.66) return "happy";
  if (v >= 2.33) return "neutral";
  return "unhappy";
}

// Should a card show its smiley? Odoo's card: the task's stage asks for ratings and the task has
// answered ratings.
export function showsCardSmiley(task: { rating_active?: boolean | null; rating_avg?: number | string | null }): boolean {
  return task.rating_active === true && ratingMood(task.rating_avg) !== null;
}

export type RatingRow = {
  id: string;
  partner_name?: string | null;
  rated_partner_name?: string | null;
  rating?: number | string | null;
  feedback?: string | null;
  consumed?: boolean | null;
  rated_on?: string | null;
  create_date?: string | null;
};

const day = (iso: string) => new Date(fromServer(iso)).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

// One line of the task's ratings list: who, the answer (or that it is still open), when.
export function ratingLine(r: RatingRow): { who: string; mood: RatingMood | null; text: string; when: string | null; comment: string | null } {
  const who = r.partner_name ?? "Customer";
  if (r.consumed !== true) {
    return { who, mood: null, text: "Not answered yet", when: r.create_date ? `Asked ${day(r.create_date)}` : null, comment: null };
  }
  const mood = ratingMood(r.rating);
  return {
    who,
    mood,
    text: mood ? MOOD_LABEL[mood] : "No rating",
    when: r.rated_on ? day(r.rated_on) : null,
    comment: r.feedback ? String(r.feedback) : null,
  };
}
