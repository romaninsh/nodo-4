import { useCallback, useEffect, useRef } from "react";

// A long press with pointer events: touch or pen held ~500 ms without moving more than a few
// pixels calls `onLongPress`; lifting, cancelling or moving first does nothing. The mouse is
// left alone (it has hover and right-click). Spread the handlers on the element.
export function useLongPress(onLongPress: () => void, { ms = 500, tolerance = 10, enabled = true } = {}) {
  const timer = useRef<number | undefined>(undefined);
  const start = useRef<{ x: number; y: number } | undefined>(undefined);
  const fired = useRef(false);
  const cb = useRef(onLongPress);
  cb.current = onLongPress;

  const cancel = useCallback(() => {
    if (timer.current !== undefined) window.clearTimeout(timer.current);
    timer.current = undefined;
    start.current = undefined;
  }, []);
  useEffect(() => cancel, [cancel]);

  return {
    onPointerDown: (e: React.PointerEvent) => {
      if (!enabled || e.pointerType === "mouse") return;
      fired.current = false;
      start.current = { x: e.clientX, y: e.clientY };
      timer.current = window.setTimeout(() => {
        timer.current = undefined;
        fired.current = true;
        cb.current();
      }, ms);
    },
    onPointerMove: (e: React.PointerEvent) => {
      const s = start.current;
      if (!s) return;
      if (Math.abs(e.clientX - s.x) > tolerance || Math.abs(e.clientY - s.y) > tolerance) cancel();
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    // The long press opened the sheet: no context menu or text selection on top of it.
    onContextMenu: (e: React.MouseEvent) => {
      if (enabled && (fired.current || timer.current !== undefined)) e.preventDefault();
    },
  };
}
