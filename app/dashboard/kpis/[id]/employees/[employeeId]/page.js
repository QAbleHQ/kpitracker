import { redirect, notFound } from 'next/navigation'
import { getSession } from '../../../../../../lib/session.js'
import { pool } from '../../../../../../lib/db.js'
import AssigneeDetailView from './assignee-detail-view.jsx'

export default async function AssigneeDetailPage({ params }) {
  const session = await getSession()
  if (!session) redirect('/login')

  const userResult = await pool.query('SELECT id, role FROM users WHERE id = $1', [session.sub])
  const user = userResult.rows[0]
  if (!user) redirect('/login')
  if (!['leader', 'manager', 'admin'].includes(user.role)) redirect('/dashboard')

  const kpiId = Number(params.id)
  const employeeId = Number(params.employeeId)

  const kpiResult = await pool.query(
    `SELECT id, name, description, created_by,
            to_char(start_date, 'YYYY-MM-DD') AS start_date, to_char(end_date, 'YYYY-MM-DD') AS end_date
     FROM kpis WHERE id = $1`,
    [kpiId],
  )
  const kpi = kpiResult.rows[0]
  if (!kpi) notFound()

  const allowed = user.role === 'admin' || user.role === 'manager' || kpi.created_by === user.id
  if (!allowed) notFound()

  const assignmentResult = await pool.query(
    `SELECT ka.status, ka.progress_percent, ka.notes, u.id, u.name, u.email
     FROM kpi_assignments ka JOIN users u ON u.id = ka.user_id
     WHERE ka.kpi_id = $1 AND ka.user_id = $2`,
    [kpiId, employeeId],
  )
  const assignment = assignmentResult.rows[0]
  if (!assignment) notFound()

  const milestonesResult = await pool.query(
    'SELECT id, title, progress_percent FROM milestones WHERE kpi_id = $1 AND user_id = $2 ORDER BY id',
    [kpiId, employeeId],
  )

  return (
    <AssigneeDetailView
      key={`${kpiId}-${employeeId}`}
      kpi={kpi}
      assignment={assignment}
      milestones={milestonesResult.rows}
      currentUserId={user.id}
    />
  )
}
