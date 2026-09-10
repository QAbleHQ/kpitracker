import { pool } from './db.js'

// Once an assignment's end date has passed, the assignee can no longer touch their own
// progress, notes, milestones, or self-track comments -- only their reviewer (the leader for an
// employee, the manager for a leader) can still update the assessment track and comment there,
// since that's a separate, un-timeboxed track. An admin always bypasses this.
export async function isAssignmentLocked(kpiId, userId) {
  const result = await pool.query(
    'SELECT (end_date IS NOT NULL AND end_date < CURRENT_DATE) AS locked FROM kpi_assignments WHERE kpi_id = $1 AND user_id = $2',
    [kpiId, userId],
  )
  return result.rows[0]?.locked === true
}
