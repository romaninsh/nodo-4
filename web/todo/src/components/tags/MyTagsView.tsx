import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Lock, MoreVertical, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useConfirm } from "@/components/Confirm";
import { cn } from "@/lib/utils";
import { tagDot } from "@/lib/palette";
import { canChange, deleteBlock, deleteBody, restoreColor, todosText, type TagOption } from "@/lib/tags";
import { TagColorPopover } from "./TagColorPopover";
import { useTagsApi } from "./TagsContext";

export type MyTagsMode = "mine" | "all";

// My tags (ours, Q-T6; approved wireframe agents/chunks/06-tags/mockups/my-tags.html): the
// tags I created (or all tags), each with its colour dot (the colour popover, saved at once),
// "on N to-dos", Rename in place (Save / Discard) and Delete (asks first). Rows I may not
// change show a lock and the reason. Presentational: the rows come in already filtered and
// sorted by the server (MyTags), the actions from TagsContext.
export function MyTagsView({
  rows,
  mode,
  query,
  loading,
  onMode,
  onQuery,
  onClose,
  phone,
  registerGuard,
  demo,
}: {
  rows: TagOption[];
  mode: MyTagsMode;
  query: string;
  loading?: boolean;
  onMode: (m: MyTagsMode) => void;
  onQuery: (q: string) => void;
  onClose: () => void;
  phone: boolean;
  // The dialog asks this before it closes: true when nothing is left unsaved.
  registerGuard?: (guard: () => boolean) => void;
  demo?: { renaming?: string; text?: string; error?: string };
}) {
  const api = useTagsApi();
  const confirm = useConfirm();
  const [editing, setEditing] = useState<{ id: string; text: string; error?: string; busy?: boolean } | undefined>(
    demo?.renaming ? { id: demo.renaming, text: demo.text ?? "", error: demo.error } : undefined,
  );
  const [rowError, setRowError] = useState<{ id: string; message: string } | undefined>();
  const [colourFor, setColourFor] = useState<string | undefined>(); // phone: ⋮ → Colour
  const [asking, setAsking] = useState(false); // closing with an unsaved rename

  const original = editing ? rows.find((r) => r.id === editing.id) : undefined;
  const unsavedRename = !!editing && !!original && editing.text.trim() !== original.label;
  const unsavedRef = useRef(unsavedRename);
  unsavedRef.current = unsavedRename;
  useEffect(() => {
    registerGuard?.(() => {
      if (!unsavedRef.current) return true;
      setAsking(true);
      return false;
    });
  }, [registerGuard]);

  const requestClose = () => (unsavedRef.current ? setAsking(true) : onClose());

  async function saveRename(): Promise<boolean> {
    if (!editing || !original) return true;
    const text = editing.text.trim();
    if (!text) {
      setEditing({ ...editing, error: "Give the tag a name." });
      return false;
    }
    if (text === original.label) {
      setEditing(undefined);
      return true;
    }
    setEditing({ ...editing, busy: true, error: undefined });
    const err = await api.rename(original, text);
    if (err) {
      setEditing({ ...editing, busy: false, error: err.endsWith(".") ? err : `${err}.` });
      return false;
    }
    setEditing(undefined);
    return true;
  }

  async function remove(tag: TagOption) {
    const ok = await confirm({ title: `Delete the tag "${tag.label}"?`, body: deleteBody(tag), confirm: "Delete", danger: true });
    if (!ok) return;
    const err = await api.remove(tag);
    setRowError(err ? { id: tag.id, message: err } : undefined);
  }

  const recolour = async (tag: TagOption, c: number) => {
    const err = await api.recolour(tag, c);
    setRowError(err ? { id: tag.id, message: err } : undefined);
  };

  const big = phone ? "h-11" : "h-8";
  const empty =
    !loading && rows.length === 0 ? (
      query.trim() ? (
        <p className="px-6 py-10 text-center text-sm text-muted-foreground">No tag matches "{query.trim()}".</p>
      ) : mode === "mine" ? (
        <div className="px-6 py-10 text-center text-sm">
          <p className="font-semibold">You haven't created any tags yet.</p>
          <p className="mt-2 text-muted-foreground">Type a new name in a to-do's Tags field, or #name in the quick add, to create one.</p>
        </div>
      ) : (
        <p className="px-6 py-10 text-center text-sm text-muted-foreground">No tags yet.</p>
      )
    ) : null;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className={cn("flex items-center gap-2 border-b px-4", phone ? "h-14" : "h-12")}>
        {phone && (
          <Button variant="ghost" size="icon" className="size-11" aria-label="Back" onClick={requestClose}>
            <ArrowLeft className="size-5" />
          </Button>
        )}
        <h2 className="font-semibold">My tags</h2>
        {!phone && (
          <Button variant="ghost" size="icon" className="ml-auto" aria-label="Close" title="Close" onClick={requestClose}>
            <X className="size-4" />
          </Button>
        )}
      </div>
      <div className="flex items-center gap-2 border-b px-4 py-2">
        <div role="radiogroup" aria-label="Which tags" className="flex shrink-0 rounded-md border">
          {(["mine", "all"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={mode === m}
              onClick={() => onMode(m)}
              className={cn("px-3 text-sm", big, mode === m && "bg-secondary font-semibold")}
            >
              {m === "mine" ? "Mine" : phone ? "All" : "All tags"}
            </button>
          ))}
        </div>
        <input
          type="search"
          aria-label="Search tags"
          placeholder={phone ? "Search" : "Search tags"}
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          className={cn("min-w-0 flex-1 rounded-md border bg-transparent px-2 text-sm outline-none focus:border-ring", big)}
        />
      </div>
      {asking && (
        <div role="alertdialog" aria-label="Unsaved rename" className="m-3 rounded-md border bg-accent/40 p-3 text-sm">
          <p>The new name isn't saved yet.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button size="sm" className={cn(phone && "h-11")} onClick={async () => (setAsking(false), (await saveRename()) && onClose())}>
              Save
            </Button>
            <Button size="sm" variant="outline" className={cn(phone && "h-11")} onClick={() => (setAsking(false), setEditing(undefined), unsavedRef.current = false, onClose())}>
              Discard
            </Button>
            <Button size="sm" variant="ghost" className={cn(phone && "h-11")} onClick={() => setAsking(false)}>
              Keep editing
            </Button>
          </div>
        </div>
      )}
      <ul className="min-h-0 flex-1 overflow-y-auto" aria-label="Tags" aria-busy={loading}>
        {loading && rows.length === 0 && <li className="px-4 py-6 text-sm text-muted-foreground">Loading…</li>}
        {empty && <li>{empty}</li>}
        {rows.map((tag) => {
          const may = canChange(tag, api.me, api.isManager);
          const block = deleteBlock(tag);
          const lock = may ? undefined : tag.onProject ? "Used by a project; only a project manager can change it" : `Created by ${tag.creatorName ?? "someone else"}`;
          const shortLock = tag.onProject ? "Used by a project" : lock;
          const err = rowError?.id === tag.id ? rowError.message : undefined;
          const isEditing = editing?.id === tag.id;
          const dot = <span className={cn("block size-4 shrink-0 rounded-full", tagDot(tag.color))} />;
          const dotButton = may ? (
            <TagColorPopover
              color={tag.color}
              label={`Colour of ${tag.label}`}
              restoreTo={restoreColor(tag.id)}
              onPick={(c) => void recolour(tag, c)}
              open={phone ? colourFor === tag.id : undefined}
              onOpenChange={phone ? (o) => setColourFor(o ? tag.id : undefined) : undefined}
            >
              <button type="button" aria-label={`Colour of ${tag.label}`} title="Change the colour" className={cn("flex shrink-0 items-center justify-center rounded-full hover:bg-accent", phone ? "size-11" : "size-8")}>
                {dot}
              </button>
            </TagColorPopover>
          ) : (
            <span className={cn("flex shrink-0 items-center justify-center", phone ? "size-11" : "size-8")}>{dot}</span>
          );
          if (isEditing) {
            const changedName = editing.text.trim() !== tag.label;
            return (
              <li key={tag.id} className="border-b px-4 py-2">
                <div className={cn("flex items-center gap-2", phone && "flex-col items-stretch")}>
                  {!phone && dotButton}
                  <input
                    autoFocus
                    aria-label={`New name for ${tag.label}`}
                    aria-invalid={!!editing.error}
                    value={editing.text}
                    onChange={(e) => setEditing({ id: tag.id, text: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void saveRename();
                      } else if (e.key === "Escape") {
                        e.stopPropagation();
                        setEditing(undefined);
                      }
                    }}
                    className={cn("min-w-0 flex-1 rounded-md border bg-amber-50 px-2 text-sm outline-none focus:border-ring", big, editing.error && "border-destructive")}
                  />
                  <div className="flex gap-2">
                    <Button size="sm" className={cn(phone && "h-11 flex-1")} disabled={!changedName || editing.busy} onClick={() => void saveRename()}>
                      Save
                    </Button>
                    <Button size="sm" variant="outline" className={cn(phone && "h-11 flex-1")} onClick={() => setEditing(undefined)}>
                      Discard
                    </Button>
                  </div>
                </div>
                {editing.error && (
                  <p role="alert" className={cn("mt-1 text-sm text-destructive", !phone && "ml-10")}>
                    {editing.error}
                  </p>
                )}
              </li>
            );
          }
          return (
            <li key={tag.id} className={cn("border-b px-4", phone ? "py-1" : "py-1.5")}>
              <div className={cn("flex items-center gap-2", phone ? "min-h-11" : "min-h-9")}>
                {dotButton}
                <div className="min-w-0 flex-1">
                  <span className="break-words">{tag.label}</span>
                  {(tag.color ?? 0) === 0 && <span className="ml-1 text-xs text-muted-foreground">(hidden on cards)</span>}
                  {phone && (
                    <span className="block text-xs text-muted-foreground">
                      {lock ? (
                        <>
                          <Lock className="mr-1 inline size-3" />
                          {shortLock}
                        </>
                      ) : (
                        todosText(tag.todoCount)
                      )}
                    </span>
                  )}
                </div>
                {!phone && <span className="w-28 shrink-0 text-xs text-muted-foreground">{todosText(tag.todoCount)}</span>}
                {!phone && lock && (
                  <span className="flex max-w-56 shrink-0 items-center gap-1 text-xs text-muted-foreground">
                    <Lock className="size-3 shrink-0" /> {lock}
                  </span>
                )}
                {!phone && may && (
                  <div className="flex shrink-0 gap-2">
                    <Button size="sm" variant="outline" onClick={() => setEditing({ id: tag.id, text: tag.label })}>
                      Rename
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-destructive/60 text-destructive hover:bg-destructive/10"
                      disabled={!!block}
                      title={block}
                      onClick={() => void remove(tag)}
                    >
                      Delete
                    </Button>
                  </div>
                )}
                {phone && may && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="size-11" aria-label={`Actions for ${tag.label}`}>
                        <MoreVertical className="size-5" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem className="min-h-11" onSelect={() => setEditing({ id: tag.id, text: tag.label })}>
                        Rename
                      </DropdownMenuItem>
                      <DropdownMenuItem className="min-h-11" onSelect={() => setTimeout(() => setColourFor(tag.id), 0)}>
                        Colour
                      </DropdownMenuItem>
                      {!block && (
                        <DropdownMenuItem className="min-h-11 text-destructive" onSelect={() => void remove(tag)}>
                          Delete
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
              {may && block && <p className="pb-1 text-xs text-destructive sm:ml-10">{block}</p>}
              {err && (
                <p role="alert" className="pb-1 text-sm text-destructive sm:ml-10">
                  {err}
                </p>
              )}
            </li>
          );
        })}
      </ul>
      {mode === "mine" && !api.isManager && rows.length > 0 && (
        <p className="border-t px-4 py-2 text-xs text-muted-foreground">You can change tags you created that no project uses. Changes show on every to-do that has the tag.</p>
      )}
    </div>
  );
}
