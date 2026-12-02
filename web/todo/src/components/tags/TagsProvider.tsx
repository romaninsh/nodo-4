import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { observer, useCollection } from "@vantage-ui/client/react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/components/Toast";
import { plainError } from "@/lib/errors";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";
import { colorName } from "@/lib/palette";
import { rememberColor, type TagOption } from "@/lib/tags";
import { useDb } from "../../db";
import { TagsContext, type TagsApi } from "./TagsContext";
import { MyTagsView, type MyTagsMode } from "./MyTagsView";
import { toTagOption } from "./useTagOptions";

// The live tag actions for the signed-in person, and the My tags dialog (opened from
// "Manage my tags…" in every Tags dropdown, Q-T9). Recolour is saved at once with an Undo
// toast (Q-T1); rename and delete answer with the server's refusal.
export const TagsProvider = observer(({ uid, children }: { uid: number; children: ReactNode }) => {
  const db = useDb();
  const toast = useToast();
  const me = String(uid);
  const people = useCollection(db.people.sort("login", "asc"));
  const isManager = people.items.find((p) => p.id === me)?.is_project_manager === true;
  const [open, setOpen] = useState(false);

  const model = useCallback((id: string) => db.tags.ref(id).value, [db]);
  const runOn = useCallback(
    async (tag: TagOption, start: (m: NonNullable<ReturnType<typeof model>>) => { done: Promise<{ ok: boolean }>; error?: { message?: string } | null }) => {
      const m = model(tag.id);
      if (!m) return "This tag is gone. It may have been deleted.";
      const run = start(m);
      const out = await run.done;
      return out.ok ? undefined : plainError(run.error?.message, "That didn't work");
    },
    [model],
  );

  const recolour = useCallback(
    async (tag: TagOption, color: number) => {
      const before = tag.color ?? 0;
      rememberColor(tag.id, before);
      const err = await runOn(tag, (m) => m.$run.set_tag_color.start({ color }));
      if (err) return err;
      rememberColor(tag.id, color);
      toast(color === 0 ? `${tag.label} is now hidden on cards` : `${tag.label} is now ${colorName(color)}`, () => {
        void runOn(tag, (m) => m.$run.set_tag_color.start({ color: before })).then((e) => e && toast(e));
      });
      return undefined;
    },
    [runOn, toast],
  );
  const rename = useCallback((tag: TagOption, label: string) => runOn(tag, (m) => m.$run.rename_tag.start({ label })), [runOn]);
  const remove = useCallback(
    async (tag: TagOption) => {
      const err = await runOn(tag, (m) => m.$run.delete_tag.start({}));
      if (!err) toast(`Deleted the tag ${tag.label}`);
      return err;
    },
    [runOn, toast],
  );

  const api: TagsApi = useMemo(
    () => ({ me, isManager, recolour, rename, remove, openMyTags: () => setOpen(true) }),
    [me, isManager, recolour, rename, remove],
  );
  return (
    <TagsContext.Provider value={api}>
      {children}
      {open && <MyTagsDialog uid={uid} onClose={() => setOpen(false)} />}
    </TagsContext.Provider>
  );
});

// The dialog (620 px; full screen on a phone). Its rows come from the server, filtered (Mine:
// created by me; the search on the name in my language) and sorted A-Z.
const MyTagsDialog = observer(({ uid, onClose }: { uid: number; onClose: () => void }) => {
  const db = useDb();
  const phone = useMedia("(max-width: 767px)");
  const [mode, setMode] = useState<MyTagsMode>("mine");
  const [query, setQuery] = useState("");
  const where: [string, "eq" | "like", unknown][] = [];
  if (mode === "mine") where.push(["create_uid", "eq", uid]);
  if (query.trim()) where.push(["name_local", "like", query.trim()]);
  const rows = useCollection(db.tags.where(where as never).sort("name_local", "asc"));
  const guard = useRef<() => boolean>(() => true);
  const tryClose = () => {
    if (guard.current()) onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && tryClose()}>
      <DialogContent
        aria-describedby={undefined}
        className={cn("flex flex-col p-0", phone ? "h-dvh max-w-none w-full rounded-none top-0 left-0 translate-x-0 translate-y-0" : "h-[min(640px,85dvh)] max-w-[620px]")}
        onEscapeKeyDown={(e) => {
          e.preventDefault();
          tryClose();
        }}
      >
        <DialogTitle className="sr-only">My tags</DialogTitle>
        <MyTagsView
          rows={rows.items.map(toTagOption)}
          loading={rows.loadState === "idle" || rows.loadState === "loading"}
          mode={mode}
          query={query}
          onMode={setMode}
          onQuery={setQuery}
          onClose={onClose}
          phone={phone}
          registerGuard={(g) => (guard.current = g)}
        />
        {rows.error && (
          <p role="alert" className="border-t px-4 py-2 text-sm text-destructive">
            {plainError(rows.error, "Couldn't load the tags")}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
});
