import { pool } from './db.js'

// Same "is this employee in my hierarchy" rule used for the Employees list: admin sees
// everyone, a manager sees employees under their own leaders (and, for skill tags specifically,
// their own leaders too -- a leader can have skills tagged on them the same way an employee
// can), a leader sees their own direct reports. Peer leaders don't apply here -- skill tags are
// specifically about people IN your hierarchy, and (unlike KPI tagging) there's no cross-leader
// collaboration case for them.
export async function canAccessEmployeeSkills(actor, targetUserId) {
  if (actor.role === 'admin') return true
  if (actor.sub === targetUserId) return true

  if (actor.role === 'manager') {
    const result = await pool.query(
      `SELECT 1 FROM users
       WHERE id = $1 AND (
         (role = 'employee' AND (
           created_by = $2
           OR leader_id IN (SELECT id FROM users WHERE role = 'leader' AND manager_id = $2)
         ))
         OR (role = 'leader' AND (created_by = $2 OR manager_id = $2))
       )`,
      [targetUserId, actor.sub],
    )
    return result.rows.length > 0
  }

  if (actor.role === 'leader') {
    const result = await pool.query(
      "SELECT 1 FROM users WHERE id = $1 AND role = 'employee' AND (created_by = $2 OR leader_id = $2)",
      [targetUserId, actor.sub],
    )
    return result.rows.length > 0
  }

  return false
}

// Adding/removing tags is a leader/manager/admin action only -- an employee can view their own
// skill list but never edit it themselves.
export async function canManageEmployeeSkills(actor, targetUserId) {
  if (actor.sub === targetUserId) return false
  return canAccessEmployeeSkills(actor, targetUserId)
}
