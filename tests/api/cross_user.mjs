// Over the real API: a signed-in person invokes the board's row actions on a to-do they are
// NOT on (an id sent directly) and quick_add into someone else's column. Every call must be
// refused. Usage: node tests/api/cross_user.mjs <api url> <login> <password> <foreign todo id> <foreign stage id>
// Writes nothing when the rules hold (each refusal happens before any write).
const [url, login, password, todoId, stageId] = process.argv.slice(2);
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
          waiting.set(id, done); // a refused invoke answers with an error frame keyed by id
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
const checks = [
  ["todos.toggle_done", {}, todoId],
  ["todos.set_priority", { priority: "3" }, todoId],
  ["todos.set_color", { color: 3 }, todoId],
  ["todos.move_card", { stage_id: Number(stageId) }, todoId],
  ["todos.rename", { name: "Cross-user probe" }, todoId],
  ["todos.set_deadline", { date_deadline: "2026-12-24T09:00:00Z" }, todoId],
  ["todos.archive", {}, todoId],
  ["todos.duplicate", {}, todoId],
  ["todos.delete_todo", {}, todoId],
  ["multi_edit", { ids: [Number(todoId)], field: "priority", value: "3" }, undefined],
  ["quick_add", { name: "Cross-user probe", stage_id: Number(stageId) }, undefined],
  // chunk 02, the form
  ["todos.save_todo", { name: "Cross-user probe", user_ids: [] }, todoId],
  ["todos.description_version", { revision_id: 1 }, todoId],
  ["create_todo", { name: "Cross-user probe", stage_id: Number(stageId) }, undefined],
];
let bad = 0;
for (const [action, args, rid] of checks) {
  const f = await me.invoke(action, args, rid);
  const allowed = f.result !== undefined && !f.error;
  if (allowed) bad++;
  console.log(`${allowed ? "FAIL" : "ok  "} ${action}${rid ? ` rid=${rid}` : ""}: ${show(f)}`);
}
const p = await me.flash("todos", todoId, { name: "Cross-user probe" });
console.log(`${p.t === "flashed" ? "FAIL" : "ok  "} flash todos rid=${todoId}: ${p.message ?? p.t}`);
if (p.t === "flashed") bad++;
await me.invoke("sign_out", {});
me.close();
process.exit(bad ? 1 : 0);
