// Over the real API: sign in, quick add one to-do, print its id, sign out. For measuring what
// one web write costs elsewhere (live updates). Usage:
//   node tests/api/quick_add_once.mjs <api url> <login> <password> <stage id> <title>
const [url, login, password, stageId, title] = process.argv.slice(2);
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
      if (done && (f.t === "error" || (f.t === "run" && (f.error || f.result !== undefined)))) done(f);
    };
    const api = {
      invoke: (action, args) =>
        new Promise((r) => {
          const run = crypto.randomUUID();
          const id = ++n;
          const done = (f) => { waiting.delete(run); waiting.delete(id); r(f); };
          waiting.set(run, done);
          waiting.set(id, done);
          s.send(JSON.stringify({ t: "invoke", id, run, action, args }));
        }),
      close: () => s.close(),
    };
  });
}

const anon = await connect(undefined);
const signIn = await anon.invoke("sign_in", { login, password });
anon.close();
const me = await connect(signIn.result.token);
const t0 = Date.now();
const added = await me.invoke("quick_add", { name: title, stage_id: Number(stageId) });
console.log(JSON.stringify({ result: added.result ?? added.error, ms: Date.now() - t0, at: new Date(t0).toISOString() }));
await me.invoke("sign_out", {});
me.close();
process.exit(0);
