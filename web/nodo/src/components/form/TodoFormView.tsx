import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { FormValues, SaveState } from "@/lib/todoForm";
import { PanelHeader, PhonePager, type Pager } from "./PanelHeader";
import type { MenuProps } from "./TodoMenu";
import { StageBar, type StageOption } from "./StageBar";
import { TitleRow } from "./TitleRow";
import { AssigneeField, TagField, type PersonOption, type TagOption } from "./ChipFields";
import { DeadlineField } from "./DeadlineField";
import { DescriptionEditor } from "./DescriptionEditor";

// Narrow containers (a phone, or the gallery's phone frame) get the phone layout.
export function usePhone(ref: React.RefObject<HTMLElement | null>, force?: boolean) {
  const [phone, setPhone] = useState(force ?? false);
  useLayoutEffect(() => {
    if (force !== undefined || !ref.current) return;
    const el = ref.current;
    const ro = new ResizeObserver(() => setPhone(el.clientWidth < 560));
    ro.observe(el);
    setPhone(el.clientWidth < 560);
    return () => ro.disconnect();
  }, [ref, force]);
  return force ?? phone;
}

export type FormViewProps = {
  isNew: boolean;
  values: FormValues;
  archived: boolean;
  save: SaveState;
  stages: StageOption[];
  people: PersonOption[];
  tags: TagOption[];
  meId: string;
  confirmingSelf: boolean;
  dirty: boolean; // there are changes Save would send (Q-F1: saved only with Save)
  pager?: Pager;
  menu?: MenuProps;
  onChange: (patch: Partial<FormValues>) => void;
  onRemoveSelf: () => void;
  onConfirmSelf: () => void;
  onKeepSelf: () => void;
  onDiscard: () => void;
  onSave: () => void;
  onClose: () => void;
  phone?: boolean; // forced by the gallery; else measured
  onNew?: () => void;
  focusTitle?: number; // changes when the cursor should go to the title (new, quick add's Edit)
  selectTitle?: boolean; // the title is selected too (a copy just made by Duplicate)
  editorKey?: string;
  // Gallery only: show a picker open.
  demo?: { tagText?: string; deadlineOpen?: boolean; moreOpen?: boolean };
  // The chatter (chunk 03): under the form (`below`, scrolls with it) or as a right-hand
  // column on a wide window (`aside`, scrolls on its own); its button in the top bar.
  below?: ReactNode;
  aside?: ReactNode;
  chatter?: { open: boolean; onToggle: () => void };
  // A follower who isn't an assignee (chunk 05, Q-S1 A): the strip, every field disabled, no
  // stage bar, Save or menu; the chatter stays usable.
  readOnly?: boolean;
};

export const FOLLOWER_NOTE = "You follow this to-do but aren't on it. Only its assignees can change it.";

