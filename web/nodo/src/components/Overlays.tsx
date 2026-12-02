import { observer } from "@vantage-ui/client/react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { idList, PRIORITY_LABELS, relativeDeadline } from "@/lib/format";
import type { Lookups } from "./TodoCard";
import type { Todos } from "../vantage.gen";

const KEYS: [string, string][] = [
  ["N  or  Alt+C", "New to-do in the focused card's column"],
  ["/", "Search"],
  ["← → ↑ ↓", "Move between cards (↑ from the top card goes to search)"],
  ["Enter", "Open the focused card"],
  ["D", "Mark the focused card done / to-do"],
  ["0  1  2  3", "Set the focused card's priority"],
  ["C", "Colour the focused card (arrows, Enter, Esc)"],
  ["Shift+←  Shift+→", "Move the focused card to the previous / next column"],
  ["Space", "Select the focused row (list)"],
  ["Esc", "Close the quick add, a menu or a dialog"],
  ["?", "Show these keys"],
  ["Alt+S", "Form: save now"],
  ["Alt+J", "Form: discard the changes not yet saved"],
  ["Alt+N  Alt+P", "Form: next / previous to-do"],
  ["Esc", "Form: close it (saving first)"],
];

export function KeysHelp({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogTitle className="mb-3 text-lg font-semibold">Keyboard shortcuts</DialogTitle>
        <table className="w-full text-sm">
          <tbody>
            {KEYS.map(([k, what]) => (
              <tr key={k} className="border-t">
                <td className="py-1.5 pr-3 font-mono text-xs whitespace-nowrap">{k}</td>
                <td className="py-1.5">{what}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-xs text-muted-foreground">Single keys work when the cursor isn't in a text field.</p>
      </DialogContent>
    </Dialog>
  );
}

// Enter on a card: a read-only summary until the form (chunk 02) exists.
export const TodoDrawer = observer(({ todo, lookups, onClose }: { todo?: Todos; lookups: Lookups; onClose: () => void }) => {
  const deadline = todo?.date_deadline ? relativeDeadline(todo.date_deadline) : undefined;
  return (
    <Dialog open={!!todo} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-md:top-auto max-md:bottom-0 max-md:translate-y-0 max-md:rounded-b-none">
        <DialogTitle className="text-lg font-semibold">{todo?.name}</DialogTitle>
        {todo && (
          <dl className="mt-3 grid grid-cols-[7rem_1fr] gap-y-1.5 text-sm">
            <dt className="text-muted-foreground">Priority</dt>
            <dd>{PRIORITY_LABELS[Number(todo.priority ?? "0")]}</dd>
            <dt className="text-muted-foreground">Deadline</dt>
            <dd>{deadline ? `${deadline.text} (${deadline.full})` : "None"}</dd>
            <dt className="text-muted-foreground">Tags</dt>
            <dd>{idList(todo.tag_ids).map((id) => lookups.tagById.get(id)?.label).join(", ") || "None"}</dd>
            <dt className="text-muted-foreground">Assignees</dt>
            <dd>{idList(todo.assignee_ids).map((id) => lookups.nameById.get(id)).join(", ")}</dd>
            <dt className="text-muted-foreground">Status</dt>
            <dd>{todo.state === "1_done" ? "Done" : todo.state === "1_canceled" ? "Cancelled" : "In progress"}</dd>
          </dl>
        )}
        <p className="mt-4 text-xs text-muted-foreground">The full to-do form comes in a later round.</p>
      </DialogContent>
    </Dialog>
  );
});
