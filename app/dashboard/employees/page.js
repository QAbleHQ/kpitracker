import { redirect } from 'next/navigation'
import { getSession } from '../../../lib/session.js'
import { pool } from '../../../lib/db.js'
import EmployeesView from './employees-view.jsx'

export default async function EmployeesPage() {
  const session = await getSession()
  if (!session) redirect('/login')

  const userResult = await pool.query('SELECT id, role FROM users WHERE id = $1', [session.sub])
  const user = userResult.rows[0]
  if (!user) redirect('/login')
  if (!['leader', 'manager', 'admin'].includes(user.role)) redirect('/dashboard')

  const employeesResult =
    user.role === 'admin'
      ? await pool.query(
          "SELECT id, email, name, role, project, leader_id, manager_id FROM users WHERE role != 'admin' ORDER BY name",
        )
      : user.role === 'manager'
        ? await pool.query(
            `SELECT id, email, name, role, project, leader_id, manager_id FROM users
             WHERE (role = 'leader' AND manager_id = $1)
                OR (role = 'employee' AND leader_id IN (SELECT id FROM users WHERE role = 'leader' AND manager_id = $1))
             ORDER BY role, name`,
            [user.id],
          )
        : await pool.query(
            // A leader's own reports, plus every other leader in the org (so leaders can see
            // their peers here too) — excluding the leader's own row to avoid a self-remove trap.
            `SELECT id, email, name, role, project, leader_id, manager_id FROM users
             WHERE (role = 'employee' AND leader_id = $1)
                OR (role = 'leader' AND id != $1)
             ORDER BY role, name`,
            [user.id],
          )
  const leadersResult = await pool.query("SELECT id, email, name FROM users WHERE role = 'leader' ORDER BY name")
  const managersResult = await pool.query("SELECT id, email, name FROM users WHERE role = 'manager' ORDER BY name")

  return <EmployeesView employees={employeesResult.rows} leaders={leadersResult.rows} managers={managersResult.rows} />
}
