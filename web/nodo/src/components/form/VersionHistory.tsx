import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { safeBody } from "@/lib/chatter";
import { utc, type Revision } from "@/lib/todoForm";
import { Avatar } from "./ChipFields";

// One timeline entry. `revision` is the revision whose "before" text it shows (Odoo's
// numbering); the current text has none.
export type Version = { key: string; revision?: number; by: string; at?: Date };

// Odoo's timeline: the current text (dated by the newest revision), then for each revision
// the text before it, dated by the revision before that (the oldest by the to-do's creation).
export function versionsOf(revisions: Revision[], createdAt: string | null, createdBy = ""): Version[] {
  if (!revisions.length) return [];
  const out: Version[] = [{ key: "current", by: revisions[0]!.create_user_name, at: utc(revisions[0]!.create_date) }];
  revisions.forEach((r, i) => {
    const older = revisions[i + 1];
    out.push({
      key: `r${r.revision_id}`,
      revision: r.revision_id,
      by: older?.create_user_name ?? createdBy,
      at: older ? utc(older.create_date) : createdAt ? utc(createdAt) : undefined,
    });
  });
  return out;
}

function ago(d?: Date) {
  if (!d) return "";
  const s = Math.round((Date.now() - d.getTime()) / 1000);
  if (s < 60) return "just now";
  const n = (v: number, unit: string) => `${v} ${unit}${v === 1 ? "" : "s"} ago`;
  if (s < 3600) return n(Math.round(s / 60), "minute");
  if (s < 86400) return n(Math.round(s / 3600), "hour");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

// "To-do History": a timeline, the selected version, "Show comparison", and Restore (with
// Odoo's confirmation). `load` fetches a version's HTML from the server (description_version).
export function VersionHistory({
  open,
  onClose,
  versions,
  current,
  load,
  onRestore,
  preloaded,
}: {
  preloaded?: { revision: number; html: string }; // the version the dialog opens on, already read
  open: boolean;
  onClose: () => void;
  versions: Version[];
  current: string;
  load: (revision: number, compare: boolean) => Promise<{ html?: string; error?: string }>;
  onRestore: (html: string) => void;
}) {
  const [sel, setSel] = useState(versions[1]?.key ?? versions[0]?.key ?? "current");
  const [compare, setCompare] = useState(false);
  const [html, setHtml] = useState<string | undefined>();
  const [error, setError] = useState<string | undefined>();
  const [asking, setAsking] = useState(false);
  const v = versions.find((x) => x.key === sel) ?? versions[0];

  useEffect(() => {
    if (!open) return;
    setSel(versions[1]?.key ?? "current");
    setCompare(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => {
    let live = true;
    setError(undefined);
    if (!v || v.revision === undefined) {
      setHtml(current);
      return;
    }
    if (!compare && preloaded && preloaded.revision === v.revision) {
      setHtml(preloaded.html);
      return;
    }
    setHtml(undefined);
    void load(v.revision, compare).then((r) => {
      if (!live) return;
      if (r.error) setError(r.error);
      else setHtml(r.html ?? "");
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel, compare, open, current]);

  const when = v?.at ? v.at.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }) : "the start";
  const isCurrent = !v || v.revision === undefined;
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex h-[80vh] max-w-4xl flex-col p-0 max-md:h-dvh max-md:w-full max-md:max-w-none max-md:rounded-none">
        <DialogTitle className="border-b px-5 py-3 text-lg font-semibold">To-do History</DialogTitle>
        <div className="flex min-h-0 flex-1 max-md:flex-col">
          <ol className="w-64 shrink-0 overflow-auto border-r p-2 max-md:max-h-40 max-md:w-full max-md:border-r-0 max-md:border-b">
            {versions.map((x) => (
              <li key={x.key}>
                <button
                  onClick={() => setSel(x.key)}
                  aria-current={x.key === sel}
                  className={cn("flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-accent", x.key === sel && "bg-accent font-semibold")}
                >
                  {x.by ? <Avatar name={x.by} /> : <span className="size-6" />}
                  <span>
                    {ago(x.at)}
                    {x.by && <span className="text-muted-foreground"> by {x.by}</span>}
                    {x.key === "current" && <span className="block text-xs text-muted-foreground">Current version</span>}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex items-center gap-3 border-b px-4 py-2 text-sm">
              <span className="flex-1 text-muted-foreground">
                {compare && !isCurrent ? `Comparing current description with ${v?.by || "the"} version from ${when}` : `Showing ${v?.by ? `${v.by}'s` : "the"} description from ${when}`}
              </span>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={compare} disabled={isCurrent} onChange={(e) => setCompare(e.target.checked)} /> Show comparison
              </label>
            </div>
            <div className="prose-todo min-h-0 flex-1 overflow-auto px-4 py-3">
              {error ? (
                <p className="text-destructive">{error}</p>
              ) : html === undefined ? (
                <p className="text-muted-foreground">Loading…</p>
              ) : html === "" ? (
                <p className="text-muted-foreground">The To-do description was empty at the time.</p>
              ) : (
                // Sanitised on the server when it was saved, and again here (safeBody).
                <div className="safe-html" dangerouslySetInnerHTML={{ __html: safeBody(html) }} />
              )}
            </div>
          </div>
        </div>
        {asking ? (
          <div role="alertdialog" className="border-t bg-accent/40 px-5 py-3 text-sm">
            <p className="font-semibold">Are you sure you want to restore this version?</p>
            <p>Restoring will replace the current content with the selected version. Any unsaved changes will be lost.</p>
            <div className="mt-2 flex gap-2">
              <Button
                size="sm"
                onClick={async () => {
                  setAsking(false);
                  if (v?.revision === undefined) return;
                  const r = await load(v.revision, false);
                  if (r.error) return setError(r.error);
                  onRestore(r.html ?? "");
                  onClose();
                }}
              >
                Restore
              </Button>
              <Button size="sm" variant="outline" onClick={() => setAsking(false)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2 border-t px-5 py-3">
            <Button disabled={isCurrent || html === undefined} onClick={() => setAsking(true)}>
              Restore history
            </Button>
            <Button variant="outline" onClick={onClose}>
              Discard
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
