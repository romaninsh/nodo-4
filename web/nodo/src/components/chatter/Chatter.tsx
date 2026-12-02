import { useEffect, useRef, useState, type ReactNode } from "react";
import { plainError } from "@/lib/errors";
import { observer, useCollection, useWindow } from "@vantage-ui/client/react";
import { chatterPerms, filterWhere, type ChatFile, type ChatMessage, type Person, type Reaction, type SearchFilter } from "@/lib/chatter";
import { idList } from "@/lib/format";
import { useDb } from "../../db";
import type { Chatter as ChatterRow } from "../../vantage.gen";
import { ChatterView } from "./ChatterView";
import { useActivityHub } from "../activities/ActivityHub";
import { ChatterActivities, TaskActivities } from "../activities/live";
import { isMac } from "@/lib/activities";
import { emailStates, sendAgainOutcome, type SendOutcome } from "@/lib/email";
import type { ChatterActions, ChatterData, Draft, Follower, Subtype } from "./types";
import { COLLEAGUE_WHERE } from "@/lib/people";

const PAGE = 30; // Odoo loads 30 messages at a time
const NONE = [-1]; // an `in` list that matches nothing
// The chatter actions on `todo_detail`, the record to-dos and project tasks share (chunks 05
// and 09); files and activities stay on `todos` (to-dos only).
const DETAIL_ACTIONS = new Set([
  "post_message", "react", "toggle_bookmark", "mark_read", "mark_unread", "unfollow", "send_again",
  "follow", "add_followers", "remove_follower", "set_follower_subtypes", "edit_message", "delete_message", "pin_message", "unpin_message",
]);

// follower: I follow the to-do but am not an assignee (chunk 05, Q-S1 A). task: a project
// task's chatter (chunk 09); canWrite = Odoo lets me write it (a Project user).
type Props = { todoId: string; uid: number; draft: Draft; onDraft: (d: Draft) => void; phone: boolean; follower?: boolean; task?: { canWrite: boolean } };
type Search = { term: string; filter: SearchFilter };

const toChat = (r: ChatterRow): ChatMessage => ({
  id: r.id,
  message_type: r.message_type ?? "comment",
  subtype_id: r.subtype_id,
  subtype_label: r.subtype_label,
  author_id: r.author_id,
  author_name: r.author_name ?? "",
  body: r.body ?? "",
  date: r.date ?? new Date(0).toISOString(),
  pinned_at: r.pinned_at,
  edited: !!r.edited,
  attachment_ids: idList(r.attachment_ids),
});

// The chatter of one to-do, read live from the API (chatter, files, followers, reactions…);
// every write is a `todos` row action. Spec: agents/chunks/03-chatter/notes/*.md.
export const Chatter = observer((p: Props) => {
  const [search, setSearch] = useState<Search | undefined>();
  return search ? (
    <SearchResults todoId={p.todoId} search={search}>
      {(s) => <Core {...p} search={s} onSearch={setSearch} />}
    </SearchResults>
  ) : (
    <Core {...p} onSearch={setSearch} />
  );
});

// Search runs on the server: the body (LIKE) and the kind of message.
const SearchResults = observer(({ todoId, search, children }: { todoId: string; search: Search; children: (s: ChatterData["search"]) => ReactNode }) => {
  const db = useDb();
  const where: Record<string, unknown> = { res_id: Number(todoId), ...filterWhere(search.filter) };
  // `like` matches the words anywhere, ignoring case (as Odoo's ilike).
  if (search.term.trim()) where.body = { like: search.term.trim() };
  const found = useCollection(db.chatter.where(where as never).sort("date", "desc"));
  return <>{children({ term: search.term, filter: search.filter, results: found.items.map(toChat), loading: found.loadState === "loading" })}</>;
});

