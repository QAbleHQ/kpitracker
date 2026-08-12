'use client'

import { useState } from 'react'

export default function AssigneeCountBadge({ assignees }) {
  const [open, setOpen] = useState(false)

  if (assignees.length === 0) {
    return <span className="badge assignee-count-badge zero">0</span>
  }

  return (
    <>
      <button type="button" className="badge assignee-count-badge" onClick={() => setOpen(true)}>
        {assignees.length}
      </button>
      {open && (
        <div className="modal-backdrop" onClick={() => setOpen(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>
                Assigned to <span className="modal-header-count">{assignees.length}</span>
              </h3>
              <button type="button" className="modal-close-icon" onClick={() => setOpen(false)} aria-label="Close">
                ×
              </button>
            </div>
            <ul className="modal-list">
              {assignees.map((a) => (
                <li key={a.id} className="modal-list-item">
                  <span className="modal-avatar">{(a.name || a.email).charAt(0).toUpperCase()}</span>
                  <span>{a.name || a.email}</span>
                </li>
              ))}
            </ul>
            <div className="modal-footer">
              <button type="button" onClick={() => setOpen(false)}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
