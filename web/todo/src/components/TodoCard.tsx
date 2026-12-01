import { useEffect, useState, type DragEvent } from "react";
import { plainError } from "@/lib/errors";
import { observer } from "@vantage-ui/client/react";
import { Archive, ArchiveRestore, Check, Copy, EllipsisVertical, Trash2, MoveRight, Star } from "lucide-react";
import { ActivityBadge } from "./activities/live";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { stageName } from "@/lib/columns";
import { PRIORITY_LABELS, idList, initials, relativeDeadline, tagClass } from "@/lib/format";
import type { Stages, Todos } from "../vantage.gen";
import { deleteText, useConfirm } from "./Confirm";
import { useToast } from "./Toast";
import { useDuplicated } from "@/lib/duplicated";
import { useMedia } from "@/lib/useMedia";
import { useLongPress } from "@/lib/useLongPress";
import { cardColorHex } from "@/lib/cardColors";
import { ColorGrid } from "./ColorGrid";
import { Sheet, SheetItem } from "./chatter/bits";
import { sharedLabel } from "@/lib/seen";
import { cardTags, type TagOption } from "@/lib/tags";

export type Activity = { state: string | null; icon: string | null; title: string | null };

export type Lookups = {
  stages: readonly Stages[];
  tagById: Map<string, TagOption>;
  nameById: Map<string, string | null>;
  activityById: Map<string, Activity>;
  showClosed: boolean;
  onError: (msg: string) => void;
  keep?: (id: string) => void; // keep this card in place until the filters change
  freshIds?: Set<string>; // just added: shown at the top, highlighted
  sharedBy?: Map<string, string>; // to-do id → who shared it with me, while unopened (chunk 05, Q-S2)
};

// "New · shared by <name>" on a card or a list row shared with me that I haven't opened.
export function SharedMark({ name, className }: { name: string; className?: string }) {
  return (
    <span className={cn("inline-block rounded bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary", className)} title="Opening it marks it as seen">
      {sharedLabel(name)}
    </span>
  );
}


export const CLOSED = ["1_done", "1_canceled"];

// Key C on a focused card (Board) asks that card to open its colours.
export const COLOUR_EVENT = "nodo:card-colour";
export function openCardColours(id: string) {
  window.dispatchEvent(new CustomEvent(COLOUR_EVENT, { detail: id }));
}

// A picked colour shows at once; the server's value (or a failure) takes over.
export function useColorPick(todo: Todos, onError: (msg: string) => void) {
  const [override, setOverride] = useState<number | undefined>();
  useEffect(() => {
    if (override !== undefined && todo.color === override) setOverride(undefined);
  }, [todo.color, override]);
  async function pick(value: number) {
    setOverride(value);
    const out = await todo.set_color({ color: value });
    if (!out.ok) {
      setOverride(undefined);
      onError(plainError(out.error?.message, "That didn't work"));
    }
  }
  return { color: override ?? todo.color, pick };
}

// The card colour as a 4 px line down the left edge, inside the rounded corner (none for
// "No color"). Its parent is `relative overflow-hidden`.
export function ColorLine({ color, className }: { color: number | null | undefined; className?: string }) {
  const hex = cardColorHex(color);
  if (!hex) return null;
  return <span aria-hidden data-color-line className={cn("pointer-events-none absolute inset-y-0 left-0 w-1", className)} style={{ backgroundColor: hex }} />;
}

// A card's tag chips (card-tags.md): colour-0 tags ("Hide on cards") left off; more than 8
// show 7 and "+N", which shows them all on this card (until the board reloads). A chip click
// opens the to-do, as the rest of the card; "+N" doesn't.
export function CardTagChips({ tags }: { tags: { id: string; label: string | null; color: number | null }[] }) {
  const [all, setAll] = useState(false);
  const { shown, more } = cardTags(tags, all);
  if (!shown.length) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1">
      {shown.map((t) => (
        <span key={t.id} className={cn("rounded-full px-2 py-0.5 text-xs", tagClass(t.color))}>
          {t.label}
        </span>
      ))}
      {more > 0 && (
        <button
          type="button"
          title="Click to show more"
          aria-label={`Show ${more} more tags`}
          className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground hover:bg-accent"
          onClick={(e) => {
            e.stopPropagation();
            setAll(true);
          }}
          onKeyDown={(e) => e.stopPropagation()}
        >
          +{more}
        </button>
      )}
    </div>
  );
}

