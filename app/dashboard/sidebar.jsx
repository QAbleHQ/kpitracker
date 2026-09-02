'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import LogoutButton from './logout-button.jsx'
import NotificationBell from './notification-bell.jsx'
import SelfActivityLink from './activity-modal.jsx'

const ROLE_LABEL = {
  admin: 'Admin',
  leader: 'Leader',
  employee: 'Employee',
  manager: 'Manager',
}

const NAV_ITEMS = {
  admin: [
    { href: '/dashboard', label: 'Dashboard' },
    { href: '/dashboard/employees', label: 'Employees' },
    { href: '/dashboard/kpis', label: 'KPIs' },
    { href: '/dashboard/soft-kpi-skills', label: 'Soft KPI Skill' },
    { href: '/dashboard/hard-kpi-skills', label: 'Hard KPI Skill' },
    { href: '/dashboard/assignments', label: 'Assignments' },
    { href: '/dashboard/skillsets', label: 'Skillsets' },
    { href: '/dashboard/guide', label: 'User Guide' },
  ],
  leader: [
    { href: '/dashboard', label: 'Overview' },
    { href: '/dashboard/employees', label: 'Employees' },
    { href: '/dashboard/kpis', label: 'KPIs' },
    { href: '/dashboard/soft-kpi-skills', label: 'Soft KPI Skill' },
    { href: '/dashboard/hard-kpi-skills', label: 'Hard KPI Skill' },
    { href: '/dashboard/kpis/assigned-to-me', label: 'Assigned to Me' },
    { href: '/dashboard/assignments', label: 'Assignments' },
    { href: '/dashboard/skillsets', label: 'Skillsets' },
    { href: '/dashboard/guide', label: 'User Guide' },
  ],
  employee: [
    { href: '/dashboard', label: 'My KPIs' },
    { href: '/dashboard/skillsets', label: 'Skillsets' },
    { href: '/dashboard/guide', label: 'User Guide' },
  ],
  manager: [
    { href: '/dashboard', label: 'Dashboard' },
    { href: '/dashboard/employees', label: 'Employees' },
    { href: '/dashboard/kpis', label: 'KPIs' },
    { href: '/dashboard/soft-kpi-skills', label: 'Soft KPI Skill' },
    { href: '/dashboard/hard-kpi-skills', label: 'Hard KPI Skill' },
    { href: '/dashboard/assignments', label: 'Assignments' },
    { href: '/dashboard/skillsets', label: 'Skillsets' },
    { href: '/dashboard/guide', label: 'User Guide' },
  ],
}

export default function Sidebar({ user }) {
  const pathname = usePathname()
  const items = NAV_ITEMS[user.role] || []

  return (
    <aside className="admin-sidebar">
      <div>
        <div className="admin-brand-row">
          <div className="admin-brand">KPI Manager</div>
          <NotificationBell userId={user.id} />
        </div>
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
        <SelfActivityLink userId={user.id} name={user.name || user.email} />
        <LogoutButton />
      </div>
    </aside>
  )
}
