import { redirect } from 'next/navigation'
import { getSession } from '../../../lib/session.js'
import { pool } from '../../../lib/db.js'
import SkillsView from './skills-view.jsx'

export default async function SkillsPage() {
  const session = await getSession()
  if (!session) redirect('/login')

  const userResult = await pool.query('SELECT id, role FROM users WHERE id = $1', [session.sub])
  const user = userResult.rows[0]
  if (!user) redirect('/login')
  if (!['leader', 'admin'].includes(user.role)) redirect('/dashboard')

  const isAdmin = user.role === 'admin'

  const skillsResult = isAdmin
    ? await pool.query(
        `SELECT s.id, s.name, s.type, s.user_id, u.name AS employee_name, u.email AS employee_email
         FROM skills s LEFT JOIN users u ON u.id = s.user_id
         ORDER BY s.created_at DESC`,
      )
    : await pool.query(
        `SELECT s.id, s.name, s.type, s.user_id, u.name AS employee_name, u.email AS employee_email
         FROM skills s LEFT JOIN users u ON u.id = s.user_id
         WHERE s.created_by = $1 ORDER BY s.created_at DESC`,
        [user.id],
      )

  const employeesResult = isAdmin
    ? await pool.query("SELECT id, name, email FROM users WHERE role = 'employee' ORDER BY name")
    : await pool.query("SELECT id, name, email FROM users WHERE role = 'employee' AND created_by = $1 ORDER BY name", [
        user.id,
      ])

  return <SkillsView skills={skillsResult.rows} employees={employeesResult.rows} />
}
