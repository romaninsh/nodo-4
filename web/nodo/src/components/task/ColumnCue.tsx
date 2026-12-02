import { Mail, Smile } from "lucide-react";

// The cue on a project column's title when moving a task there writes to the customer (the
// user's Q-B6): an envelope (the stage's email template) and a smiley (a rating request).
// Nothing is sent by the move itself: the admin's Send pending emails sends it (P03).
export function ColumnCue({ hasTemplate, rates, templateName }: { hasTemplate?: boolean | null; rates?: boolean | null; templateName?: string | null }) {
  if (!hasTemplate && !rates) return null;
  return (
    <span className="flex items-center gap-0.5 text-muted-foreground">
      {hasTemplate && (
        <span title={`Moving a task here emails the customer${templateName ? ` (${templateName.replace(/^Project: /, "")})` : ""}`} aria-label="Emails the customer">
          <Mail className="size-3.5" />
        </span>
      )}
      {rates && (
        <span title="Moving a task here asks the customer for a rating. It doesn't mark the task done: use the state button." aria-label="Asks the customer for a rating">
          <Smile className="size-3.5" />
        </span>
      )}
    </span>
  );
}
