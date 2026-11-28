// Over the real API: sign in, run one form save (todos.save_todo) on a to-do, print the result,
// sign out. Usage:
//   node tests/api/save_once.mjs <api url> <login> <password> <todo id> '<args as JSON>'
// e.g. '{"name":"Order printer toner (2 boxes)","tag_ids":[11,12],"date_deadline":"2026-12-04T10:00:00Z"}'
// An optional last argument names another row action of `todos` (delete_todo, archive, …).
const [url, login, password, todoId, argsJson, action = "save_todo"] = process.argv.slice(2);
const wsUrl = url.replace(/^http/, "ws") + "/v1/ws";

function connect(token) {
  return new Promise((resolve) => {
    const s = new WebSocket(wsUrl);
    const waiting = new Map();
    let n = 10;
    s.onopen = () => s.send(JSON.stringify({ t: "hello", id: 1, protocol: 1, token }));
    s.onmessage = (m) => {
      const f = JSON.parse(String(m.data));
      if (f.t === "welcome") resolve(api);
      const done = waiting.get(f.run) ?? waiting.get(f.id);
      if (done && (f.t === "error" || f.t === "rejected" || (f.t === "run" && (f.error || f.result !== undefined)))) done(f);
    };
    const api = {
      invoke: (action, args, rid) =>
        new Promise((r) => {
          const run = crypto.randomUUID();
          const id = ++n;
          const done = (f) => { waiting.delete(run); waiting.delete(id); r(f); };
          waiting.set(run, done);
          waiting.set(id, done);
          s.send(JSON.stringify({ t: "invoke", id, run, action, rid, args }));
          setTimeout(() => { if (waiting.has(run)) done({ timeout: true }); }, 10000);
        }),
      close: () => s.close(),
    };
  });
}

const anon = await connect(undefined);
const signIn = await anon.invoke("sign_in", { login, password });
anon.close();
if (!signIn.result?.token) { console.log("sign-in failed", JSON.stringify(signIn)); process.exit(2); }
const me = await connect(signIn.result.token);
const t0 = Date.now();
const saved = await me.invoke(`todos.${action}`, JSON.parse(argsJson), todoId);
console.log(JSON.stringify({ result: saved.result ?? saved.error ?? saved, ms: Date.now() - t0 }));
await me.invoke("sign_out", {});
me.close();
process.exit(saved.result ? 0 : 1);
