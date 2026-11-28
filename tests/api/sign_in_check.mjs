// Over the real API: what the sign-in answers for a login and password (no session is kept).
// Usage: node tests/api/sign_in_check.mjs <api url> <login> <password>
const [url, login, password] = process.argv.slice(2);
const s = new WebSocket(url.replace(/^http/, "ws") + "/v1/ws");
const run = crypto.randomUUID();
s.onopen = () => s.send(JSON.stringify({ t: "hello", id: 1, protocol: 1 }));
s.onmessage = (m) => {
  const f = JSON.parse(String(m.data));
  if (f.t === "welcome") s.send(JSON.stringify({ t: "invoke", id: 2, run, action: "sign_in", args: { login, password } }));
  if ((f.t === "run" && (f.error || f.result !== undefined)) || (f.t === "error" && f.id === 2)) {
    if (f.result?.token) {
      console.log(`${login}: signed in (uid ${f.result.uid})`);
      // end the session again
      const t = new WebSocket(url.replace(/^http/, "ws") + "/v1/ws");
      t.onopen = () => t.send(JSON.stringify({ t: "hello", id: 1, protocol: 1, token: f.result.token }));
      t.onmessage = (m2) => {
        const g = JSON.parse(String(m2.data));
        if (g.t === "welcome") t.send(JSON.stringify({ t: "invoke", id: 2, run: crypto.randomUUID(), action: "sign_out", args: {} }));
        if (g.t === "run" && (g.result !== undefined || g.error)) process.exit(0);
      };
      t.onclose = () => process.exit(0);
    } else {
      console.log(`${login}: refused: ${f.error?.message ?? f.message}`);
      process.exit(0);
    }
  }
};
setTimeout(() => { console.log(`${login}: timeout`); process.exit(1); }, 10000);
