import { ArrowLeft, ChevronLeft, ChevronRight, MessagesSquare, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { SaveState } from "@/lib/todoForm";
import { TodoMenu, type MenuProps } from "./TodoMenu";

export type Pager = { index: number; total: number; onPrev: () => void; onNext: () => void };

// The panel's top bar: New, breadcrumb, ⋮, the save state ("Unsaved changes", "Saving…",
// "Saved", "Not saved: …"), Discard and Save, the pager and close. The form saves only with
// Save (Alt+S, Ctrl/Cmd+S): Q-F1, changed by the user 2026-11-28. On a phone: ←, title,
// state, Save, ⋮ (the pager sits at the bottom of the form).
export function PanelHeader({
  title,
  isNew,
  save,
  dirty,
  onSave,
  onDiscard,
  onClose,
  pager,
  menu,
  phone,
  onNew,
  chatter,
  readOnly,
}: {
  readOnly?: boolean; // a follower who isn't an assignee (chunk 05, Q-S1): no Save, no state
  chatter?: { open: boolean; onToggle: () => void }; // the chatter button (Alt+D), chunk 03
  onNew?: () => void; // "New" in the panel: an empty to-do, cursor in the title
  title: string;
  isNew: boolean;
  save: SaveState;
  dirty: boolean; // there are changes Save would send
  onSave: () => void;
  onDiscard: () => void;
  onClose: () => void;
  pager?: Pager;
  menu?: MenuProps;
  phone: boolean;
}) {
  const name = title.trim() ? title : isNew ? "New" : "(no title)";
  const saving = save.kind === "saving";
  const state = readOnly ? (
      <span role="status" className="text-sm text-muted-foreground">
        Read-only
      </span>
    ) : save.kind === "error" ? (
      <span role="status" className="min-w-0 text-sm font-medium text-destructive">
        Not saved: {save.message}
      </span>
    ) : saving ? (
      <span role="status" className="text-sm">
        Saving…
      </span>
    ) : dirty ? (
      <span role="status" className="text-sm font-medium text-amber-700">
        Unsaved changes
      </span>
    ) : isNew ? null : (
      <span role="status" className="text-sm text-muted-foreground">
        Saved
      </span>
    );
  const saveButton = !readOnly && (
    <Button
      size="sm"
      variant={dirty ? "default" : "outline"}
      disabled={!dirty || saving}
      className={cn(phone && "h-11")}
      onClick={onSave}
      title="Save (Alt+S or Ctrl+S)"
    >
      Save
    </Button>
  );
  const discardButton = dirty && (
    <Button variant="outline" size="sm" className={cn(phone && "h-11")} onClick={onDiscard} title="Discard the changes (Alt+J)">
      Discard
    </Button>
  );

  if (phone) {
    return (
      <div className="flex items-center gap-1 border-b px-1 py-1">
        <Button variant="ghost" size="icon" className="size-11" onClick={onClose} aria-label="Back to the board" title="Back to the board">
          <ArrowLeft className="size-5" />
        </Button>
        <h2 className={cn("min-w-0 flex-1 truncate font-semibold", !title.trim() && "text-muted-foreground")}>{isNew && !title.trim() ? "New to-do" : name}</h2>
        {save.kind !== "error" && !dirty && state}
        {discardButton}
        {saveButton}
        {onNew && !dirty && (
          <Button variant="ghost" size="icon" className="size-11" onClick={onNew} aria-label="New to-do" title="New to-do">
            <Plus className="size-5" />
          </Button>
        )}
        {menu && <TodoMenu {...menu} phone />}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 border-b px-3 py-2">
      {onNew && (
        <Button size="sm" variant="outline" onClick={onNew} title="New to-do (Alt+C)">
          <Plus className="size-4" /> New
        </Button>
      )}
      <nav aria-label="Breadcrumb" className="flex min-w-0 shrink items-center gap-1">
        {/* A refusal needs the room: the bar keeps the title, the message and its buttons. */}
        {save.kind !== "error" && (
          <>
            <button className="text-sm whitespace-nowrap text-muted-foreground hover:underline" onClick={onClose}>
              To-dos
            </button>
            <span className="text-muted-foreground">/</span>
          </>
        )}
        <h2 className={cn("truncate font-semibold", !title.trim() && "text-muted-foreground")} title={name}>
          {name}
        </h2>
      </nav>
      {menu && <TodoMenu {...menu} phone={false} />}
      <span className="flex-1" />
      {state}
      {discardButton}
      {saveButton}
      {chatter && (
        <Button
          variant={chatter.open ? "secondary" : "ghost"}
          size="icon"
          className="size-8"
          aria-pressed={chatter.open}
          aria-label={chatter.open ? "Hide the chatter" : "Show the chatter"}
          title={`${chatter.open ? "Hide" : "Show"} the chatter (Alt+D)`}
          onClick={chatter.onToggle}
        >
          <MessagesSquare className="size-4" />
        </Button>
      )}
      {pager && pager.total > 0 && save.kind !== "error" && (
        <span className="flex items-center text-sm whitespace-nowrap tabular-nums">
          <Button variant="ghost" size="icon" className="size-8" onClick={pager.onPrev} aria-label="Previous" title="Previous (Alt+P)">
            <ChevronLeft className="size-4" />
          </Button>
          {pager.index + 1} / {pager.total}
          <Button variant="ghost" size="icon" className="size-8" onClick={pager.onNext} aria-label="Next" title="Next (Alt+N)">
            <ChevronRight className="size-4" />
          </Button>
        </span>
      )}
      <Button variant="ghost" size="icon" className="size-8" onClick={onClose} aria-label="Close" title="Close (Esc)">
        <X className="size-4" />
      </Button>
    </div>
  );
}

// The phone's bottom bar: the pager.
export function PhonePager({ pager }: { pager?: Pager }) {
  if (!pager || pager.total === 0) return null;
  return (
    <div className="flex items-center justify-center gap-2 border-t py-1 text-sm tabular-nums text-muted-foreground">
      <Button variant="ghost" size="icon" className="size-11" onClick={pager.onPrev} aria-label="Previous">
        <ChevronLeft className="size-5" />
      </Button>
      {pager.index + 1} / {pager.total}
      <Button variant="ghost" size="icon" className="size-11" onClick={pager.onNext} aria-label="Next">
        <ChevronRight className="size-5" />
      </Button>
    </div>
  );
}
