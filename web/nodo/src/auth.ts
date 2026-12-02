// The signed-in person's token and Odoo user id, kept across reloads (phones too).
const TOKEN = "nodo.token";
const UID = "nodo.uid";
const LOGIN = "nodo.login";

export const auth = {
  token: () => localStorage.getItem(TOKEN) ?? undefined,
  uid: () => {
    const v = localStorage.getItem(UID);
    return v ? Number(v) : undefined;
  },
  login: () => localStorage.getItem(LOGIN) ?? "",
  save(token: string, uid: number, login: string) {
    localStorage.setItem(TOKEN, token);
    localStorage.setItem(UID, String(uid));
    localStorage.setItem(LOGIN, login);
  },
  clear() {
    localStorage.removeItem(TOKEN);
    localStorage.removeItem(UID);
    // The login stays, so signing in again needs only the password.
  },
};
