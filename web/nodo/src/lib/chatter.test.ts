import { describe, expect, it } from "vitest";
import { bubbleOf, canEdit, chatterPerms, offeredSubtypes, dayLabel, editableText, headerOf, highlight, isEmpty, mentionQuery, mentionedIn, mentionsOf, safeBody, sizeLabel, withDays, type ChatMessage } from "./chatter";

describe("chatter permissions (chunks 05 and 09)", () => {
  it("a to-do's follower keeps the list and Unfollow only", () => {
    expect(chatterPerms("follower")).toEqual({ follow: false, ownPrefs: false, manageFollowers: false, editOwn: false, pin: false, files: false, activities: false, post: true });
  });
  it("a project task's reader follows, pins and edits own messages; others' followers need a Project user", () => {
    const reader = chatterPerms("task-reader");
    expect(reader).toMatchObject({ follow: true, ownPrefs: true, editOwn: true, pin: true, manageFollowers: false });
    expect(chatterPerms("task-writer").manageFollowers).toBe(true);
    // P05: anyone who reads a task plans activities; removing a file needs a Project user
    expect(reader).toMatchObject({ activities: true, files: false, post: true });
    expect(chatterPerms("task-writer")).toMatchObject({ files: true, activities: true });
  });
  it("a project: managers everything; readers follow and pin, posting greyed out with the reason (P05 Q-H5)", () => {
    expect(Object.values(chatterPerms("project-manager")).every(Boolean)).toBe(true);
    expect(chatterPerms("project-reader")).toEqual({
      follow: true, ownPrefs: true, manageFollowers: false, editOwn: true, pin: true, files: false, activities: false, post: false,
      postReason: "Only project managers can post on this project",
    });
  });
  it("a project's preferences: generic and project subtypes, Task Waiting only with dependencies", () => {
    const rows = [
      { id: "1", label: "Messages", res_model: null, hidden: null, sequence: 0 },
      { id: "29", label: "Task Created", res_model: "project.task", hidden: true, sequence: 1 },
      { id: "40", label: "Task Created", res_model: "project.project", hidden: null, sequence: 10 },
      { id: "42", label: "Task Rating", res_model: "project.project", hidden: true, sequence: 27 },
      { id: "49", label: "Task Waiting", res_model: "project.project", hidden: false, sequence: 30, xml_name: "mt_project_task_waiting" },
      { id: "2", label: "Notes", res_model: null, hidden: null, sequence: 90 },
    ];
    expect(offeredSubtypes(rows, "project.project").map((s) => s.id)).toEqual([1, 2, 40]);
    expect(offeredSubtypes(rows, "project.project", true).map((s) => s.id)).toEqual([1, 2, 40, 49]);
    expect(offeredSubtypes(rows, "project.task").map((s) => s.id)).toEqual([1, 2]);
  });
  it("a to-do's assignee has everything", () => {
    expect(Object.values(chatterPerms("assignee")).every(Boolean)).toBe(true);
  });
});

const MENTION = `<a href="/odoo/res.partner/9" class="o_mail_redirect" data-oe-id="9" data-oe-model="res.partner" target="_blank">@Sam Newman</a>`;
const msg = (p: Partial<ChatMessage>): ChatMessage => ({
  id: "1", message_type: "comment", subtype_id: 1, subtype_label: null, author_id: 3, author_name: "Mitchell Admin",
  body: "<p>Hi</p>", date: "2026-11-28T12:00:00Z", pinned_at: null, edited: false, attachment_ids: [], ...p,
});

