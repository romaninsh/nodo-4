import { useEffect, useState } from "react";
import { plainError } from "./errors";

// A project's star (P01): flips at once, the server's value takes over, and a refusal flips it
// back with the reason (the overview's rows and a board's header).
type Starrable = { is_favorite: boolean | null; toggle_favorite(): Promise<{ ok: boolean; error?: { message: string } }> };
export function useFavorite(project: Starrable | undefined, onError: (m: string) => void) {
  const [override, setOverride] = useState<boolean | undefined>();
  const server = !!project?.is_favorite;
  useEffect(() => {
    if (override !== undefined && override === server) setOverride(undefined);
  }, [server, override]);
  const favorite = override ?? server;
  async function toggle() {
    if (!project) return;
    setOverride(!favorite);
    const out = await project.toggle_favorite();
    if (!out.ok) {
      setOverride(undefined);
      onError(`Could not change your favourite: ${plainError(out.error?.message)}`);
    }
  }
  return { favorite, toggle };
}
