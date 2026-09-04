import { redirect } from 'next/navigation'
import { getSession } from '../../../../lib/session.js'
import { pool } from '../../../../lib/db.js'
import AssignedToMeView from './assigned-to-me-view.jsx'

export default async function AssignedToMePage() {
  const session = await getSession()
  if (!session) redirect('/login')

  const userResult = await pool.query('SELECT id, role FROM users WHERE id = $1', [session.sub])
  const user = userResult.rows[0]
  if (!user) redirect('/login')
  if (user.role !== 'leader') redirect('/dashboard')

  const kpisResult = await pool.query(
    `SELECT k.id, k.name, k.description, k.kpi_type,
            to_char(ka.start_date, 'YYYY-MM-DD') AS start_date, to_char(ka.end_date, 'YYYY-MM-DD') AS end_date,
            ka.status, ka.progress_percent, ka.notes,
            creator.name AS created_by_name, creator.email AS created_by_email
     FROM kpis k
     JOIN kpi_assignments ka ON ka.kpi_id = k.id AND ka.user_id = $1
     JOIN users creator ON creator.id = k.created_by
     ORDER BY k.created_at DESC`,
    [user.id],
  )

  return <AssignedToMeView kpis={kpisResult.rows} />
}
