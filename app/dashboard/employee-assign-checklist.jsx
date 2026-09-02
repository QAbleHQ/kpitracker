'use client'

import { useMemo, useState } from 'react'

// Shared checklist UI for both the per-KPI inline "Assign" row and the multi-KPI bulk-assign
// modal: avatar initials, a role pill, an optional caller-supplied hint (e.g. "already on 2/3"),
// a search box once the list is long enough to need one, and optional Select all/Clear quick
// actions that respect whatever rows the caller has disabled (already-assigned, at-cap, etc).
export default function EmployeeAssignChecklist({
  employees,
  selectedIds,
  onToggle,
  getHint,
  getDisabled,
  onSelectAll,
  onClearAll,
}) {
  const [search, setSearch] = useState('')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return employees
    return employees.filter((e) => (e.name || e.email).toLowerCase().includes(q))
  }, [employees, search])

  const selectableVisibleIds = filtered.filter((e) => !(getDisabled?.(e) ?? false)).map((e) => e.id)

  return (
    <div className="assign-checklist-wrap">
      <div className="assign-checklist-toolbar">
        {employees.length > 6 ? (
          <input
            type="search"
            className="assign-search"
            placeholder="Search employees..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        ) : (
          <span />
        )}
        {(onSelectAll || onClearAll) && (
          <div className="assign-quick-actions">
            {onSelectAll && (
              <button
                type="button"
                className="assign-quick-action"
                disabled={selectableVisibleIds.length === 0}
                onClick={() => onSelectAll(selectableVisibleIds)}
              >
                Select all
              </button>
            )}
            {onClearAll && (
              <button type="button" className="assign-quick-action" onClick={onClearAll}>
                Clear
              </button>
            )}
          </div>
        )}
      </div>

      <div className="assign-checklist">
        {filtered.map((e) => {
          const checked = selectedIds.has(e.id)
          const disabled = getDisabled?.(e) ?? false
          const hint = getHint?.(e)
          return (
            <label
              key={e.id}
              className={`assign-checkbox-row${checked ? ' assign-checkbox-row-checked' : ''}${disabled ? ' assign-checkbox-row-disabled' : ''}`}
            >
              <input type="checkbox" checked={checked} disabled={disabled} onChange={() => onToggle(e.id)} />
              <span className="modal-avatar">{(e.name || e.email).charAt(0).toUpperCase()}</span>
              <span className="assign-row-info">
                <span className="assign-row-name">{e.name || e.email}</span>
                {e.role === 'leader' && <span className="name-tag name-tag-leader assign-row-tag">Leader</span>}
              </span>
              {hint && <span className="assign-row-hint">{hint}</span>}
            </label>
          )
        })}
        {filtered.length === 0 && (
          <p className="kpi-meta assign-empty">No employees match &ldquo;{search}&rdquo;.</p>
        )}
      </div>
    </div>
  )
}
