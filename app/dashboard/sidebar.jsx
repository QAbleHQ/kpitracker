'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import LogoutButton from './logout-button.jsx'

const ROLE_LABEL = {
  admin: 'Admin',
  leader: 'Leader',
  employee: 'Employee',
  manager: 'Manager',
}

const NAV_ITEMS = {
  admin: [
    { href: '/dashboard', label: 'Overview' },
    { href: '/dashboard/employees', label: 'Employees' },
    { href: '/dashboard/kpis', label: 'KPIs' },
    { href: '/dashboard/soft-kpi-skills', label: 'Soft KPI Skill' },
    { href: '/dashboard/hard-kpi-skills', label: 'Hard KPI Skill' },
    { href: '/dashboard/assignments', label: 'Assignments' },
  ],
  leader: [
    { href: '/dashboard', label: 'Overview' },
    { href: '/dashboard/employees', label: 'Employees' },
    { href: '/dashboard/kpis', label: 'KPIs' },
    { href: '/dashboard/soft-kpi-skills', label: 'Soft KPI Skill' },
    { href: '/dashboard/hard-kpi-skills', label: 'Hard KPI Skill' },
    { href: '/dashboard/kpis/assigned-to-me', label: 'Assigned to Me' },
    { href: '/dashboard/assignments', label: 'Assignments' },
  ],
  employee: [{ href: '/dashboard', label: 'My KPIs' }],
  manager: [
    { href: '/dashboard', label: 'Org overview' },
    { href: '/dashboard/employees', label: 'Employees' },
    { href: '/dashboard/kpis', label: 'KPIs' },
    { href: '/dashboard/soft-kpi-skills', label: 'Soft KPI Skill' },
    { href: '/dashboard/hard-kpi-skills', label: 'Hard KPI Skill' },
    { href: '/dashboard/assignments', label: 'Assignments' },
  ],
}

export default function Sidebar({ user }) {
  const pathname = usePathname()
  const items = NAV_ITEMS[user.role] || []

  return (
    <aside className="admin-sidebar">
      <div>
        <div className="admin-brand">KPI Manager</div>
        <nav className="admin-nav">
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`admin-nav-item ${pathname === item.href ? 'active' : ''}`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="admin-sidebar-footer">
        <div className="admin-user">
          <div className="admin-user-name">{user.name || user.email}</div>
          <div className="admin-user-role">{ROLE_LABEL[user.role]}</div>
        </div>
        <LogoutButton />
      </div>
    </aside>
  )
}
