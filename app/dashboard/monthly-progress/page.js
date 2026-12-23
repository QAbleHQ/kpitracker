import { redirect } from 'next/navigation'
import { getSession } from '../../../lib/session.js'
import { pool } from '../../../lib/db.js'
import { loadMonthlyProgress } from '../../../lib/monthlyProgress.js'
import MonthlyProgressView from './monthly-progress-view.jsx'

export default async function MonthlyProgressPage() {
  const session = await getSession()
  if (!session) redirect('/login')

  const userResult = await pool.query('SELECT id, role FROM users WHERE id = $1', [session.sub])
  const user = userResult.rows[0]
  if (!user) redirect('/login')
  if (!['leader', 'manager', 'admin'].includes(user.role)) redirect('/dashboard')

  const data = await loadMonthlyProgress(user)
  return <MonthlyProgressView role={user.role} {...data} />
}
