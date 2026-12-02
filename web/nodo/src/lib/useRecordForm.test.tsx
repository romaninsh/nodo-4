import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { useRecordForm, type SubmitResult } from "./useRecordForm";

type V = { name: string; tags: string[] };
type R = SubmitResult<keyof V>;
const same = (k: keyof V, a: unknown, b: unknown) =>
  k === "tags" ? JSON.stringify([...((a as string[]) ?? [])].sort()) === JSON.stringify([...((b as string[]) ?? [])].sort()) : (a ?? "") === (b ?? "");

let api: ReturnType<typeof useRecordForm<V>>;
function Form({ server, submit, extra }: { server: V; submit: (s: Partial<V>) => Promise<R>; extra?: boolean }) {
  api = useRecordForm<V>({ server, same, submit, extraDirty: extra, block: "path" });
  return (
    <div>
      <span data-testid="name">{api.values.name}</span>
      <span data-testid="dirty">{String(api.dirty)}</span>
      <span data-testid="save">{api.save.kind}</span>
      {api.prompt && <span>asking</span>}
    </div>
  );
}

function mount(server: V, submit: (s: Partial<V>) => Promise<R>, extra?: boolean) {
  const router = createMemoryRouter([
    { path: "/", element: <Form server={server} submit={submit} extra={extra} /> },
    { path: "/other", element: <p>other page</p> },
  ]);
  const r = render(<RouterProvider router={router} />);
  return { router, ...r };
}

describe("useRecordForm", () => {
  it("is clean until a field differs from the server", () => {
    mount({ name: "A", tags: ["1", "2"] }, async () => ({ ok: true }));
    expect(screen.getByTestId("dirty").textContent).toBe("false");
    act(() => api.change({ tags: ["2", "1"] }));
    expect(screen.getByTestId("dirty").textContent).toBe("false");
    act(() => api.change({ name: "B" }));
    expect(screen.getByTestId("dirty").textContent).toBe("true");
    expect(screen.getByTestId("save").textContent).toBe("pending");
  });

  it("sends only the changed fields and shows them until the server catches up", async () => {
    const submit = vi.fn(async () => ({ ok: true }) as R);
    mount({ name: "A", tags: [] }, submit);
    act(() => api.change({ name: "B", tags: [] }));
    await act(async () => {
      await api.flush();
    });
    expect(submit).toHaveBeenCalledWith({ name: "B" }, { name: "B", tags: [] });
    expect(screen.getByTestId("name").textContent).toBe("B");
    expect(screen.getByTestId("dirty").textContent).toBe("false");
    expect(screen.getByTestId("save").textContent).toBe("saved");
  });

  it("keeps the edits and shows the refusal", async () => {
    mount({ name: "A", tags: [] }, async () => ({ ok: false, message: "Give the task a title" }));
    act(() => api.change({ name: "" }));
    let ok = true;
    await act(async () => {
      ok = await api.flush();
    });
    expect(ok).toBe(false);
    expect(api.save).toEqual({ kind: "error", message: "Give the task a title", field: undefined, badId: undefined });
    expect(screen.getByTestId("dirty").textContent).toBe("true");
  });

  it("Discard and Alt+J drop the edits", () => {
    mount({ name: "A", tags: [] }, async () => ({ ok: true }));
    act(() => api.change({ name: "B" }));
    fireEvent.keyDown(window, { altKey: true, code: "KeyJ" });
    expect(screen.getByTestId("name").textContent).toBe("A");
  });

  it("Ctrl+S saves", async () => {
    const submit = vi.fn(async () => ({ ok: true }) as R);
    mount({ name: "A", tags: [] }, submit);
    act(() => api.change({ name: "B" }));
    await act(async () => {
      fireEvent.keyDown(window, { ctrlKey: true, code: "KeyS" });
    });
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it("changes kept outside the fields count as unsaved and are saved alone", async () => {
    const submit = vi.fn(async () => ({ ok: true }) as R);
    mount({ name: "A", tags: [] }, submit, true);
    expect(screen.getByTestId("dirty").textContent).toBe("true");
    await act(async () => {
      await api.flush();
    });
    expect(submit).toHaveBeenCalledWith({}, { name: "A", tags: [] });
  });

  it("asks before leaving the page with changes, and Discard lets the move go on", async () => {
    const { router } = mount({ name: "A", tags: [] }, async () => ({ ok: true }));
    act(() => api.change({ name: "B" }));
    await act(async () => {
      await router.navigate("/other");
    });
    expect(screen.getByText("asking")).toBeTruthy();
    await act(async () => {
      api.promptProps().onDiscard();
    });
    expect(screen.getByText("other page")).toBeTruthy();
  });

  it("leave() runs at once when clean", () => {
    mount({ name: "A", tags: [] }, async () => ({ ok: true }));
    const then = vi.fn();
    act(() => api.leave(then));
    expect(then).toHaveBeenCalled();
  });
});
