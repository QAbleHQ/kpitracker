import { redirect } from 'next/navigation'
import { getSession } from '../../../lib/session.js'
import { pool } from '../../../lib/db.js'
import AssignmentsView from './assignments-view.jsx'

export default async function AssignmentsPage() {
  const session = await getSession()
  if (!session) redirect('/login')

  const userResult = await pool.query('SELECT id, role FROM users WHERE id = $1', [session.sub])
  const user = userResult.rows[0]
  if (!user) redirect('/login')
  if (!['leader', 'manager', 'admin'].includes(user.role)) redirect('/dashboard')

  const isLeader = user.role === 'leader'
  const isManager = user.role === 'manager'

  // A leader sees KPIs they created plus any their own manager created (they can assign those
  // to their team too); a manager sees their leaders' KPIs plus their own; an admin sees
  // everything. This mirrors the scoping used on the KPI list pages.
  const totalWhere = isLeader
    ? `WHERE (k.created_by = $1 OR k.created_by = (SELECT manager_id FROM users WHERE id = $1))`
    : isManager
      ? `WHERE k.created_by = $1 OR k.created_by IN (SELECT id FROM users WHERE role = 'leader' AND manager_id = $1)`
      : ''
  const totalParams = isLeader || isManager ? [user.id] : []

  const totalResult = await pool.query(`SELECT COUNT(*) FROM kpis k ${totalWhere}`, totalParams)
  const totalKpis = Number(totalResult.rows[0].count)

  // Rows are scoped by the assignee's own place in the org, not by who created the KPI, so a
  // leader/manager sees assignments on shared KPIs too, not just ones they personally made.
  const rowsWhere = isLeader
    ? `WHERE u.role = 'employee' AND u.leader_id = $1`
    : isManager
      ? `WHERE (u.role = 'leader' AND u.manager_id = $1)
            OR (u.role = 'employee' AND u.leader_id IN (SELECT id FROM users WHERE role = 'leader' AND manager_id = $1))`
      : ''
  const rowsParams = isLeader || isManager ? [user.id] : []

  const rowsResult = await pool.query(
    `SELECT k.id AS kpi_id, k.name AS kpi_name, k.kpi_type, ka.status, ka.progress_percent,
            to_char(ka.end_date, 'YYYY-MM-DD') AS end_date,
            u.id AS employee_id, u.name AS employee_name, u.email AS employee_email, u.role AS employee_role,
            l.id AS leader_id, l.name AS leader_name, l.email AS leader_email,
            m.id AS manager_id, m.name AS manager_name, m.email AS manager_email
     FROM kpis k
     JOIN kpi_assignments ka ON ka.kpi_id = k.id
     JOIN users u ON u.id = ka.user_id
     LEFT JOIN users l ON l.id = u.leader_id
     LEFT JOIN users m ON m.id = u.manager_id
     ${rowsWhere}
     ORDER BY COALESCE(l.name, m.name, u.name), u.name, k.name`,
    rowsParams,
  )

  return <AssignmentsView rows={rowsResult.rows} totalKpis={totalKpis} />
}
