import { describe, expect, it } from "vitest";
import { ratingLine, ratingMood, showsCardSmiley } from "./rating";

describe("ratings (P03)", () => {
  it("reads an average as Odoo's smiley", () => {
    expect(ratingMood(5)).toBe("happy");
    expect(ratingMood(3.66)).toBe("happy");
    expect(ratingMood(3.65)).toBe("neutral");
    expect(ratingMood(2.33)).toBe("neutral");
    expect(ratingMood(1)).toBe("unhappy");
    expect(ratingMood(0)).toBeNull();
    expect(ratingMood(null)).toBeNull();
  });

  it("shows the card smiley only in a rating stage with answers", () => {
    expect(showsCardSmiley({ rating_active: true, rating_avg: 5 })).toBe(true);
    expect(showsCardSmiley({ rating_active: false, rating_avg: 5 })).toBe(false);
    expect(showsCardSmiley({ rating_active: true, rating_avg: null })).toBe(false);
  });

  it("says an open request isn't answered yet", () => {
    expect(ratingLine({ id: "9", partner_name: "Joel Willis", consumed: false, create_date: "2026-12-02T01:13:26" })).toEqual({
      who: "Joel Willis",
      mood: null,
      text: "Not answered yet",
      when: "Asked Dec 2, 2026",
      comment: null,
    });
    const answered = ratingLine({ id: "1", partner_name: "Joel Willis", consumed: true, rating: 5, feedback: "Good Job", rated_on: "2026-11-28T00:44:22Z" });
    expect(answered.text).toBe("Happy");
    expect(answered.comment).toBe("Good Job");
  });
});
