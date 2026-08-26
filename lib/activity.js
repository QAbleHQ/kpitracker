import { pool } from './db.js'

export async function logActivity({ userId, action, description, kpiId = null }) {
  await pool.query(
    'INSERT INTO activity_log (user_id, action, description, kpi_id) VALUES ($1, $2, $3, $4)',
    [userId, action, description, kpiId],
  )
}

// Who is allowed to view whose activity: yourself, always; beyond that, the same oversight
// used throughout the app (Leader -> their own reports, Manager -> their leaders + those
// leaders' employees, Admin -> anyone).
export async function canViewActivity(actorId, targetUserId) {
  if (actorId === targetUserId) return true

  const selfResult = await pool.query('SELECT id, role FROM users WHERE id = $1', [actorId])
  const self = selfResult.rows[0]
  if (!self) return false

  if (self.role === 'admin') return true

  if (self.role === 'manager') {
    const result = await pool.query(
      `SELECT 1 FROM users
       WHERE id = $1 AND (
         (role = 'leader' AND manager_id = $2)
         OR (role = 'employee' AND leader_id IN (SELECT id FROM users WHERE role = 'leader' AND manager_id = $2))
       )`,
      [targetUserId, actorId],
    )
    return result.rows.length > 0
  }

  if (self.role === 'leader') {
    const result = await pool.query("SELECT 1 FROM users WHERE id = $1 AND leader_id = $2", [targetUserId, actorId])
    return result.rows.length > 0
  }

  return false
}
