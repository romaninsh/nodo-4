import { useEffect, useState } from "react";
import { CardShell } from "./board/CardShell";
import { CardTagChips, COLOUR_EVENT } from "./board/cardParts";
import { plainError } from "@/lib/errors";
import { observer } from "@vantage-ui/client/react";
import { Archive, ArchiveRestore, Check, Copy, EllipsisVertical, Trash2, MoveRight } from "lucide-react";
import { ActivityBadge } from "./activities/live";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { stageName } from "@/lib/columns";
import { idList, initials, relativeDeadline } from "@/lib/format";
import { isClosed } from "@/lib/task";
import type { Stages, Todos } from "../vantage.gen";
import { deleteText, useConfirm } from "./Confirm";
import { useToast } from "./Toast";
import { useDuplicated } from "@/lib/duplicated";
import { useMedia } from "@/lib/useMedia";
import { useLongPress } from "@/lib/useLongPress";
import { ColorGrid } from "./ColorGrid";
import { PriorityStars } from "./PriorityStars";
import { Sheet, SheetItem } from "./chatter/bits";
import { sharedLabel } from "@/lib/seen";
import type { TagOption } from "@/lib/tags";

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
    const dim = isClosed(state);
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
      <CardShell
        id={todo.id}
        label={todo.name ?? "To-do"}
        color={color}
        dim={dim || archived}
        fresh={isFresh}
        focused={focused}
        onFocusCard={onFocusCard}
        onOpen={onOpen}
        onDropAfter={onDropAfter}
        extra={longPress}
        footer={
        <div className="mt-2 flex items-center gap-1">
          <div className={cn("flex items-center", dim && "opacity-50")}>
            {/* set_priority gets the clicked star; the server clears the lit top one. */}
            <PriorityStars value={priority} hover buttonClassName="p-2 md:p-1" onChange={(_, star) => void run(todo.set_priority({ priority: String(star) }))} />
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
        }
      >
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
      </CardShell>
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
