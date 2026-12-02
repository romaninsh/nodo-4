import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render } from "@testing-library/react";
import { useLongPress } from "./useLongPress";

function Target({ onLong }: { onLong: () => void }) {
  const press = useLongPress(onLong);
  return <div data-testid="t" {...press} />;
}

// jsdom has no PointerEvent: a MouseEvent carrying pointerType does for React's handlers.
function pointer(el: Element, type: string, init: { pointerType?: string; clientX?: number; clientY?: number }) {
  const e = new MouseEvent(type, { bubbles: true, clientX: init.clientX ?? 0, clientY: init.clientY ?? 0 });
  Object.defineProperty(e, "pointerType", { value: init.pointerType ?? "touch" });
  fireEvent(el, e);
}

describe("long press", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("a touch held 500 ms opens it", () => {
    const onLong = vi.fn();
    const { getByTestId } = render(<Target onLong={onLong} />);
    pointer(getByTestId("t"), "pointerdown", { clientX: 10, clientY: 10 });
    vi.advanceTimersByTime(499);
    expect(onLong).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onLong).toHaveBeenCalledTimes(1);
  });

  it("lifting the finger early does nothing", () => {
    const onLong = vi.fn();
    const { getByTestId } = render(<Target onLong={onLong} />);
    pointer(getByTestId("t"), "pointerdown", {});
    vi.advanceTimersByTime(300);
    pointer(getByTestId("t"), "pointerup", {});
    vi.advanceTimersByTime(500);
    expect(onLong).not.toHaveBeenCalled();
  });

  it("moving (scrolling) cancels it; a small tremor doesn't", () => {
    const onLong = vi.fn();
    const { getByTestId } = render(<Target onLong={onLong} />);
    const el = getByTestId("t");
    pointer(el, "pointerdown", { clientX: 10, clientY: 10 });
    pointer(el, "pointermove", { clientX: 14, clientY: 13 });
    vi.advanceTimersByTime(500);
    expect(onLong).toHaveBeenCalledTimes(1);

    pointer(el, "pointerdown", { clientX: 10, clientY: 10 });
    pointer(el, "pointermove", { clientX: 10, clientY: 40 });
    vi.advanceTimersByTime(600);
    expect(onLong).toHaveBeenCalledTimes(1);
  });

  it("the mouse is left alone", () => {
    const onLong = vi.fn();
    const { getByTestId } = render(<Target onLong={onLong} />);
    pointer(getByTestId("t"), "pointerdown", { pointerType: "mouse" });
    vi.advanceTimersByTime(800);
    expect(onLong).not.toHaveBeenCalled();
  });
});
