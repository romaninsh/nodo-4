import { useEffect, useState } from "react";
import { Copy, CornerDownRight, EllipsisVertical, Flag, Timer, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { idList, initials, relativeDeadline } from "@/lib/format";
import { isClosed } from "@/lib/task";
import { hours } from "@/lib/project";
import { useMedia } from "@/lib/useMedia";
import { useLongPress } from "@/lib/useLongPress";
import type { TagOption } from "@/lib/tags";
import { CardShell } from "@/components/board/CardShell";
import { CardTagChips, COLOUR_EVENT } from "@/components/board/cardParts";
import { ColorGrid } from "@/components/ColorGrid";
import { PriorityStars } from "@/components/PriorityStars";
import { Sheet } from "@/components/chatter/bits";
import { showsCardSmiley } from "@/lib/rating";
import { TaskStateButton } from "./TaskStateButton";
import { CardRating } from "@/components/rating/Rating";

// What a project card shows (API entity board_tasks), as plain values so the gallery can draw
// it from sample data.
export type TaskCardData = {
  id: string;
  name: string | null;
  priority: string | null;
  state: string | null;
  active: boolean | null;
  color: number | null;
  partner_name: string | null;
  milestone_name: string | null;
  milestone_deadline: string | null;
  milestone_late: boolean | null;
  allow_milestones: boolean | null;
  date_deadline: string | null;
  subtask_count: number | null;
  closed_subtask_count: number | null;
  remaining_hours: number | null;
  allocated_hours: number | null;
  allow_timesheets: boolean | null;
  tag_ids: unknown;
  assignee_ids: unknown;
  can_edit?: boolean | null;
  // P03: the smiley (the stage asks for ratings and the task has answered ones).
  rating_avg?: number | null;
  rating_active?: boolean | null;
};

export type TaskCardLookups = {
  tagById: Map<string, TagOption>;
  nameById: Map<string, string | null>;
  freshIds?: Set<string>;
};

const usDate = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString("en-US");

// A project task's card (P01, mockups/project-board.html "Card anatomy") on the shared
// CardShell, in Odoo's order of lines: title; customer; milestone (red when late); deadline
// (hidden when closed); time remaining (timesheets and allocated hours only); tags; footer:
// the activity slot (P05), sub-task counter, stars, assignees, the state button. Closed cards
// are dimmed. The ⋮ menu holds the colour (the user's Q-B4).
export function TaskCard({
  task,
  lookups,
  focused,
  onFocusCard,
  onOpen,
  onDropAfter,
  onState,
  onPriority,
  onColour,
  onDuplicate,
}: {
  task: TaskCardData;
  lookups: TaskCardLookups;
  focused?: boolean;
  onFocusCard?: () => void;
  onOpen?: () => void;
  onDropAfter?: (dragged: string, after: string) => void;
  onState: (state: string) => void;
  onPriority: (star: number) => void;
  onColour: (color: number) => void;
  onDuplicate?: () => void; // P02: the ⋮ menu's Duplicate
}) {
  const phone = useMedia("(max-width: 767px)");
  const [menuOpen, setMenuOpen] = useState(false);
  const [focusColours, setFocusColours] = useState(false);
  const [sheet, setSheet] = useState(false);
  const longPress = useLongPress(() => setSheet(true), { enabled: phone });
  // A picked state, star or colour shows at once; the server's value takes over.
  const [stateOverride, setStateOverride] = useState<string | undefined>();
  const [colorOverride, setColorOverride] = useState<number | undefined>();
  useEffect(() => {
    if (stateOverride && task.state === stateOverride) setStateOverride(undefined);
  }, [task.state, stateOverride]);
  useEffect(() => {
    if (colorOverride !== undefined && task.color === colorOverride) setColorOverride(undefined);
  }, [task.color, colorOverride]);
  useEffect(() => {
    const h = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== task.id) return;
      if (phone) return setSheet(true);
      setFocusColours(true);
      setMenuOpen(true);
    };
    window.addEventListener(COLOUR_EVENT, h);
    return () => window.removeEventListener(COLOUR_EVENT, h);
  }, [task.id, phone]);

  const state = stateOverride ?? task.state;
  const color = colorOverride ?? task.color;
  const dim = isClosed(state) || task.active === false;
  const canEdit = task.can_edit !== false;
  const deadline = task.date_deadline && !isClosed(state) ? relativeDeadline(task.date_deadline) : undefined;
  const tags = idList(task.tag_ids)
    .map((id) => lookups.tagById.get(id) ?? { id, label: "…", color: -1 })
    .sort((a, b) => (a.label ?? "").localeCompare(b.label ?? ""));
  const assignees = idList(task.assignee_ids)
    .map((id) => ({ id, name: lookups.nameById.get(id) ?? "" }))
    .sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""));
  const shown = assignees.length > 2 ? assignees.slice(0, 1) : assignees;
  const showHours = task.allow_timesheets === true && Number(task.allocated_hours ?? 0) > 0;
  const subs = Number(task.subtask_count ?? 0);
  const pickState = (s: string) => {
    setStateOverride(s);
    onState(s);
  };
  const pickColour = (c: number) => {
    setMenuOpen(false);
    setSheet(false);
    setColorOverride(c);
    onColour(c);
  };

  return (
    <>
      <CardShell
        id={task.id}
        label={task.name ?? "Task"}
        color={color}
        dim={dim}
        fresh={lookups.freshIds?.has(task.id) ?? false}
        focused={focused}
        onFocusCard={onFocusCard}
        onOpen={onOpen}
        onDropAfter={onDropAfter}
        extra={longPress}
        footer={
          <div className="mt-2 flex items-center gap-1">
            <div className={cn("flex items-center gap-1", dim && "opacity-50")}>
              {subs > 0 && (
                <span className="flex items-center gap-0.5 text-xs text-muted-foreground" title="Sub-tasks closed / all">
                  <CornerDownRight className="size-3.5" /> {task.closed_subtask_count ?? 0}/{subs}
                </span>
              )}
              <PriorityStars value={task.priority} hover={canEdit} buttonClassName="p-2 md:p-1" onChange={canEdit ? (_, star) => onPriority(star) : undefined} />
              {showsCardSmiley(task) && <CardRating avg={task.rating_avg} />}
            </div>
            <div className="ml-auto flex items-center gap-1">
              {assignees.length > 0 && (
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
              <TaskStateButton state={state} onPick={pickState} cardId={task.id} disabled={!canEdit} />
            </div>
          </div>
        }
      >
        <div className="flex items-start gap-1">
          <p className="flex-1 text-[15px] font-semibold leading-snug break-words">{task.name}</p>
          {canEdit &&
            (phone ? (
              <Button variant="ghost" size="icon" className="-mt-1 -mr-1 size-11 shrink-0" aria-label="Task actions" onClick={() => setSheet(true)}>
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
                    aria-label="Task actions"
                  >
                    <EllipsisVertical className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {/* Duplicate (P02); Share Task (P14) comes later; Odoo's colours end the menu. */}
                  {onDuplicate && (
                    <DropdownMenuItem onSelect={onDuplicate}>
                      <Copy className="size-4" /> Duplicate
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuLabel>Colour</DropdownMenuLabel>
                  <ColorGrid value={color} onPick={pickColour} autoFocus={focusColours} />
                </DropdownMenuContent>
              </DropdownMenu>
            ))}
        </div>
        {task.partner_name && (
          <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
            <User className="size-3.5" /> {task.partner_name}
          </p>
        )}
        {task.allow_milestones === true && task.milestone_name && (
          <p className={cn("mt-0.5 flex items-center gap-1 text-sm", task.milestone_late ? "font-semibold text-red-600" : "text-muted-foreground")} title="Milestone">
            <Flag className="size-3.5" /> {task.milestone_name}
            {task.milestone_deadline ? ` - ${usDate(task.milestone_deadline)}` : ""}
          </p>
        )}
        {deadline && (
          <p
            className={cn(
              "mt-0.5 text-sm",
              deadline.tone === "overdue" && "font-semibold text-red-600",
              deadline.tone === "today" && "font-semibold text-amber-600",
              deadline.tone === "future" && "text-muted-foreground",
            )}
            title={deadline.full}
          >
            {deadline.text}
          </p>
        )}
        {showHours && (
          <p className={cn("mt-0.5 flex items-center gap-1 text-sm", Number(task.remaining_hours) < 0 ? "font-semibold text-red-600" : "text-green-700")} title="Time remaining">
            <Timer className="size-3.5" /> {hours(task.remaining_hours)}
          </p>
        )}
        <CardTagChips tags={tags} />
      </CardShell>
      {phone && (
        <Sheet open={sheet} onClose={() => setSheet(false)} title="Task actions">
          <div className="mx-auto mt-2 mb-1 h-1 w-10 rounded-full bg-muted-foreground/30" aria-hidden />
          <p className="border-b px-4 py-3 font-semibold break-words">{task.name}</p>
          {onDuplicate && (
            <button type="button" className="flex min-h-12 w-full items-center gap-3 border-b px-4 text-left" onClick={() => (setSheet(false), onDuplicate())}>
              <Copy className="size-4" /> Duplicate
            </button>
          )}
          <p className="px-4 pt-3 text-xs font-medium text-muted-foreground">Colour</p>
          <ColorGrid value={color} onPick={pickColour} variant="sheet" />
        </Sheet>
      )}
    </>
  );
}
