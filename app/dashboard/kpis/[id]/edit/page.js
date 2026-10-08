import { redirect, notFound } from 'next/navigation'
import { getSession } from '../../../../../lib/session.js'
import { pool } from '../../../../../lib/db.js'
import { getAssignableUsers } from '../../../../../lib/assignableUsers.js'
import EditKpiForm from './edit-kpi-form.jsx'

export default async function EditKpiPage({ params }) {
  const session = await getSession()
  if (!session) redirect('/login')

  const userResult = await pool.query('SELECT id, role, manager_id FROM users WHERE id = $1', [session.sub])
  const user = userResult.rows[0]
  if (!user) redirect('/login')
  if (!['leader', 'manager', 'admin'].includes(user.role)) redirect('/dashboard')

  const kpiId = Number(params.id)
  // A leader can open a KPI their own manager created -- the KPIs list shows those -- but only to
  // assign it to their team; renaming it and editing its milestones stays with the creator/admin.
  const kpiResult =
    user.role === 'admin'
      ? await pool.query(
          `SELECT id, name, description, created_by FROM kpis WHERE id = $1 AND kpi_type IS NULL`,
          [kpiId],
        )
      : await pool.query(
          `SELECT id, name, description, created_by FROM kpis
           WHERE id = $1 AND kpi_type IS NULL AND (created_by = $2 OR ($3 AND created_by = $4))`,
          [kpiId, user.id, user.role === 'leader', user.manager_id],
        )
  const kpi = kpiResult.rows[0]
  if (!kpi) notFound()

  const milestonesResult = await pool.query(
    'SELECT id, title, progress_percent FROM milestones WHERE kpi_id = $1 AND user_id IS NULL ORDER BY id',
    [kpiId],
  )

  const assigneesResult = await pool.query(
    `SELECT u.id, u.name, u.email,
            to_char(ka.start_date, 'YYYY-MM-DD') AS start_date, to_char(ka.end_date, 'YYYY-MM-DD') AS end_date
     FROM kpi_assignments ka JOIN users u ON u.id = ka.user_id
     WHERE ka.kpi_id = $1 ORDER BY u.name`,
    [kpiId],
  )

  // Who holds each template milestone -- an assignee's copy points back at its template. Copies
  // left behind by someone no longer on the KPI (older saves removed the assignment but not their
  // milestones) don't count as holding it.
  const holdersResult = await pool.query(
    `SELECT m.source_milestone_id AS milestone_id, u.id, u.name, u.email
     FROM milestones m JOIN users u ON u.id = m.user_id
     WHERE m.kpi_id = $1 AND m.user_id IS NOT NULL AND m.source_milestone_id IS NOT NULL
       AND EXISTS (SELECT 1 FROM kpi_assignments ka WHERE ka.kpi_id = m.kpi_id AND ka.user_id = m.user_id)
     ORDER BY u.name`,
    [kpiId],
  )
  const milestoneAssignees = {}
  for (const { milestone_id, id, name, email } of holdersResult.rows) {
    ;(milestoneAssignees[milestone_id] ??= []).push({ id, name, email })
  }

  return (
    <EditKpiForm
      kpi={kpi}
      milestones={milestonesResult.rows}
      assignees={assigneesResult.rows}
      milestoneAssignees={milestoneAssignees}
      employees={await getAssignableUsers(user)}
      canEdit={user.role === 'admin' || kpi.created_by === user.id}
    />
  )
}
