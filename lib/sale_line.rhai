// A project task's customer and sales order item, by Odoo's rule (sale_project, sale_timesheet),
// for a task with no parent, milestone or item of its own: what a conversion gets (chunk 09,
// Q-V3), and later Project and Sales. Helpers read no tables: pass the rows / handles.
// Spec: agents/chunks/09-convert/notes/sale-line.md.

// The customer: the project's, only when the project is billable; else ().
fn task_customer(project) {
    if project == () || project.allow_billable != true || project.partner_id == () { return (); }
    parse_int(`${project.partner_id}`)
}

fn same(a, b) { a != () && b != () && parse_int(`${a}`) == parse_int(`${b}`) }

// The customer's commercial entity (Odoo's commercial_partner_id): from the `partner` row, else
// the project's when it is the project's customer, else the customer itself.
fn commercial_of(customer, project) {
    if customer.commercial_partner_id != () { return customer.commercial_partner_id; }
    if project != () && same(customer.id, project.partner_id) && project.partner_commercial_id != () { return project.partner_commercial_id; }
    customer.id
}

// The item `line_id` (a sale_line id) kept for `customer`: when its order is the customer's
// (order, invoice or delivery address), as Odoo's _inverse_partner_id keeps it.
fn keeps_line(lines, line_id, customer, project) {
    if line_id == () || customer == () { return false; }
    let l = lines.get(parse_int(`${line_id}`));
    l != () && order_matches(l, commercial_of(customer, project))
}

// The line's name as Odoo shows it: "<order> - <first line of its text, else the product>
// (<customer>)". `line` is a `sale_line` row.
fn sale_line_label(line) {
    let text = if line.name == () { "" } else { `${line.name}` };
    let nl = text.index_of("\n");
    if nl >= 0 { text = text.sub_string(0, nl); }
    if text == "" { text = if line.product_label == () { "" } else { line.product_label }; }
    let out = `${line.order_name} - ${text}`;
    if line.customer_name != () && line.customer_name != "" { out += ` (${line.customer_name})`; }
    out
}

// Is the order's customer, invoice or delivery address the customer's commercial entity?
fn order_matches(line, commercial) {
    same(line.order_commercial_partner_id, commercial) || same(line.invoice_commercial_partner_id, commercial)
        || same(line.shipping_commercial_partner_id, commercial)
}

// Newer first: Odoo's sale.order.line order (order_id by date_order desc, id desc; then
// sequence, id).
fn before(a, b) {
    if a.order_date != b.order_date { return a.order_date > b.order_date; }
    let oa = parse_int(`${a.order_id}`);
    let ob = parse_int(`${b.order_id}`);
    if oa != ob { return oa > ob; }
    let sa = if a.sequence == () { 0 } else { a.sequence };
    let sb = if b.sequence == () { 0 } else { b.sequence };
    if sa != sb { return sa < sb; }
    parse_int(`${a.id}`) < parse_int(`${b.id}`)
}

// The item: #{ sale_line_id, sale_order_id, label } or ().
// `project` a `project` row; `customer` the task's customer (a `partner` row) or ();
// `company_id` the task's company or (); `lines` the handle table("sale_line").
//  1. not billable or no customer → ();
//  2. the project's own item when its customer is the task's (commercial entity);
//  3. else the customer's newest service line with hours left (sale, not an expense, the task's
//     company when it has one). The "only the project's order" narrowing never applies here:
//     it needs the project's item with the same customer, which step 2 already took.
fn task_sale_line(project, customer, company_id, lines) {
    if project == () || project.allow_billable != true || customer == () { return (); }
    let commercial = commercial_of(customer, project);
    let line = ();
    // The project's own item, only when the project's customer is the task's (commercial
    // entity), as Odoo's condition (P02, customer.md).
    let project_commercial = if project.partner_commercial_id == () { project.partner_id } else { project.partner_commercial_id };
    if project.sale_line_id != () && same(project_commercial, commercial) {
        let own = lines.get(parse_int(`${project.sale_line_id}`));
        if own != () && same(own.order_commercial_partner_id, commercial) { line = own; }
    }
    if line == () {
        for l in lines.where("is_service", true).where("state", "sale").list() {
            if l.is_expense == true || l.remaining_hours == () || parse_float(`${l.remaining_hours}`) <= 0.0 { continue; }
            if l.display_type != () { continue; }
            if company_id != () && !same(l.company_id, company_id) { continue; }
            if !same(l.order_commercial_partner_id, commercial) { continue; }
            if line == () || before(l, line) { line = l; }
        }
    }
    if line == () { return (); }
    // The order, kept when it is the customer's (Odoo's _compute_sale_order_id).
    let order = if order_matches(line, commercial) { parse_int(`${line.order_id}`) } else { () };
    #{ sale_line_id: parse_int(`${line.id}`), sale_order_id: order, label: sale_line_label(line) }
}
