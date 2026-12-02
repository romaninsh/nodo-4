import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { plainError } from "@/lib/errors";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { useDb } from "../db";
import { auth } from "../auth";
import { useSettings } from "../settings";

/** Odoo's demo accounts, offered only when /config/settings.json turns `demoLogins` on. */
export const DEMO_ACCOUNTS = [
  { name: "Mitchell Admin", login: "admin", password: "admin" },
  { name: "Marc Demo", login: "demo", password: "demo" },
];

export function SignIn({ notice, onSignedIn }: { notice?: string; onSignedIn: () => void }) {
  const db = useDb();
  const { demoLogins } = useSettings();
  const [login, setLogin] = useState(auth.login());
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>(notice);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    auth.clear();
    // A stale token leaves the socket refused: connect anonymously first.
    await db.reconnect();
    const run = db.run.sign_in.start({ login: login.trim(), password });
    const out = await run.done;
    if (!out.ok) {
      setBusy(false);
      setError(plainError(run.error?.message, "Wrong login or password"));
      return;
    }
    const v = out.value as { token: string; uid: number; login: string };
    auth.save(v.token, v.uid, v.login);
    await db.reconnect();
    setBusy(false);
    onSignedIn();
  }

  return (
    <div className="flex min-h-dvh items-center justify-center p-4">
      <Card className="w-full max-w-sm p-6">
        <h1 className="mb-1 text-xl font-semibold">To-do</h1>
        <p className="mb-5 text-sm text-muted-foreground">Sign in with your company login.</p>
        <form onSubmit={submit} className="space-y-3">
          <label className="block text-sm font-medium">
            Login
            <Input className="mt-1 h-11" autoComplete="username" value={login} onChange={(e) => setLogin(e.target.value)} autoFocus />
          </label>
          <label className="block text-sm font-medium">
            Password
            <Input className="mt-1 h-11" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" size="lg" className="w-full" disabled={busy || !login || !password}>
            {busy ? "Signing in…" : "Sign in"}
          </Button>
        </form>
        {demoLogins && (
          // One click fills in the account; Sign in is the second.
          <div className="mt-5 border-t pt-4">
            <p className="mb-2 text-sm text-muted-foreground">Demo accounts</p>
            <div className="flex flex-wrap gap-2">
              {DEMO_ACCOUNTS.map((a) => (
                <Button
                  key={a.login}
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-full"
                  title={`Fill in ${a.login} / ${a.password}`}
                  onClick={() => {
                    setLogin(a.login);
                    setPassword(a.password);
                    setError(undefined);
                  }}
                >
                  {a.name}
                </Button>
              ))}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
