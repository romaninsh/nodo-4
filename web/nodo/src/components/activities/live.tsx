import { useState } from "react";
import { observer, useCollection } from "@vantage-ui/client/react";
import { useNavigate } from "react-router";
import { Clock } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet } from "@/components/chatter/bits";
import { cn } from "@/lib/utils";
import { useMedia } from "@/lib/useMedia";
import { viewPath } from "@/lib/routes";
import { menuCounts, todayYmd, type ActFilter } from "@/lib/activities";
import { useDb } from "../../db";
import { useActivityHub } from "./ActivityHub";
import { ActivityList } from "./ActivityList";
import { ActivityPopoverBody } from "./ActivityPopover";
import { ActivitiesMenu } from "./ActivitiesMenu";
import { typeIcon } from "./bits";

const STATE_ICON: Record<string, string> = { overdue: "text-red-600", today: "text-amber-500", planned: "text-green-600" };

// The open activities of one record (a to-do or task by default; P05 a project too), by due
// date, live (mail_activity's NOTIFY).
function useTodoActivities(todoId: string, on = true, model = "project.task") {
  const db = useDb();
  return useCollection(on ? db.todo_activities.where({ res_model: model, res_id: Number(todoId), active: true }).sort("date_deadline", "asc") : db.todo_activities.where({ res_id: -1 }));
}

// Planned Activities in a record's chatter (a to-do, a project task, P05 a project).
// `selfOnly`: a new activity (Schedule) may go to myself only (P05 review #1).
export const ChatterActivities = observer(({ todoId, model, phone, readOnly, selfOnly }: { todoId: string; model?: string; phone: boolean; readOnly?: boolean; selfOnly?: boolean }) => {
  const hub = useActivityHub();
  const rows = useTodoActivities(todoId, true, model);
  if (!hub) return null;
  const loading = rows.loadState === "idle" || rows.loadState === "loading";
  return <ActivityList acts={rows.items.map(hub.toAct)} today={todayYmd()} loading={loading} handlers={hub.handlersFor(todoId, model, selfOnly)} phone={phone} readOnly={readOnly} />;
});

const PopoverRows = observer(({ todoId, title, phone }: { todoId: string; title?: string; phone?: boolean }) => {
  const hub = useActivityHub();
  const rows = useTodoActivities(todoId);
  if (!hub) return null;
  return <ActivityPopoverBody acts={rows.items.map(hub.toAct)} today={todayYmd()} loading={rows.loadState !== "complete" && rows.loadState !== "partial"} error={rows.error ?? undefined} handlers={hub.handlersFor(todoId)} phone={phone} title={title} />;
});

// The card's (and the list's) activity icon: the next activity's type icon in its state colour,
// or a grey clock; a click opens the popover (a bottom sheet on a phone). Its rows load on open.
export function ActivityBadge({ todoId, title, state, icon, label, className }: { todoId: string; title: string; state: string | null; icon: string | null; label?: string | null; className?: string }) {
  const [open, setOpen] = useState(false);
  const phone = useMedia("(max-width: 767px)");
  const Icon = state ? typeIcon(icon) : Clock;
  const button = (
    <button
      type="button"
      // 44 px tap area on a phone (UX review).
      className={cn("inline-flex items-center justify-center gap-1 rounded p-1 max-md:size-11", state ? STATE_ICON[state] : "text-muted-foreground/60", className)}
      title={label ?? "Show activities"}
      aria-label={label ? `Activities: ${label}` : "Show activities"}
      onClick={(e) => {
        e.stopPropagation();
        if (phone) setOpen(true);
      }}
    >
      <Icon className={cn("size-4", state && "fill-current/20")} />
    </button>
  );
  if (phone)
    return (
      <>
        {button}
        <Sheet open={open} onClose={() => setOpen(false)} title="Activities">
          {open && <PopoverRows todoId={todoId} title={title} phone />}
        </Sheet>
      </>
    );
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{button}</PopoverTrigger>
      <PopoverContent className="p-0" onClick={(e) => e.stopPropagation()}>
        {open && <PopoverRows todoId={todoId} />}
      </PopoverContent>
    </Popover>
  );
}

// The header's clock: my to-dos by the state of my most urgent activity, live.
export const LiveActivitiesMenu = observer(({ phone }: { phone?: boolean }) => {
  const db = useDb();
  const hub = useActivityHub();
  const navigate = useNavigate();
  const [attempt, setAttempt] = useState(0);
  const mine = useCollection(db.my_activities.where(attempt ? { state: ["overdue", "today", "planned", String(attempt)] } : {}));
  const counts = menuCounts(mine.items.map((m) => m.state));
  return (
    <ActivitiesMenu
      counts={counts}
      loading={mine.loadState === "idle" || mine.loadState === "loading"}
      error={mine.error ?? undefined}
      onRetry={() => setAttempt((a) => a + 1)}
      onOpenList={(f: ActFilter) => navigate(`${viewPath("list")}?open=1&act=${f}`)}
      onAdd={() => hub?.addTodo()}
      phone={phone}
    />
  );
});
