# The Project area in the web app (folded into P01)

chunks.md: "the Project area in the web Shell (area switcher, `/project`), project users and
managers only (session flags from PR D); `/` goes to the last area used".

## What Vantage already does

- Sign-in and the session (`session.is_project_user`, `is_project_manager`, `company_ids`,
  `partner_id`, set at sign-in by PR D; a group change applies at the next sign-in, accepted).
- Row rules: a person without the Project group still reads tasks they follow (Odoo's
  employee rule); nothing extra to hide in the API.
- Routes are ours (`react-router`, `lib/routes.ts`).

## Our design

- **Area switcher** in the header's left, before the title: "To-do" | "Project" (a segmented
  control on a computer, a menu on a phone). Shown only when `is_project_user`; To-do users
  without the group see today's header unchanged.
- The header's middle part belongs to the area: To-do keeps its New, title "To-dos", search,
  views, activities; Project shows New (on a board), the title (Projects / project name),
  search, filters. `Shell` splits into `AppHeader` (switcher, user, sign out, keys help) and an
  area toolbar slot.
- **`/`** redirects to the last area used (localStorage `nodo:last-area`, default `/todo`);
  `/project` for someone without the group redirects to `/todo` with a toast "Project is for
  project users".
- Routes: `/project`, `/project/:projectId`, `/project/:projectId/task/:taskId`,
  `/project/task/:id` (existing). Lazy-loaded (the To-do board stays light on a phone).
- Keys: `G P` / `G T` jump between areas (ours; listed in the `?` help).

## How it is checked

Display only: as Mitchell and Marc the switcher shows; as Monica it doesn't and `/project`
redirects. A web test for the redirect rule.
