import { useState, type ReactNode } from "react";
import type { ChatMessage, Person, SearchFilter } from "@/lib/chatter";
import { ChatterView } from "@/components/chatter/ChatterView";
import { AddFollowersDialog, SubtypeDialog } from "@/components/chatter/Followers";
import { Button } from "@/components/ui/button";
import { NO_DRAFT, type ChatterActions, type ChatterData, type Draft } from "@/components/chatter/types";

// /gallery, chatter section: every state of the approved wireframes
// (agents/chunks/03-chatter/mockups/chatter-panel.html, chatter-phone.html) on sample data.
// The writes change the sample data in the page only.

const today = (h: number, m: number) => {
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d.toISOString();
};
const daysAgo = (n: number, h: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(h, 0, 0, 0);
  return d.toISOString();
};
const MENTION = (id: string, name: string) => `<a href="/odoo/res.partner/${id}" class="o_mail_redirect" data-oe-id="${id}" data-oe-model="res.partner" target="_blank">@${name}</a>`;
const EDITED = `<span class="o-mail-Message-edited" data-o-datetime="2026-11-28 12:11:04"></span>`;
const msg = (p: Partial<ChatMessage> & { id: string }): ChatMessage => ({
  message_type: "comment", subtype_id: 1, subtype_label: null, author_id: 3, author_name: "Mitchell Admin", body: "", date: today(12, 0), pinned_at: null, edited: false, attachment_ids: [], ...p,
});

const COLLEAGUES: Person[] = [
  { id: "2", partner_id: "3", name: "Mitchell Admin", login: "admin" },
  { id: "5", partner_id: "6", name: "Marc Demo", login: "demo" },
  { id: "8", partner_id: "9", name: "Sam Newman", login: "sam" },
];
const SUBTYPES = [
  { id: 1, label: "Messages" }, { id: 4, label: "Important Notification" }, { id: 2, label: "Notes" }, { id: 3, label: "Activities" },
  { id: 30, label: "Stage Changed" }, { id: 31, label: "Task In Progress" }, { id: 32, label: "Changes Requested" }, { id: 33, label: "Task Approved" },
  { id: 34, label: "Task Cancelled" }, { id: 35, label: "Task Done" }, { id: 36, label: "Task Waiting" },
];

const MESSAGES: ChatMessage[] = [
  msg({ id: "5179", subtype_id: 2, body: "<p>Note with a file</p>", date: today(12, 12), attachment_ids: ["1455"] }),
  msg({ id: "5178", subtype_id: 2, body: `<p>Internal: check with ${MENTION("9", "Sam Newman")}<br>second line (edited)${EDITED}</p>`, date: today(12, 10), pinned_at: today(12, 10), edited: true }),
  msg({ id: "5177", body: `<span class="o-mail-Message-edited" data-o-datetime="2026-11-28 12:11:16"></span>`, date: today(12, 9), edited: true }),
  msg({ id: "5176", message_type: "tracking", subtype_id: 35, subtype_label: "Task done", body: "<div>Low priority → <b>High priority</b> <i>(Priority)</i><br>In Progress → <b>Done</b> <i>(State)</i>\n</div>", date: today(12, 9) }),
  msg({ id: "5174", author_id: 6, author_name: "Marc Demo", body: "<p>Done, the roofer comes Monday 👍</p>", date: today(12, 8) }),
  msg({ id: "5173", author_id: 6, author_name: "Marc Demo", body: `<p>${MENTION("3", "Mitchell Admin")} can you pay the invoice? See <a target="_blank" rel="noreferrer noopener" href="https://example.com/">https://example.com</a></p>`, date: daysAgo(1, 16) }),
  msg({ id: "5172", body: "<p>Please call the roofer</p>", date: daysAgo(1, 9) }),
  msg({ id: "5171", author_id: 6, author_name: "Marc Demo", subtype_id: 2, body: "<p>A long note: " + "the copier on the third floor needs a new drum, and the toner for the second floor printer is the 410X model. ".repeat(3) + "</p>", date: daysAgo(4, 11) }),
  msg({ id: "5175", message_type: "notification", subtype_id: 29, subtype_label: "Task Created", body: "<div><p>This new task is not part of any project.</p></div>", date: daysAgo(5, 9) }),
];

