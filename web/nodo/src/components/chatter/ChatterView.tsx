import { useEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Filter, Paperclip, Pin, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { chatterPerms, fullDate, isEmpty, withDays, type ChatMessage, type SearchFilter } from "@/lib/chatter";
import { useToast } from "@/components/Toast";
import { todoPath } from "@/lib/routes";
import { Composer } from "./Composer";
import { FilesBox } from "./FilesBox";
import { FollowerMenu } from "./Followers";
import { MessageItem } from "./MessageItem";
import { Avatar } from "./bits";
import type { ChatterActions, ChatterData, Draft } from "./types";

const FILTERS: { key: SearchFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "messages", label: "Messages" },
  { key: "notes", label: "Notes" },
  { key: "changes", label: "Changes" },
];

export type ChatterViewProps = {
  data: ChatterData;
  actions: ChatterActions;
  draft: Draft;
  onDraft: (d: Draft) => void;
  phone: boolean;
  // gallery: panels open at first
  demo?: { files?: boolean; pinned?: boolean; followers?: boolean; editing?: string; sheet?: string; composerError?: string };
  onActivity?: () => void; // the Activity button (chunk 04)
  activities?: ReactNode; // Planned Activities, above the messages
};

// The chatter: top bar (Send message, Log note, Activity, search, pinned, files, followers),
// the composer, then the messages newest first under day separators; older ones load as you
// scroll. Spec: agents/chunks/03-chatter/notes/*.md, mockups/chatter-panel.html, chatter-phone.html.
export function ChatterView({ data, actions, draft, onDraft, phone, demo, onActivity, activities }: ChatterViewProps) {
  const toast = useToast();
  const [panel, setPanel] = useState<"files" | "pinned" | null>(demo?.files ? "files" : demo?.pinned ? "pinned" : null);
  const [searchText, setSearchText] = useState(data.search?.term ?? "");
  const searching = !!data.search;
  const perms = data.perms ?? chatterPerms(data.follower ? "follower" : "assignee");
  const postOff = perms.post === false;
  const end = useRef<HTMLDivElement>(null);

  // Older messages when the end of the list comes into view.
  const more = useRef(actions.loadMore);
  more.current = actions.loadMore;
  useEffect(() => {
    const el = end.current;
    if (!el || !data.more) return;
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && more.current());
    io.observe(el);
    return () => io.disconnect();
  }, [data.more, data.messages.length]);

  // "Jump" from a search result: back to the full list, loading older messages until it shows.
  const [jumpTo, setJumpTo] = useState<string | undefined>();
  useEffect(() => {
    if (!jumpTo || searching) return;
    const el = document.getElementById(`message-${jumpTo}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.animate([{ backgroundColor: "var(--accent)" }, { backgroundColor: "transparent" }], { duration: 1600 });
      setJumpTo(undefined);
    } else if (data.more && !data.loading) actions.loadMore();
    else if (!data.more) setJumpTo(undefined);
  }, [jumpTo, searching, data.messages.length, data.more, data.loading, actions]);

  // The composer mounts and takes the focus inside the click (flushSync), so keys typed right
  // after the click land in it.
  const toggleMode = (mode: "message" | "note") => {
    flushSync(() => {
      if (draft.mode === mode && !draft.text.trim()) onDraft({ ...draft, mode: null });
      else onDraft({ ...draft, mode });
    });
  };
  // Deleted messages stay in the list as "This message has been removed" (Q-C10, as Odoo).
  const visible = data.messages;
  const btn = phone ? "h-11" : "h-8";
  // The chatter's own width (a phone, under the form, or the 400 px column).
  const root = useRef<HTMLElement>(null);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setNarrow(el.clientWidth < 470));
    ro.observe(el);
    setNarrow(el.clientWidth < 470);
    return () => ro.disconnect();
  }, []);
  const compact = phone || narrow;
  const fileCount = data.files.length;

  const item = (m: ChatMessage, opts?: { term?: string; noActions?: boolean; jump?: boolean }) => (
    <MessageItem
      key={m.id}
      m={m}
      recordPath={data.recordPath ?? todoPath(data.todoId)}
      me={data.me}
      files={data.files}
      reactions={data.reactions[m.id] ?? []}
      bookmarked={data.bookmarks.includes(m.id)}
      unread={data.unread.includes(m.id)}
      read={data.read?.includes(m.id)}
      email={data.emails?.[m.id]}
      colleagues={data.colleagues}
      actions={opts?.noActions ? undefined : actions}
      onReply={(who) => onDraft({ mode: "note", text: `@${who.name} ${draft.mode === "note" ? draft.text : ""}`, picked: [...draft.picked, { id: who.partner_id, partner_id: who.partner_id, name: who.name, login: "" }] })}
      phone={phone}
      term={opts?.term}
      onJump={opts?.jump ? () => (setJumpTo(m.id), actions.search(undefined)) : undefined}
      editing={demo?.editing === m.id}
      sheetOpen={demo?.sheet === m.id}
      perms={perms}
    />
  );

  return (
    <section ref={root} aria-label="Chatter" className="flex flex-col px-3 py-2">
      {/* Top bar */}
      {searching ? (
        <div className="flex items-center gap-1">
          <div className="flex flex-1 items-center gap-1 rounded-md border px-2">
            <Search className="size-4 text-muted-foreground" />
            <input
              autoFocus
              aria-label="Search messages"
              placeholder="Search messages"
              className={cn("min-w-0 flex-1 bg-transparent text-sm outline-none", btn)}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") actions.search({ term: searchText, filter: data.search!.filter });
                if (e.key === "Escape") {
                  e.stopPropagation();
                  actions.search(undefined);
                }
              }}
            />
            {searchText && (
              <button type="button" aria-label="Clear" onClick={() => (setSearchText(""), actions.search({ term: "", filter: data.search!.filter }))}>
                <X className="size-3.5" />
              </button>
            )}
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" className={phone ? "size-11" : "size-8"} aria-label="Filter messages" title="Filter">
                <Filter className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {FILTERS.map((f) => (
                <DropdownMenuItem key={f.key} onSelect={() => actions.search({ term: searchText, filter: f.key })}>
                  <span className="w-3">{data.search!.filter === f.key ? "●" : ""}</span> {f.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="ghost" size="icon" className={phone ? "size-11" : "size-8"} aria-label="Close search" onClick={() => actions.search(undefined)}>
            <X className="size-4" />
          </Button>
        </div>
      ) : (
        <div className={cn("flex flex-nowrap items-center", compact ? "gap-1" : "gap-1.5")}>
          {/* In a narrow place (a phone, the 400 px column) the words are short and the
              disabled Activity button goes, so the icons stay on the same row. */}
          {/* P05 (Q-H5): where I may not post (a project I only read), the three buttons stay,
              greyed out, with the reason on hover (a wrapper: a disabled button gets no hover). */}
          <span title={postOff ? perms.postReason : undefined} className="inline-flex">
            <Button size="sm" className={cn(btn, compact && "px-3")} variant={draft.mode === "message" ? "default" : "outline"} disabled={postOff} onClick={() => toggleMode("message")} title={postOff ? undefined : "Send message"} aria-label="Send message">
              {compact ? "Send" : "Send message"}
            </Button>
          </span>
          <span title={postOff ? perms.postReason : undefined} className="inline-flex">
            <Button size="sm" className={cn(btn, compact && "px-3")} variant={draft.mode === "note" ? "default" : "outline"} disabled={postOff} onClick={() => toggleMode("note")} title={postOff ? undefined : "Log note"} aria-label="Log note">
              {compact ? "Note" : "Log note"}
            </Button>
          </span>
          {/* Chunk 04: opens Schedule Activity (Shift+A in Odoo). */}
          {(perms.activities || (postOff && !compact)) && (
            <span title={postOff ? perms.postReason : undefined} className="inline-flex">
              <Button size="sm" className={cn(btn, compact && "px-3")} variant="outline" disabled={!onActivity || !perms.activities} onClick={onActivity} title={postOff ? undefined : "Schedule an activity"} aria-label="Activity">
                Activity
              </Button>
            </span>
          )}
          <span className="flex-1" />
          <Button variant="ghost" size="icon" className={phone ? "size-11" : "size-8"} aria-label="Search Messages" title="Search Messages" onClick={() => (setSearchText(""), actions.search({ term: "", filter: "all" }))}>
            <Search className="size-4" />
          </Button>
          {data.pinned.length > 0 && (
            <Button variant={panel === "pinned" ? "secondary" : "ghost"} size="icon" className={phone ? "size-11" : "size-8"} aria-label="Pinned Messages" title="Pinned Messages" aria-pressed={panel === "pinned"} onClick={() => setPanel(panel === "pinned" ? null : "pinned")}>
              <Pin className="size-4" />
            </Button>
          )}
          <Button variant={panel === "files" ? "secondary" : "ghost"} size="icon" className={cn("relative", phone ? "size-11" : "size-8")} aria-label={`Files (${fileCount})`} title="Files" aria-pressed={panel === "files"} onClick={() => setPanel(panel === "files" ? null : "files")}>
            <Paperclip className="size-4" />
            {fileCount > 0 && <sup className="text-[10px]">{fileCount}</sup>}
          </Button>
          <FollowerMenu
            me={data.me}
            followers={data.followers}
            subtypes={data.subtypes}
            colleagues={data.colleagues}
            follow={actions.follow}
            unfollow={actions.unfollow}
            addFollowers={actions.addFollowers}
            removeFollower={actions.removeFollower}
            setSubtypes={actions.setSubtypes}
            phone={phone}
            defaultOpen={demo?.followers}
            perms={perms}
            noun={data.noun}
            subtypeHint={data.subtypeHint}
          />
        </div>
      )}

      {postOff && <p className="mt-1 text-xs text-muted-foreground">{perms.postReason}</p>}

      {!searching && draft.mode && !postOff && (
        <Composer
          draft={draft}
          onDraft={onDraft}
          me={data.me}
          followers={data.followers}
          colleagues={data.colleagues}
          onSend={actions.post}
          phone={phone}
          defaultError={demo?.composerError}
          autoFocus={!demo}
        />
      )}

      {!searching && panel === "files" && <FilesBox files={data.files} onDelete={perms.files ? actions.deleteFile : undefined} phone={phone} />}
      {!searching && panel === "pinned" && (
        <section aria-label="Pinned Messages" className="my-2 rounded-md border p-2">
          <h3 className="mb-1 text-center text-sm font-semibold text-muted-foreground">Pinned Messages</h3>
          {data.pinned.map((m) => (
            <div key={m.id} className="flex gap-2 py-1.5">
              <Avatar name={m.author_name} />
              <div className="min-w-0 flex-1 text-sm">
                <b>{m.author_name}</b> <span className="text-xs text-muted-foreground">{fullDate(m.date)}</span>
                <p className="line-clamp-3">{m.body.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim()}</p>
                <div className="mt-1 flex gap-1.5">
                  <Button size="sm" variant="outline" className={cn(phone && "h-11")} onClick={() => document.getElementById(`message-${m.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" })}>
                    Jump
                  </Button>
                  {perms.pin && (
                    <Button size="sm" variant="outline" className={cn(phone && "h-11")} onClick={() => void actions.pin(m.id, false).then((e) => e && toast(e))}>
                      Unpin
                    </Button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Search results */}
      {searching && (
        <div className="mt-2">
          {data.search!.loading ? (
            <p className="py-4 text-center text-sm text-muted-foreground">Searching…</p>
          ) : data.search!.results.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">No messages found</p>
          ) : (
            <>
              <p className="py-2 text-center text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {data.search!.results.length === 1 ? "1 message found" : `${data.search!.results.length} messages found`}
              </p>
              {data.search!.results.filter((m) => !isEmpty(m)).map((m) => item(m, { term: data.search!.term, noActions: true, jump: true }))}
            </>
          )}
        </div>
      )}

      {!searching && activities}

      {/* The list */}
      {!searching && (
        <div className="mt-1">
          {data.error ? (
            <div role="alert" className="mt-2 flex items-center gap-2 rounded-md border-2 border-destructive p-2 text-sm">
              Couldn't load the messages.
              <Button size="sm" variant="outline" onClick={actions.retry}>
                Try again
              </Button>
            </div>
          ) : data.loading && visible.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">Loading messages…</p>
          ) : visible.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">No messages yet.</p>
          ) : (
            withDays(visible).map((r) =>
              "day" in r ? (
                <div key={`d-${r.day}`} className="my-2 flex items-center gap-2 text-xs text-muted-foreground" role="separator">
                  <span className="h-px flex-1 bg-border" />
                  {r.day}
                  <span className="h-px flex-1 bg-border" />
                </div>
              ) : (
                item(r.msg)
              ),
            )
          )}
          <div ref={end} />
          {data.more && !data.error && <p className="py-2 text-center text-xs text-muted-foreground">{data.loading ? "Loading older messages…" : "Older messages load as you scroll."}</p>}
        </div>
      )}
    </section>
  );
}
