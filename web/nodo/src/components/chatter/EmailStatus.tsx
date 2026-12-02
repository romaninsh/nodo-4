import { useState } from "react";
import { Mail, MailCheck, MailWarning, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { EmailState, SendOutcome } from "@/lib/email";

const LABEL = { sent: "Email sent", pending: "Email being sent", failed: "Email not sent" } as const;

// The envelope beside a message's time, as Odoo's: green when its email went, grey while it
// is on its way, red when it failed; click for each recipient and the reason.
export function EmailEnvelope({ state, phone }: { state: EmailState; phone: boolean }) {
  const Icon = state.status === "sent" ? MailCheck : state.status === "failed" ? MailWarning : Mail;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={LABEL[state.status]}
          title={LABEL[state.status]}
          className={cn(
            "inline-flex items-center self-center rounded",
            phone && "min-h-9 min-w-9 justify-center",
            state.status === "sent" ? "text-green-700" : state.status === "failed" ? "text-destructive" : "text-muted-foreground",
          )}
        >
          <Icon className="size-3.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-2 text-sm">
        <p className="mb-1 font-semibold">{LABEL[state.status]}</p>
        <ul className="space-y-1">
          {state.recipients.map((r) => (
            <li key={r.partner_id}>
              <span className={cn(r.status === "failed" && "text-destructive")}>{r.name}</span>
              <span className="text-muted-foreground"> · {r.status === "sent" ? "sent" : r.status === "pending" ? "sending" : "not sent"}</span>
              {r.reason && <p className="text-xs text-muted-foreground">{r.reason}</p>}
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

// Under a failed message: who didn't get it and why, and (for its author) Send again.
export function EmailFailure({ state, onSendAgain, phone }: { state: EmailState; onSendAgain?: () => Promise<SendOutcome>; phone: boolean }) {
  const [busy, setBusy] = useState(false);
  // Only a refusal needs words here: a send that failed again updates the line above itself.
  const [note, setNote] = useState<SendOutcome | undefined>();
  const failed = state.recipients.filter((r) => r.status === "failed");
  if (!failed.length) return null;
  const who = failed.map((r) => r.name).join(", ");
  const why = failed[0]!.reason;
  async function again() {
    if (!onSendAgain) return;
    setBusy(true);
    setNote(undefined);
    const out = await onSendAgain();
    setBusy(false);
    setNote(out);
  }
  return (
    <div role="status" className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-destructive/40 bg-destructive/5 px-2 py-1 text-xs">
      <MailWarning className="size-3.5 text-destructive" />
      <span>
        The email to <b>{who}</b> wasn't sent{why ? `: ${why}` : ""}
      </span>
      {onSendAgain && (
        <Button size="sm" variant="outline" className={cn("h-7 gap-1", phone && "h-10")} disabled={busy} onClick={() => void again()}>
          <RotateCw className={cn("size-3.5", busy && "animate-spin")} /> {busy ? "Sending…" : "Send again"}
        </Button>
      )}
      {note?.refused && <span className="w-full text-destructive">{note.text}</span>}
    </div>
  );
}