// The whole form, as the panel and the phone screen show it (presentational: values in,
// changes out). Spec: agents/chunks/02-form/mockups/form-panel.html, form-phone.html.
export function TodoFormView(p: FormViewProps) {
  const root = useRef<HTMLDivElement>(null);
  const phone = usePhone(root, p.phone);
  const v = p.values;
  const err = p.save.kind === "error" ? p.save : undefined;
  const titleMissing = err?.field === "name" && !v.name.trim();
  return (
    <div ref={root} className="flex h-full min-h-0 flex-col bg-card">
      <PanelHeader
        title={v.name}
        isNew={p.isNew}
        save={p.save}
        dirty={p.dirty}
        onSave={p.onSave}
        onDiscard={p.onDiscard}
        onClose={p.onClose}
        pager={p.isNew || p.readOnly ? undefined : p.pager}
        menu={p.isNew || p.readOnly ? undefined : p.menu}
        phone={phone}
        onNew={p.isNew || p.readOnly ? undefined : p.onNew}
        chatter={phone ? undefined : p.chatter}
        readOnly={p.readOnly}
      />
      {phone && err && (
        <div role="alert" className="m-2 rounded-md border-2 border-destructive p-3 text-sm">
          Not saved: {err.message}

        </div>
      )}
      <div className="flex min-h-0 flex-1">
      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto pb-4">
        {p.readOnly && (
          <p role="note" className="mx-4 mt-3 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            {FOLLOWER_NOTE}
          </p>
        )}
        {!p.readOnly && (
          <StageBar
            stages={p.stages}
            current={v.stage_id}
            onPick={(id) => p.onChange({ stage_id: id })}
            phone={phone}
            invalid={err?.field === "stage_id"}
            defaultMoreOpen={p.demo?.moreOpen}
          />
        )}
        <fieldset disabled={p.readOnly} aria-label={p.readOnly ? "To-do (read-only)" : undefined} className="m-0 min-w-0 border-0 p-0">
        <TitleRow
          name={v.name}
          priority={v.priority}
          done={v.done}
          archived={p.archived}
          invalid={titleMissing}
          invalidField={err?.field}
          onChange={p.onChange}
          phone={phone}
          focusToken={p.phone === undefined /* not in the gallery */ ? p.focusTitle : undefined}
          selectTitle={p.selectTitle}
        />
        <div className="mt-3 flex flex-col gap-1">
          <AssigneeField
            ids={v.user_ids}
            people={p.people}
            meId={p.meId}
            confirmingSelf={p.confirmingSelf}
            badId={err?.field === "user_ids" ? err.badId : undefined}
            invalid={err?.field === "user_ids"}
            onChange={(ids) => p.onChange({ user_ids: ids })}
            onRemoveSelf={p.onRemoveSelf}
            onConfirmSelf={p.onConfirmSelf}
            onKeepSelf={p.onKeepSelf}
            phone={phone}
          />
          <TagField
            ids={v.tag_ids}
            newTags={v.new_tags}
            tags={p.tags}
            invalid={err?.field === "tag_ids"}
            onChange={(ids, newTags) => p.onChange({ tag_ids: ids, new_tags: newTags })}
            phone={phone}
            defaultText={p.demo?.tagText}
          />
          <DeadlineField value={v.date_deadline} onChange={(d) => p.onChange({ date_deadline: d })} phone={phone} defaultOpen={p.demo?.deadlineOpen} />
        </div>
        </fieldset>
        <DescriptionEditor key={p.editorKey} value={v.description} onChange={(html) => p.onChange({ description: html })} phone={phone} readOnly={p.readOnly} />
        {p.below && <div className="mt-4 border-t-2">{p.below}</div>}
      </div>
      {p.aside && <aside aria-label="Chatter column" className="min-h-0 w-[400px] shrink-0 overflow-y-auto border-l-2">{p.aside}</aside>}
      </div>
      {phone && !p.isNew && <PhonePager pager={p.pager} />}
    </div>
  );
}

function Note({ children }: { children: ReactNode }) {
  return <div role="alert" className="mx-4 my-2 rounded-md border bg-accent/40 p-3 text-sm">{children}</div>;
}

// Opened by link, but not mine (any more) or deleted.
export function TodoGone({ onBack, phone }: { onBack: () => void; phone?: boolean }) {
  return (
    <div className="flex h-full flex-col bg-card">
      <div className="flex items-center border-b px-3 py-2">
        <h2 className="font-semibold">To-dos</h2>
      </div>
      <Note>
        <p>This to-do isn't on your board. It may have been deleted, or you are no longer assigned to it.</p>
        <Button size="sm" className={cn("mt-2", phone && "h-11")} onClick={onBack}>
          Back to the board
        </Button>
      </Note>
    </div>
  );
}

export function TodoLoading() {
  return (
    <div className="flex h-full flex-col bg-card">
      <div className="h-12 border-b" />
      <p className="p-4 text-muted-foreground">Loading…</p>
    </div>
  );
}
