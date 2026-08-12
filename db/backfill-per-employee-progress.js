import dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const { pool } = await import('../lib/db.js')

async function backfillAssignmentProgress() {
  const result = await pool.query(
    `UPDATE kpi_assignments ka
     SET status = k.status, progress_percent = k.progress_percent, notes = k.notes
     FROM kpis k
     WHERE k.id = ka.kpi_id`,
  )
  console.log(`kpi_assignments: backfilled ${result.rowCount} rows with each KPI's prior shared status/progress/notes`)
}

async function backfillMilestoneInstances() {
  const result = await pool.query(
    `INSERT INTO milestones (kpi_id, title, progress_percent, user_id, source_milestone_id)
     SELECT m.kpi_id, m.title, m.progress_percent, ka.user_id, m.id
     FROM milestones m
     JOIN kpi_assignments ka ON ka.kpi_id = m.kpi_id
     WHERE m.user_id IS NULL`,
  )
  console.log(`milestones: created ${result.rowCount} per-employee instance rows from existing templates`)
}

async function backfillCommentSubjects() {
  const commentsResult = await pool.query(
    `SELECT c.id, c.kpi_id, c.user_id, c.created_at, u.role
     FROM kpi_comments c JOIN users u ON u.id = c.user_id
     ORDER BY c.kpi_id, c.created_at ASC`,
  )

  const lastSubjectByKpi = new Map()
  let updated = 0

  for (const row of commentsResult.rows) {
    let subjectUserId
    if (row.role === 'employee') {
      subjectUserId = row.user_id
    } else if (lastSubjectByKpi.has(row.kpi_id)) {
      subjectUserId = lastSubjectByKpi.get(row.kpi_id)
    } else {
      const assignees = await pool.query('SELECT user_id FROM kpi_assignments WHERE kpi_id = $1', [row.kpi_id])
      subjectUserId = assignees.rows.length === 1 ? assignees.rows[0].user_id : null
    }

    if (subjectUserId != null) {
      lastSubjectByKpi.set(row.kpi_id, subjectUserId)
      await pool.query('UPDATE kpi_comments SET subject_user_id = $1 WHERE id = $2', [subjectUserId, row.id])
      updated++
    } else {
      console.warn(`kpi_comments: could not infer subject for comment ${row.id} (kpi ${row.kpi_id}, ambiguous assignees)`)
    }
  }
  console.log(`kpi_comments: backfilled subject_user_id on ${updated}/${commentsResult.rows.length} rows`)
}

async function main() {
  await backfillAssignmentProgress()
  await backfillMilestoneInstances()
  await backfillCommentSubjects()
  await pool.end()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
