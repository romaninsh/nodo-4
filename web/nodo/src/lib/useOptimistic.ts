import { useEffect, useState } from "react";

// A value picked on a card shows at once (P04, shared-pieces.md #2: the To-do card's state and
// colour, the task card's state and colour); the server's value takes over as soon as it
// matches, and `set(undefined)` gives up on a refusal.
export function useOptimistic<T>(server: T): [T, (v: T | undefined) => void] {
  const [override, setOverride] = useState<T | undefined>();
  useEffect(() => {
    if (override !== undefined && server === override) setOverride(undefined);
  }, [server, override]);
  return [override !== undefined ? override : server, setOverride];
}
