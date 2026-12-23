'use client'

import { useEffect, useState } from 'react'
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
    { href: '/dashboard/leaders', label: 'Leaders' },
    { href: '/dashboard/kpis', label: 'KPIs' },
    { href: '/dashboard/soft-kpi-skills', label: 'Soft KPI Skill' },
    { href: '/dashboard/hard-kpi-skills', label: 'Hard KPI Skill' },
    { href: '/dashboard/assignments', label: 'Assignments' },
    { href: '/dashboard/monthly-progress', label: 'Monthly Progress' },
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
    { href: '/dashboard/monthly-progress', label: 'Monthly Progress' },
    { href: '/dashboard/skillsets', label: 'Skillsets' },
    { href: '/dashboard/guide', label: 'User Guide' },
  ],
  employee: [
    { href: '/dashboard', label: 'My KPIs' },
    { href: '/dashboard/monthly-progress', label: 'Monthly Progress' },
    { href: '/dashboard/skillsets', label: 'Skillsets' },
    { href: '/dashboard/guide', label: 'User Guide' },
  ],
  manager: [
    { href: '/dashboard', label: 'Dashboard' },
    { href: '/dashboard/employees', label: 'Employees' },
    { href: '/dashboard/leaders', label: 'Leaders' },
    { href: '/dashboard/kpis', label: 'KPIs' },
    { href: '/dashboard/soft-kpi-skills', label: 'Soft KPI Skill' },
    { href: '/dashboard/hard-kpi-skills', label: 'Hard KPI Skill' },
    { href: '/dashboard/assignments', label: 'Assignments' },
    { href: '/dashboard/monthly-progress', label: 'Monthly Progress' },
    { href: '/dashboard/skillsets', label: 'Skillsets' },
    { href: '/dashboard/guide', label: 'User Guide' },
  ],
}

const COLLAPSE_STORAGE_KEY = 'kpitracker-sidebar-collapsed'

export default function Sidebar({ user }) {
  const pathname = usePathname()
  // Every role manages their own password/profile the same way, so this is appended once here
  // instead of being duplicated at the end of each role's list above.
  const items = [...(NAV_ITEMS[user.role] || []), { href: '/dashboard/profile', label: 'Profile' }]
  const [open, setOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)

  // Below the mobile breakpoint the sidebar becomes an off-canvas drawer -- close it whenever
  // the route changes (a nav click, back/forward) so it doesn't stay open over the new page.
  useEffect(() => {
    setOpen(false)
  }, [pathname])

  // Read the saved desktop collapse preference after mount (not during render) so the server-
  // rendered markup always starts expanded and there's no hydration mismatch.
  useEffect(() => {
    try {
      if (localStorage.getItem(COLLAPSE_STORAGE_KEY) === '1') setCollapsed(true)
    } catch {
      // Private browsing / storage blocked -- just stay expanded.
    }
  }, [])

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev
      try {
        localStorage.setItem(COLLAPSE_STORAGE_KEY, next ? '1' : '0')
      } catch {
        // Nothing we can do if storage is blocked -- the toggle still works for this visit.
      }
      return next
    })
  }

  const initial = (user.name || user.email).charAt(0).toUpperCase()

  return (
    <>
      <div className="mobile-topbar">
        <button
          type="button"
          className="mobile-menu-toggle"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <span aria-hidden="true">{open ? '✕' : '☰'}</span>
        </button>
        <div className="admin-brand">KPI Manager</div>
        <NotificationBell userId={user.id} />
      </div>

      {open && <div className="sidebar-backdrop" onClick={() => setOpen(false)} />}

      <aside
        className={`admin-sidebar ${open ? 'admin-sidebar-open' : ''} ${collapsed ? 'admin-sidebar-collapsed' : ''}`}
      >
        <button
          type="button"
          className="sidebar-collapse-toggle"
          onClick={toggleCollapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <span aria-hidden="true">{collapsed ? '›' : '‹'}</span>
        </button>

        <div>
          <div className="admin-brand-row">
            <div className="admin-brand">
              <span className="admin-brand-full">KPI Manager</span>
              <span className="admin-brand-mark" aria-hidden="true">
                K
              </span>
            </div>
            <NotificationBell userId={user.id} />
          </div>
          <nav className="admin-nav">
            {items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`admin-nav-item ${pathname === item.href ? 'active' : ''}`}
                title={collapsed ? item.label : undefined}
              >
                <span className="admin-nav-chip" aria-hidden="true">
                  {item.label.charAt(0)}
                </span>
                <span className="admin-nav-label">{item.label}</span>
              </Link>
            ))}
          </nav>
        </div>
        <div className="admin-sidebar-footer">
          <div className="admin-user">
            <span className="admin-user-avatar" aria-hidden="true">
              {initial}
            </span>
            <div className="admin-user-text">
              <div className="admin-user-name">{user.name || user.email}</div>
              <div className="admin-user-role">{ROLE_LABEL[user.role]}</div>
            </div>
          </div>
          <div className="admin-sidebar-footer-actions">
            <SelfActivityLink userId={user.id} name={user.name || user.email} />
            <LogoutButton />
          </div>
        </div>
      </aside>
    </>
  )
}
