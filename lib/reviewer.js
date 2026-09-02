import { pool } from './db.js'

// Who reviews a given person's progress: an employee's reviewer is their leader; a leader's
// reviewer is their manager. Nobody else has a reviewer track to fill in.
export async function getReviewerId(userId) {
  const result = await pool.query('SELECT role, leader_id, manager_id FROM users WHERE id = $1', [userId])
  const user = result.rows[0]
  if (!user) return null
  if (user.role === 'employee') return user.leader_id
  if (user.role === 'leader') return user.manager_id
  return null
}

// Only the person's direct reviewer (or admin) can move the reviewer track -- not a skip-level
// manager, not oversight in general. Viewing the reviewer track uses the existing broader
// oversight rules elsewhere; this is specifically about who can edit it.
export async function canUpdateReviewerTrack(actor, targetUserId) {
  if (actor.role === 'admin') return true
  if (actor.sub === targetUserId) return false
  const reviewerId = await getReviewerId(targetUserId)
  return reviewerId != null && reviewerId === actor.sub
}

// Label for the reviewer's track, based on the person being reviewed's role.
export function reviewerLabel(subjectRole) {
  if (subjectRole === 'employee') return "Leader's Assessment"
  if (subjectRole === 'leader') return "Manager's Assessment"
  return 'Reviewer Assessment'
}
