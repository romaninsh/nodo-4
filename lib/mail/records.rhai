// What Odoo's mail_thread.unlink deletes with a record (P02, moved out of delete_todo): its
// messages with their notifications and recipients, its followers with their subtypes, its
// activities. The database cascades the rest (mail_mail, reactions, bookmarks, attachment
// links). `mail` is lib/mail/notify.rhai's handles map (P02 review #4), `activities`
// table("activity").
// Spec: agents/chunks/01-board/notes/archive-duplicate-delete.md; agents/chunks/P02-task-form/
// notes/duplicate-archive-delete.md.

fn delete_mail(mail, activities, model, res_id) {
    for msg in mail.messages.where("model", model).where("res_id", res_id).list() {
        let mid = parse_int(`${msg.id}`);
        for n in mail.notifications.where("mail_message_id", mid).list() { mail.notifications.delete(n.id); }
        for r in mail.message_partners.where("mail_message_id", mid).list() { mail.message_partners.delete(r.id); }
        mail.messages.delete(msg.id);
    }
    for f in mail.followers.where("res_model", model).where("res_id", res_id).list() {
        let fid = parse_int(`${f.id}`);
        for s in mail.follower_subtypes.where("mail_followers_id", fid).list() { mail.follower_subtypes.delete(s.id); }
        mail.followers.delete(f.id);
    }
    for a in activities.where("res_model", model).where("res_id", res_id).list() { activities.delete(a.id); }
}
