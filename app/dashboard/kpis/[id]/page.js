import { redirect, notFound } from 'next/navigation'
import { getSession } from '../../../../lib/session.js'
import { pool } from '../../../../lib/db.js'
import KpiDetailView from './kpi-detail-view.jsx'
import KpiAssigneesView from './kpi-assignees-view.jsx'

function getBackHref(role, kpiType, isSelfView) {
  if (role === 'employee') return '/dashboard'
  if (role === 'leader' && isSelfView) return '/dashboard/kpis/assigned-to-me'
  if (role === 'manager') return '/dashboard/assignments'
  if (kpiType === 'soft') return '/dashboard/soft-kpi-skills'
  if (kpiType === 'hard') return '/dashboard/hard-kpi-skills'
  return '/dashboard/kpis'
}

export default async function KpiDetailPage({ params }) {
  const session = await getSession()
  if (!session) redirect('/login')

  const userResult = await pool.query('SELECT id, role FROM users WHERE id = $1', [session.sub])
  const user = userResult.rows[0]
  if (!user) redirect('/login')

  const kpiId = Number(params.id)
  const kpiResult = await pool.query(
    `SELECT k.id, k.name, k.description, k.created_by, k.kpi_type,
            to_char(k.start_date, 'YYYY-MM-DD') AS start_date, to_char(k.end_date, 'YYYY-MM-DD') AS end_date,
            s.name AS skill_name, s.type AS skill_type
     FROM kpis k
     LEFT JOIN skills s ON s.id = k.skill_id
     WHERE k.id = $1`,
    [kpiId],
  )
  const kpi = kpiResult.rows[0]
  if (!kpi) notFound()

  const hasOversight = user.role === 'admin' || user.role === 'manager' || kpi.created_by === user.id
  const backHref = getBackHref(user.role, kpi.kpi_type, !hasOversight)

  if (!hasOversight) {
    // Not the creator/an overseer -- render the self-edit view if they're an assignee
    // (an employee on their own KPI, or a leader on a KPI their manager assigned to them).
    const assignResult = await pool.query(
      'SELECT status, progress_percent, notes FROM kpi_assignments WHERE kpi_id = $1 AND user_id = $2',
      [kpiId, user.id],
    )
    const assignment = assignResult.rows[0]
    if (!assignment) notFound()

    const milestonesResult = await pool.query(
      'SELECT id, title, progress_percent FROM milestones WHERE kpi_id = $1 AND user_id = $2 ORDER BY id',
      [kpiId, user.id],
    )

    return (
      <KpiDetailView
        key={kpi.id}
        kpi={{ ...kpi, ...assignment }}
        milestones={milestonesResult.rows}
        currentUser={user}
        backHref={backHref}
      />
    )
  }

  const assigneesResult = await pool.query(
    `SELECT u.id, u.name, u.email, ka.status, ka.progress_percent
     FROM kpi_assignments ka JOIN users u ON u.id = ka.user_id
     WHERE ka.kpi_id = $1 ORDER BY u.name`,
    [kpiId],
  )

  return <KpiAssigneesView key={kpi.id} kpi={kpi} assignees={assigneesResult.rows} backHref={backHref} />
}
