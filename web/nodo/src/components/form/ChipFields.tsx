import { Fragment, createContext, useContext, useRef, useState, type ReactNode } from "react";
import { Settings2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/Toast";
import { TagColorPopover } from "@/components/tags/TagColorPopover";
import { useTagsApi } from "@/components/tags/TagsContext";
import { cn } from "@/lib/utils";
import { initials } from "@/lib/format";
import { tagClass } from "@/lib/palette";
import { noColleague } from "@/lib/chatter";
import { canChange, lockReason, pickerOrder, restoreColor, type NewTag, type TagOption } from "@/lib/tags";
import type { PersonOption } from "@/lib/people";

export type { PersonOption };
export type { NewTag, TagOption };

// `heading`: a small divider label shown before the option ("Other tags"); `separated`: a
// line above it ("Manage my tags…").
type Option = { key: string; label: ReactNode; pick: () => void; heading?: string; separated?: boolean };

// A text box that offers matches under it; ↑ ↓ Enter pick, Esc closes the list (and only
// the list), Backspace on an empty box removes the last chip.
function Typeahead({
  placeholder,
  options,
  text,
  setText,
  onBackspace,
  defaultOpen,
  empty,
  autoFocus,
}: {
  placeholder: string;
  options: (text: string) => Option[];
  text: string;
  setText: (t: string) => void;
  onBackspace: () => void;
  defaultOpen?: boolean;
  empty?: (text: string) => string; // shown when the typed text matches nothing
  autoFocus?: boolean;
}) {
  const big = useContext(Big);
  const [open, setOpen] = useState(!!defaultOpen);
  const [active, setActive] = useState(0);
  // Enter picks only what was typed for or moved to with ↑ ↓: in an empty box it picks
  // nobody (sharing UX review), so the surrounding form's Enter (the list cell's Save) runs.
  const [moved, setMoved] = useState(false);
  const list = open ? options(text) : [];
  const box = useRef<HTMLInputElement>(null);
  return (
    <div className="relative min-w-32 flex-1">
      <input
        ref={box}
        className={cn("w-full rounded-md border border-dashed bg-transparent px-2 text-sm outline-none focus:border-solid focus:border-ring", big ? "h-11" : "h-8")}
        placeholder={placeholder}
        value={text}
        role="combobox"
        autoFocus={autoFocus}
        aria-expanded={list.length > 0}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => (setOpen(false), setMoved(false)), 150)}
        onChange={(e) => {
          setText(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setMoved(true);
            setActive((a) => Math.min(a + 1, list.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setMoved(true);
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter" && list[active] && (text.trim() || moved)) {
            e.preventDefault();
            list[active].pick();
            setActive(0);
            setMoved(false);
          } else if (e.key === "Escape" && (open || text)) {
            e.stopPropagation();
            setOpen(false);
            setText("");
          } else if (e.key === "Backspace" && !text) {
            onBackspace();
          }
        }}
      />
      {list.length > 0 && (
        <ul role="listbox" className="absolute top-9 right-0 left-0 z-50 max-h-64 min-w-48 overflow-auto rounded-md border bg-popover p-1 shadow-md">
          {list.map((o, i) => (
            <Fragment key={o.key}>
              {o.heading && (
                <li role="presentation" className="mt-1 border-t px-2 pt-1.5 pb-0.5 text-xs text-muted-foreground">
                  {o.heading}
                </li>
              )}
              <li
                role="option"
                aria-selected={i === active}
                ref={i === active ? (el) => el?.scrollIntoView?.({ block: "nearest" }) : undefined}
                onMouseDown={(e) => {
                  e.preventDefault();
                  o.pick();
                  box.current?.focus();
                }}
                onMouseEnter={() => setActive(i)}
                className={cn("cursor-pointer rounded-sm px-2 py-2 text-sm", i === active && "bg-accent", o.separated && "mt-1 border-t")}
              >
                {o.label}
              </li>
            </Fragment>
          ))}
        </ul>
      )}
      {open && empty && text.trim() && list.length === 0 && (
        <p role="status" className="absolute top-9 right-0 left-0 z-50 min-w-48 rounded-md border bg-popover px-2 py-2 text-sm text-muted-foreground shadow-md">
          {empty(text)}
        </p>
      )}
    </div>
  );
}

// Phone sizes (44 px targets) for the chips and boxes inside a FieldRow.
const Big = createContext(false);

function Chip({ children, onRemove, removeLabel, className, struck }: { children: ReactNode; onRemove?: () => void; removeLabel: string; className?: string; struck?: boolean }) {
  const big = useContext(Big);
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border pr-1 pl-1 text-sm", big ? "h-11" : "h-8", className, struck && "line-through opacity-60")}>
      {children}
      {onRemove && (
        <button
          type="button"
          className={cn("flex items-center justify-center rounded-full hover:bg-black/10", big ? "size-11" : "size-6")}
          aria-label={removeLabel}
          title={removeLabel}
          onClick={onRemove}
          // Only a click or Space removes: Enter is the surrounding form's (sharing UX review).
          onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
        >
          <X className="size-3.5" />
        </button>
      )}
    </span>
  );
}

