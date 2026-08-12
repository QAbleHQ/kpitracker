import { redirect, notFound } from 'next/navigation'
import { getSession } from '../../../../../lib/session.js'
import { pool } from '../../../../../lib/db.js'
import EditHardKpiSkillForm from './edit-hard-kpi-skill-form.jsx'

export default async function EditHardKpiSkillPage({ params }) {
  const session = await getSession()
  if (!session) redirect('/login')

  const userResult = await pool.query('SELECT id, role FROM users WHERE id = $1', [session.sub])
  const user = userResult.rows[0]
  if (!user) redirect('/login')
  if (!['leader', 'manager', 'admin'].includes(user.role)) redirect('/dashboard')

  const id = Number(params.id)
  const itemResult =
    user.role === 'admin'
      ? await pool.query(
          `SELECT id, name, description, to_char(start_date, 'YYYY-MM-DD') AS start_date,
                  to_char(end_date, 'YYYY-MM-DD') AS end_date
           FROM kpis WHERE id = $1 AND kpi_type = 'hard'`,
          [id],
        )
      : await pool.query(
          `SELECT id, name, description, to_char(start_date, 'YYYY-MM-DD') AS start_date,
                  to_char(end_date, 'YYYY-MM-DD') AS end_date
           FROM kpis WHERE id = $1 AND created_by = $2 AND kpi_type = 'hard'`,
          [id, user.id],
        )
  const item = itemResult.rows[0]
  if (!item) notFound()

  const milestonesResult = await pool.query(
    'SELECT id, title, progress_percent FROM milestones WHERE kpi_id = $1 AND user_id IS NULL ORDER BY id',
    [id],
  )

  return <EditHardKpiSkillForm item={item} milestones={milestonesResult.rows} />
}
