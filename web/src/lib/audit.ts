import type { User } from "./auth";
import { q } from "./db";
import { adminScope, shownName } from "./scope";

// The admin audit log: every moderation step (suspend, restore, pause or remove a listing,
// settle a dispute, cancel someone else's order) with who did it and when.

export type AuditTarget = "user" | "listing" | "order";

/** Records one admin action. */
export async function logAdmin(admin: User, action: string, targetType: AuditTarget, targetId: number, note = "") {
  await q("INSERT INTO admin_log (admin_id, action, target_type, target_id, note) VALUES ($1,$2,$3,$4,$5)", [
    admin.id,
    action,
    targetType,
    targetId,
    note.slice(0, 500),
  ]);
}

/** The latest admin actions. The demo admin sees real admins' names anonymised. */
export async function listAdminLog(viewer: User, limit = 60) {
  const scope = adminScope(viewer) ?? "demo";
  const rows = await q<{
    id: number;
    action: string;
    target_type: AuditTarget;
    target_id: number;
    note: string;
    created_at: string;
    admin_id: number | null;
    admin_name: string | null;
    admin_email: string | null;
  }>(
    `SELECT a.id, a.action, a.target_type, a.target_id, a.note, a.created_at, a.admin_id, u.name AS admin_name, u.email AS admin_email
     FROM admin_log a LEFT JOIN users u ON u.id = a.admin_id ORDER BY a.created_at DESC, a.id DESC LIMIT $1`,
    [limit],
  );
  return rows.map(({ admin_email, admin_name, ...r }) => ({
    ...r,
    admin_name:
      admin_name && admin_email
        ? shownName(scope, { id: r.admin_id ?? 0, name: admin_name, email: admin_email })
        : "Skillyard",
  }));
}
