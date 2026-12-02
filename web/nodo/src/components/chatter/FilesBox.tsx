import { useState } from "react";
import { FileText, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { fullDate, sizeLabel, type ChatFile } from "@/lib/chatter";
import { useConfirm } from "@/components/Confirm";
import type { Act } from "./types";

export const NO_FILE_CONTENTS = "Adding and opening files comes later.";

// The Files box: name, size, who, when, and Remove (Q-C4 option A, Q-C7). With two or more
// files, "Select files" deletes several after one confirmation.
// Spec: agents/chunks/03-chatter/notes/attachments.md.
// Without onDelete (a follower who isn't an assignee, chunk 05) the list is read-only.
export function FilesBox({ files, onDelete, phone }: { files: ChatFile[]; onDelete?: (id: string) => Act; phone: boolean }) {
  const confirm = useConfirm();
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [error, setError] = useState<string | undefined>();

  async function remove(f: ChatFile) {
    const ok = await confirm({
      title: "Delete Attachment",
      body: (
        <p>
          Are you sure you want to delete "{f.name}"?
          <br />
          This action cannot be undone.
        </p>
      ),
      confirm: "Delete Attachment",
      cancel: "Discard",
      danger: true,
    });
    if (ok && onDelete) setError(await onDelete(f.id));
  }
  async function removePicked() {
    const ok = await confirm({ title: "Delete Attachments", body: `Delete ${picked.length} files? This action cannot be undone.`, confirm: `Delete ${picked.length} files`, cancel: "Discard", danger: true });
    if (!ok || !onDelete) return;
    for (const id of picked) {
      const err = await onDelete(id);
      if (err) return setError(err);
    }
    setPicked([]);
    setSelecting(false);
  }

  return (
    <section aria-label="Files" className="my-2 rounded-md border p-2">
      <h3 className="mb-1 text-center text-sm font-semibold text-muted-foreground">Files</h3>
      {files.length === 0 && <p className="text-sm text-muted-foreground">No files on this to-do.</p>}
      <ul className="flex flex-col gap-1.5">
        {files.map((f) => (
          <li key={f.id} className="flex items-center gap-2 rounded-md border px-2 py-1.5">
            {selecting && (
              <input type="checkbox" className="size-4" aria-label={`Select ${f.name}`} checked={picked.includes(f.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, f.id] : picked.filter((x) => x !== f.id))} />
            )}
            <FileText className="size-5 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{f.name}</p>
              <p className="text-xs text-muted-foreground">
                {[sizeLabel(f.size), f.by, f.at ? fullDate(f.at) : ""].filter(Boolean).join(" · ")}
              </p>
            </div>
            {!selecting && onDelete && (
              <Button variant="outline" size="sm" className={cn(phone && "h-11")} onClick={() => void remove(f)}>
                <Trash2 className="size-4" /> Remove
              </Button>
            )}
          </li>
        ))}
      </ul>
      {files.length >= 2 && onDelete && (
        <div className="mt-2 flex gap-2">
          {selecting ? (
            <>
              <Button size="sm" disabled={!picked.length} className="bg-destructive text-white hover:bg-destructive/90" onClick={() => void removePicked()}>
                Delete {picked.length || ""} files
              </Button>
              <Button size="sm" variant="outline" onClick={() => (setSelecting(false), setPicked([]))}>
                Discard selection
              </Button>
            </>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => setSelecting(true)}>
              Select files
            </Button>
          )}
        </div>
      )}
      {error && <p role="alert" className="mt-1 text-sm text-destructive">{error}</p>}
      <p className="mt-2 text-xs text-muted-foreground">{NO_FILE_CONTENTS}</p>
    </section>
  );
}
