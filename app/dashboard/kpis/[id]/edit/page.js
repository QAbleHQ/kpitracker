import { redirect, notFound } from 'next/navigation'
import { getSession } from '../../../../../lib/session.js'
import { pool } from '../../../../../lib/db.js'
import EditKpiForm from './edit-kpi-form.jsx'

export default async function EditKpiPage({ params }) {
  const session = await getSession()
  if (!session) redirect('/login')

  const userResult = await pool.query('SELECT id, role FROM users WHERE id = $1', [session.sub])
  const user = userResult.rows[0]
  if (!user) redirect('/login')
  if (!['leader', 'manager', 'admin'].includes(user.role)) redirect('/dashboard')

  const kpiId = Number(params.id)
  const kpiResult =
    user.role === 'admin'
      ? await pool.query(
          `SELECT id, name, description, to_char(start_date, 'YYYY-MM-DD') AS start_date,
                  to_char(end_date, 'YYYY-MM-DD') AS end_date
           FROM kpis WHERE id = $1`,
          [kpiId],
        )
      : await pool.query(
          `SELECT id, name, description, to_char(start_date, 'YYYY-MM-DD') AS start_date,
                  to_char(end_date, 'YYYY-MM-DD') AS end_date
           FROM kpis WHERE id = $1 AND created_by = $2`,
          [kpiId, user.id],
        )
  const kpi = kpiResult.rows[0]
  if (!kpi) notFound()

  const milestonesResult = await pool.query(
    'SELECT id, title, progress_percent FROM milestones WHERE kpi_id = $1 AND user_id IS NULL ORDER BY id',
    [kpiId],
  )

  return <EditKpiForm kpi={kpi} milestones={milestonesResult.rows} />
}
