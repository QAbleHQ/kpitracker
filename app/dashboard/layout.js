import { redirect } from 'next/navigation'
import { getSession } from '../../lib/session.js'
import { pool } from '../../lib/db.js'
import Sidebar from './sidebar.jsx'

export default async function DashboardLayout({ children }) {
  const session = await getSession()
  if (!session) {
    redirect('/login')
  }

  const result = await pool.query('SELECT id, email, name, role FROM users WHERE id = $1', [session.sub])
  const user = result.rows[0]
  if (!user) {
    redirect('/login')
  }

  return (
    <div className="admin-layout">
      <Sidebar user={user} />
      <main className="admin-main">{children}</main>
    </div>
  )
}
