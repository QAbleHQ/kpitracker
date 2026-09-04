import { redirect, notFound } from 'next/navigation'
import { getSession } from '../../../../../../lib/session.js'
import { pool } from '../../../../../../lib/db.js'
import { canUpdateReviewerTrack } from '../../../../../../lib/reviewer.js'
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

  const kpiResult = await pool.query('SELECT id, name, description, created_by FROM kpis WHERE id = $1', [kpiId])
  const kpi = kpiResult.rows[0]
  if (!kpi) notFound()

  let allowed = user.role === 'admin' || kpi.created_by === user.id
  if (!allowed && user.role === 'manager') {
    // A manager only has oversight of employees in their own hierarchy -- never another
    // manager's team just because they're "a manager".
    const scopeResult = await pool.query(
      `SELECT 1 FROM users WHERE id = $1 AND (
         (role = 'leader' AND manager_id = $2)
         OR (role = 'employee' AND leader_id IN (SELECT id FROM users WHERE role = 'leader' AND manager_id = $2))
       )`,
      [employeeId, user.id],
    )
    allowed = scopeResult.rows.length > 0
  }
  if (!allowed && user.role === 'leader') {
    // A leader can also view any of their own direct reports' threads, even on a shared KPI
    // they didn't personally create.
    const employeeResult = await pool.query('SELECT leader_id FROM users WHERE id = $1', [employeeId])
    allowed = employeeResult.rows[0]?.leader_id === user.id
  }
  if (!allowed) notFound()

  const assignmentResult = await pool.query(
    `SELECT ka.status, ka.progress_percent, ka.notes,
            ka.reviewer_status, ka.reviewer_progress_percent, ka.reviewer_notes,
            to_char(ka.start_date, 'YYYY-MM-DD') AS start_date, to_char(ka.end_date, 'YYYY-MM-DD') AS end_date,
            u.id, u.name, u.email, u.role
     FROM kpi_assignments ka JOIN users u ON u.id = ka.user_id
     WHERE ka.kpi_id = $1 AND ka.user_id = $2`,
    [kpiId, employeeId],
  )
  const assignment = assignmentResult.rows[0]
  if (!assignment) notFound()

  // Start/end date lives on the assignment, not the KPI record -- fold it into `kpi` so the
  // detail view's existing "{kpi.start_date} → {kpi.end_date}" display just works.
  kpi.start_date = assignment.start_date
  kpi.end_date = assignment.end_date

  const milestonesResult = await pool.query(
    'SELECT id, title, progress_percent FROM milestones WHERE kpi_id = $1 AND user_id = $2 ORDER BY id',
    [kpiId, employeeId],
  )

  const canEditReview = await canUpdateReviewerTrack({ sub: user.id, role: user.role }, employeeId)

  return (
    <AssigneeDetailView
      key={`${kpiId}-${employeeId}`}
      kpi={kpi}
      assignment={assignment}
      milestones={milestonesResult.rows}
      currentUserId={user.id}
      canEditReview={canEditReview}
    />
  )
}
