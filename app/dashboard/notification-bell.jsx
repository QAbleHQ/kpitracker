'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useRouter } from '../route-progress.jsx'

const POLL_INTERVAL_MS = 20000

function formatTime(iso) {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function notificationHref(notification, currentUserId) {
  if (notification.subjectUserId === currentUserId) {
    return `/dashboard/kpis/${notification.kpiId}`
  }
  return `/dashboard/kpis/${notification.kpiId}/employees/${notification.subjectUserId}`
}

export default function NotificationBell({ userId }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const panelRef = useRef(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications')
      const data = await res.json().catch(() => ({}))
      if (!res.ok) return
      setNotifications(data.notifications || [])
      setUnreadCount(data.unreadCount || 0)
    } catch {
      // Silent — a failed poll just tries again next interval.
    }
  }, [])

  useEffect(() => {
    load()
    const id = setInterval(load, POLL_INTERVAL_MS)
    return () => clearInterval(id)
  }, [load])

  useEffect(() => {
    if (!open) return
    function handleClickOutside(e) {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  async function handleOpenNotification(notification) {
    setOpen(false)
    if (!notification.readAt) {
      setNotifications((prev) => prev.map((n) => (n.id === notification.id ? { ...n, readAt: new Date() } : n)))
      setUnreadCount((prev) => Math.max(0, prev - 1))
      fetch(`/api/notifications/${notification.id}`, { method: 'PATCH' }).catch(() => {})
    }
    router.push(notificationHref(notification, userId))
  }

  async function handleMarkAllRead() {
    setNotifications((prev) => prev.map((n) => ({ ...n, readAt: n.readAt || new Date() })))
    setUnreadCount(0)
    fetch('/api/notifications/read-all', { method: 'POST' }).catch(() => {})
  }

  return (
    <div className="notification-bell" ref={panelRef}>
      <button type="button" className="notification-bell-trigger" onClick={() => setOpen((v) => !v)}>
        <span aria-hidden="true">🔔</span>
        {unreadCount > 0 && <span className="notification-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>}
      </button>
      {open && (
        <div className="notification-panel">
          <div className="notification-panel-header">
            <span>Notifications</span>
            {unreadCount > 0 && (
              <button type="button" className="notification-mark-all" onClick={handleMarkAllRead}>
                Mark all read
              </button>
            )}
          </div>
          <div className="notification-list">
            {notifications.length === 0 && <p className="kpi-meta notification-empty">You're all caught up.</p>}
            {notifications.map((n) => (
              <button
                type="button"
                key={n.id}
                className={`notification-item ${n.readAt ? '' : 'unread'}`}
                onClick={() => handleOpenNotification(n)}
              >
                <span className="comment-avatar notification-avatar">
                  {(n.actor.name || n.actor.email).charAt(0).toUpperCase()}
                </span>
                <span className="notification-item-body">
                  <span className="notification-item-line">
                    <strong>{n.actor.name || n.actor.email}</strong> tagged you on <strong>{n.kpiName}</strong>
                  </span>
                  <span className="notification-item-snippet">{n.commentBody}</span>
                  <span className="notification-item-time">{formatTime(n.createdAt)}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
