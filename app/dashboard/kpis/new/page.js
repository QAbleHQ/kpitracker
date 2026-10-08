import { redirect } from 'next/navigation'
import { getSession } from '../../../../lib/session.js'
import { pool } from '../../../../lib/db.js'
import { getAssignableUsers } from '../../../../lib/assignableUsers.js'
import NewKpiForm from './new-kpi-form.jsx'

export default async function NewKpiPage() {
  const session = await getSession()
  if (!session) redirect('/login')

  const userResult = await pool.query('SELECT id, role, manager_id FROM users WHERE id = $1', [session.sub])
  const user = userResult.rows[0]
  if (!user) redirect('/login')
  if (!['leader', 'manager', 'admin'].includes(user.role)) redirect('/dashboard')

  return <NewKpiForm employees={await getAssignableUsers(user)} />
}
