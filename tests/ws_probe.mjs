// tests/ws_probe.mjs <api-url> - the deploy's smoke check over the WebSocket (node 22+, no
// packages): a signed-out visitor is refused, a wrong password is refused, the demo account
// (Odoo's demo/demo) signs in, the signed-in socket opens the board's tables, and signing out
// ends the session. Every outcome is asserted; any wrong one, a socket that never opens, a close
// mid-request, or a reply slower than 10 s exits 1.
//   node tests/ws_probe.mjs https://nodo-vg-129027965449.europe-west2.run.app
import { isDeepStrictEqual } from "node:util";

const api = process.argv[2];
if (!api) {
  console.log("usage: node tests/ws_probe.mjs <api-url>");
  process.exit(2);
}
const LOGIN = process.env.PROBE_LOGIN ?? "demo";
const PASSWORD = process.env.PROBE_PASSWORD ?? "demo";
const REPLY_WAIT_MS = 10000;
let checks = 0, failed = 0;

function abort(why) {
  console.log(`FAIL: ${why}`);
  process.exit(1);
}

function check(label, pass, detail) {
  checks++;
  if (!pass) failed++;
  console.log(`${pass ? "ok  " : "FAIL"} ${label}${pass ? "" : `: ${detail}`}`);
}
const equal = (label, actual, expected) =>
  check(label, isDeepStrictEqual(actual, expected), `got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);
const outcome = (f) => `${f.t}${f.kind ? ` ${f.kind}` : ""}${f.message ? ` (${f.message})` : ""}`;
const ok = (label, reply) => check(label, !["rejected", "error"].includes(reply.t), outcome(reply));
const refused = (label, reply) => check(label, ["rejected", "error"].includes(reply.t), outcome(reply));

// One socket. `send` resolves with the reply to its id; `invoke` resolves with the run's last
// frame (finished or failed). A hello the server refuses resolves `hello` with that frame.
function connect(token) {
  const url = api.replace(/^http/, "ws") + "/v1/ws";
  return new Promise((resolve) => {
    const ws = new WebSocket(url);
    const pending = new Map(), runs = new Map();
    let id = 0, closing = false;
    const wait = (map, key, what) => new Promise((res) => {
      const timer = setTimeout(() => abort(`no reply to ${what} in ${REPLY_WAIT_MS / 1000} s`), REPLY_WAIT_MS);
      map.set(key, (f) => { clearTimeout(timer); map.delete(key); res(f); });
    });
    const send = (frame) => {
      frame.id = ++id;
      const reply = wait(pending, frame.id, `${frame.t} ${frame.table ?? frame.action ?? ""}`);
      ws.send(JSON.stringify(frame));
      return reply;
    };
    const invoke = async (action, args = {}) => {
      const run = crypto.randomUUID();
      const end = wait(runs, run, `run of ${action}`);
      const started = await send({ t: "invoke", run, action, args });
      if (started.t === "error" || started.t === "rejected") { runs.delete(run); return started; }
      return end;
    };
    ws.onmessage = (m) => {
      const f = JSON.parse(String(m.data));
      if (f.t === "run" && runs.has(f.run) && (f.status === "finished" || f.status === "failed" || f.error || f.result !== undefined)) runs.get(f.run)(f);
      else if (f.id && pending.has(f.id)) pending.get(f.id)(f);
    };
    ws.onerror = () => abort(`can't reach ${url}`);
    ws.onclose = () => { if (!closing && (pending.size || runs.size)) abort(`${url} closed the connection`); };
    ws.onopen = async () => {
      const hello = await send({ t: "hello", protocol: 1, ...(token ? { token } : {}) });
      resolve({ hello, send, invoke, close: () => { closing = true; ws.close(); } });
    };
  });
}

// Signed out: only the sign-in runs.
const anon = await connect();
equal("a visitor connects signed out", anon.hello.t === "welcome" && anon.hello.anonymous, true);
refused("a signed-out visitor can't open the board (must be refused)", await anon.send({ t: "open_table", table: "todos", limit: 1 }));
const wrong = await anon.invoke("sign_in", { login: LOGIN, password: `${PASSWORD}-wrong` });
check("a wrong password is refused (must be refused)", wrong.status === "failed" || wrong.t === "error", outcome(wrong));
const signed = await anon.invoke("sign_in", { login: LOGIN, password: PASSWORD });
const token = signed.result?.token;
check(`${LOGIN} signs in`, typeof token === "string" && token.length > 0, signed.error?.message ?? outcome(signed));
anon.close();
if (!token) abort(`no token for ${LOGIN}`);

// Signed in: the board's own reads.
const me = await connect(token);
equal(`the token opens a session as ${LOGIN}`, me.hello.t === "welcome" && !me.hello.anonymous, true);
for (const table of ["stages", "todos", "tags"]) {
  const reply = await me.send({ t: "open_table", table, limit: 5 });
  ok(`${LOGIN} opens ${table}`, reply);
}
const out = await me.invoke("sign_out");
check(`${LOGIN} signs out`, out.status !== "failed" && out.t !== "error", out.error?.message ?? outcome(out));
me.close();

// The token is spent.
// The token is spent: the hello is refused, or the socket is signed out and refused the board.
const again = await connect(token);
const board = again.hello.t === "welcome" ? await again.send({ t: "open_table", table: "todos", limit: 1 }) : again.hello;
refused("the signed-out token no longer opens the board (must be refused)", board);
again.close();

console.log(`${checks} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
