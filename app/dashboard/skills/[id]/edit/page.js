import { redirect, notFound } from 'next/navigation'
import { getSession } from '../../../../../lib/session.js'
import { pool } from '../../../../../lib/db.js'
import EditSkillForm from './edit-skill-form.jsx'

export default async function EditSkillPage({ params }) {
  const session = await getSession()
  if (!session) redirect('/login')

  const userResult = await pool.query('SELECT id, role FROM users WHERE id = $1', [session.sub])
  const user = userResult.rows[0]
  if (!user) redirect('/login')
  if (!['leader', 'admin'].includes(user.role)) redirect('/dashboard')

  const skillId = Number(params.id)
  const skillResult =
    user.role === 'admin'
      ? await pool.query('SELECT id, name, type FROM skills WHERE id = $1', [skillId])
      : await pool.query('SELECT id, name, type FROM skills WHERE id = $1 AND created_by = $2', [
          skillId,
          user.id,
        ])
  const skill = skillResult.rows[0]
  if (!skill) notFound()

  return <EditSkillForm skill={skill} />
}
