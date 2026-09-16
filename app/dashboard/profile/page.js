import { redirect } from 'next/navigation'
import { getSession } from '../../../lib/session.js'
import { pool } from '../../../lib/db.js'
import ProfileView from './profile-view.jsx'

export default async function ProfilePage() {
  const session = await getSession()
  if (!session) redirect('/login')

  const result = await pool.query(
    'SELECT id, email, name, role, password_hash IS NOT NULL AS has_password FROM users WHERE id = $1',
    [session.sub],
  )
  const user = result.rows[0]
  if (!user) redirect('/login')

  return <ProfileView user={user} />
}
