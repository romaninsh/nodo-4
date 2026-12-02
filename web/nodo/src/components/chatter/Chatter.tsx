import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { observer, useCollection, useWindow } from "@vantage-ui/client/react";
import { chatterPerms, projectPerms, filterWhere, offeredSubtypes, type ChatFile, type ChatMessage, type ChatterRole, type Person, type Reaction, type SearchFilter } from "@/lib/chatter";
import { runOnRecord, type RecordAction, type RecordArgs, type RecordModel } from "@/lib/recordActions";
import { projectAboutPath, todoPath, taskPath } from "@/lib/routes";
import { useConfirm } from "@/components/Confirm";
import { idList } from "@/lib/format";
import { useDb } from "../../db";
import type { Chatter as ChatterRow } from "../../vantage.gen";
import { ChatterView } from "./ChatterView";
import { useActivityHub } from "../activities/ActivityHub";
import { ChatterActivities } from "../activities/live";
import { isMac } from "@/lib/activities";
import { emailStates, sendAgainOutcome, type SendOutcome } from "@/lib/email";
import type { ChatterActions, ChatterData, Draft, Follower } from "./types";
import { COLLEAGUE_WHERE } from "@/lib/people";

const PAGE = 30; // Odoo loads 30 messages at a time
const NONE = [-1]; // an `in` list that matches nothing

// The record (P05, record-table.md): `model` + `resId`, a to-do or project task
// ("project.task", the default) or a project ("project.project").
// follower: I follow the to-do but am not an assignee (chunk 05, Q-S1 A). task: a project
// task's chatter (chunk 09); canWrite = Odoo lets me write it (a Project user); its project
// for the preferences hint (P05). project: a project's chatter (P05); canPost = the server's
// verdict (project_records.can_post), followedTasks = the tasks unfollowing it also leaves.
type Props = {
  model?: RecordModel;
  resId: string;
  uid: number;
  draft: Draft;
  onDraft: (d: Draft) => void;
  phone: boolean;
  follower?: boolean;
  task?: { canWrite: boolean; projectId?: string; projectName?: string };
  // P06: the server's verdicts for the rest of the chatter (project_records.can_*).
  project?: { canPost: boolean; canManageFollowers: boolean; canFiles: boolean; canAssignOthers: boolean; name: string; allowDependencies: boolean; followedTasks: number };
};
type Search = { term: string; filter: SearchFilter };

// P05 (Q-H2): unfollowing a project also unfollows its tasks (Odoo), so ask first, naming
// the count; nothing to ask when I follow none of them. The chatter's menu and the project
// page's Following button both ask here.
export async function askUnfollowProject(confirm: ReturnType<typeof useConfirm>, name: string, followedTasks: number): Promise<boolean> {
  if (followedTasks <= 0) return true;
  return confirm({
    title: `Stop following ${name}?`,
    body: `You'll also stop following its ${followedTasks === 1 ? "task" : `${followedTasks} tasks`}.`,
    confirm: "Unfollow",
    cancel: "Keep following",
  });
}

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

// The chatter of one record (a to-do, a project task, P05 a project), read live from the API
// (chatter, files, followers, reactions…), every query on (model, res_id); every write a
// top-level action. Spec: agents/chunks/03-chatter/notes/*.md; P05 notes/record-table.md.
export const Chatter = observer((p: Props) => {
  const [search, setSearch] = useState<Search | undefined>();
  return search ? (
    <SearchResults model={p.model ?? "project.task"} resId={p.resId} search={search}>
      {(s) => <Core {...p} search={s} onSearch={setSearch} />}
    </SearchResults>
  ) : (
    <Core {...p} onSearch={setSearch} />
  );
});

// Search runs on the server: the body (LIKE) and the kind of message.
const SearchResults = observer(({ model, resId, search, children }: { model: string; resId: string; search: Search; children: (s: ChatterData["search"]) => ReactNode }) => {
  const db = useDb();
  const where: Record<string, unknown> = { model, res_id: Number(resId), ...filterWhere(search.filter) };
  // `like` matches the words anywhere, ignoring case (as Odoo's ilike).
  if (search.term.trim()) where.body = { like: search.term.trim() };
  const found = useCollection(db.chatter.where(where as never).sort("date", "desc"));
  return <>{children({ term: search.term, filter: search.filter, results: found.items.map(toChat), loading: found.loadState === "loading" })}</>;
});

