import { pool } from './db.js'

// Who a user is allowed to tag (and therefore notify), by org relationship. `subjectUserId` is
// whose KPI thread this is (a leader viewing their own KPI passes their own id; viewing a
// direct report's KPI passes that report's id) -- it only changes the leader case below.
//   - admin:    anyone
//   - manager:  their leaders, plus those leaders' employees
//   - leader:   on their own KPI, only their own manager (their team has no reason to be
//               tagged/notified about the leader's own progress); on a specific employee's
//               KPI, only that one employee -- never their whole team
//   - employee: only their own leader (not other employees)
// Always re-reads the actor's own row fresh, rather than trusting whatever shape the caller's
// session/actor object happens to have.
export async function getTaggableUsers(actorId, subjectUserId) {
  const selfResult = await pool.query('SELECT id, role, leader_id, manager_id FROM users WHERE id = $1', [actorId])
  const self = selfResult.rows[0]
  if (!self) return []

  if (self.role === 'admin') {
    const result = await pool.query('SELECT id, name, email, role FROM users WHERE id != $1 ORDER BY role, name', [
      actorId,
    ])
    return result.rows
  }

  if (self.role === 'manager') {
    const result = await pool.query(
      `SELECT id, name, email, role FROM users
       WHERE (role = 'leader' AND manager_id = $1)
          OR (role = 'employee' AND leader_id IN (SELECT id FROM users WHERE role = 'leader' AND manager_id = $1))
       ORDER BY role, name`,
      [actorId],
    )
    return result.rows
  }

  if (self.role === 'leader') {
    if (subjectUserId && subjectUserId !== actorId) {
      const subjectResult = await pool.query(
        "SELECT id, name, email, role FROM users WHERE id = $1 AND role = 'employee' AND leader_id = $2",
        [subjectUserId, actorId],
      )
      return subjectResult.rows
    }
    if (!self.manager_id) return []
    const result = await pool.query("SELECT id, name, email, role FROM users WHERE id = $1 AND role = 'manager'", [
      self.manager_id,
    ])
    return result.rows
  }

  if (self.role === 'employee' && self.leader_id) {
    const result = await pool.query("SELECT id, name, email, role FROM users WHERE id = $1 AND role = 'leader'", [
      self.leader_id,
    ])
    return result.rows
  }

  return []
}

export async function canTag(actorId, targetUserId, subjectUserId) {
  const taggable = await getTaggableUsers(actorId, subjectUserId)
  return taggable.some((u) => u.id === targetUserId)
}
