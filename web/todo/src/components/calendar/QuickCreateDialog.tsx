import { useState } from "react";
import { CircleHelp, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cleanName, parse, resolveUser, type Person } from "@/lib/keywords";
import { whenText } from "@/lib/calendar";
import { cn } from "@/lib/utils";

const HELP =
  '#tags: Add tags to categorize the to-do\n@user: Assign the to-do to a specific user\n!: Mark the to-do as medium priority\n!!: high priority\n!!!: urgent\nEnsure you follow the correct format and order. For example: "Send invitations #event @Mitchell !"';

// "New to-do" on a day or a slot (Q-K1: a whole day is 7:00 PM). The board's quick add, keywords
// and preview line included (Q-K5); the click chose the deadline. Closing with a typed title
// asks "Add this to-do?". Spec: agents/chunks/08-calendar/notes/quick-create.md;
// mockups/quick-create.html.
export function QuickCreateDialog({
  open,
  when,
  column,
  people,
  tagNames,
  phone,
  busy,
  error,
  demo,
  onAdd,
  onClose,
}: {
  open: boolean;
  when: Date;
  column: { name: string; color: string } | undefined;
  people: Person[];
  tagNames: string[];
  phone: boolean;
  busy?: boolean;
  error?: string; // the server's refusal
  demo?: { title?: string; invalid?: boolean; asking?: boolean }; // the gallery's states
  onAdd: (title: string, edit: boolean) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(demo?.title ?? "");
  const [invalid, setInvalid] = useState(!!demo?.invalid);
  const [asking, setAsking] = useState(!!demo?.asking);

  const p = parse(title);
  const users = p.userWords.map((w) => ({ w, u: resolveUser(w, people) })).filter((x) => x.u);
  const name = cleanName(p, users.map((x) => x.w));
  const tags = [...new Map(p.tagWords.map((w) => [w.toLowerCase(), tagNames.find((t) => t.toLowerCase() === w.toLowerCase()) ?? `${w} (new)`])).values()];

  const add = (edit: boolean) => {
    if (busy) return;
    if (!title.trim()) {
      setInvalid(true);
      return;
    }
    setAsking(false);
    onAdd(title, edit);
  };
  // Esc, ×, Cancel, a click outside: an empty title closes, a typed one asks first.
  const leave = () => {
    if (busy) return;
    if (title.trim()) setAsking(true);
    else onClose();
  };

  return (
    <>
      <Dialog open={open && !asking} onOpenChange={(o) => !o && leave()}>
        <DialogContent className={cn("p-0", phone && "top-auto bottom-0 left-0 w-full max-w-none translate-x-0 translate-y-0 rounded-b-none")}>
          <div className="border-b px-4 py-3">
            <DialogTitle className="font-semibold">New to-do</DialogTitle>
            <DialogDescription className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
              {whenText(when)}
              {column && (
                <>
                  <span aria-hidden>·</span>
                  <span className="inline-block size-2.5 rounded-sm" style={{ background: column.color }} aria-hidden />
                  <span>{column.name}</span>
                </>
              )}
            </DialogDescription>
          </div>
          <div className="px-4 py-3">
            <label className="flex items-center gap-1 text-xs font-medium text-muted-foreground" htmlFor="cal-quick-title">
              To-do Title
              <span title={HELP}>
                <CircleHelp className="size-3.5" />
              </span>
            </label>
            <Input
              id="cal-quick-title"
              autoFocus
              className={cn("mt-1 h-11", invalid && "border-2 border-destructive")}
              aria-invalid={invalid || undefined}
              placeholder="e.g. Send Invitations"
              value={title}
              disabled={busy}
              onChange={(e) => {
                setTitle(e.target.value);
                setInvalid(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  add(false);
                }
              }}
            />
            {invalid && <p className="mt-1 text-xs text-destructive">Give the to-do a title</p>}
            {!invalid && error && (
              <p role="alert" className="mt-1 text-xs text-destructive">
                {error}
              </p>
            )}
            {p.keywords && (
              <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground" aria-live="polite">
                <span>“{name}”</span>
                {tags.length > 0 && <span>Tags: {tags.join(", ")}</span>}
                {users.length > 0 && <span>Assign: {users.map((x) => x.u!.name).join(", ")}</span>}
                {p.priority > 0 && (
                  <span className="flex" aria-label={`${p.priority} stars`}>
                    {Array.from({ length: p.priority }, (_, i) => (
                      <Star key={i} className="size-3 fill-amber-400 text-amber-400" />
                    ))}
                  </span>
                )}
              </p>
            )}
          </div>
          <div className="flex gap-2 border-t px-4 py-3">
            <Button size={phone ? "lg" : "sm"} disabled={busy} onClick={() => add(false)}>
              {busy ? "Adding…" : "Add"}
            </Button>
            <Button size={phone ? "lg" : "sm"} variant="outline" disabled={busy} onClick={() => add(true)} title="Add it and open its form">
              Edit
            </Button>
            <Button size={phone ? "lg" : "sm"} variant="ghost" disabled={busy} onClick={leave}>
              Cancel
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={open && asking} onOpenChange={(o) => !o && setAsking(false)}>
        <DialogContent>
          <DialogTitle className="text-lg font-semibold">Add this to-do?</DialogTitle>
          <DialogDescription className="mt-2 text-sm text-muted-foreground">"{title.trim()}" isn't added yet.</DialogDescription>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setAsking(false)}>
              Keep editing
            </Button>
            <Button variant="outline" onClick={onClose}>
              Discard
            </Button>
            <Button autoFocus onClick={() => add(false)}>
              Add
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