// Chunk 09: emailed messages (the conversion's "Reception of …" mail and Send again).
const EMAIL_MESSAGES: ChatMessage[] = [
  msg({ id: "7003", body: "<p>Dear Joel Willis,</p><p>Thank you for your enquiry. We will get back to you shortly.</p>", date: today(12, 14) }),
  msg({ id: "7002", author_id: 6, author_name: "Marc Demo", body: "<p>Sent to the supplier</p>", date: today(12, 13) }),
  msg({ id: "7001", body: "<p>The quote is attached to the order.</p>", date: today(12, 12) }),
  MESSAGES[MESSAGES.length - 1]!,
];
const EMAILS: ChatterData["emails"] = {
  "7003": { status: "failed", recipients: [{ partner_id: "8", name: "Joel Willis", status: "failed", reason: "server responded 503: unavailable" }] },
  "7002": { status: "failed", recipients: [{ partner_id: "10", name: "Acme Corporation", status: "failed", reason: "The mail server couldn't be reached" }] },
  "7001": { status: "sent", recipients: [{ partner_id: "8", name: "Joel Willis", status: "sent" }] },
};

function base(): ChatterData {
  return {
    todoId: "195",
    me: { partner_id: "3", name: "Mitchell Admin" },
    messages: MESSAGES,
    loading: false,
    more: true,
    files: [{ id: "1455", name: "analyst3-notes.txt", size: 34, mimetype: "text/plain", by: "Mitchell Admin", at: today(12, 11) }],
    reactions: { "5178": [{ content: "👍", count: 1, mine: true, names: ["Mitchell Admin"] }], "5174": [{ content: "❤️", count: 2, mine: false, names: ["Marc Demo", "Sam Newman"] }] },
    bookmarks: ["5178"],
    unread: ["5173"],
    followers: [
      { id: "634", partner_id: "3", name: "Mitchell Admin", subtypes: [1] },
      { id: "633", partner_id: "6", name: "Marc Demo", subtypes: [1, 2, 35] },
    ],
    subtypes: SUBTYPES,
    colleagues: COLLEAGUES,
    pinned: MESSAGES.filter((m) => m.pinned_at),
  };
}

const wait = () => new Promise((r) => setTimeout(r, 250));

// A chatter on sample data whose actions change the page's copy.
function Demo({ init, draft: d0, phone, demo, refuse }: { init?: Partial<ChatterData>; draft?: Draft; phone: boolean; demo?: Parameters<typeof ChatterView>[0]["demo"]; refuse?: string }) {
  const [data, setData] = useState<ChatterData>({ ...base(), ...init });
  const [draft, setDraft] = useState<Draft>(d0 ?? NO_DRAFT);
  const set = (f: (d: ChatterData) => Partial<ChatterData>) => setData((d) => ({ ...d, ...f(d) }));
  const msgs = (f: (m: ChatMessage) => ChatMessage) => set((d) => ({ messages: d.messages.map(f), pinned: d.messages.map(f).filter((m) => m.pinned_at) }));
  const act = async (f: () => void) => {
    await wait();
    if (refuse) return refuse;
    f();
    return undefined;
  };
  const actions: ChatterActions = {
    post: (text, note) => act(() => set((d) => ({ messages: [msg({ id: String(Date.now()), subtype_id: note ? 2 : 1, body: `<p>${text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>")}</p>`, date: new Date().toISOString() }), ...d.messages] }))),
    edit: (id, text) => act(() => msgs((m) => (m.id === id ? { ...m, body: `<p>${text.replace(/</g, "&lt;").replace(/\n/g, "<br>")}${EDITED}</p>`, edited: true } : m))),
    remove: (id) => act(() => msgs((m) => (m.id === id ? { ...m, body: EDITED, attachment_ids: [] } : m))),
    pin: (id, on) => act(() => msgs((m) => (m.id === id ? { ...m, pinned_at: on ? new Date().toISOString() : null } : m))),
    react: (id, e) =>
      act(() =>
        set((d) => {
          const list = d.reactions[id] ?? [];
          const hit = list.find((r) => r.content === e);
          const next = hit?.mine
            ? list.map((r) => (r === hit ? { ...r, count: r.count - 1, mine: false } : r)).filter((r) => r.count > 0)
            : hit
              ? list.map((r) => (r === hit ? { ...r, count: r.count + 1, mine: true } : r))
              : [...list, { content: e, count: 1, mine: true, names: ["Mitchell Admin"] }];
          return { reactions: { ...d.reactions, [id]: next } };
        }),
      ),
    bookmark: (id) => act(() => set((d) => ({ bookmarks: d.bookmarks.includes(id) ? d.bookmarks.filter((x) => x !== id) : [...d.bookmarks, id] }))),
    markRead: (id) => act(() => set((d) => ({ unread: d.unread.filter((x) => x !== id), read: [...(d.read ?? []), id] }))),
    markUnread: (id) => act(() => set((d) => ({ read: (d.read ?? []).filter((x) => x !== id), unread: [...d.unread, id] }))),
    follow: () => act(() => set((d) => ({ followers: [{ id: "f-me", partner_id: "3", name: "Mitchell Admin", subtypes: [1] }, ...d.followers] }))),
    unfollow: () => act(() => set((d) => ({ followers: d.followers.filter((f) => f.partner_id !== "3") }))),
    addFollowers: (ids) => act(() => set((d) => ({ followers: [...d.followers, ...ids.map((id) => { const c = COLLEAGUES.find((x) => x.id === id)!; return { id: `f-${id}`, partner_id: c.partner_id, name: c.name, subtypes: [1] }; })] }))),
    removeFollower: (id) => act(() => set((d) => ({ followers: d.followers.filter((f) => f.id !== id) }))),
    setSubtypes: (id, ids) => act(() => set((d) => ({ followers: ids.length ? d.followers.map((f) => (f.id === id ? { ...f, subtypes: ids } : f)) : d.followers.filter((f) => f.id !== id) }))),
    deleteFile: (id) => act(() => set((d) => ({ files: d.files.filter((f) => f.id !== id), messages: d.messages.map((m) => ({ ...m, attachment_ids: m.attachment_ids.filter((x) => x !== id) })) }))),
    sendAgain: async (id) => {
      await wait();
      if (refuse) return { ok: false, refused: true, text: refuse };
      set((d) => {
        const s = d.emails?.[id];
        if (!s) return {};
        return { emails: { ...d.emails, [id]: { status: "sent", recipients: s.recipients.map((r) => ({ ...r, status: "sent", reason: undefined })) } } };
      });
      return { ok: true, text: "Email sent" };
    },
    loadMore: () => set(() => ({ more: false })),
    retry: () => set(() => ({ error: undefined })),
    search: (s) =>
      set((d) => {
        if (!s) return { search: undefined };
        const f: SearchFilter = s.filter;
        const results = d.messages.filter(
          (m) =>
            (!s.term || m.body.toLowerCase().includes(s.term.toLowerCase())) &&
            (f === "all" || (f === "messages" && m.subtype_id === 1 && m.message_type === "comment") || (f === "notes" && m.subtype_id === 2 && m.message_type === "comment") || (f === "changes" && m.message_type === "tracking")),
        );
        return { search: { term: s.term, filter: f, results, loading: false } };
      }),
  };
  return <ChatterView data={data} actions={actions} draft={draft} onDraft={setDraft} phone={phone} demo={demo} />;
}

