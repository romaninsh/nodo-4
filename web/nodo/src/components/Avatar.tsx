import { cn } from "@/lib/utils";
import { initials } from "@/lib/format";

// The initials circle, one place (P04, shared-pieces.md #2; Odoo's avatars are files we can't
// read, Q-C4): one person, or a stack of them as the cards and lists show assignees (two shown;
// more than two: the first and "+n"). `ring` draws the card border that separates a stack.
export function Avatar({
  name,
  size = "sm",
  ring,
  muted,
  decorative,
  className,
}: {
  name: string | null | undefined;
  size?: "sm" | "md";
  ring?: boolean;
  muted?: boolean;
  decorative?: boolean; // the name is written next to it
  className?: string;
}) {
  return (
    <span
      title={decorative ? undefined : name ?? ""}
      aria-hidden={decorative || undefined}
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full font-semibold",
        size === "sm" ? "size-6 text-[10px]" : "size-8 text-xs",
        ring && "border-2 border-card",
        muted ? "bg-muted" : "bg-primary/15 text-primary",
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

export type AvatarPerson = { id: string; name: string | null };

export function AvatarStack({ people, className, max = 2 }: { people: AvatarPerson[]; className?: string; max?: number }) {
  if (!people.length) return null;
  const shown = people.length > max ? people.slice(0, max - 1) : people;
  return (
    <div className={cn("flex items-center", className)} aria-label={`Assignees: ${people.map((p) => p.name ?? "").join(", ")}`}>
      {shown.map((a) => (
        <Avatar key={a.id} name={a.name} ring className="-ml-1" />
      ))}
      {people.length > max && (
        <span className="-ml-1 flex size-6 items-center justify-center rounded-full border-2 border-card bg-muted text-[10px] font-semibold">
          +{people.length - shown.length}
        </span>
      )}
    </div>
  );
}

// Assignee ids as people sorted by name (the cards' and the lists' order).
export function peopleOf(ids: string[], nameById: Map<string, string | null>): AvatarPerson[] {
  return ids.map((id) => ({ id, name: nameById.get(id) ?? "" })).sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""));
}
