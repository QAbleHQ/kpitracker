import { redirect } from 'next/navigation'
import { getSession } from '../../../lib/session.js'
import { pool } from '../../../lib/db.js'
import SkillsetsView from './skillsets-view.jsx'

export default async function SkillsetsPage() {
  const session = await getSession()
  if (!session) redirect('/login')

  const userResult = await pool.query('SELECT id, role FROM users WHERE id = $1', [session.sub])
  const user = userResult.rows[0]
  if (!user) redirect('/login')

  // Deliberately unrestricted -- every role sees every employee's and leader's full skillset
  // here, unlike the Employees page's Skills button, which stays scoped to who each person
  // manages. Leaders have no leader_id of their own, so leader_name/leader_email are just null
  // for them -- the view already renders that as "—".
  const result = await pool.query(
    `SELECT u.id, u.name, u.email, u.project, u.role,
            l.name AS leader_name, l.email AS leader_email,
            m.name AS manager_name, m.email AS manager_email,
            COALESCE(
              json_agg(json_build_object('id', es.id, 'name', es.name, 'rating', es.rating) ORDER BY es.name)
                FILTER (WHERE es.id IS NOT NULL),
              '[]'
            ) AS skills
     FROM users u
     LEFT JOIN users l ON l.id = u.leader_id
     LEFT JOIN users m ON m.id = u.manager_id
     LEFT JOIN employee_skills es ON es.user_id = u.id
     WHERE u.role IN ('employee', 'leader')
     GROUP BY u.id, u.name, u.email, u.project, u.role, l.name, l.email, m.name, m.email
     ORDER BY u.role, u.name`,
  )

  return <SkillsetsView employees={result.rows} />
}