function Frames({ title, note, children }: { title: string; note?: string; children: (phone: boolean) => ReactNode }) {
  return (
    <section className="mb-10">
      <h2 className="text-lg font-semibold">{title}</h2>
      {note && <p className="mb-2 text-sm text-muted-foreground">{note}</p>}
      <div className="flex flex-wrap items-start gap-6">
        <div className="h-[620px] w-[680px] overflow-y-auto rounded-lg border bg-card shadow-sm">{children(false)}</div>
        <div className="h-[620px] w-[375px] overflow-y-auto rounded-[1.5rem] border-4 border-foreground/80 bg-card shadow-sm">{children(true)}</div>
      </div>
    </section>
  );
}

const SEND: Draft = { mode: "message", text: "Can you check this, @Ma", picked: [] };

export function ChatterGallery() {
  const [adding, setAdding] = useState(false);
  const [prefs, setPrefs] = useState(false);
  const noop = async () => undefined;
  return (
    <>
      <h1 className="mt-12 mb-1 text-2xl font-semibold">Chatter: components</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Sample data; the buttons change this page's copy only. Hover a message for reactions and ⋮ (on the phone frame: long press, or right-click here).
      </p>
      <Frames title="Message list" note="Newest first under day separators; a Send message is a bubble (mine green, mentioning me orange, others blue); notes and system messages have none; the Task Created header; tracking lines; pinned 📌, bookmarked, edited, a file, reactions; the deleted message 5177 is hidden; older messages load at the end.">
        {(phone) => <Demo phone={phone} />}
      </Frames>
      <Frames title="Send message: the composer with the @mention picker" note='"To: 1 follower" (hover: Marc Demo). Colleagues only are offered. Ctrl+Enter sends, Enter is a new line, Esc closes an empty composer.'>
        {(phone) => <Demo phone={phone} draft={SEND} />}
      </Frames>
      <Frames title="Log note" note="No To line; a note reaches only the people mentioned and followers who chose Notes.">
        {(phone) => <Demo phone={phone} draft={{ mode: "note", text: "", picked: [] }} />}
      </Frames>
      <Frames title="A post refused" note="The server's words; the text stays in the box.">
        {(phone) => <Demo phone={phone} draft={{ mode: "message", text: "Ask @Monica Light", picked: [] }} refuse="Monica Light can't be mentioned" demo={{ composerError: "Monica Light can't be mentioned" }} />}
      </Frames>
      <Frames title="Edit in place" note="Esc cancels, Ctrl+Enter saves; an empty text says Write a message first.">
        {(phone) => <Demo phone={phone} demo={{ editing: "5178" }} />}
      </Frames>
      <Frames title="Long press on a phone: the actions sheet" note="Reactions, then Edit, Pin/Unpin, Bookmark, Copy Text, Copy Message Link, Delete (own messages only).">
        {(phone) => <Demo phone={phone} demo={phone ? { sheet: "5178" } : undefined} />}
      </Frames>
      <Frames title="Pinned Messages" note="Shown only when one is pinned; Jump and Unpin.">
        {(phone) => <Demo phone={phone} demo={{ pinned: true }} />}
      </Frames>
      <Frames title="Files" note="Name, size, who, when, Remove (with Odoo's confirmation); no upload or opening (Q-C4).">
        {(phone) => <Demo phone={phone} demo={{ files: true }} init={{ files: [...base().files, { id: "1456", name: "receipt-november.pdf", size: 120_400, mimetype: "application/pdf", by: "Marc Demo", at: today(9, 30) }] }} />}
      </Frames>
      <Frames title="No files">{(phone) => <Demo phone={phone} demo={{ files: true }} init={{ files: [] }} />}</Frames>
      <Frames title="Followers menu (I follow)" note="Unfollow with my bell, Add Followers, the others with ✎ and ×. A full-screen sheet on the phone (tap the person icon).">
        {(phone) => <Demo phone={phone} demo={phone ? undefined : { followers: true }} />}
      </Frames>
      <Frames title="No followers" note='Follow; "To: no followers · only the people you @mention".'>
        {(phone) => <Demo phone={phone} init={{ followers: [] }} draft={{ mode: "message", text: "", picked: [] }} demo={phone ? undefined : { followers: true }} />}
      </Frames>
      <section className="mb-10">
        <h2 className="text-lg font-semibold">Add Followers, Notification Preferences</h2>
        <p className="mb-2 text-sm text-muted-foreground">Colleagues only; Notify Recipients with a text. Unticking everything and Update removes the follower.</p>
        <div className="flex gap-2">
          <Button onClick={() => setAdding(true)}>Add Followers</Button>
          <Button variant="outline" onClick={() => setPrefs(true)}>Notification Preferences (Marc Demo)</Button>
        </div>
        <AddFollowersDialog open={adding} onClose={() => setAdding(false)} colleagues={COLLEAGUES} followers={base().followers} onAdd={noop} phone={false} defaults={{ picked: ["8"], notify: true, message: "Please follow this one" }} />
        <SubtypeDialog follower={prefs ? base().followers[1] : undefined} subtypes={SUBTYPES} onClose={() => setPrefs(false)} onSave={noop} />
      </section>
      <Frames title="Search in messages" note='Enter searches; the filter: All / Messages / Notes / Changes; "1 MESSAGE FOUND"; Esc or × closes.'>
        {(phone) => <Demo phone={phone} init={{ search: { term: "file", filter: "all", results: MESSAGES.filter((m) => m.body.includes("file")), loading: false } }} />}
      </Frames>
      <Frames title="Search finds nothing">
        {(phone) => <Demo phone={phone} init={{ search: { term: "roofer", filter: "notes", results: [], loading: false } }} />}
      </Frames>
      <Frames title="Emails: sent, and one that failed with Send again" note="The envelope beside the time: green sent, red not sent (click: each recipient and why). Under a failed message of mine: who didn't get it, the reason and Send again; Marc's failed message has no Send again (only its author resends, as Odoo).">
        {(phone) => <Demo phone={phone} init={{ messages: EMAIL_MESSAGES, emails: EMAILS, more: false, pinned: [], files: [] }} />}
      </Frames>
      <Frames title="Send again refused" note="The server refused before sending (the message was deleted meanwhile): its words under the button. A send that fails again just updates the red line's reason.">
        {(phone) => <Demo phone={phone} refuse="That message isn't on this to-do" init={{ messages: EMAIL_MESSAGES, emails: EMAILS, more: false, pinned: [], files: [] }} />}
      </Frames>
      <Frames title="Only Task Created" note="Every to-do has it, so the list is never fully empty.">
        {(phone) => <Demo phone={phone} init={{ messages: [MESSAGES[MESSAGES.length - 1]!], more: false, pinned: [], files: [] }} />}
      </Frames>
      <Frames title="Loading">{(phone) => <Demo phone={phone} init={{ messages: [], loading: true, more: false, pinned: [] }} />}</Frames>
      <Frames title="Couldn't load">{(phone) => <Demo phone={phone} init={{ messages: [], error: "connection lost", more: false, pinned: [] }} />}</Frames>
    </>
  );
}
