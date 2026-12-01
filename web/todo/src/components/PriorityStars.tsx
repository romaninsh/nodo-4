import { useState } from "react";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { PRIORITY_LABELS } from "@/lib/format";

const LIT = "fill-amber-400 text-amber-400";

// Odoo's priority as three stars (0 none … 3 urgent), the one drawing for every place.
// - Interactive (`onChange` given): three buttons named "Medium priority" … "Urgent".
//   `onChange(next, star)`: `next` is the clicked star, or 0 when it is the lit top one (a
//   click on it clears the priority); `star` is the clicked star itself. `hover` lights the
//   stars up to the pointer. `radio` makes them a radiogroup (the calendar's quick edit), else
//   toggle buttons.
// - Read-only (no `onChange`): only the lit stars, "2 stars"; nothing for 0 (a quick add's
//   preview, the phone's day list).
export function PriorityStars({
  value,
  onChange,
  hover: hoverable,
  radio,
  disabled,
  invalid,
  className,
  buttonClassName,
  starClassName = "size-4",
  unlitClassName = "text-muted-foreground/50",
}: {
  value: number | string | null | undefined;
  onChange?: (next: number, star: number) => void;
  hover?: boolean;
  radio?: boolean;
  disabled?: boolean;
  invalid?: boolean; // the field's red ring after a refused save
  className?: string;
  buttonClassName?: string;
  starClassName?: string;
  unlitClassName?: string;
}) {
  const [hover, setHover] = useState(0);
  const n = Math.max(0, Math.min(3, Number(value || 0) || 0));
  if (!onChange) {
    if (n === 0) return null;
    return (
      <span className={cn("flex", className)} aria-label={`${n} stars`}>
        {Array.from({ length: n }, (_, i) => (
          <Star key={i} className={cn(starClassName, LIT)} />
        ))}
      </span>
    );
  }
  const lit = hoverable ? hover || n : n;
  return (
    <span
      className={cn("flex items-center", invalid && "rounded ring-2 ring-destructive", className)}
      role={radio ? "radiogroup" : "group"}
      aria-label="Priority"
      onMouseLeave={hoverable ? () => setHover(0) : undefined}
    >
      {[1, 2, 3].map((i) => (
        <button
          key={i}
          type="button"
          className={buttonClassName}
          role={radio ? "radio" : undefined}
          aria-checked={radio ? i === n : undefined}
          aria-pressed={radio ? undefined : i <= n}
          aria-label={PRIORITY_LABELS[i]}
          title={PRIORITY_LABELS[i]}
          disabled={disabled}
          onMouseEnter={hoverable ? () => setHover(i) : undefined}
          onClick={() => onChange(i === n ? 0 : i, i)}
        >
          <Star className={cn(starClassName, i <= lit ? LIT : unlitClassName)} />
        </button>
      ))}
    </span>
  );
}
