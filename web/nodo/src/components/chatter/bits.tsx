import { Avatar as Circle } from "@/components/Avatar";

// The chatter's initials (the name is written beside it): the shared circle (P04).
export function Avatar({ name, small }: { name: string; small?: boolean }) {
  return <Circle name={name} size={small ? "sm" : "md"} decorative />;
}

// The phone sheet lives in components/Sheet.tsx (P04 review #4); kept here for its importers.
export { Sheet, SheetItem } from "@/components/Sheet";
