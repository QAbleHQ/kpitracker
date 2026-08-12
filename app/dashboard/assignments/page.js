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

  const scoped = user.role === 'leader'

  const totalResult = await pool.query(
    `SELECT COUNT(*) FROM kpis k ${scoped ? 'WHERE k.created_by = $1' : ''}`,
    scoped ? [user.id] : [],
  )
  const totalKpis = Number(totalResult.rows[0].count)

  const rowsResult = await pool.query(
    `SELECT k.id AS kpi_id, k.name AS kpi_name, ka.status, ka.progress_percent,
            u.id AS employee_id, u.name AS employee_name, u.email AS employee_email
     FROM kpis k
     JOIN kpi_assignments ka ON ka.kpi_id = k.id
     JOIN users u ON u.id = ka.user_id
     ${scoped ? 'WHERE k.created_by = $1' : ''}
     ORDER BY u.name, k.name`,
    scoped ? [user.id] : [],
  )

  return <AssignmentsView rows={rowsResult.rows} totalKpis={totalKpis} />
}
