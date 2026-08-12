import { redirect } from 'next/navigation'
import { getSession } from '../../../../lib/session.js'
import { pool } from '../../../../lib/db.js'
import NewEmployeeForm from './new-employee-form.jsx'

export default async function NewEmployeePage() {
  const session = await getSession()
  if (!session) redirect('/login')

  const userResult = await pool.query('SELECT id, role FROM users WHERE id = $1', [session.sub])
  const user = userResult.rows[0]
  if (!user) redirect('/login')
  if (!['leader', 'manager', 'admin'].includes(user.role)) redirect('/dashboard')

  const leadersResult =
    user.role === 'admin'
      ? await pool.query("SELECT id, email, name FROM users WHERE role = 'leader' ORDER BY name")
      : user.role === 'manager'
        ? await pool.query(
            "SELECT id, email, name FROM users WHERE role = 'leader' AND manager_id = $1 ORDER BY name",
            [user.id],
          )
        : await pool.query('SELECT id, email, name FROM users WHERE id = $1', [user.id])

  const managersResult =
    user.role === 'admin'
      ? await pool.query("SELECT id, email, name FROM users WHERE role = 'manager' ORDER BY name")
      : user.role === 'leader'
        ? await pool.query(
            "SELECT id, email, name FROM users WHERE role = 'manager' AND id = (SELECT manager_id FROM users WHERE id = $1)",
            [user.id],
          )
        : await pool.query('SELECT id, email, name FROM users WHERE id = $1', [user.id])

  return (
    <NewEmployeeForm
      leaders={leadersResult.rows}
      managers={managersResult.rows}
      currentLeaderId={user.role === 'leader' ? user.id : ''}
    />
  )
}
