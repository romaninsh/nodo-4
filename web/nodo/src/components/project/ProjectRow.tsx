import { useState } from "react";
import { Link } from "react-router";
import { ChevronDown, ChevronRight, Smile, Star, Timer } from "lucide-react";
import { cn } from "@/lib/utils";
import { idList, initials } from "@/lib/format";
import { tagClass } from "@/lib/palette";
import { hours, projectDates, statusOf } from "@/lib/project";
import { relativeTime } from "@/lib/projectTime";
import { MOOD_LABEL, ratingMood } from "@/lib/rating";
import { RatingSmiley } from "@/components/rating/Rating";

// One project as the overview shows it (API entity `projects`), plain values so the gallery
// can draw it from sample data.
export type ProjectRowData = {
  id: string;
  label: string | null;
  partner_name: string | null;
  privacy_visibility: string | null;
  project_tag_ids: unknown;
  last_update_status: string | null;
  last_update_name: string | null;
  last_update_author: string | null;
  last_update_date: string | null;
  last_update_progress: number | null;
  task_count: number | null;
  closed_task_count: number | null;
  open_task_count: number | null;
  late_task_count: number | null;
  my_open_task_count: number | null;
  label_tasks_local: string | null;
  allow_milestones: boolean | null;
  milestone_count: number | null;
  milestone_reached_count: number | null;
  milestone_late: boolean | null;
  next_milestone_name: string | null;
  next_milestone_deadline: string | null;
  date_start: string | null;
  date: string | null;
  user_id: number | string | null;
  team_ids: unknown;
  rating_avg: number | null;
  rating_count: number | null;
  remaining_hours: number | null;
  allow_timesheets: boolean | null;
  is_favorite: boolean | null;
};

export type ProjectLookups = {
  nameById: Map<string, string | null>;
  tagById: Map<string, { label: string | null; color: number | null }>;
};

export const GRID = "grid grid-cols-[2rem_minmax(12rem,2.2fr)_minmax(9rem,1.4fr)_minmax(8rem,1.2fr)_minmax(6rem,0.9fr)_minmax(8rem,1.2fr)_minmax(8rem,1.1fr)_minmax(6rem,1fr)_2rem] items-start gap-x-3";

const longDate = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

function Avatar({ name, ring }: { name: string | null | undefined; ring?: boolean }) {
  return (
    <span title={name ?? ""} className={cn("flex size-7 items-center justify-center rounded-full bg-primary/15 text-[10px] font-semibold text-primary", ring && "ring-2 ring-primary/60")}>
      {initials(name)}
    </span>
  );
}