describe("chatter rules", () => {
  it("bubbles: mine, mentions me, others; none for notes and notices", () => {
    expect(bubbleOf(msg({}), "3")).toBe("mine");
    expect(bubbleOf(msg({ author_id: 6, body: `<p>${MENTION}</p>` }), "9")).toBe("me");
    expect(bubbleOf(msg({ author_id: 6 }), "3")).toBe("other");
    expect(bubbleOf(msg({ subtype_id: 2 }), "3")).toBeNull();
    expect(bubbleOf(msg({ message_type: "tracking" }), "3")).toBeNull();
  });
  it("header: the subtype's description, not on messages and notes", () => {
    expect(headerOf(msg({ message_type: "notification", subtype_id: 29, subtype_label: "Task Created" }))).toBe("Task Created");
    expect(headerOf(msg({ subtype_id: 2, subtype_label: null }))).toBeNull();
  });
  it("a deleted message is hidden; only my own comments can be edited", () => {
    const gone = msg({ body: `<span class="o-mail-Message-edited" data-o-datetime="2026-11-28 12:14:43"></span>` });
    expect(isEmpty(gone)).toBe(true);
    expect(canEdit(gone, "3")).toBe(false);
    expect(canEdit(msg({}), "3")).toBe(true);
    expect(canEdit(msg({ author_id: 6 }), "3")).toBe(false);
    expect(canEdit(msg({ message_type: "tracking" }), "3")).toBe(false);
  });
  it("days: Today, Yesterday, then the date", () => {
    const now = new Date("2026-11-28T15:00:00");
    expect(dayLabel("2026-11-28T09:00:00", now)).toBe("Today");
    expect(dayLabel("2026-11-27T09:00:00", now)).toBe("Yesterday");
    expect(dayLabel("2026-11-20T09:00:00", now)).toBe("Nov 20, 2026");
    const rows = withDays([{ date: "2026-11-28T10:00:00" }, { date: "2026-11-28T09:00:00" }, { date: "2026-11-27T09:00:00" }], now);
    expect(rows.filter((r) => "day" in r).length).toBe(2);
  });
  it("mentions in the composer", () => {
    expect(mentionQuery("Can you check this, @Ma", 23)).toEqual({ start: 20, query: "Ma" });
    expect(mentionQuery("mail@x", 6)).toBeNull();
    const sam = { id: "8", partner_id: "9", name: "Sam Newman", login: "sam" };
    expect(mentionedIn("Ask @Sam Newman now", [sam])).toEqual(["9"]);
    expect(mentionedIn("Ask Sam", [sam])).toEqual([]);
  });
  it("editing: a stored body back to text and its mentions", () => {
    const body = `<p>Internal: check with ${MENTION}<br>second line<span class="o-mail-Message-edited" data-o-datetime="x"></span></p>`;
    expect(editableText(body)).toBe("Internal: check with @Sam Newman\nsecond line");
    expect(mentionsOf(body)).toEqual([{ partner_id: "9", name: "Sam Newman" }]);
  });
  it("bodies: scripts and handlers go, mentions become chips, links open a new tab", () => {
    const out = safeBody(`<p onclick="x()">Hi ${MENTION} <a href="javascript:alert(1)">bad</a><script>alert(1)</script> <a href="https://example.com/">ok</a></p>`);
    expect(out).not.toContain("script");
    expect(out).not.toContain("onclick");
    expect(out).not.toContain("javascript:");
    expect(out).toContain(`<span class="mention-chip">@Sam Newman</span>`);
    expect(out).toContain(`target="_blank"`);
    expect(highlight("<p>Note with a file</p>", "file")).toBe("<p>Note with a <mark>file</mark></p>");
  });
  it("sizes", () => {
    expect(sizeLabel(34)).toBe("34 bytes");
    expect(sizeLabel(38883)).toBe("38 KB");
  });
});

// Odoo demo's compact tracking bodies (21 rows, e.g. task 30's message 1271), shown as ours.
describe("compact tracking lines", () => {
  const text = (html: string) => new DOMParser().parseFromString(`<div>${safeBody(html)}</div>`, "text/html").body.textContent;
  it("one line in a <p>", () => {
    expect(safeBody("<p>New<b>In Progress</b><i>Stage</i></p>")).toBe("<p>New → <b>In Progress</b> <i>(Stage)</i></p>");
    expect(editableText("<p>In Progress<b>Done</b><i>Stage</i></p>")).toBe("In Progress → Done (Stage)");
  });
  it("several <p> lines", () => {
    expect(text("<p>New<b>In Progress</b><i>Stage</i></p><p>Bob<b>Ann</b><i>Assignee</i></p>")).toBe("New → In Progress (Stage)Bob → Ann (Assignee)");
  });
  it("lines split by <br>", () => {
    expect(safeBody("<p>New<b>Done</b><i>Stage</i><br>1<b>3</b><i>Priority</i></p>")).toBe("<p>New → <b>Done</b> <i>(Stage)</i><br>1 → <b>3</b> <i>(Priority)</i></p>");
  });
  it("an empty value is None", () => {
    expect(text("<p><b>Dec 10</b><i>Deadline</i></p>")).toBe("None → Dec 10 (Deadline)");
    expect(text("<p>Dec 10<b></b><i>Deadline</i></p>")).toBe("Dec 10 → None (Deadline)");
  });
  it("leaves our own lines and written notes alone", () => {
    const ours = "<div>In Progress → <b>Done</b> <i>(State)</i>\n</div>";
    expect(safeBody(ours)).toBe(ours);
    const note = "<p>Please <b>read</b><i>this</i> today</p>";
    expect(safeBody(note)).toBe(note);
    expect(safeBody("<p>See <a href=\"https://x.y/\">x</a><b>now</b><i>ok</i></p>")).not.toContain("→");
  });
});
