'use client'

import { useState, useEffect } from 'react'

function formatTime(iso) {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

// Shown beside a name (Assignments page) to open that person's activity log. Renders nothing
// if there's no userId to look up (e.g. an assignee row with no resolvable person yet).
export function ActivityButton({ userId, name, onOpen }) {
  if (!userId) return null
  return (
    <button
      type="button"
      className="secondary activity-button"
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        onOpen({ id: userId, name })
      }}
    >
      Activity
    </button>
  )
}

export function ActivityModal({ userId, name, onClose }) {
  const [activity, setActivity] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    setLoading(true)
    setError('')
    fetch(`/api/activity?userId=${userId}`)
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!ok) throw new Error(data.error || 'Failed to load activity')
        setActivity(data.activity)
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [userId])

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{name}&rsquo;s Activity</h3>
          <button type="button" className="modal-close-icon" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        {loading ? (
          <p className="kpi-meta">Loading...</p>
        ) : error ? (
          <p className="error">{error}</p>
        ) : activity.length === 0 ? (
          <p className="kpi-meta">No activity yet.</p>
        ) : (
          <ul className="activity-list">
            {activity.map((a) => (
              <li key={a.id} className="activity-item">
                <span className={`activity-dot activity-dot-${a.action}`} />
                <div className="activity-item-body">
                  <div className="activity-item-desc">
                    {a.description}
                    {a.kpiName && <span className="kpi-meta"> &middot; {a.kpiName}</span>}
                  </div>
                  <div className="activity-item-time">{formatTime(a.createdAt)}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="modal-footer">
          <button type="button" className="secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

// Self-contained trigger + modal for viewing your OWN activity -- works anywhere, for any
// role, independent of whether you show up in any table (e.g. a leader with no employees yet,
// or an employee, who has no Assignments page at all).
export default function SelfActivityLink({ userId, name, className = 'secondary' }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        My Activity
      </button>
      {open && <ActivityModal userId={userId} name={name} onClose={() => setOpen(false)} />}
    </>
  )
}
