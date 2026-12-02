import { useState, type ReactNode } from "react";
import { Bell, Pencil, UserRound, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { noColleague, type ChatterPerms, type Person } from "@/lib/chatter";
import { useToast } from "@/components/Toast";
import { Avatar, Sheet } from "./bits";
import type { Act, Follower, Subtype } from "./types";

type Props = {
  me: { partner_id: string; name: string };
  followers: Follower[];
  subtypes: Subtype[];
  colleagues: Person[];
  follow: () => Act;
  unfollow: () => Act;
  addFollowers: (userIds: string[], notify: boolean, message: string) => Act;
  removeFollower: (id: string) => Act;
  setSubtypes: (id: string, ids: number[]) => Act;
  phone: boolean;
  defaultOpen?: boolean; // gallery
  // What I may do here (lib/chatter.ts chatterPerms); everything when absent. A to-do's
  // follower: the list and Unfollow only (chunk 05, Q-S1); a project task's reader: Follow and
  // my own preferences, others only as a Project user (chunk 09).
  perms?: Pick<ChatterPerms, "follow" | "ownPrefs" | "manageFollowers">;
  noun?: string; // "to-do" (default), "task" or "project"
  // P05: a line under the preferences list (lib: ChatterData.subtypeHint).
  subtypeHint?: (f: Follower, mine: boolean) => ReactNode;
};

// The person icon with the follower count, and its menu: Follow / Unfollow (with my bell),
// Add Followers, then the others with ✎ and ×. Each dialog saves on its own button.
// Spec: agents/chunks/03-chatter/notes/followers.md.
export function FollowerMenu(p: Props) {
  const [open, setOpen] = useState(!!p.defaultOpen);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Follower | undefined>();
  const [error, setError] = useState<string | undefined>();
  const mine = p.followers.find((f) => f.partner_id === p.me.partner_id);
  const others = p.followers.filter((f) => f !== mine);
  const run = async (job: Act) => setError(await job);
  const canFollow = p.perms?.follow !== false;
  const ownPrefs = p.perms?.ownPrefs !== false;
  const manage = p.perms?.manageFollowers !== false;
  const noun = p.noun ?? "to-do";
  // Follow and Unfollow both close the menu (they behaved differently before).
  const toggleFollow = async (job: Act) => {
    const err = await job;
    setError(err);
    if (!err) setOpen(false);
  };

  const body = (
    <div className={cn("flex flex-col", p.phone ? "text-base" : "w-72 text-sm")}>
      <div className={cn("flex items-center justify-between border-b px-3", p.phone ? "min-h-12" : "py-2")}>
        {mine ? (
          <>
            <button type="button" className="font-semibold text-destructive" onClick={() => void toggleFollow(p.unfollow())}>
              Unfollow
            </button>
            {ownPrefs && (
              <Button variant="ghost" size="icon" className={p.phone ? "size-11" : "size-7"} aria-label="Edit Notification Preferences" title="Edit Notification Preferences" onClick={() => setEditing(mine)}>
                <Bell className="size-4" />
              </Button>
            )}
          </>
        ) : !canFollow ? (
          <span className="py-2 text-muted-foreground">You no longer follow this {noun}.</span>
        ) : (
          <button type="button" className="font-semibold text-green-700" onClick={() => void toggleFollow(p.follow())}>
            Follow
          </button>
        )}
      </div>
      {manage && (
        <button type="button" className={cn("border-b px-3 text-left", p.phone ? "min-h-12" : "py-2")} onClick={() => (setOpen(false), setAdding(true))}>
          Add Followers
        </button>
      )}
      {others.length === 0 && <p className="px-3 py-2 text-muted-foreground">{p.followers.length ? `No one else follows this ${noun}.` : `No one follows this ${noun}.`}</p>}
      {others.map((f) => (
        <div key={f.id} className={cn("flex items-center gap-2 border-b px-3", p.phone ? "min-h-12" : "py-1.5")}>
          <Avatar name={f.name} small />
          <span className="min-w-0 flex-1 truncate">{f.name}</span>
          {manage && (<>
          <Button variant="ghost" size="icon" className={p.phone ? "size-11" : "size-7"} aria-label={`Edit Notification Preferences of ${f.name}`} title="Edit Notification Preferences" onClick={() => setEditing(f)}>
            <Pencil className="size-3.5" />
          </Button>
          <Button variant="ghost" size="icon" className={p.phone ? "size-11" : "size-7"} aria-label={`Remove ${f.name}`} title="Remove this follower" onClick={() => void run(p.removeFollower(f.id))}>
            <X className="size-3.5" />
          </Button>
          </>)}
        </div>
      ))}
      {error && <p role="alert" className="px-3 py-2 text-destructive">{error}</p>}
    </div>
  );

  const trigger = (
    <Button
      variant="ghost"
      size="icon"
      className={cn("relative", p.phone ? "size-11" : "size-8")}
      aria-label={`Followers (${p.followers.length})`}
      title="Show Followers"
      onClick={p.phone ? () => setOpen(true) : undefined}
    >
      <UserRound className={cn("size-4", mine && "fill-current")} />
      <sup className="text-[10px]">{p.followers.length}</sup>
    </Button>
  );

  return (
    <>
      {p.phone ? (
        <>
          {trigger}
          <Sheet open={open} onClose={() => setOpen(false)} title="Followers" full>
            <div className="flex items-center justify-between border-b px-3 py-2">
              <b>Followers</b>
              <Button variant="ghost" size="icon" className="size-11" aria-label="Close" onClick={() => setOpen(false)}>
                <X className="size-5" />
              </Button>
            </div>
            {body}
          </Sheet>
        </>
      ) : (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>{trigger}</PopoverTrigger>
          <PopoverContent align="end" className="p-0">
            {body}
          </PopoverContent>
        </Popover>
      )}
      <AddFollowersDialog open={adding} onClose={() => setAdding(false)} colleagues={p.colleagues} followers={p.followers} onAdd={p.addFollowers} phone={p.phone} />
      <SubtypeDialog follower={editing} subtypes={p.subtypes} onClose={() => setEditing(undefined)} onSave={p.setSubtypes} hint={editing && p.subtypeHint ? p.subtypeHint(editing, editing.partner_id === p.me.partner_id) : undefined} />
    </>
  );
}

// "Add followers to this document": colleagues only (Q-C3), Notify Recipients with a text.
export function AddFollowersDialog({ open, onClose, colleagues, followers, onAdd, phone, defaults }: {
  open: boolean;
  onClose: () => void;
  colleagues: Person[];
  followers: Follower[];
  onAdd: (userIds: string[], notify: boolean, message: string) => Act;
  phone: boolean;
  defaults?: { picked?: string[]; notify?: boolean; message?: string; error?: string };
}) {
  const toast = useToast();
  const [picked, setPicked] = useState<string[]>(defaults?.picked ?? []);
  const [text, setText] = useState("");
  const [notify, setNotify] = useState(!!defaults?.notify);
  const [message, setMessage] = useState(defaults?.message ?? "");
  const [error, setError] = useState<string | undefined>(defaults?.error);
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState(0);
  const following = new Set(followers.map((f) => f.partner_id));
  const options = colleagues.filter((c) => !picked.includes(c.id) && !following.has(c.partner_id) && c.name.toLowerCase().includes(text.toLowerCase()));
  const pick = (c: Person) => (setPicked([...picked, c.id]), setText(""), setActive(0), setError(undefined));
  const reset = () => (setPicked([]), setText(""), setNotify(false), setMessage(""), setError(undefined));

  async function add() {
    if (!picked.length) return setError("Pick someone to add");
    setBusy(true);
    const err = await onAdd(picked, notify, message);
    setBusy(false);
    if (err) return setError(err);
    toast("Followers added");
    reset();
    onClose();
  }
  return (
    <Dialog open={open} onOpenChange={(o) => !o && (reset(), onClose())}>
      <DialogContent className={cn(phone && "max-w-none")}>
        <DialogTitle className="text-lg font-semibold">Add followers to this document</DialogTitle>
        <DialogDescription className="sr-only">Pick colleagues to follow it.</DialogDescription>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <b className="mr-2 text-sm">Followers</b>
          {picked.map((id) => {
            const c = colleagues.find((x) => x.id === id);
            return (
              <span key={id} className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-sm">
                {c?.name ?? id}
                <button type="button" aria-label={`Remove ${c?.name}`} onClick={() => setPicked(picked.filter((x) => x !== id))}>
                  <X className="size-3" />
                </button>
              </span>
            );
          })}
          <input
            aria-label="Add colleagues"
            placeholder="Add colleagues"
            className={cn("min-w-32 flex-1 rounded-md border px-2 text-sm", phone ? "h-11" : "h-8")}
            value={text}
            role="combobox"
            aria-expanded={!!text && options.length > 0}
            aria-controls="add-followers-options"
            onChange={(e) => (setText(e.target.value), setActive(0))}
            onKeyDown={(e) => {
              // ↓ ↑ move, Enter picks the highlighted colleague (as the @mention list does).
              if (!text || !options.length) {
                if (e.key === "Backspace" && !text && picked.length) setPicked(picked.slice(0, -1));
                return;
              }
              if (e.key === "ArrowDown") (e.preventDefault(), setActive((a) => (a + 1) % options.length));
              else if (e.key === "ArrowUp") (e.preventDefault(), setActive((a) => (a - 1 + options.length) % options.length));
              else if (e.key === "Enter") (e.preventDefault(), pick(options[Math.min(active, options.length - 1)]!));
            }}
          />
        </div>
        {text && (
          <ul id="add-followers-options" role="listbox" aria-label="Colleagues" className="mt-1 max-h-48 overflow-y-auto rounded-md border">
            {options.length === 0 && <li className="px-2 py-1.5 text-sm text-muted-foreground">{noColleague(text)}</li>}
            {options.map((c, i) => (
              <li key={c.id} role="option" aria-selected={i === active}>
                <button type="button" tabIndex={-1} className={cn("flex w-full items-center gap-2 px-2 text-left text-sm hover:bg-accent", i === active && "bg-accent", phone ? "min-h-11" : "py-1.5")} onClick={() => pick(c)}>
                  <Avatar name={c.name} small /> {c.name} <span className="text-muted-foreground">{c.login}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <label className="mt-4 flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" role="switch" checked={notify} onChange={(e) => setNotify(e.target.checked)} className="size-4 accent-[var(--primary)]" />
          Notify Recipients
        </label>
        {notify && (
          <textarea aria-label="Extra Comments" placeholder="Extra Comments ..." className="mt-2 min-h-20 w-full rounded-md border px-2 py-1.5 text-sm" value={message} onChange={(e) => setMessage(e.target.value)} />
        )}
        {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={() => (reset(), onClose())}>
            Discard
          </Button>
          <Button disabled={busy} onClick={() => void add()}>
            Add Followers
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Notification Preferences: one box per offered subtype, "All Notifications", Update.
// Unticking everything and Update removes the follower (Odoo).
export function SubtypeDialog({ follower, subtypes, onClose, onSave, hint }: {
  follower?: Follower;
  subtypes: Subtype[];
  onClose: () => void;
  onSave: (id: string, ids: number[]) => Act;
  hint?: ReactNode; // P05: what else the choice changes, or where to change it (Q-H3)
}) {
  return follower ? <SubtypeForm key={follower.id} follower={follower} subtypes={subtypes} onClose={onClose} onSave={onSave} hint={hint} /> : null;
}

function SubtypeForm({ follower, subtypes, onClose, onSave, hint }: { follower: Follower; subtypes: Subtype[]; onClose: () => void; onSave: (id: string, ids: number[]) => Act; hint?: ReactNode }) {
  const [ticked, setTicked] = useState<number[]>(follower.subtypes);
  const [error, setError] = useState<string | undefined>();
  const all = subtypes.length > 0 && subtypes.every((s) => ticked.includes(s.id));
  const some = !all && ticked.length > 0;
  async function update() {
    const err = await onSave(follower.id, ticked);
    if (err) setError(err);
    else onClose();
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogTitle className="text-lg font-semibold">Notification Preferences</DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground">{follower.name}</DialogDescription>
        <ul className="mt-3 flex flex-col gap-1.5 text-sm">
          {subtypes.map((s) => (
            <li key={s.id}>
              <label className="flex items-center gap-2">
                <input type="checkbox" className="size-4" checked={ticked.includes(s.id)} onChange={(e) => setTicked(e.target.checked ? [...ticked, s.id] : ticked.filter((x) => x !== s.id))} />
                {s.label}
              </label>
            </li>
          ))}
          <li className="mt-1 border-t pt-2">
            <label className="flex items-center gap-2 font-medium">
              <input
                type="checkbox"
                className="size-4"
                checked={all}
                ref={(el) => {
                  if (el) el.indeterminate = some;
                }}
                onChange={() => setTicked(all ? [] : subtypes.map((s) => s.id))}
              />
              All Notifications
            </label>
          </li>
        </ul>
        {hint && <p className="mt-3 rounded-md bg-muted px-2 py-1.5 text-sm text-muted-foreground">{hint}</p>}
        {ticked.length === 0 && <p className="mt-2 text-sm text-amber-700">With nothing ticked, Update removes {follower.name} from the followers.</p>}
        {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Discard
          </Button>
          <Button onClick={() => void update()}>Update</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