export function Avatar({ name }: { name: string }) {
  return <span className="flex size-6 items-center justify-center rounded-full bg-primary/15 text-[10px] font-semibold text-primary">{initials(name)}</span>;
}

function FieldRow({ label, children, phone }: { label: string; children: ReactNode; phone: boolean }) {
  return (
    <div className={cn("flex gap-3 px-4 py-1.5", phone ? "flex-col gap-1" : "items-start")}>
      <span className={cn("shrink-0 font-semibold", phone ? "" : "w-24 pt-1")}>{label}</span>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
        <Big.Provider value={phone}>{children}</Big.Provider>
      </div>
    </div>
  );
}

const matches = (text: string, ...hay: (string | null | undefined)[]) => {
  const t = text.trim().toLowerCase();
  return !t || hay.some((h) => h?.toLowerCase().includes(t));
};

// Assignees: avatar chips; internal, active people only; no Invite. Removing myself asks
// first, inline (Q-F2): the field shows me struck through until "Remove me" or "Keep me".
export function AssigneeField({
  ids,
  people,
  meId,
  confirmingSelf,
  badId,
  invalid,
  onChange,
  onRemoveSelf,
  onConfirmSelf,
  onKeepSelf,
  phone,
}: {
  ids: string[];
  people: PersonOption[];
  meId: string;
  confirmingSelf: boolean;
  badId?: string;
  invalid?: boolean;
  onChange: (ids: string[]) => void;
  onRemoveSelf: () => void;
  onConfirmSelf: () => void;
  onKeepSelf: () => void;
  phone: boolean;
}) {
  const [text, setText] = useState("");
  // The last assignee can't go: refused here, before anything is asked or sent.
  const [lastOne, setLastOne] = useState(false);
  const remove = (id: string) => {
    if (ids.length <= 1) return setLastOne(true);
    setLastOne(false);
    if (id === meId) onRemoveSelf();
    else onChange(ids.filter((x) => x !== id));
  };
  const byId = new Map(people.map((p) => [p.id, p]));
  const shown = confirmingSelf && !ids.includes(meId) ? [...ids, meId] : ids;
  return (
    <>
      <FieldRow label="Assignees" phone={phone}>
        {shown.map((id) => {
          const p = byId.get(id);
          const name = p?.name ?? `User ${id}`;
          const mine = id === meId;
          return (
            <Chip
              key={id}
              removeLabel={`Remove ${name}`}
              struck={mine && confirmingSelf}
              className={cn(id === badId && "border-2 border-destructive")}
              onRemove={confirmingSelf && mine ? undefined : () => remove(id)}
            >
              <Avatar name={name} /> {name}
            </Chip>
          );
        })}
        <Typeahead
          placeholder={ids.length ? "Add" : "Assignees"}
          empty={noColleague}
          text={text}
          setText={setText}
          onBackspace={() => {
            const last = ids.at(-1);
            if (last) remove(last);
          }}
          options={(t) =>
            people
              .filter((p) => !ids.includes(p.id) && matches(t, p.name, p.login))
              .slice(0, 8)
              .map((p) => ({
                key: p.id,
                label: (
                  <span className="flex items-center gap-2">
                    <Avatar name={p.name} /> {p.name}
                  </span>
                ),
                pick: () => {
                  onChange([...ids, p.id]);
                  setLastOne(false);
                  setText("");
                },
              }))
          }
        />
        {((invalid && !badId) || lastOne) && (
          <span role="alert" className="w-full text-sm text-destructive">
            A to-do needs at least one assignee
          </span>
        )}
      </FieldRow>
      {confirmingSelf && (
        <div role="alertdialog" aria-label="Remove yourself?" className={cn("mx-4 my-1 rounded-md border bg-accent/40 p-3 text-sm", !phone && "ml-[8.25rem]")}>
          <p>Remove yourself? The to-do leaves your board; only the other assignees keep it.</p>
          <div className="mt-2 flex gap-2">
            <Button size="sm" className={cn(phone && "h-11")} onClick={onConfirmSelf}>
              Remove me
            </Button>
            <Button size="sm" variant="outline" className={cn(phone && "h-11")} onClick={onKeepSelf}>
              Keep me
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

// A chosen tag's chip: its name opens the colour popover for people who may change the tag
// (saved at once with Undo, Q-T1/Q-T2); for others the tooltip says who may.
export function TagChip({ tag, onRemove, big }: { tag: TagOption; onRemove?: () => void; big?: boolean }) {
  const api = useTagsApi();
  const toast = useToast();
  const may = canChange(tag, api.me, api.isManager);
  const name = may ? (
    <TagColorPopover color={tag.color} label={`Colour of ${tag.label}`} restoreTo={restoreColor(tag.id)} onPick={(c) => void api.recolour(tag, c).then((e) => e && toast(e))}>
      <button type="button" className={cn("rounded-full px-1 hover:underline", big && "min-h-11")} title="Change the colour" aria-label={`${tag.label}: change the colour`}>
        {tag.label}
      </button>
    </TagColorPopover>
  ) : (
    <span title={lockReason(tag, api.me, api.isManager)}>{tag.label}</span>
  );
  return (
    <Chip removeLabel={`Remove ${tag.label}`} className={cn("border-transparent pl-1.5", tagClass(tag.color))} onRemove={onRemove}>
      {name}
    </Chip>
  );
}

// The Tags dropdown's options (picker-order.md, search-more.md): every matching tag in a
// scrolling list, tags on my to-dos first, "Other tags" before the rest; Create "<text>" when
// no tag has that name; then "Manage my tags…" (Q-T9).
export function tagOptions(
  tags: TagOption[],
  text: string,
  chosen: string[],
  pendingNames: string[],
  pick: (id: string) => void,
  create: (name: string) => void,
  manage?: () => void,
  firstHeading?: string,
): Option[] {
  const { list, firstOther } = pickerOrder(tags, text, chosen);
  const out: Option[] = list.map((x, i) => ({
    key: x.id,
    // Chunk 09: the conversion dialog names its first group ("In this project").
    heading: i === firstOther ? "Other tags" : i === 0 && firstHeading && x.onMyTodos ? firstHeading : undefined,
    label: <span className={cn("rounded-full px-2 py-0.5 text-xs", tagClass(x.color))}>{x.label}</span>,
    pick: () => pick(x.id),
  }));
  const name = text.trim();
  const lower = name.toLowerCase();
  const exists = tags.some((x) => x.label.toLowerCase() === lower) || pendingNames.some((x) => x.toLowerCase() === lower);
  if (name && !exists) out.push({ key: "~create", label: <span className="text-muted-foreground">Create "{name}"</span>, pick: () => create(name) });
  if (manage)
    out.push({
      key: "~manage",
      separated: true,
      label: (
        <span className="flex items-center gap-2 text-muted-foreground">
          <Settings2 className="size-3.5" /> Manage my tags…
        </span>
      ),
      pick: manage,
    });
  return out;
}

// Tags: colour chips; matches by name, then Create "<text>" (created when the to-do saves:
// the chip says "new" until then, Q-F3; its colour can be picked on the chip, Q-T4 B).
export function TagField({
  ids,
  newTags,
  tags,
  invalid,
  onChange,
  phone,
  defaultText,
  firstHeading,
  placeholder,
}: {
  ids: string[];
  newTags: NewTag[];
  tags: TagOption[];
  invalid?: boolean;
  onChange: (ids: string[], newTags: NewTag[]) => void;
  phone: boolean;
  defaultText?: string;
  firstHeading?: string; // the first group's heading (tags flagged onMyTodos)
  placeholder?: string;
}) {
  const api = useTagsApi();
  const [text, setText] = useState(defaultText ?? "");
  const byId = new Map(tags.map((t) => [t.id, t]));
  const chosen = ids.map((id) => byId.get(id) ?? { id, label: "…", color: 0 }).sort((a, b) => a.label.localeCompare(b.label));
  return (
    <FieldRow label="Tags" phone={phone}>
      {chosen.map((t) => (
        <TagChip key={t.id} tag={t} big={phone} onRemove={() => onChange(ids.filter((x) => x !== t.id), newTags)} />
      ))}
      {newTags.map((n) => (
        <Chip
          key={`new-${n.name}`}
          removeLabel={`Remove ${n.name}`}
          className={cn("pl-1.5", n.color ? cn("border-transparent", tagClass(n.color)) : "border-dashed")}
          onRemove={() => onChange(ids, newTags.filter((x) => x.name !== n.name))}
        >
          <TagColorPopover
            color={n.color ?? null}
            hide={false}
            label={`Colour of the new tag ${n.name}`}
            onPick={(c) => onChange(ids, newTags.map((x) => (x.name === n.name ? { ...x, color: c } : x)))}
          >
            <button type="button" className={cn("rounded-full px-1 hover:underline", phone && "min-h-11")} title="Pick its colour" aria-label={`${n.name} (new): pick its colour`}>
              {n.name} <i className="text-xs text-muted-foreground">new</i>
            </button>
          </TagColorPopover>
        </Chip>
      ))}
      <Typeahead
        placeholder={placeholder ?? "Tags"}
        text={text}
        setText={setText}
        defaultOpen={!!defaultText}
        onBackspace={() => {
          if (newTags.length) onChange(ids, newTags.slice(0, -1));
          else if (chosen.length) onChange(ids.filter((x) => x !== chosen.at(-1)!.id), newTags);
        }}
        options={(t) =>
          tagOptions(
            tags,
            t,
            ids,
            newTags.map((n) => n.name),
            (id) => {
              onChange([...ids, id], newTags);
              setText("");
            },
            (name) => {
              onChange(ids, [...newTags, { name }]);
              setText("");
            },
            api.openMyTags,
            firstHeading,
          )
        }
      />
      {invalid && <span className="w-full text-sm text-destructive">Check the tags</span>}
    </FieldRow>
  );
}

export { FieldRow };