// The projects overview's row (P01, mockups/projects-overview.html): star, name and customer,
// status pill with its words, progress (done of all), open / late / mine, milestones, dates,
// team; a chevron opens "at a glance" with the figures of later parts. A phone gets a block.
// `favorite` overrides the row's star while a click is on its way (a model can't be spread).
export function ProjectRow({ p, favorite, lookups, phone, onStar, to }: { p: ProjectRowData; favorite?: boolean; lookups: ProjectLookups; phone: boolean; onStar: () => void; to: string }) {
  const [openGlance, setOpenGlance] = useState(false);
  const starred = favorite ?? !!p.is_favorite;
  const status = statusOf(p.last_update_status);
  const all = Number(p.task_count ?? 0);
  const done = Number(p.closed_task_count ?? 0);
  const open = Number(p.open_task_count ?? 0);
  const late = Number(p.late_task_count ?? 0);
  const mine = Number(p.my_open_task_count ?? 0);
  const pct = all ? Math.round((done / all) * 100) : 0;
  const dates = projectDates(p.date_start, p.date, open);
  const noun = (p.label_tasks_local ?? "Tasks").toLowerCase();
  const tags = idList(p.project_tag_ids).map((id) => ({ id, ...(lookups.tagById.get(id) ?? { label: "…", color: 0 }) }));
  const team = idList(p.team_ids).filter((id) => id !== String(p.user_id ?? ""));
  const star = (
    <button type="button" onClick={onStar} aria-pressed={starred} aria-label={starred ? `Unstar ${p.label}` : `Star ${p.label}`} title={starred ? "Remove from favourites" : "Add to favourites"}>
      <Star className={cn("size-5", starred ? "fill-amber-400 text-amber-400" : "text-muted-foreground")} />
    </button>
  );
  const updateLine = p.last_update_name
    ? [p.last_update_name, p.last_update_author, p.last_update_date ? relativeTime(p.last_update_date) : undefined].filter(Boolean).join(" · ")
    : "no update yet";
  const bar = (
    <div className="h-2 w-full max-w-40 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${done} of ${all} done`}>
      <div className="h-full bg-green-600" style={{ width: `${pct}%` }} />
    </div>
  );
  const mood = ratingMood(p.rating_avg);
  const glance = (
    <div className="flex flex-wrap items-center gap-2 px-3 pb-3 text-sm sm:pl-12">
      <span className="text-muted-foreground">At a glance:</span>
      {Number(p.rating_count ?? 0) > 0 && (
        <span className="flex items-center gap-1 rounded border px-2 py-0.5" title={mood ? `Average rating: ${MOOD_LABEL[mood]}` : undefined}>
          {mood ? <RatingSmiley mood={mood} /> : <Smile className="size-3.5" />} {mood ? `${MOOD_LABEL[mood]} · ` : ""}Rating {p.rating_avg} / 5
        </span>
      )}
      {p.allow_timesheets && p.remaining_hours != null && (
        <span className={cn("flex items-center gap-1 rounded border px-2 py-0.5", Number(p.remaining_hours) < 0 && "text-red-600")}>
          <Timer className="size-3.5" /> {hours(p.remaining_hours)} remaining
        </span>
      )}
      {!(Number(p.rating_count ?? 0) > 0) && !(p.allow_timesheets && p.remaining_hours != null) && <span className="text-muted-foreground">nothing more yet</span>}
    </div>
  );

  if (phone)
    return (
      <div className="border-b">
        <div className="flex flex-col gap-1 px-3 py-3">
          <div className="flex items-center gap-2">
            {star}
            <Link to={to} className="min-w-0 flex-1 truncate font-semibold hover:underline">
              {p.label}
            </Link>
            <span className={cn("shrink-0 rounded px-1.5 py-0.5 text-xs font-medium", status.className)}>{status.label}</span>
          </div>
          <p className="text-sm text-muted-foreground">
            {[p.partner_name, dates.hint].filter(Boolean).join(" · ")}
          </p>
          {bar}
          <div className="flex items-center text-sm">
            <span>
              {open} {noun}
              {late > 0 && <span className="font-semibold text-red-600"> · {late} late</span>}
              {mine > 0 && <span> · {mine} mine</span>}
              {p.milestone_late && <span className="font-semibold text-red-600"> · milestone late</span>}
            </span>
            <button type="button" className="ml-auto p-2" aria-expanded={openGlance} aria-label="More figures" onClick={() => setOpenGlance((o) => !o)}>
              <ChevronDown className={cn("size-4 transition-transform", openGlance && "rotate-180")} />
            </button>
          </div>
        </div>
        {openGlance && glance}
      </div>
    );

  return (
    <div className="border-b" data-row-id={p.id}>
      <div className={cn(GRID, "px-3 py-3 text-sm")}>
        <div className="pt-0.5">{star}</div>
        <div className="min-w-0">
          <Link to={to} className="text-base font-semibold hover:underline">
            {p.label}
          </Link>
          {p.partner_name && <p className="text-muted-foreground">{p.partner_name}</p>}
          {p.privacy_visibility === "followers" && !p.partner_name && <p className="text-muted-foreground">Team members only</p>}
          {tags.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1">
              {tags.map((t) => (
                <span key={t.id} className={cn("rounded-full px-2 py-0.5 text-xs", tagClass(t.color))}>
                  {t.label}
                </span>
              ))}
            </div>
          )}
        </div>
        <div>
          <span className={cn("inline-block rounded px-1.5 py-0.5 text-xs font-medium", status.className)}>{status.label}</span>
          <p className="mt-0.5 text-muted-foreground">{updateLine}</p>
        </div>
        <div>
          {bar}
          <p className="mt-1 text-muted-foreground">
            {done} of {all} done
            {p.last_update_progress != null && p.last_update_progress !== pct && p.last_update_name ? ` · update says ${p.last_update_progress}%` : ""}
          </p>
        </div>
        <div>
          <p className="font-semibold">
            {open} {noun}
          </p>
          {late > 0 ? <p className="font-semibold text-red-600">{late} late</p> : <p className="text-muted-foreground">0 late</p>}
          {mine > 0 && <p>{mine} mine</p>}
        </div>
        <div>
          {p.allow_milestones && Number(p.milestone_count ?? 0) > 0 ? (
            <>
              <p className={cn(p.milestone_late && "font-semibold text-red-600")}>
                {p.milestone_reached_count ?? 0} / {p.milestone_count}
                {p.milestone_late ? " late" : ""}
              </p>
              {p.next_milestone_name && (
                <p className="text-muted-foreground">
                  next: {p.next_milestone_name}
                  {p.next_milestone_deadline ? `, ${longDate(p.next_milestone_deadline)}` : ""}
                </p>
              )}
            </>
          ) : (
            <p className="text-muted-foreground">—</p>
          )}
        </div>
        <div>
          <p className={cn(dates.range === "no dates" && "text-muted-foreground")}>{dates.range}</p>
          {dates.hint && <p className={cn(dates.late ? "font-semibold text-red-600" : "text-muted-foreground")}>{dates.hint}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {p.user_id ? <Avatar name={lookups.nameById.get(String(p.user_id))} ring /> : <span className="text-muted-foreground">no manager</span>}
          {team.slice(0, 4).map((id) => (
            <Avatar key={id} name={lookups.nameById.get(id)} />
          ))}
          {team.length > 4 && <span className="flex size-7 items-center justify-center rounded-full bg-muted text-[10px] font-semibold">+{team.length - 4}</span>}
        </div>
        <button type="button" className="p-1" aria-expanded={openGlance} aria-label="More figures" title="At a glance" onClick={() => setOpenGlance((o) => !o)}>
          {openGlance ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
        </button>
      </div>
      {openGlance && glance}
    </div>
  );
}
