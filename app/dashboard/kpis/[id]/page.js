import { redirect, notFound } from 'next/navigation'
import { getSession } from '../../../../lib/session.js'
import { pool } from '../../../../lib/db.js'
import KpiDetailView from './kpi-detail-view.jsx'
import KpiAssigneesView from './kpi-assignees-view.jsx'
import { getAssignScopeIds, splitByScope } from '../../../../lib/assignableUsers.js'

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

  const userResult = await pool.query('SELECT id, role, manager_id FROM users WHERE id = $1', [session.sub])
  const user = userResult.rows[0]
  if (!user) redirect('/login')

  const kpiId = Number(params.id)
  const kpiResult = await pool.query(
    `SELECT k.id, k.name, k.description, k.created_by, k.kpi_type,
            s.name AS skill_name, s.type AS skill_type
     FROM kpis k
     LEFT JOIN skills s ON s.id = k.skill_id
     WHERE k.id = $1`,
    [kpiId],
  )
  const kpi = kpiResult.rows[0]
  if (!kpi) notFound()

  // Being an assignee always takes priority over any oversight you might also have on this
  // KPI -- e.g. a leader viewing one their manager created and assigned directly to them (the
  // leader also has oversight of manager-created items, so they can assign them down to their
  // own employees, but that must never shadow their own progress/comments view on the ones
  // assigned straight to them). Checked first, before any oversight branch runs.
  const assignResult = await pool.query(
    `SELECT status, progress_percent, notes, reviewer_status, reviewer_progress_percent, reviewer_notes,
            to_char(start_date, 'YYYY-MM-DD') AS start_date, to_char(end_date, 'YYYY-MM-DD') AS end_date
     FROM kpi_assignments WHERE kpi_id = $1 AND user_id = $2`,
    [kpiId, user.id],
  )
  const ownAssignment = assignResult.rows[0]

  if (ownAssignment) {
    const backHref = getBackHref(user.role, kpi.kpi_type, true)
    const milestonesResult = await pool.query(
      'SELECT id, title, progress_percent FROM milestones WHERE kpi_id = $1 AND user_id = $2 ORDER BY id',
      [kpiId, user.id],
    )

    return (
      <KpiDetailView
        key={kpi.id}
        kpi={{ ...kpi, ...ownAssignment }}
        milestones={milestonesResult.rows}
        currentUser={user}
        backHref={backHref}
      />
    )
  }

  let hasOversight = user.role === 'admin' || kpi.created_by === user.id
  if (!hasOversight && user.role === 'leader') {
    // A leader also has oversight of a KPI their own manager created -- the KPI/Soft/Hard
    // Skill list pages show those to a leader ("your items + your manager's") so they can
    // assign them down to their own employees; viewing one for that reason (without being
    // an assignee of it themselves) was 404ing before this check existed.
    hasOversight = kpi.created_by === user.manager_id
  }
  if (!hasOversight && user.role === 'manager') {
    // A manager has oversight of a KPI one of their own leaders created, or one assigned to
    // anyone in their hierarchy (covers a KPI an admin created and assigned across teams) --
    // never another manager's team's KPI just because they're "a manager".
    const scopeResult = await pool.query(
      `SELECT 1 FROM kpis k
       WHERE k.id = $1 AND (
         EXISTS (SELECT 1 FROM users cb WHERE cb.id = k.created_by AND cb.role = 'leader' AND cb.manager_id = $2)
         OR EXISTS (
           SELECT 1 FROM kpi_assignments ka JOIN users u ON u.id = ka.user_id
           WHERE ka.kpi_id = k.id AND (
             (u.role = 'leader' AND u.manager_id = $2)
             OR (u.role = 'employee' AND u.leader_id IN (SELECT id FROM users WHERE role = 'leader' AND manager_id = $2))
           )
         )
       )`,
      [kpiId, user.id],
    )
    hasOversight = scopeResult.rows.length > 0
  }
  if (!hasOversight) notFound()

  const backHref = getBackHref(user.role, kpi.kpi_type, false)

  const assigneesResult = await pool.query(
    `SELECT u.id, u.name, u.email, ka.status, ka.progress_percent,
            to_char(ka.start_date, 'YYYY-MM-DD') AS start_date, to_char(ka.end_date, 'YYYY-MM-DD') AS end_date
     FROM kpi_assignments ka JOIN users u ON u.id = ka.user_id
     WHERE ka.kpi_id = $1 ORDER BY u.name`,
    [kpiId],
  )

  // Only the viewer's own team is listed (a leader's employees, a manager's leaders); the rest are
  // just counted.
  const { visible, hiddenCount } = splitByScope(assigneesResult.rows, await getAssignScopeIds(user))

  return <KpiAssigneesView key={kpi.id} kpi={kpi} assignees={visible} hiddenCount={hiddenCount} backHref={backHref} />
}
