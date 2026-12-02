# Customer and Sales Order Item

## What Vantage already does

- A picker over `partner` through an API entity (search over `searchable` columns); nothing to
  build for searching.
- `save_task` atomic; refusals in words.

## What nodo already has

`table/partner.yaml` (name, email, tz, lang, active), `lib/sale_line.rhai` (`task_sale_line`,
`sale_line_label`, `order_matches`), `table/sale_line.yaml`, `task.partner_name`,
`task.sale_line_label`. The panel and page show Customer and Sales Order Item read-only (chunk 09).

## What Odoo does (task 250, 2026-12-02)

- Shown only when the task has a project and the project is **billable** (`sale_project` view;
  hidden on R&D). New tasks take the project's customer (`_compute_partner_id`).
- Picking Ready Mat (12) on 250 in Office Design wrote: `partner_id` 12, `partner_phone` "(803)-
  873-6126" (the partner's phone, `_compute_partner_phone`), `sale_line_id` 78 and
  `sale_order_id` 36 (Ready Mat's newest service line with hours left, `sale_timesheet.
  _inverse_partner_id` → `last_sol_of_customer`), one tracking message (Note): "Joel Willis →
  Ready Mat (Customer)", "None → S00036 - Customer Care (Prepaid Hours) (Ready Mat) (Sales Order
  Item)". No follower added (the customer follows only when a stage template emails them).
- `sale_project._inverse_partner_id`: when the task's order doesn't belong to the new customer
  (order customer / invoice / delivery address, by commercial entity), the line and order are
  cleared first, then refilled by the rule above. Clearing the customer clears both.
- `_ensure_company_consistency_with_partner`: a customer of another company is refused ("The task
  and the associated partner must be linked to the same company."); the list offers partners of
  the task's company or none.
- The field offers "Create" / "Create and edit" (new contact): Contacts area, not here.
- Sales Order Item: editable in Odoo with a "+" that creates a sales order; `_check_sale_line_type`
  refuses expense lines. Sales area (chunks.md "Other areas"); shown read-only here.
- Time logged on the task follows the customer (`account_analytic_line._compute_partner_id`):
  Q-F3.

## Our design

- **Table** `partner` gains `phone`, `company_id`, `commercial_partner_id`, `is_company`,
  `parent_name` (for "Acme Corporation, Willie Burke"); API entity `customers` (read-only, list,
  filters `active`, `company_id`, search on name/email).
- **Screen**: Customer row is a picker (`CustomerPicker`: search, "None" to clear) on billable
  projects; hidden otherwise (as Odoo). Sales Order Item stays read-only text with a muted hint
  while the customer is changed and unsaved: "Set by the customer's orders when you save".
- **Save**: `save_task` gains `partner_id` (int; 0 clears). Body:
  `mv::customer_change(t, project, customer, lines)` in `lib/task/move.rhai` →
  `#{ patch: partner_id, partner_phone, sale_line_id, sale_order_id; lines: Customer (10),
  Sales Order Item (100) }`; refusals "That customer belongs to another company", "Customers are
  set on billable projects only".
- `lib/sale_line.rhai`: `task_sale_line(project, customer, company_id, lines)` today assumes the
  customer is the project's. Generalise: the customer's commercial entity comes from the
  `partner` row (`commercial_partner_id`), and the project's own line is taken only when the
  project's commercial entity is the task's (Odoo's condition). Conversion and quick add keep
  their results (their customer is the project's).
- Changing project and customer in one Save: project first, then the customer rule on the new
  project (Odoo applies the vals together; the explicit customer wins over the project's).

**Company rule as built (security review, 2026-12-02)** (`mv::customer_allowed`): a customer
without a company is always allowed; one with a company only when it is the task's company
(task with a company: `_ensure_company_consistency_with_partner`), or, on a task without a
company, one of my companies (the partner rule decides what the user may pick). Otherwise
"That customer belongs to another company". The picker's list follows the partner rule on
the server (table/partner.yaml).

## How it is checked

Scenarios `customer-change` (250's change: line 78 / order 36 in the fixture), what-ifs
`customer-cleared`, `customer-other-company`, `customer-on-non-billable`. The picker's list and the
hidden row on non-billable projects: gallery and a browser check.
