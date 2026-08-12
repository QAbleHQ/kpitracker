import { pool } from './db.js'

export async function recomputeAssignmentProgress(kpiId, userId) {
  const result = await pool.query('SELECT progress_percent FROM milestones WHERE kpi_id = $1 AND user_id = $2', [
    kpiId,
    userId,
  ])
  const rows = result.rows
  if (rows.length === 0) return

  const avg = Math.round(rows.reduce((sum, r) => sum + r.progress_percent, 0) / rows.length)
  const status = avg >= 100 ? 'done' : avg > 0 ? 'in_progress' : 'not_started'

  await pool.query('UPDATE kpi_assignments SET progress_percent = $1, status = $2 WHERE kpi_id = $3 AND user_id = $4', [
    avg,
    status,
    kpiId,
    userId,
  ])
}

export async function copyMilestoneTemplatesToAssignment(kpiId, userId) {
  const templatesResult = await pool.query(
    'SELECT id, title, progress_percent FROM milestones WHERE kpi_id = $1 AND user_id IS NULL',
    [kpiId],
  )
  if (templatesResult.rows.length === 0) return

  for (const template of templatesResult.rows) {
    await pool.query(
      `INSERT INTO milestones (kpi_id, title, progress_percent, user_id, source_milestone_id)
       SELECT $1, $2, $3, $4, $5
       WHERE NOT EXISTS (
         SELECT 1 FROM milestones WHERE kpi_id = $1 AND user_id = $4 AND source_milestone_id = $5
       )`,
      [kpiId, template.title, template.progress_percent, userId, template.id],
    )
  }

  await recomputeAssignmentProgress(kpiId, userId)
}
