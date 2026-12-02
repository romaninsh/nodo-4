// A refusal as the person reads it. An action's `fail("…")` or a hook's `throw` arrives with
// its own words; anything else (a database error, a script that broke) reaches the client as
// "the action failed (error <id>)", which means nothing to a person: never show that code.
const RAW = /\(error [0-9a-f-]+\)|^the (action|write)\b.*\bfailed\b/i;

export const SOMETHING_WRONG = "That didn't work. Check what you entered and try again.";

export function plainError(message: string | null | undefined, fallback = SOMETHING_WRONG): string {
  const m = (message ?? "").trim();
  if (!m || RAW.test(m)) return fallback === "That didn't work" ? SOMETHING_WRONG : fallback;
  return m;
}
