# Customer and sales order item on a converted task (Q-V3)

The user (README Decisions "Billing"): link the sales order item by Odoo's own rule (as computed
for task 225), billable projects offered too, empty when the rule finds none; logic in `lib/`
for reuse by Project and Sales; scenarios for a billable and a non-billable project.

## Odoo's rule (for a to-do: no parent task, no milestone, no sales item yet)

Installed: `sale_project`, `sale_timesheet` (and `sale_service`).

1. **Customer** (`sale_project/models/project_task.py:_compute_partner_id` over
   `project/models/project_task.py:_compute_partner_id`): only when the project is billable
   (`project_project.allow_billable`): the project's `partner_id`. A non-billable project
   leaves it empty (226, Research & Development). `partner_phone` = the customer's
   `res_partner.phone` (`_compute_partner_phone`), empty without a customer.
2. **Sales order item** (`sale_project/models/project_task.py:_compute_sale_line`, then
   `sale_timesheet/models/project_task.py:_compute_sale_line`):
   - not billable → empty;
   - the project has a `sale_line_id` and the project's customer and the task's customer have
     the same commercial partner (`res_partner.commercial_partner_id`) → the project's item
     (225: project 13 → line 71);
   - else, still empty → **the customer's last service line**
     (`sale_timesheet ..._get_last_sol_of_customer_domain`, `search(limit=1)`): lines with
     `is_service` true, `is_expense` not true, `state 'sale'` (also `draft/sale/sent` from
     `sale_service`, so effectively `sale`), `remaining_hours > 0`, company = the task's
     company when it has one (`=?`), `order_partner_id` child of the customer's commercial
     partner; when the project's pricing isn't `task_rate` and the project has an order
     (`sale_line_id.order_id`) and the customers match, only lines of that order. Order:
     `sale.order.line._order = "order_id, sequence, id"`, `order_id` sorted by
     `sale.order._order` (`date_order desc, id desc`): the newest order's first line.
   - none found → empty (224: Joel Willis has no service line).
3. **Sales order** (`_compute_sale_order_id`): with an item, the item's order (or the project's
   order / `reinvoiced_sale_order_id`), kept only if the task's customer has the same commercial
   partner as the order's customer, invoice or delivery address; else empty.
4. Tracking: "Sales Order Item" line (`sale_line_id` is `tracking=True`), value = the line's
   display name (`sale/models/sale_order_line.py:_compute_display_name`): `"<order name> -
   <description>"` where description is the first line of `name`, or the product's display
   name (`[code] name` when it has a code) when `name` is empty or the product's default text
   (the demo lines have `name` ''), then `" (<customer>)"` from `_get_partner_display`
   (225: `S00035 - Senior Architect (Invoice on Timesheets) (Acme Corporation)`; product 202's
   template name, no code). `sale_order_id` isn't tracked.

### Demo data

| project | billable | customer | its item | what a conversion gets |
|---|---|---|---|---|
| 1 Office Design | yes | Joel Willis 8 | none | customer 8, no item (Joel has no service line) — 224 |
| 2 Research & Development | no | none | none | nothing — 226 |
| 3 Renovations | no | none | none | nothing |
| 5 Home Construction | yes | Acme 10 | none | customer 10, **item 86 (S00038)**, order 38 by the fallback (predicted from the rows; confirm in Odoo when built) |
| 12 After-Sales Services | yes | none | none | nothing |
| 13 AGR - S00035 | yes | Acme 10 | 71 | customer 10, item 71, order 35 — 225 |
| 14 DPC - S00036 | yes | Ready Mat 12 | 79 | customer 12, item 79, order 36 |
| 15 ACME - S00037 | yes | Acme 10 | 83 | customer 10, item 83, order 37 |

Acme's service lines (sale, remaining hours > 0), newest order first: 86 (S00038), 65-68
(S00034), 63 (S00033), 82 (S00037).

## Our design

- `lib/sale_line.rhai` (reused by Project and Sales later):
  - `fn task_customer(project)` → partner id or `()`;
  - `fn task_sale_line(project, customer_id, company_id)` → `#{ sale_line_id, sale_order_id,
    label }` or `()` — the steps above, reading the tables below;
  - `fn sale_line_label(line)` → the tracking text.
- Tables (read-only): `sale_line` (`sale_order_line` joined with `sale_order`: id, order_id,
  order_name, order_date, order_partner_id, partner_invoice_id, partner_shipping_id, sequence,
  name, is_service, is_expense, state, remaining_hours, company_id, `commercial_partner_id` of
  the order's customer) and `partner` gains `commercial_partner_id` and `phone`.
- `project.pricing_type` isn't stored in Odoo (computed from the employee mapping): for the
  restriction "only that order's lines", read `project_sale_line_employee_map` (pricing
  `employee_rate` when the project has rows there, else `task_rate`/`fixed_rate` from
  `sale_line`); the demo's billable projects with an item never reach the fallback.

## Scenario

`scenarios-draft.yaml`: `nodo-converts-billable` (AGR: item 71, order 35, tracking line),
`nodo-converts-fallback-line` (Home Construction: item 86, order 38), `nodo-converts-customer`
(Office Design: customer, no item), `nodo-converts-assignee` (R&D: no customer, no item).
