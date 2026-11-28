import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";

// The two-click demo sign-in: with {"demoLogins": true} in /config/settings.json the sign-in page
// shows Odoo's demo accounts; a click fills in the login and password, and only Sign in signs in.

const start = vi.fn((_args: { login: string; password: string }) => ({
  done: Promise.resolve({ ok: true, value: { token: "t", uid: 6, login: "demo" } }),
  error: undefined,
}));
vi.mock("@/db", () => ({
  useDb: () => ({ reconnect: vi.fn(async () => ({})), run: { sign_in: { start } } }),
}));

function serve(body: string | null, type = "application/json") {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      body === null ? new Response("<!doctype html>", { headers: { "content-type": "text/html" } }) : new Response(body, { headers: { "content-type": type } }),
    ),
  );
}

async function renderSignIn() {
  // settings.ts loads once per page: a fresh module per test.
  vi.resetModules();
  const { SignIn } = await import("@/pages/SignIn");
  const onSignedIn = vi.fn();
  await act(async () => {
    render(<SignIn onSignedIn={onSignedIn} />);
  });
  return onSignedIn;
}

beforeEach(() => {
  start.mockClear();
  localStorage.clear();
});

describe("demo accounts on the sign-in page", () => {
  it("shows Mitchell Admin and Marc Demo when settings turn them on", async () => {
    serve('{"demoLogins": true}');
    await renderSignIn();
    expect(screen.getByText("Demo accounts")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mitchell Admin" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Marc Demo" })).toBeInTheDocument();
  });

  it("a click fills in the account without signing in; Sign in is the second click", async () => {
    serve('{"demoLogins": true}');
    const onSignedIn = await renderSignIn();
    fireEvent.click(screen.getByRole("button", { name: "Marc Demo" }));
    expect(screen.getByLabelText("Login")).toHaveValue("demo");
    expect(screen.getByLabelText("Password")).toHaveValue("demo");
    expect(start).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Mitchell Admin" }));
    expect(screen.getByLabelText("Login")).toHaveValue("admin");
    expect(screen.getByLabelText("Password")).toHaveValue("admin");
    expect(start).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    });
    expect(start).toHaveBeenCalledTimes(1);
    expect(start).toHaveBeenCalledWith({ login: "admin", password: "admin" });
    expect(onSignedIn).toHaveBeenCalledTimes(1);
  });

  it("hides them when settings say nothing", async () => {
    serve("{}");
    await renderSignIn();
    expect(screen.queryByText("Demo accounts")).not.toBeInTheDocument();
  });

  it("hides them when no settings file is mounted (the server answers with index.html)", async () => {
    serve(null);
    await renderSignIn();
    expect(screen.queryByText("Demo accounts")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Marc Demo" })).not.toBeInTheDocument();
  });
});
