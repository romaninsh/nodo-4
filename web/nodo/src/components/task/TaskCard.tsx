import type { ReactNode } from "react";
import { Copy, CornerDownRight, ExternalLink, Flag, Timer, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { idList, relativeDeadline } from "@/lib/format";
import { isClosed } from "@/lib/task";
import { hours } from "@/lib/project";
import { useOptimistic } from "@/lib/useOptimistic";
import type { TagOption } from "@/lib/tags";
import { CardShell } from "@/components/board/CardShell";
import { CardTagChips } from "@/components/board/cardParts";
import { CardMenu, CardMenuSheet, useCardMenu } from "@/components/board/CardMenu";
import { AvatarStack, peopleOf } from "@/components/Avatar";
import type { MenuEntry } from "@/components/ActionMenu";
import { PriorityStars } from "@/components/PriorityStars";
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
  kindLine,
  focused,
  onFocusCard,
  onOpen,
  onDropAfter,
  onState,
  onPriority,
  onColour,
  onDuplicate,
  onFullPage,
}: {
  task: TaskCardData;
  lookups: TaskCardLookups;
  kindLine?: ReactNode; // P04: the project (and parent) on the mixed boards
  focused?: boolean;
  onFocusCard?: () => void;
  onOpen?: () => void;
  onDropAfter?: (dragged: string, after: string) => void;
  onState: (state: string) => void;
  onPriority: (star: number) => void;
  onColour: (color: number) => void;
  onDuplicate?: () => void; // P02: the ⋮ menu's Duplicate
  onFullPage?: () => void; // P04: the ⋮ menu's "Open full page" (My Tasks, All Tasks)
}) {
  const menu = useCardMenu(task.id);
  // A picked state or colour shows at once; the server's value takes over.
  const [state, setState] = useOptimistic(task.state);
  const [color, setColor] = useOptimistic(task.color);

  const dim = isClosed(state) || task.active === false;
  const canEdit = task.can_edit !== false;
  const deadline = task.date_deadline && !isClosed(state) ? relativeDeadline(task.date_deadline) : undefined;
  const tags = idList(task.tag_ids)
    .map((id) => lookups.tagById.get(id) ?? { id, label: "…", color: -1 })
    .sort((a, b) => (a.label ?? "").localeCompare(b.label ?? ""));
  const assignees = peopleOf(idList(task.assignee_ids), lookups.nameById);
  const showHours = task.allow_timesheets === true && Number(task.allocated_hours ?? 0) > 0;
  const subs = Number(task.subtask_count ?? 0);
  const pickState = (s: string) => {
    setState(s);
    onState(s);
  };
  // Duplicate (P02) and Open full page (P04); Share Task (P14) comes later; colours end the menu.
  const entries: MenuEntry[] = [];
  if (onFullPage) entries.push({ key: "page", label: "Open full page", icon: ExternalLink, run: onFullPage });
  if (onDuplicate) entries.push({ key: "duplicate", label: "Duplicate", icon: Copy, run: onDuplicate });
  const menuProps = {
    menu,
    label: "Task actions",
    entries,
    color,
    onColour: (c: number) => {
      setColor(c);
      onColour(c);
    },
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
        extra={menu.longPress}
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
              <AvatarStack people={assignees} className={cn(dim && "opacity-50")} />
              <TaskStateButton state={state} onPick={pickState} cardId={task.id} disabled={!canEdit} />
            </div>
          </div>
        }
      >
        {kindLine}
        <div className="flex items-start gap-1">
          <p className="flex-1 text-[15px] font-semibold leading-snug break-words">{task.name}</p>
          {canEdit && <CardMenu {...menuProps} />}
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
      {canEdit && <CardMenuSheet {...menuProps} title={task.name} />}
    </>
  );
}