const Core = observer(({ todoId, uid, draft, onDraft, phone, follower: todoFollower, task, search, onSearch }: Props & { search?: ChatterData["search"]; onSearch: (s: Search | undefined) => void }) => {
  const db = useDb();
  const perms = chatterPerms(task ? (task.canWrite ? "task-writer" : "task-reader") : todoFollower ? "follower" : "assignee");
  // No activities or file changes from here: a to-do's follower, or any project task (Project area).
  const follower = !perms.activities;
  const hub = useActivityHub();
  const tid = Number(todoId);
  const [count, setCount] = useState(PAGE);
  const [attempt, setAttempt] = useState(0);

  // Messages, newest first, a window that grows by 30 as the list scrolls.
  const page = useWindow(db.chatter.where({ res_id: tid }).sort("date", "desc"), 0, count + attempt);
  const rows = page.items.filter((r): r is ChatterRow => !!r);
  const messages = rows.map(toChat);
  const ids = rows.length ? rows.map((r) => Number(r.id)) : NONE;
  const pinned = useCollection(db.chatter.where({ res_id: tid, pinned_at: { gt: "1970-01-01T00:00:00Z" } } as never).sort("pinned_at", "desc"));

  const people = useCollection(db.people.where(COLLEAGUE_WHERE).sort("login", "asc"));
  const colleagues: Person[] = people.items.map((x) => ({ id: x.id, partner_id: String(x.partner_id), name: x["partner.name"] ?? x.login ?? x.id, login: x.login ?? "" }));
  const me = colleagues.find((c) => c.id === String(uid));
  const myPartner = me?.partner_id ?? "";
  const nameOfPartner = (pid: number | null) => colleagues.find((c) => c.partner_id === String(pid))?.name ?? "Someone";
  const nameOfUser = (u: number | null) => colleagues.find((c) => c.id === String(u))?.name ?? "";

  const files = useCollection(db.files.where({ res_id: tid }));
  const followerRows = useCollection(db.followers.where({ res_id: tid }));
  const fids = followerRows.items.length ? followerRows.items.map((f) => Number(f.id)) : NONE;
  const fsubs = useCollection(db.follower_subtypes.where({ mail_followers_id: fids }));
  const subtypeRows = useCollection(db.subtypes.sort("sequence", "asc"));
  const reactionRows = useCollection(db.reactions.where({ message_id: ids }));
  const bookmarkRows = useCollection(db.my_bookmarks.where({ mail_message_id: ids }));
  // My inbox notifications only (Odoo's needaction / canMarkAsUnread); email ones don't count.
  const noticeRows = useCollection(db.notices.where({ mail_message_id: ids, res_partner_id: Number(myPartner || -1), notification_type: "inbox" }));
  // Chunk 09: the email notifications of the shown messages, for the envelope and Send again.
  const emailRows = useCollection(db.notices.where({ mail_message_id: ids, notification_type: "email" }));

  const reactions: Record<string, Reaction[]> = {};
  for (const r of reactionRows.items) {
    const key = String(r.message_id);
    const list = (reactions[key] ??= []);
    let hit = list.find((x) => x.content === r.content);
    if (!hit) list.push((hit = { content: r.content ?? "", count: 0, mine: false, names: [] }));
    hit.count += 1;
    hit.names.push(nameOfPartner(r.partner_id));
    if (String(r.partner_id) === myPartner) hit.mine = true;
  }
  // The preferences dialog's list: global types first, then the to-do's, by sequence; hidden ones never.
  const subtypes: Subtype[] = subtypeRows.items
    .filter((s) => s.hidden !== true && (s.res_model == null || s.res_model === "project.task"))
    .map((s, i) => ({ id: Number(s.id), label: s.label ?? "", global: s.res_model == null, seq: s.sequence ?? 0, i }))
    .sort((a, b) => Number(b.global) - Number(a.global) || a.seq - b.seq || a.i - b.i)
    .map(({ id, label }) => ({ id, label }));
  const followers: Follower[] = followerRows.items.map((f) => ({
    id: f.id,
    partner_id: String(f.partner_id),
    name: f["partner.name"] ?? "",
    subtypes: fsubs.items.filter((s) => String(s.mail_followers_id) === f.id).map((s) => Number(s.mail_message_subtype_id)),
  }));
  const fileList: ChatFile[] = files.items.map((f) => ({ id: f.id, name: f.name ?? "", size: f.file_size, mimetype: f.mimetype, by: nameOfUser(f.create_uid), at: f.create_date }));

  const data: ChatterData = {
    todoId,
    me: { partner_id: myPartner, name: me?.name ?? "" },
    messages,
    loading: !page.settled,
    error: page.error ?? undefined,
    more: !page.lengthExact || page.length > rows.length,
    files: fileList,
    reactions,
    bookmarks: bookmarkRows.items.map((b) => String(b.mail_message_id)),
    unread: noticeRows.items.filter((n) => n.is_read !== true).map((n) => String(n.mail_message_id)),
    read: noticeRows.items.filter((n) => n.is_read === true).map((n) => String(n.mail_message_id)),
    followers,
    subtypes,
    colleagues,
    pinned: pinned.items.map(toChat),
    search,
    follower: todoFollower,
    perms,
    noun: task ? "task" : "to-do",
    emails: emailStates(emailRows.items),
  };

  // Odoo's Activity hotkey (Shift+A with the hotkey modifier: Alt, Control on a Mac) while the
  // to-do is open.
  useEffect(() => {
    if (!hub || follower) return;
    const mac = isMac();
    const onKey = (e: KeyboardEvent) => {
      const a = e.code === "KeyA" || e.key.toLowerCase() === "a";
      if (a && e.shiftKey && !e.metaKey && (mac ? e.ctrlKey && !e.altKey : e.altKey && !e.ctrlKey)) {
        e.preventDefault();
        hub.schedule(todoId);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hub, todoId, follower]);

  // A link to a message (#message-<id>, Copy Message Link) scrolls to it once it is shown.
  const jumped = useRef(false);
  useEffect(() => {
    if (jumped.current || !location.hash.startsWith("#message-")) return;
    const el = document.getElementById(location.hash.slice(1));
    if (el) {
      jumped.current = true;
      el.scrollIntoView({ block: "center" });
    }
  });

  // The chatter's actions run on the panel's record (`todo_detail`), which a follower and a
  // task's reader read too (chunks 05, 09); file removal and activities on `todos`.
  async function call(action: string, args: Record<string, unknown>): Promise<string | undefined> {
    const onDetail = DETAIL_ACTIONS.has(action);
    if (!onDetail && task) return "Files and activities on project tasks come with the Project area";
    if (!onDetail && follower) return "Only its assignees can change this to-do";
    const ref = onDetail ? db.todo_detail.ref(todoId) : db.todos.ref(todoId);
    const model = ref.value ?? (await ref.load());
    if (!model) return "This to-do isn't on your board any more";
    const run = (model.$run as unknown as Record<string, { start: (a: unknown) => { done: Promise<{ ok: boolean }>; error?: { message?: string } } }>)[action]!.start(args);
    const out = await run.done;
    return out.ok ? undefined : (plainError(run.error?.message, "That didn't work"));
  }
  // Send again (chunk 09, Q-V6): its answer is #{ sent, failed, errors }, not only ok / refused.
  async function sendAgain(id: string): Promise<SendOutcome> {
    const ref = db.todo_detail.ref(todoId);
    const model = ref.value ?? (await ref.load());
    if (!model) return { ok: false, refused: true, text: "This to-do isn't on your board any more" };
    const run = (model.$run as unknown as Record<string, { start: (a: unknown) => { done: Promise<{ ok: boolean; value?: unknown }>; error?: { message?: string } } }>).send_again!.start({ message_id: Number(id) });
    const out = await run.done;
    return out.ok ? sendAgainOutcome(out.value) : { ok: false, refused: true, text: plainError(run.error?.message, "That didn't work") };
  }
  const n = (id: string) => Number(id);
  const actions: ChatterActions = {
    post: (text, note, mentionIds) => call("post_message", { body: text, note, mention_ids: mentionIds.map(n) }),
    edit: (id, text, mentionIds) => call("edit_message", { message_id: n(id), body: text, mention_ids: mentionIds.map(n) }),
    remove: (id) => call("delete_message", { message_id: n(id) }),
    pin: (id, on) => call(on ? "pin_message" : "unpin_message", { message_id: n(id) }),
    react: (id, emoji) => call("react", { message_id: n(id), content: emoji }),
    bookmark: (id) => call("toggle_bookmark", { message_id: n(id) }),
    markRead: (id) => call("mark_read", { message_id: n(id) }),
    markUnread: (id) => call("mark_unread", { message_id: n(id) }),
    follow: () => call("follow", {}),
    unfollow: () => call("unfollow", {}),
    addFollowers: (userIds, notify, message) => call("add_followers", { user_ids: userIds.map(n), notify, message }),
    removeFollower: (id) => call("remove_follower", { follower_id: n(id) }),
    setSubtypes: (id, subtypeIds) => call("set_follower_subtypes", { follower_id: n(id), subtype_ids: subtypeIds }),
    deleteFile: (id) => call("delete_attachment", { attachment_id: n(id) }),
    sendAgain,
    loadMore: () => {
      if (page.settled && data.more && rows.length >= count) setCount((c) => c + PAGE);
    },
    retry: () => setAttempt((a) => a + 1),
    search: onSearch,
  };

  return (
    <ChatterView
      data={data}
      actions={actions}
      draft={draft}
      onDraft={onDraft}
      phone={phone}
      onActivity={hub && !follower ? () => hub.schedule(todoId) : undefined}
      activities={task ? <TaskActivities taskId={todoId} phone={phone} /> : hub ? <ChatterActivities todoId={todoId} phone={phone} readOnly={follower} /> : undefined}
    />
  );
});
