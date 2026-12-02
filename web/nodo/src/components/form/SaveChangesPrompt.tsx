import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

// Leaving a to-do with unsaved changes (Esc, ×, the board, paging, New, Duplicate, the
// browser's Back): the form never saves by itself (Q-F1, changed by the user 2026-11-28).
// An unsent message in the chatter's composer counts too (chunk 03): alone it asks
// "Discard your unsent message?"; with form changes the prompt says it will be discarded.
export function SaveChangesPrompt({
  open,
  saving,
  onSave,
  onDiscard,
  onKeepEditing,
  form = true,
  draft = false,
}: {
  open: boolean;
  saving?: boolean;
  onSave: () => void;
  onDiscard: () => void;
  onKeepEditing: () => void;
  form?: boolean; // the form has changes Save would send
  draft?: boolean; // the composer holds an unsent message
}) {
  if (!form && draft) {
    return (
      <Dialog open={open} onOpenChange={(o) => !o && onKeepEditing()}>
        <DialogContent>
          <DialogTitle className="text-lg font-semibold">Discard your unsent message?</DialogTitle>
          <DialogDescription className="mt-2 text-sm text-muted-foreground">The message you were writing hasn't been sent.</DialogDescription>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <Button variant="ghost" autoFocus onClick={onKeepEditing}>
              Keep editing
            </Button>
            <Button variant="outline" onClick={onDiscard}>
              Discard
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onKeepEditing()}>
      <DialogContent>
        <DialogTitle className="text-lg font-semibold">Save changes?</DialogTitle>
        <DialogDescription className="mt-2 text-sm text-muted-foreground">This to-do has changes that aren't saved yet.</DialogDescription>
        {draft && <p className="mt-2 text-sm">Discard your unsent message? It is discarded whichever you choose; Keep editing to send it first.</p>}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={onKeepEditing}>
            Keep editing
          </Button>
          <Button variant="outline" onClick={onDiscard}>
            Discard
          </Button>
          <Button autoFocus disabled={saving} onClick={onSave}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
