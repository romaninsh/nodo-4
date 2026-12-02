import { describe, expect, it } from "vitest";
import { canSendAgain, emailStates, failureText, sendAgainOutcome, type EmailNotice } from "./email";

const n = (p: Partial<EmailNotice>): EmailNotice => ({ mail_message_id: 5203, res_partner_id: 8, recipient_name: "Joel Willis", notification_type: "email", notification_status: "sent", ...p });

describe("email envelope", () => {
  it("one state per message; failed wins over pending over sent; inbox ones don't count", () => {
    const s = emailStates([
      n({ notification_status: "sent" }),
      n({ res_partner_id: 6, recipient_name: "Marc Demo", notification_status: "exception", failure_type: "unknown", failure_reason: "server responded 503: unavailable" }),
      n({ mail_message_id: 5202, notification_status: "ready" }),
      n({ mail_message_id: 5201, notification_type: "inbox", notification_status: "sent" }),
      n({ mail_message_id: 5200, notification_status: "canceled" }),
    ]);
    expect(Object.keys(s).sort()).toEqual(["5202", "5203"]);
    expect(s["5203"]!.status).toBe("failed");
    expect(s["5203"]!.recipients.map((r) => r.name)).toEqual(["Joel Willis", "Marc Demo"]);
    expect(s["5203"]!.recipients[1]!.reason).toBe("server responded 503: unavailable");
    expect(s["5202"]!.status).toBe("pending");
  });

  it("a failure Odoo wrote without a reason reads by its type", () => {
    expect(failureText("mail_smtp", null)).toBe("The mail server couldn't be reached");
    expect(failureText("mail_email_missing", "")).toBe("No email address");
    expect(failureText("weird", undefined)).toBe("The email wasn't sent");
    expect(failureText("unknown", "  timed out ")).toBe("timed out");
  });

  it("Send again: my own failed message only", () => {
    const s = emailStates([n({ notification_status: "exception" })])["5203"];
    expect(canSendAgain(s, 3, "3")).toBe(true);
    expect(canSendAgain(s, 6, "3")).toBe(false);
    expect(canSendAgain(s, 3, "")).toBe(false);
    expect(canSendAgain(emailStates([n({})])["5203"], 3, "3")).toBe(false);
    expect(canSendAgain(undefined, 3, "3")).toBe(false);
  });

  it("the outcome toast", () => {
    expect(sendAgainOutcome({ sent: 1, failed: 0, errors: [] })).toEqual({ ok: true, text: "Email sent" });
    expect(sendAgainOutcome({ sent: 2, failed: 0, errors: [] })).toEqual({ ok: true, text: "Email sent to 2 recipients" });
    expect(sendAgainOutcome({ sent: 0, failed: 2, errors: [{ name: "Joel Willis", reason: "x" }] }).text).toBe("2 emails weren't sent: x");
    expect(sendAgainOutcome({ sent: 0, failed: 1, errors: [{ name: "Joel Willis", reason: "server responded 503: unavailable" }] })).toEqual({
      ok: false,
      text: "The email to Joel Willis wasn't sent: server responded 503: unavailable",
    });
  });
});
