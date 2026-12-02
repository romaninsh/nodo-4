// The email envelope on a chatter message, pure: from the message's email notifications to
// sent / sending / failed, the recipients, and why each failed. Spec:
// agents/chunks/09-convert/notes/email.md; the user's Q-V6 (Send again on a failed email).

export type EmailNotice = {
  mail_message_id: number | string | null;
  res_partner_id: number | string | null;
  recipient_name?: string | null;
  notification_type?: string | null;
  notification_status?: string | null;
  failure_type?: string | null;
  failure_reason?: string | null;
};

export type EmailRecipient = { partner_id: string; name: string; status: "sent" | "pending" | "failed"; reason?: string };
export type EmailState = { status: "sent" | "pending" | "failed"; recipients: EmailRecipient[] };

// Words for a failure Odoo recorded without a reason (its failure_type alone).
const FAILURE_WORDS: Record<string, string> = {
  mail_smtp: "The mail server couldn't be reached",
  mail_email_invalid: "The email address isn't valid",
  mail_email_missing: "No email address",
  mail_from_invalid: "The sender's address isn't valid",
  mail_from_missing: "The sender has no email address",
  mail_bounce: "The email bounced",
  mail_bl: "The address is on the blocked list",
  mail_optout: "The recipient opted out",
  mail_dup: "The same email was already sent",
  mail_spam: "The email was taken for spam",
  unknown: "The email wasn't sent",
};

export function failureText(type: string | null | undefined, reason: string | null | undefined): string {
  const r = reason?.trim();
  if (r) return r;
  return FAILURE_WORDS[type ?? "unknown"] ?? FAILURE_WORDS.unknown!;
}

function recipientStatus(s: string | null | undefined): EmailRecipient["status"] | null {
  if (s === "sent") return "sent";
  if (s === "ready" || s === "process" || s === "pending") return "pending";
  if (s === "exception" || s === "bounce") return "failed";
  return null; // canceled and others: no envelope
}

// One state per message id that has email notifications; failed wins over pending over sent.
export function emailStates(notices: readonly EmailNotice[]): Record<string, EmailState> {
  const out: Record<string, EmailState> = {};
  for (const n of notices) {
    if (n.notification_type !== "email" || n.mail_message_id == null) continue;
    const status = recipientStatus(n.notification_status);
    if (!status) continue;
    const key = String(n.mail_message_id);
    const state = (out[key] ??= { status: "sent", recipients: [] });
    state.recipients.push({
      partner_id: String(n.res_partner_id ?? ""),
      name: n.recipient_name?.trim() || "Someone",
      status,
      reason: status === "failed" ? failureText(n.failure_type, n.failure_reason) : undefined,
    });
    if (status === "failed") state.status = "failed";
    else if (status === "pending" && state.status === "sent") state.status = "pending";
  }
  for (const s of Object.values(out)) s.recipients.sort((a, b) => a.name.localeCompare(b.name));
  return out;
}

// Send again: on my own message whose email failed (Odoo shows Retry to the author only).
export const canSendAgain = (state: EmailState | undefined, authorId: number | null, myPartnerId: string) =>
  !!state && state.status === "failed" && myPartnerId !== "" && String(authorId) === myPartnerId;

// What Send again answers: ok (the toast's words), failed again (the message's red line updates
// by itself), or refused by the server before sending (`refused`: shown under the button).
export type SendOutcome = { ok: boolean; text: string; refused?: boolean };

// The toast after Send again. P01 (the user's Q-B2): send_again queues the failed recipients
// as an event (#{ queued }); the older #{ sent, failed, errors } answer is still read.
export function sendAgainOutcome(value: unknown): SendOutcome {
  const v = (value ?? {}) as { queued?: number; sent?: number; failed?: number; errors?: { name?: string; reason?: string }[] };
  if (v.queued !== undefined) return { ok: true, text: v.queued === 1 ? "We'll send it again" : `We'll send it again to ${v.queued} recipients` };
  const failed = v.failed ?? 0;
  const sent = v.sent ?? 0;
  if (failed === 0) return { ok: true, text: sent === 1 ? "Email sent" : `Email sent to ${sent} recipients` };
  const first = v.errors?.[0];
  const who = first?.name ?? "someone";
  const why = first?.reason ? `: ${first.reason}` : "";
  return { ok: false, text: failed === 1 ? `The email to ${who} wasn't sent${why}` : `${failed} emails weren't sent${why}` };
}
