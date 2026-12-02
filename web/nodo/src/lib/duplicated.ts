import { createContext, useContext } from "react";

// After Duplicate (card ⋮, the list's Actions, the panel's ⋮): the copies' ids. The shell opens
// the first copy's panel with its title selected, says how many were made, and scrolls the board
// to the copy and highlights it when the panel closes (the user's finding, 2026-11-28).
export const DuplicatedContext = createContext<(ids: string[]) => void>(() => {});
export const useDuplicated = () => useContext(DuplicatedContext);
