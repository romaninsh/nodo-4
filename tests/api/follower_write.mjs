// Chunk 05 (Q-S1 A), over the real API: a follower who isn't an assignee reads the to-do by
// its id through `todo_detail`, but every write except the chatter's own (post, react,
// bookmark, mark read, unfollow) is refused. Usage:
//   node tests/api/follower_write.mjs <api url> <login> <password> <followed todo id> <message id on it>
// Writes nothing when the rules hold (each refusal happens before any write).
const [url, login, password, todoId, messageId] = process.argv.slice(2);
const ws = (u) => new WebSocket(u.replace(/^http/, "ws") + "/v1/ws");

function session(token) {
  return new Promise((resolve, reject) => {
    const s = ws(url);
    const waiting = new Map();
    let n = 10;
    s.onmessage = (m) => {
      const f = JSON.parse(String(m.data));
      if (f.t === "welcome") resolve(api);
      const key = f.run ?? f.id;
      const w = waiting.get(key);
      if (!w) return;
      if (f.t === "error" || f.t === "rejected") { waiting.delete(key); w(f); }
      if (f.t === "run" && (f.status === "done" || f.status === "failed" || f.error || f.result !== undefined)) { waiting.delete(key); w(f); }
      if (f.t === "flashed") { waiting.delete(key); w(f); }
    };
    s.onerror = reject;
    s.onopen = () => s.send(JSON.stringify({ t: "hello", id: 1, protocol: 1, token }));
    const api = {
      invoke(action, args, rid) {
        const run = crypto.randomUUID();
        const id = ++n;
        return new Promise((r) => {
          const done = (f) => { waiting.delete(run); waiting.delete(id); r(f); };
          waiting.set(run, done);
          waiting.set(id, done);
          s.send(JSON.stringify({ t: "invoke", id, run, action, rid, args }));
          setTimeout(() => { if (waiting.has(run)) done({ timeout: true }); }, 8000);
        });
      },
      flash(table, rid, patch) {
        const id = ++n;
        return new Promise((r) => { waiting.set(id, r); s.send(JSON.stringify({ t: "flash", id, table, rid, patch })); });
      },
      close: () => s.close(),
    };
  });
}

const anon = await session(undefined);
const signIn = await anon.invoke("sign_in", { login, password });
anon.close();
const token = signIn.result?.token;
if (!token) { console.log("sign-in failed", JSON.stringify(signIn)); process.exit(2); }
const me = await session(token);
const show = (f) => f.error?.message ?? f.message ?? (f.result ? `ALLOWED ${JSON.stringify(f.result)}` : JSON.stringify(f));
const tid = Number(todoId);
const mid = Number(messageId);
const checks = [
  // the board's and the form's actions, by id on `todos` (the follower can't see the row)
  ["todos.toggle_done", {}, todoId],
  ["todos.set_priority", { priority: "3" }, todoId],
  ["todos.set_color", { color: 3 }, todoId],
  ["todos.rename", { name: "Follower probe" }, todoId],
  ["todos.set_deadline", { date_deadline: "2026-12-24T09:00:00Z" }, todoId],
  ["todos.archive", {}, todoId],
  ["todos.duplicate", {}, todoId],
  ["todos.delete_todo", {}, todoId],
  ["todos.save_todo", { name: "Follower probe" }, todoId],
  ["todos.save_todo", { user_ids: [2, 5] }, todoId],
  ["todos.description_version", { revision_id: 1 }, todoId],
  // the chatter's other actions: followers, pins, edits, activities
  ["todos.add_followers", { user_ids: [8] }, todoId],
  ["todos.remove_follower", { partner_id: 3 }, todoId],
  ["todos.set_follower_subtypes", { partner_id: 3, subtype_ids: [1] }, todoId],
  ["todos.pin_message", { message_id: mid }, todoId],
  ["todos.edit_message", { message_id: mid, body: "Follower probe" }, todoId],
  ["todos.delete_message", { message_id: mid }, todoId],
  ["todos.schedule_activity", { activity_type_id: 4, summary: "Follower probe", date_deadline: "2026-12-24", user_id: 2 }, todoId],
  // top-level actions that take ids
  ["multi_edit", { ids: [tid], field: "priority", value: "3" }, undefined],
  ["multi_edit", { ids: [tid], field: "user_ids", add_user_ids: [5] }, undefined],
  // the panel's record offers only the chatter's own actions
  ["todo_detail.save_todo", { name: "Follower probe" }, todoId],
  ["todo_detail.add_followers", { user_ids: [8] }, todoId],
];
let bad = 0;
for (const [action, args, rid] of checks) {
  const f = await me.invoke(action, args, rid);
  const allowed = f.result !== undefined && !f.error;
  if (allowed) bad++;
  console.log(`${allowed ? "FAIL" : "ok  "} ${action}${rid ? ` rid=${rid}` : ""}: ${show(f)}`);
}
for (const entity of ["todos", "todo_detail"]) {
  const p = await me.flash(entity, todoId, { name: "Follower probe" });
  console.log(`${p.t === "flashed" ? "FAIL" : "ok  "} flash ${entity} rid=${todoId}: ${p.message ?? p.t}`);
  if (p.t === "flashed") bad++;
}
await me.invoke("sign_out", {});
me.close();
process.exit(bad ? 1 : 0);
