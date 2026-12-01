// Colleagues (chunk 05): the people who can be assigned, mentioned and added as followers:
// active, internal (not portal) users with the To-do app. The server's list is the same
// (lib/odoo_mail.rhai `colleague`, lib/board.rhai `assignable`).
import type { PeopleFields } from "../vantage.gen";
import type { Person } from "./keywords";

type PersonRow = Pick<PeopleFields, "id" | "login" | "partner.name" | "active" | "share" | "is_regular">;

// A person in a picker: name, else login, else id.
export type PersonOption = { id: string; name: string; login: string };

// The same rule as a server-side condition, for a collection that needs only colleagues.
export const COLLEAGUE_WHERE = { active: true, share: false, is_regular: true } as const;

export const isColleague = (p: Pick<PersonRow, "active" | "share" | "is_regular">) =>
  p.active === true && p.share === false && p.is_regular === true;

export const personOption = (p: PersonRow): PersonOption => ({ id: p.id, name: p["partner.name"] ?? p.login ?? p.id, login: p.login ?? "" });

// The assignee and follower pickers' list.
export const colleagueOptions = (rows: readonly PersonRow[]): PersonOption[] => rows.filter(isColleague).map(personOption);

// The quick add's @user list (keywords.ts matches on login and name).
export const colleaguePeople = (rows: readonly PersonRow[]): Person[] =>
  rows.filter(isColleague).map((p) => ({ id: p.id, login: p.login, name: p["partner.name"] }));
