// One-click field changes shared by To-do's and Project's card actions (P01, card-actions.md:
// "share the body, not a copy"). Pure.

// The priority a star click sets: the clicked star, or none when the lit top star is clicked
// again; `exact` (keys 0-3, multi-edit, a drop on a priority column) sets it as given.
// Returns the new priority, or #{ refuse } for a value outside 0-3.
fn priority_click(current, value, exact) {
    let v = `${value}`;
    if !["0", "1", "2", "3"].contains(v) { return #{ refuse: "Priority is 0 to 3" }; }
    let old = if current == () { "0" } else { current };
    if exact == true { v } else if old == v { "0" } else { v }
}
