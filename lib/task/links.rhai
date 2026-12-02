// A task's own link rows (P04, shared-pieces.md #5; architecture review #6 moved it out of the
// mail lib): its tag links and assignee rows, deleted with it by delete_todo and delete_task.
// Each kind keeps its own table keys (`todo_tag`/`todo_user` for a to-do, `task_tag`/`task_user`
// for a project task: each key carries its kind's guard), so the caller passes them.
fn delete_links(tag_links, assignees, task_id) {
    for l in tag_links.where("project_task_id", task_id).list() { tag_links.delete(l.id); }
    for r in assignees.where("task_id", task_id).list() { assignees.delete(r.id); }
}
