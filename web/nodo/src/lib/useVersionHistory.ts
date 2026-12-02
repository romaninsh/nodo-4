// The Version History dialog's data (P02 review #8): the version list read fresh when the
// dialog opens (one run also brings the version it opens on), and one version on demand. The
// to-do panel runs `description_version`, the task form `task_description_version`; both
// actions answer alike (lib/html_history.rhai `version`).
import { useState } from "react";
import { plainError } from "./errors";
import { revisionsOf, type Revision } from "./todoForm";

type RunLike = { done: Promise<{ ok: boolean; value?: unknown }>; error?: { message?: string } | null };
// Starts the record's version action, or undefined when the record isn't loaded.
export type StartVersion = (args: { revision_id?: number; compare?: boolean }) => RunLike | undefined;

export type VersionList = { revisions: Revision[]; created: string | null; createdBy: string; first?: { revision: number; html: string } };

export function useVersionHistory(start: StartVersion, onError: (message: string) => void, gone = "This record isn't available to you any more") {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<VersionList | undefined>();
  async function openHistory() {
    const run = start({});
    if (!run) return;
    setList(undefined);
    setOpen(true);
    const out = await run.done;
    if (out.ok) {
      const v = out.value as { revisions: unknown; create_date: string | null; create_user_name: string | null; first_html: string | null };
      const revs = revisionsOf(v.revisions);
      setList({
        revisions: revs,
        created: v.create_date ?? null,
        createdBy: v.create_user_name ?? "",
        first: revs.length && v.first_html != null ? { revision: Number(revs[0]!.revision_id), html: v.first_html } : undefined,
      });
    } else {
      setOpen(false);
      onError(plainError(run.error?.message, "That didn't work"));
    }
  }
  async function loadVersion(revision: number, compare: boolean): Promise<{ html?: string; error?: string }> {
    const run = start({ revision_id: revision, compare });
    if (!run) return { error: gone };
    const out = await run.done;
    return out.ok ? { html: (out.value as { html: string }).html } : { error: plainError(run.error?.message, "That didn't work") };
  }
  return { open, list, openHistory, loadVersion, close: () => setOpen(false), reset: () => setOpen(false) };
}
