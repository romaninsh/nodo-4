// The chatter's, files' and activities' actions on any record (P05, record-table.md "One set
// of chatter actions"): top-level actions taking the record as `model` + `res_id`, a to-do or
// project task ("project.task") or a project ("project.project"). Each body checks Odoo's
// rules for the record; a refusal comes back in its words. Typed from the bindings: the
// action's name and its other arguments are checked at the call (P05 review #6).
import type { ProjectActions } from "../vantage.gen";
import type { useDb } from "../db";
import { plainError } from "./errors";

type Db = ReturnType<typeof useDb>;
export type RecordModel = "project.task" | "project.project";
export type RecordRef = { model: string; resId: string };
export type RecordRun = { ok: boolean; value?: unknown; error?: string };

// The project actions that take a record (`model` + `res_id`).
export type RecordAction = {
  [K in keyof ProjectActions]: ProjectActions[K]["args"] extends { model: string; res_id: number } ? K : never;
}[keyof ProjectActions];
// What such an action takes besides the record.
export type RecordArgs<K extends RecordAction> = Omit<ProjectActions[K]["args"], "model" | "res_id">;

type Starter = { start: (a: unknown) => { done: Promise<{ ok: boolean; value?: unknown }>; error?: { message?: string } } };

export async function runOnRecord<K extends RecordAction>(db: Db, rec: RecordRef, action: K, args: RecordArgs<K>): Promise<RecordRun> {
  // One generic call over 21 typed factories: TypeScript can't pick the factory for a union
  // key, so the lookup is widened here, once; callers stay checked by the signature above.
  const starter = (db.run as unknown as Record<RecordAction, Starter>)[action];
  const run = starter.start({ ...args, model: rec.model, res_id: Number(rec.resId) });
  const out = await run.done;
  return out.ok ? { ok: true, value: out.value } : { ok: false, error: plainError(run.error?.message, "That didn't work") };
}
