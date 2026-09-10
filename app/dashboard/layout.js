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
      {/* Shared gradient defs referenced by every <RadialProgress> ring via url(#...) --
          SVG url() references resolve document-wide, so one hidden defs block here covers
          every radial ring rendered anywhere in the dashboard. */}
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <defs>
          <linearGradient id="radial-progress-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#4F6BFF" />
            <stop offset="100%" stopColor="#7C5CFC" />
          </linearGradient>
          <linearGradient id="radial-progress-gradient-complete" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#16A34A" />
            <stop offset="100%" stopColor="#22C55E" />
          </linearGradient>
        </defs>
      </svg>
      <Sidebar user={user} />
      <main className="admin-main">{children}</main>
    </div>
  )
}
