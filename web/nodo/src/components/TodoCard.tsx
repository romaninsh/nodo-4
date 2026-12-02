import type { ReactNode } from "react";
import { CardShell } from "./board/CardShell";
import { CardTagChips } from "./board/cardParts";
import { CardMenu, CardMenuSheet, useCardMenu } from "./board/CardMenu";
import { plainError } from "@/lib/errors";
import { observer } from "@vantage-ui/client/react";
import { Archive, ArchiveRestore, Copy, Trash2, MoveRight } from "lucide-react";
import { DoneCheck } from "./DoneCheck";
import { ActivityBadge } from "./activities/live";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { stageName } from "@/lib/columns";
import { idList, relativeDeadline } from "@/lib/format";
import { isClosed } from "@/lib/task";
import { useOptimistic } from "@/lib/useOptimistic";
import type { Res, TodoActions } from "@/lib/cardActions";
import type { Stages, TodosFields } from "../vantage.gen";
import { deleteText, useConfirm } from "./Confirm";
import { useToast } from "./Toast";
import { useDuplicated } from "@/lib/duplicated";
import { PriorityStars } from "./PriorityStars";
import { AvatarStack, peopleOf } from "./Avatar";
import type { MenuEntry } from "./ActionMenu";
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
export function useColorPick(todo: { color: number | null }, setColor: (c: number) => Promise<Res>, onError: (msg: string) => void) {
  const [color, setOverride] = useOptimistic(todo.color);
  async function pick(value: number) {
    setOverride(value);
    const out = await setColor(value);
    if (!out.ok) {
      setOverride(undefined);
      onError(plainError(out.error?.message, "That didn't work"));
    }
  }
  return { color, pick };
}

// What a to-do card shows: the to-do board's `todos` row, or My Tasks' `work_cards` row.
export type TodoCardData = Pick<TodosFields, "id" | "name" | "priority" | "state" | "active" | "color" | "tag_ids" | "assignee_ids" | "date_deadline">;

type CardProps = {
  todo: TodoCardData;
  actions: TodoActions; // lib/cardActions.ts: the to-do's own, or a work card's
  stageId?: string; // grouped by personal stage: the "Move to" menu lists my other columns
  lookups: Lookups;
  kindLine?: ReactNode; // P04: "🔒 To-do" on the mixed boards
  onDropAfter?: (dragged: string, after: string) => void; // undefined: no dropping here
  focused?: boolean;
  onFocusCard?: () => void;
  onOpen?: () => void;
};

export const TodoCard = observer(({ todo, actions, stageId, lookups, kindLine, onDropAfter, focused, onFocusCard, onOpen }: CardProps) => {
  const confirm = useConfirm();
  const toast = useToast();
  const onDuplicated = useDuplicated();
  const archived = todo.active === false;
  const isFresh = lookups.freshIds?.has(todo.id) ?? false;
  const sharedBy = lookups.sharedBy?.get(todo.id);
  async function run(p: Promise<Res>) {
    const out = await p;
    if (!out.ok) lookups.onError(plainError(out.error?.message, "That didn't work"));
    return out;
  }
  async function archive() {
    const out = await run(actions.archive());
    if (out.ok) toast(`Archived "${todo.name ?? ""}"`, () => void run(actions.unarchive()));
  }
  // A done card that no longer matches the filter is read by id and isn't refreshed, so the
  // card shows the state it asked for until the server's own value arrives.
  const [state, setState] = useOptimistic(todo.state as string | null);
  async function toggleDone() {
    lookups.keep?.(todo.id); // stays here, dimmed, so the tick can be undone on the spot
    setState(state === "1_done" ? "01_in_progress" : "1_done");
    const out = await run(actions.done());
    if (!out.ok) setState(undefined);
  }
  const done = state === "1_done";
  const dim = isClosed(state);
  const priority = Number(todo.priority ?? "0");
  // A-Z; a tag not loaded yet shows as "…" in grey.
  const tags = idList(todo.tag_ids)
    .map((id) => lookups.tagById.get(id) ?? { id, label: "…", color: -1 })
    .sort((a, b) => (a.label ?? "").localeCompare(b.label ?? ""));
  const assignees = peopleOf(idList(todo.assignee_ids), lookups.nameById);
  const deadline = todo.date_deadline ? relativeDeadline(todo.date_deadline) : undefined;
  const activity = lookups.activityById.get(todo.id);
  const { color, pick } = useColorPick(todo, actions.colour, lookups.onError);
  const menu = useCardMenu(todo.id);

  // The copy opens in the panel at once, its title selected for renaming.
  async function duplicate() {
    const out = await run(actions.duplicate());
    if (out.ok) onDuplicated([String((out.value as { id: number | string }).id)]);
  }
  async function remove() {
    if (await confirm({ title: "Delete to-do", body: deleteText(todo.name), confirm: "Delete", cancel: "Keep it", danger: true })) await run(actions.remove());
  }
  const entries: MenuEntry[] = [
    archived
      ? { key: "unarchive", label: "Unarchive", icon: ArchiveRestore, run: () => void run(actions.unarchive()) }
      : { key: "archive", label: "Archive", icon: Archive, run: () => void archive() },
    { key: "duplicate", label: "Duplicate", icon: Copy, run: () => void duplicate() },
    { key: "delete", label: "Delete", icon: Trash2, danger: true, run: () => void remove() },
  ];
  const menuProps = { menu, label: "To-do actions", entries, color, onColour: (c: number) => void pick(c) };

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
        extra={menu.longPress}
        footer={
          <div className="mt-2 flex items-center gap-1">
            <div className={cn("flex items-center", dim && "opacity-50")}>
              {/* set_priority gets the clicked star; the server clears the lit top one. */}
              <PriorityStars value={priority} hover buttonClassName="p-2 md:p-1" onChange={(_, star) => void run(actions.priority(String(star)))} />
              {/* Chunk 04: a click opens the activity popover. */}
              <ActivityBadge todoId={todo.id} title={todo.name ?? ""} state={activity?.state ?? null} icon={activity?.icon ?? null} label={activity?.title} className="ml-1" />
            </div>
            <div className="ml-auto flex items-center gap-1">
              {assignees.length > 1 && <AvatarStack people={assignees} className={cn(dim && "opacity-50")} />}
              <DoneCheck done={done} onToggle={() => void toggleDone()} />
            </div>
          </div>
        }
      >
        {kindLine}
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
                    <DropdownMenuItem key={s.id} onSelect={() => void run(actions.move(Number(s.id), lookups.showClosed))}>
                      {stageName(s)}
                    </DropdownMenuItem>
                  ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <CardMenu {...menuProps} />
        </div>
        {archived && <span className="mt-1 inline-block rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground">Archived</span>}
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
      <CardMenuSheet {...menuProps} title={todo.name} />
    </>
  );
});