const Core = observer(({ model = "project.task", resId: todoId, uid, draft, onDraft, phone, follower: todoFollower, task, project, search, onSearch }: Props & { search?: ChatterData["search"]; onSearch: (s: Search | undefined) => void }) => {
  const db = useDb();
  const confirm = useConfirm();
  // A project reads the server's verdicts (P06); a to-do or task still its role (P07 brings the
  // task's can_* columns).
  const role: ChatterRole = task ? (task.canWrite ? "task-writer" : "task-reader") : todoFollower ? "follower" : "assignee";
  const perms = project
    ? projectPerms({ post: project.canPost, manageFollowers: project.canManageFollowers, files: project.canFiles })
    : chatterPerms(role);
  // No activities from here: a to-do's follower, a project I only read.
  const noActivities = !perms.activities;
  const hub = useActivityHub();
  const tid = Number(todoId);
  const rec = { model, resId: todoId };
  // P05 review #1: without write on a task (Odoo's message_subscribe of someone else), an
  // activity goes to myself only; the dialog offers just me. A project: can_assign_others.
  const selfOnly = project ? !project.canAssignOthers : !!task && !perms.manageFollowers;
  const [count, setCount] = useState(PAGE);
  const [attempt, setAttempt] = useState(0);

  // Messages, newest first, a window that grows by 30 as the list scrolls.
  const page = useWindow(db.chatter.where({ model, res_id: tid }).sort("date", "desc"), 0, count + attempt);
  const rows = page.items.filter((r): r is ChatterRow => !!r);
  const messages = rows.map(toChat);
  const ids = rows.length ? rows.map((r) => Number(r.id)) : NONE;
  const pinned = useCollection(db.chatter.where({ model, res_id: tid, pinned_at: { gt: "1970-01-01T00:00:00Z" } } as never).sort("pinned_at", "desc"));

  const people = useCollection(db.people.where(COLLEAGUE_WHERE).sort("login", "asc"));
  const colleagues: Person[] = people.items.map((x) => ({ id: x.id, partner_id: String(x.partner_id), name: x["partner.name"] ?? x.login ?? x.id, login: x.login ?? "" }));
  const me = colleagues.find((c) => c.id === String(uid));
  const myPartner = me?.partner_id ?? "";
  const nameOfPartner = (pid: number | null) => colleagues.find((c) => c.partner_id === String(pid))?.name ?? "Someone";
  const nameOfUser = (u: number | null) => colleagues.find((c) => c.id === String(u))?.name ?? "";

  const files = useCollection(db.files.where({ res_model: model, res_id: tid }));
  const followerRows = useCollection(db.followers.where({ res_model: model, res_id: tid }));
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
  // The preferences dialog's list: global types first, then the record's, by sequence; hidden
  // ones never; a project's Task Waiting only with task dependencies (P05).
  const subtypes = offeredSubtypes(subtypeRows.items, model, project?.allowDependencies === true);
  const followers: Follower[] = followerRows.items.map((f) => ({
    id: f.id,
    partner_id: String(f.partner_id),
    name: f["partner.name"] ?? "",
    subtypes: fsubs.items.filter((s) => String(s.mail_followers_id) === f.id).map((s) => Number(s.mail_message_subtype_id)),
  }));
  const fileList: ChatFile[] = files.items.map((f) => ({ id: f.id, name: f.name ?? "", size: f.file_size, mimetype: f.mimetype, by: nameOfUser(f.create_uid), at: f.create_date }));

  // P05 (Q-H3): a project's preferences also change the person's on its tasks they follow;
  // a task's own preferences point to its project's for new tasks (no "Update All", Q-H4).
  const subtypeHint = project
    ? (f: Follower, mine: boolean) =>
        mine
          ? project.followedTasks > 0
            ? `These also apply to the ${project.followedTasks === 1 ? "task" : `${project.followedTasks} tasks`} of ${project.name} you follow, and to new tasks you'll follow in it.`
            : `These also apply to the tasks of ${project.name} you'll follow.`
          : `These also apply to the tasks of ${project.name} ${f.name} follows.`
    : task?.projectId
      ? (_f: Follower, mine: boolean) =>
          mine ? (
            <>
              To choose what you hear about new tasks, change your notification preferences on{" "}
              <Link className="underline" to={projectAboutPath(task.projectId!)}>
                {task.projectName || "the project"}
              </Link>
              .
            </>
          ) : undefined
      : undefined;

  const data: ChatterData = {
    todoId,
    recordPath: project ? projectAboutPath(todoId) : task ? taskPath(todoId) : todoPath(todoId),
    subtypeHint,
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
    noun: project ? "project" : task ? "task" : "to-do",
    emails: emailStates(emailRows.items),
  };

  // Odoo's Activity hotkey (Shift+A with the hotkey modifier: Alt, Control on a Mac) while the
  // to-do is open.
  useEffect(() => {
    if (!hub || noActivities) return;
    const mac = isMac();
    const onKey = (e: KeyboardEvent) => {
      const a = e.code === "KeyA" || e.key.toLowerCase() === "a";
      if (a && e.shiftKey && !e.metaKey && (mac ? e.ctrlKey && !e.altKey : e.altKey && !e.ctrlKey)) {
        e.preventDefault();
        hub.schedule(todoId, undefined, model, selfOnly);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hub, todoId, noActivities, model]);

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

  // Every write is a top-level action on the record (model + res_id, P05); its body checks
  // Odoo's rules and refuses in words.
  async function call<K extends RecordAction>(action: K, args: RecordArgs<K>): Promise<string | undefined> {
    const out = await runOnRecord(db, rec, action, args);
    return out.ok ? undefined : out.error;
  }
  // Send again (chunk 09, Q-V6): its answer is #{ queued, partner_ids }, not only ok / refused.
  async function sendAgain(id: string): Promise<SendOutcome> {
    const out = await runOnRecord(db, rec, "send_again", { message_id: Number(id) });
    return out.ok ? sendAgainOutcome(out.value) : { ok: false, refused: true, text: out.error ?? "That didn't work" };
  }
  // P05 (Q-H2): leaving a project also leaves its tasks (Odoo): ask first, naming the count.
  async function unfollow(): Promise<string | undefined> {
    if (project && !(await askUnfollowProject(confirm, project.name, project.followedTasks))) return undefined;
    return call("unfollow", {});
  }
  async function removeFollower(id: string): Promise<string | undefined> {
    if (project) {
      const f = followers.find((x) => x.id === id);
      const ok = await confirm({
        title: `Remove ${f?.name ?? "this follower"} from ${project.name}'s followers?`,
        body: "They'll also stop following the project's tasks.",
        confirm: "Remove",
      });
      if (!ok) return undefined;
    }
    return call("remove_follower", { follower_id: Number(id) });
  }
  const n = (id: string) => Number(id);
  const actions: ChatterActions = {
    post: (text, note, mentionIds) => call("post_message", { body: text, note, mention_ids: mentionIds.map(n) }),
    edit: (id, text, mentionIds) => call("edit_message", { message_id: n(id), body: text, mention_ids: mentionIds.map(n) }),
    remove: (id) => call("delete_message", { message_id: n(id) }),
    pin: (id, on) => (on ? call("pin_message", { message_id: n(id) }) : call("unpin_message", { message_id: n(id) })),
    react: (id, emoji) => call("react", { message_id: n(id), content: emoji }),
    bookmark: (id) => call("toggle_bookmark", { message_id: n(id) }),
    markRead: (id) => call("mark_read", { message_id: n(id) }),
    markUnread: (id) => call("mark_unread", { message_id: n(id) }),
    follow: () => call("follow", {}),
    unfollow,
    addFollowers: (userIds, notify, message) => call("add_followers", { user_ids: userIds.map(n), notify, message }),
    removeFollower,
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
      onActivity={hub && !noActivities ? () => hub.schedule(todoId, undefined, model, selfOnly) : undefined}
      activities={hub ? <ChatterActivities todoId={todoId} model={model} phone={phone} readOnly={noActivities} selfOnly={selfOnly} /> : undefined}
    />
  );
});
