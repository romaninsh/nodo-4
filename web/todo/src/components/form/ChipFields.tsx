import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { initials, tagClass } from "@/lib/format";
import { noColleague } from "@/lib/chatter";

export type PersonOption = { id: string; name: string; login: string };
export type TagOption = { id: string; label: string; color: number | null };

type Option = { key: string; label: ReactNode; pick: () => void };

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
            <li
              key={o.key}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                o.pick();
                box.current?.focus();
              }}
              onMouseEnter={() => setActive(i)}
              className={cn("cursor-pointer rounded-sm px-2 py-2 text-sm", i === active && "bg-accent")}
            >
              {o.label}
            </li>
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

// Tags: colour chips; matches by name, then Create "<text>" (created when the to-do saves:
// the chip says "new" until then, Q-F3).
export function TagField({
  ids,
  newTags,
  tags,
  invalid,
  onChange,
  phone,
  defaultText,
}: {
  ids: string[];
  newTags: string[];
  tags: TagOption[];
  invalid?: boolean;
  onChange: (ids: string[], newTags: string[]) => void;
  phone: boolean;
  defaultText?: string;
}) {
  const [text, setText] = useState(defaultText ?? "");
  const byId = new Map(tags.map((t) => [t.id, t]));
  const chosen = ids.map((id) => byId.get(id) ?? { id, label: "…", color: 0 }).sort((a, b) => a.label.localeCompare(b.label));
  return (
    <FieldRow label="Tags" phone={phone}>
      {chosen.map((t) => (
        <Chip key={t.id} removeLabel={`Remove ${t.label}`} className={cn("border-transparent pl-2.5", tagClass(t.color))} onRemove={() => onChange(ids.filter((x) => x !== t.id), newTags)}>
          {t.label}
        </Chip>
      ))}
      {newTags.map((n) => (
        <Chip key={`new-${n}`} removeLabel={`Remove ${n}`} className="border-dashed pl-2.5" onRemove={() => onChange(ids, newTags.filter((x) => x !== n))}>
          {n} <i className="text-xs text-muted-foreground">new</i>
        </Chip>
      ))}
      <Typeahead
        placeholder="Tags"
        text={text}
        setText={setText}
        defaultOpen={!!defaultText}
        onBackspace={() => {
          if (newTags.length) onChange(ids, newTags.slice(0, -1));
          else if (chosen.length) onChange(ids.filter((x) => x !== chosen.at(-1)!.id), newTags);
        }}
        options={(t) => {
          const hits: Option[] = tags
            .filter((x) => !ids.includes(x.id) && matches(t, x.label))
            .slice(0, 8)
            .map((x) => ({
              key: x.id,
              label: <span className={cn("rounded-full px-2 py-0.5 text-xs", tagClass(x.color))}>{x.label}</span>,
              pick: () => {
                onChange([...ids, x.id], newTags);
                setText("");
              },
            }));
          const name = t.trim();
          const exists = tags.some((x) => x.label.toLowerCase() === name.toLowerCase()) || newTags.some((x) => x.toLowerCase() === name.toLowerCase());
          if (name && !exists)
            hits.push({
              key: "~create",
              label: <span className="text-muted-foreground">Create "{name}"</span>,
              pick: () => {
                onChange(ids, [...newTags, name]);
                setText("");
              },
            });
          return hits;
        }}
      />
      {invalid && <span className="w-full text-sm text-destructive">Check the tags</span>}
    </FieldRow>
  );
}

export { FieldRow };