type Result = Promise<{ ok: boolean; error?: { message: string } }>;

type CardProps = {
  todo: Todos;
  stageId?: string; // grouped by personal stage: the "Move to" menu lists my other columns
  lookups: Lookups;
  onDropAfter?: (dragged: string, after: string) => void; // undefined: no dropping here
  focused?: boolean;
  onFocusCard?: () => void;
  onOpen?: () => void;
};

export const TodoCard = observer(({ todo, stageId, lookups, onDropAfter, focused, onFocusCard, onOpen }: CardProps) => {
    const [hover, setHover] = useState(0);
    const [over, setOver] = useState(false);
    const confirm = useConfirm();
    const toast = useToast();
    const onDuplicated = useDuplicated();
    const archived = todo.active === false;
    const isFresh = lookups.freshIds?.has(todo.id) ?? false;
    const sharedBy = lookups.sharedBy?.get(todo.id);
    async function archive() {
      const out = await todo.archive();
      if (!out.ok) return lookups.onError(plainError(out.error?.message, "That didn't work"));
      toast(`Archived "${todo.name ?? ""}"`, () => void run(todo.unarchive()));
    }
    // A done card that no longer matches the filter is read by id and isn't refreshed, so
    // the card shows the state it asked for until the server's own value arrives.
    const [stateOverride, setStateOverride] = useState<string | undefined>();
    useEffect(() => {
      if (stateOverride && todo.state === stateOverride) setStateOverride(undefined);
    }, [todo.state, stateOverride]);
    async function toggleDone() {
      lookups.keep?.(todo.id); // stays here, dimmed, so the tick can be undone on the spot
      const next = (stateOverride ?? todo.state) === "1_done" ? "01_in_progress" : "1_done";
      setStateOverride(next);
      const out = await todo.toggle_done();
      if (!out.ok) {
        setStateOverride(undefined);
        lookups.onError(plainError(out.error?.message, "That didn't work"));
      }
    }
    const state = stateOverride ?? todo.state;
    const done = state === "1_done";
    const dim = CLOSED.includes(state ?? "");
    const priority = Number(todo.priority ?? "0");
    // A-Z; a tag not loaded yet shows as "…" in grey.
    const tags = idList(todo.tag_ids)
      .map((id) => lookups.tagById.get(id) ?? { id, label: "…", color: -1 })
      .sort((a, b) => (a.label ?? "").localeCompare(b.label ?? ""));
    const assignees = idList(todo.assignee_ids)
      .map((id) => ({ id, name: lookups.nameById.get(id) ?? "" }))
      .sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""));
    const deadline = todo.date_deadline ? relativeDeadline(todo.date_deadline) : undefined;
    const activity = lookups.activityById.get(todo.id);
    const { color, pick } = useColorPick(todo, lookups.onError);
    // The ⋯ menu: a dropdown on a computer, a bottom sheet on a phone (⋯ or a long press).
    const phone = useMedia("(max-width: 767px)");
    const [menuOpen, setMenuOpen] = useState(false);
    const [focusColours, setFocusColours] = useState(false);
    const [sheet, setSheet] = useState(false);
    const longPress = useLongPress(() => setSheet(true), { enabled: phone });
    useEffect(() => {
      const h = (e: Event) => {
        if ((e as CustomEvent<string>).detail !== todo.id) return;
        if (phone) return setSheet(true);
        setFocusColours(true);
        setMenuOpen(true);
      };
      window.addEventListener(COLOUR_EVENT, h);
      return () => window.removeEventListener(COLOUR_EVENT, h);
    }, [todo.id, phone]);
    function pickColour(value: number) {
      setMenuOpen(false);
      setSheet(false);
      void pick(value);
    }

    async function run(p: Result) {
      const out = await p;
      if (!out.ok) lookups.onError(plainError(out.error?.message, "That didn't work"));
    }
    const shown = assignees.length > 2 ? assignees.slice(0, 1) : assignees;

    // The copy opens in the panel at once, its title selected for renaming.
    async function duplicate() {
      const r = todo.$run.duplicate.start({});
      const out = await r.done;
      if (!out.ok) return lookups.onError(plainError(r.error?.message, "That didn't work"));
      onDuplicated([String((out.value as { id: number | string }).id)]);
    }

    async function remove() {
      if (await confirm({ title: "Delete to-do", body: deleteText(todo.name), confirm: "Delete", cancel: "Keep it", danger: true }))
        await run(todo.delete_todo());
    }

    return (
      <>
      <Card
        data-card-id={todo.id}
        tabIndex={0}
        role="article"
        aria-label={todo.name ?? "To-do"}
        onFocus={onFocusCard}
        onKeyDown={(e) => {
          if (e.key === "Enter" && e.target === e.currentTarget) onOpen?.();
        }}
        // A click on the card opens its form (not on its stars, check or menus).
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("button,a,input,[role=menu],[role=menuitem]")) return;
          onOpen?.();
        }}
        {...longPress}
        draggable
        onDragStart={(e: DragEvent) => e.dataTransfer.setData("text/todo", todo.id)}
        onDragOver={(e: DragEvent) => {
          if (!onDropAfter) return;
          e.preventDefault();
          e.stopPropagation();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e: DragEvent) => {
          if (!onDropAfter) return;
          e.preventDefault();
          e.stopPropagation();
          setOver(false);
          const dragged = e.dataTransfer.getData("text/todo");
          if (dragged && dragged !== todo.id) onDropAfter(dragged, todo.id);
        }}
        className={cn(
          // shrink-0: overflow-hidden (for the colour line's corners) would let a full column squash cards.
          "group relative shrink-0 overflow-hidden p-3 outline-none focus-visible:ring-2 focus-visible:ring-ring",
          focused && "ring-2 ring-ring",
          over && "shadow-[0_3px_0_0_var(--ring)]",
          isFresh && "animate-[fresh_1.6s_ease-out] border-primary/40",
        )}
      >
        <ColorLine color={color} className={cn((dim || archived) && "opacity-50")} />
        <div className={cn((dim || archived) && "opacity-50")}>
          <div className="flex items-start gap-1">
            <p className="flex-1 text-[15px] font-semibold leading-snug break-words">{todo.name}</p>
            {stageId && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  {/* Always there on the phone; on a desktop only on hover or focus. */}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="-mt-1 size-11 shrink-0 md:size-8 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 md:data-[state=open]:opacity-100"
                    aria-label="Move to column"
                  >
                    <MoveRight className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>Move to</DropdownMenuLabel>
                  {lookups.stages
                    .filter((s) => s.id !== stageId)
                    .map((s) => (
                      <DropdownMenuItem
                        key={s.id}
                        onSelect={() => void run(todo.move_card({ stage_id: Number(s.id), include_closed: lookups.showClosed }))}
                      >
                        {stageName(s)}
                      </DropdownMenuItem>
                    ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            {phone ? (
              <Button variant="ghost" size="icon" className="-mt-1 -mr-1 size-11 shrink-0" aria-label="To-do actions" onClick={() => setSheet(true)}>
                <EllipsisVertical className="size-4" />
              </Button>
            ) : (
            <DropdownMenu
              open={menuOpen}
              onOpenChange={(o) => {
                setMenuOpen(o);
                if (!o) setFocusColours(false);
              }}
            >
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="-mt-1 -mr-1 size-11 shrink-0 md:size-8 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 md:data-[state=open]:opacity-100"
                  aria-label="To-do actions"
                >
                  <EllipsisVertical className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {todo.active === false ? (
                  <DropdownMenuItem onSelect={() => void run(todo.unarchive())}>
                    <ArchiveRestore className="size-4" /> Unarchive
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem onSelect={() => void archive()}>
                    <Archive className="size-4" /> Archive
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onSelect={() => void duplicate()}>
                  <Copy className="size-4" /> Duplicate
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="text-destructive"
                  onSelect={() => void remove()}
                  // ↓ from the last item goes into the colours.
                  onKeyDown={(e) => {
                    if (e.key !== "ArrowDown") return;
                    const sw = e.currentTarget.closest("[role=menu]")?.querySelector<HTMLElement>("[role=menuitemradio][tabindex='0']");
                    if (!sw) return;
                    e.preventDefault();
                    e.stopPropagation();
                    sw.focus();
                  }}
                >
                  <Trash2 className="size-4" /> Delete
                </DropdownMenuItem>
                {/* Odoo's place: the colours end the card's menu ("Set Cover Image" waits: files rule). */}
                <DropdownMenuLabel className="mt-1 border-t pt-2">Colour</DropdownMenuLabel>
                <ColorGrid value={color} onPick={pickColour} autoFocus={focusColours} />
              </DropdownMenuContent>
            </DropdownMenu>
            )}
          </div>
          {archived && (
            <span className="mt-1 inline-block rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground">Archived</span>
          )}
          {sharedBy && <SharedMark name={sharedBy} className="mt-1" />}
          {deadline && (
            <p
              className={cn(
                "mt-1 text-sm",
                deadline.tone === "overdue" && "font-semibold text-red-600",
                deadline.tone === "today" && "font-semibold text-amber-600",
                deadline.tone === "future" && "text-muted-foreground",
              )}
              title={deadline.full}
            >
              {deadline.text}
            </p>
          )}
          <CardTagChips tags={tags} />

        </div>
        <div className="mt-2 flex items-center gap-1">
          <div className={cn("flex items-center", dim && "opacity-50")} onMouseLeave={() => setHover(0)}>
            {[1, 2, 3].map((n) => (
              <button
                key={n}
                className="p-2 md:p-1"
                aria-label={PRIORITY_LABELS[n]}
                aria-pressed={n <= priority}
                title={PRIORITY_LABELS[n]}
                onMouseEnter={() => setHover(n)}
                onClick={() => void run(todo.set_priority({ priority: String(n) }))}
              >
                <Star
                  className={cn(
                    "size-4",
                    n <= (hover || priority) ? "fill-amber-400 text-amber-400" : "text-muted-foreground/50",
                  )}
                />
              </button>
            ))}
            {/* Chunk 04: a click opens the activity popover. */}
            <ActivityBadge todoId={todo.id} title={todo.name ?? ""} state={activity?.state ?? null} icon={activity?.icon ?? null} label={activity?.title} className="ml-1" />          </div>
          <div className="ml-auto flex items-center gap-1">
            {assignees.length > 1 && (
              <div className={cn("flex items-center", dim && "opacity-50")}>
                {shown.map((a) => (
                  <span
                    key={a.id}
                    title={a.name ?? ""}
                    className="-ml-1 flex size-6 items-center justify-center rounded-full border-2 border-card bg-primary/15 text-[10px] font-semibold text-primary"
                  >
                    {initials(a.name)}
                  </span>
                ))}
                {assignees.length > 2 && (
                  <span className="-ml-1 flex size-6 items-center justify-center rounded-full border-2 border-card bg-muted text-[10px] font-semibold">
                    +{assignees.length - 1}
                  </span>
                )}
              </div>
            )}
            <button
              aria-label={done ? "Mark as to-do" : "Mark as done"}
              aria-pressed={done}
              title={done ? "Mark as to-do" : "Mark as done"}
              onClick={() => void toggleDone()}
              className={cn(
                "flex size-11 items-center justify-center rounded-full border-2 md:size-7",
                done
                  ? "border-green-600 bg-green-600 text-white"
                  : "border-muted-foreground/40 text-transparent hover:text-green-600",
              )}
            >
              <Check className="size-4" />
            </button>
          </div>
        </div>
      </Card>
      {/* Outside the card: events from the sheet's portal must not reach the card's handlers. */}
      {phone && (
        <Sheet open={sheet} onClose={() => setSheet(false)} title="To-do actions">
          <div className="mx-auto mt-2 mb-1 h-1 w-10 rounded-full bg-muted-foreground/30" aria-hidden />
          <p className="border-b px-4 py-3 font-semibold break-words">{todo.name}</p>
          {todo.active === false ? (
            <SheetItem onClick={() => (setSheet(false), void run(todo.unarchive()))}>
              <ArchiveRestore className="size-4" /> Unarchive
            </SheetItem>
          ) : (
            <SheetItem onClick={() => (setSheet(false), void archive())}>
              <Archive className="size-4" /> Archive
            </SheetItem>
          )}
          <SheetItem onClick={() => (setSheet(false), void duplicate())}>
            <Copy className="size-4" /> Duplicate
          </SheetItem>
          <SheetItem danger onClick={() => (setSheet(false), void remove())}>
            <Trash2 className="size-4" /> Delete
          </SheetItem>
          <p className="px-4 pt-3 text-xs font-medium text-muted-foreground">Colour</p>
          <ColorGrid value={color} onPick={pickColour} variant="sheet" />
        </Sheet>
      )}
      </>
    );
  },
);
