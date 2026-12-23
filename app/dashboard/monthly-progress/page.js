import { redirect } from 'next/navigation'
import { getSession } from '../../../lib/session.js'
import { pool } from '../../../lib/db.js'
import { loadMonthlyProgress, loadOwnMonthlyProgress } from '../../../lib/monthlyProgress.js'
import MonthlyProgressView from './monthly-progress-view.jsx'

export default async function MonthlyProgressPage() {
  const session = await getSession()
  if (!session) redirect('/login')

  const userResult = await pool.query('SELECT id, role, leader_id, manager_id FROM users WHERE id = $1', [session.sub])
  const user = userResult.rows[0]
  if (!user) redirect('/login')
  const data = user.role === 'employee' ? await loadOwnMonthlyProgress(user) : await loadMonthlyProgress(user)
  return <MonthlyProgressView role={user.role} {...data} />
}
