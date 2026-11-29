import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { ChevronLeft, Star, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FieldRow, TagField, type NewTag, type TagOption } from "@/components/form/ChipFields";
import { joinDeadline, splitDeadline } from "@/lib/calendar";
import { PRIORITY_LABELS } from "@/lib/format";
import { cn } from "@/lib/utils";

// The values the calendar's edit form changes; OK sends the changed ones in one save_todo.
export type QuickValues = {
  name: string;
  done: boolean;
  date_deadline: string | null;
  priority: string;
  tag_ids: string[];
  new_tags: NewTag[];
  stage_id: string | null;
};
export type QuickField = keyof QuickValues;

// A to-do clicked on the calendar opens here, straight in edit mode (Q-K7): done tick, title,
// deadline, stars, tags, column; OK, Cancel, More…, Delete. Nothing is written until OK.
// Spec: agents/chunks/08-calendar/notes/popover.md, "Our design"; mockups/calendar.html 1, 1b, 5.
export function QuickEditForm({
  values,
  color,
  stages,
  tags,
  phone,
  saving,
  error,
  back,
  onChange,
  onOk,
  onCancel,
  onMore,
  onDelete,
}: {
  values: QuickValues;
  color: { strong: string; light: string };
  stages: { id: string; name: string }[];
  tags: TagOption[];
  phone: boolean;
  saving?: boolean;
  error?: { message: string; field?: QuickField };
  back?: { label: string; onBack: () => void }; // the year's day list: "‹ Dec 2"
  onChange: (patch: Partial<QuickValues>) => void;
  onOk: () => void;
  onCancel: () => void;
  onMore: () => void;
  onDelete: () => void;
}) {
  const titleRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    titleRef.current?.focus();
    titleRef.current?.select();
  }, []);
  const { date, time } = splitDeadline(values.date_deadline);
  const priority = Number(values.priority || "0");
  const bad = (f: QuickField) => error?.field === f;
  const onKeys = (e: KeyboardEvent) => {
    if ((e.key === "s" || e.key === "S") && (e.ctrlKey || e.metaKey || e.altKey)) {
      e.preventDefault();
      if (!saving) onOk();
    }
  };
  const big = phone ? "h-11" : "h-8";

  return (
    <div className="text-sm" onKeyDown={onKeys}>
      {back && (
        <button type="button" className="flex items-center gap-1 px-3 pt-2 text-xs text-muted-foreground hover:underline" onClick={back.onBack}>
          <ChevronLeft className="size-3.5" /> {back.label}
        </button>
      )}
      <div className="flex items-center gap-2 px-3 py-2" style={{ background: color.light, borderLeft: `5px solid ${color.strong}` }}>
        <button
          type="button"
          role="checkbox"
          aria-checked={values.done}
          aria-label={values.done ? "Done: click to reopen" : "Mark as done"}
          title={values.done ? "Done" : "Mark as done"}
          disabled={saving}
          className={cn("flex shrink-0 items-center justify-center rounded-full border-2 border-foreground/70 bg-background", phone ? "size-7" : "size-5", values.done && "border-green-700 bg-green-600 text-white")}
          onClick={() => onChange({ done: !values.done })}
        >
          {values.done && <span className="text-xs leading-none">✓</span>}
        </button>
        <Input
          ref={titleRef}
          aria-label="Title"
          aria-invalid={bad("name") || undefined}
          className={cn("flex-1 bg-background font-semibold", big, bad("name") && "border-2 border-destructive")}
          value={values.name}
          disabled={saving}
          onChange={(e) => onChange({ name: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !saving) {
              e.preventDefault();
              onOk();
            }
          }}
        />
        <button type="button" aria-label="Close" title="Close" className="flex size-8 shrink-0 items-center justify-center rounded hover:bg-background/60" onClick={onCancel}>
          <X className="size-4" />
        </button>
      </div>
      {error && <p role="alert" className="px-4 pt-2 text-sm text-destructive">{error.message}</p>}
      <div className="py-2">
        <Row label="Deadline" phone={phone}>
          <Input
            type="date"
            aria-label="Deadline date"
            aria-invalid={bad("date_deadline") || undefined}
            className={cn("w-40", big, bad("date_deadline") && "border-destructive")}
            value={date}
            disabled={saving}
            onChange={(e) => onChange({ date_deadline: e.target.value ? joinDeadline(e.target.value, time) ?? values.date_deadline : null })}
          />
          <Input
            type="time"
            aria-label="Deadline time"
            className={cn("w-28", big)}
            value={time}
            disabled={saving || !date}
            onChange={(e) => onChange({ date_deadline: joinDeadline(date, e.target.value) })}
          />
          {date && (
            <button type="button" className="text-xs underline" disabled={saving} onClick={() => onChange({ date_deadline: null })}>
              Clear
            </button>
          )}
        </Row>
        <Row label="Priority" phone={phone}>
          <span className="flex" role="radiogroup" aria-label="Priority">
            {[1, 2, 3].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={priority === n}
                aria-label={PRIORITY_LABELS[n]}
                title={PRIORITY_LABELS[n]}
                disabled={saving}
                className={cn("flex items-center justify-center", phone ? "size-11" : "size-7")}
                // Clicking the lit star again lowers the priority to none.
                onClick={() => onChange({ priority: priority === n ? "0" : String(n) })}
              >
                <Star className={cn(phone ? "size-6" : "size-5", n <= priority ? "fill-amber-400 text-amber-400" : "text-muted-foreground")} />
              </button>
            ))}
          </span>
        </Row>
        <TagField ids={values.tag_ids} newTags={values.new_tags} tags={tags} phone={phone} invalid={bad("tag_ids")} onChange={(ids, newTags) => onChange({ tag_ids: ids, new_tags: newTags })} />
        <Row label="Column" phone={phone}>
          <select
            aria-label="Column"
            className={cn("rounded-md border bg-background px-2", big, bad("stage_id") && "border-destructive")}
            value={values.stage_id ?? ""}
            disabled={saving}
            onChange={(e) => onChange({ stage_id: e.target.value || null })}
          >
            {stages.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Row>
      </div>
      <div className={cn("flex flex-wrap gap-2 border-t px-3 py-2", phone && "pb-4")}>
        <Button size={phone ? "lg" : "sm"} className={phone ? "flex-1" : ""} disabled={saving} onClick={onOk}>
          {saving ? "Saving…" : "OK"}
        </Button>
        <Button size={phone ? "lg" : "sm"} variant="outline" className={phone ? "flex-1" : ""} disabled={saving} onClick={onCancel}>
          Cancel
        </Button>
        {!phone && <span className="flex-1" />}
        <div className={cn("flex gap-2", phone && "w-full")}>
          <Button size={phone ? "lg" : "sm"} variant="outline" className={phone ? "flex-1" : ""} disabled={saving} onClick={onMore} title="Open the full to-do with its chatter">
            More…
          </Button>
          <Button size={phone ? "lg" : "sm"} variant="outline" className={cn("border-destructive text-destructive hover:bg-destructive/10", phone && "flex-1")} disabled={saving} onClick={onDelete}>
            Delete
          </Button>
        </div>
      </div>
    </div>
  );
}

function Row({ label, phone, children }: { label: string; phone: boolean; children: ReactNode }) {
  return (
    <FieldRow label={label} phone={phone}>
      {children}
    </FieldRow>
  );
}
