import { pool } from './db.js'

// Who a given user may assign a KPI to -- mirrors the target validation in the assign API
// routes, so the checklist never offers someone the server would reject.
export async function getAssignableUsers(user) {
  const result =
    user.role === 'admin'
      ? await pool.query("SELECT id, name, email, role FROM users WHERE role IN ('employee', 'leader') ORDER BY role, name")
      : user.role === 'manager'
        ? // A manager assigns to their own leaders only -- never to the employees under them.
          await pool.query(
            "SELECT id, name, email, role FROM users WHERE role = 'leader' AND manager_id = $1 ORDER BY name",
            [user.id],
          )
        : // A leader can only assign to their own direct-report employees -- never another
          // leader, even a peer under the same manager.
          await pool.query("SELECT id, name, email, role FROM users WHERE role = 'employee' AND leader_id = $1 ORDER BY name", [
            user.id,
          ])
  return result.rows
}

// The people whose assignments this user may see and manage: the same set as who they can assign
// to. Anyone else on a KPI is hidden from them (only counted) -- a leader sees their own
// employees, a manager their own leaders, an admin everyone.
export async function getAssignScopeIds(user) {
  return new Set((await getAssignableUsers(user)).map((u) => u.id))
}

export function splitByScope(assignees, scopeIds) {
  const visible = assignees.filter((a) => scopeIds.has(a.id))
  return { visible, hiddenCount: assignees.length - visible.length }
}
