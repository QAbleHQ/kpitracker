'use client'

import { useMemo, useState } from 'react'
import EmployeeAssignChecklist from '../employee-assign-checklist.jsx'
import AssignDateRange from '../assign-date-range.jsx'

function firstDate(users, kpiAssignees, field) {
  const byId = new Map(kpiAssignees.map((a) => [a.id, a]))
  for (const u of users) {
    const value = byId.get(u.id)?.[field]
    if (value) return value
  }
  const any = kpiAssignees.find((a) => a[field])
  return any ? any[field] : ''
}

// Who works on ONE milestone. Picking people here also puts them on the KPI; the other milestones
// and everyone outside the viewer's own reach are never touched by a save.
export default function MilestoneAssign({ milestone, employees, assigned, kpiAssignees, onSaved, defaultOpen = false }) {
  const employeeIdSet = useMemo(() => new Set(employees.map((e) => e.id)), [employees])
  const assignedInScope = assigned.filter((u) => employeeIdSet.has(u.id))
  const outOfScopeCount = assigned.length - assignedInScope.length

  const [open, setOpen] = useState(defaultOpen)
  const [selectedIds, setSelectedIds] = useState(() => new Set(assignedInScope.map((u) => u.id)))
  const [startDate, setStartDate] = useState(() => firstDate(assigned, kpiAssignees, 'start_date'))
  const [endDate, setEndDate] = useState(() => firstDate(assigned, kpiAssignees, 'end_date'))
  const [datesTouched, setDatesTouched] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function openPanel() {
    setSelectedIds(new Set(assignedInScope.map((u) => u.id)))
    setStartDate(firstDate(assigned, kpiAssignees, 'start_date'))
    setEndDate(firstDate(assigned, kpiAssignees, 'end_date'))
    setDatesTouched(false)
    setError('')
    setOpen(true)
  }

  function toggle(id) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  async function handleSave() {
    const removed = assignedInScope.filter((u) => !selectedIds.has(u.id))
    if (
      removed.length > 0 &&
      !confirm(
        `Remove ${removed.map((u) => u.name || u.email).join(', ')} from "${milestone.title}"? Their progress on this milestone is deleted.`,
      )
    ) {
      return
    }
    setSaving(true)
    setError('')
    try {
      const res = await fetch(`/api/milestones/${milestone.id}/assign`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userIds: Array.from(selectedIds),
          startDate: startDate || null,
          endDate: endDate || null,
          updateExistingDates: datesTouched,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to assign')
      onSaved(data)
      setOpen(false)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  if (!open) {
    return (
      <div className="milestone-assign">
        <div className="milestone-assignees">
          {assigned.length === 0 ? (
            <span className="kpi-meta">Not assigned to anyone yet</span>
          ) : (
            <>
              <span className="kpi-meta">Assigned to</span>
              {assignedInScope.map((u) => (
                <span className="milestone-assignee-chip" key={u.id}>
                  {u.name || u.email}
                </span>
              ))}
              {outOfScopeCount > 0 && (
                <span className="kpi-meta">
                  {assignedInScope.length > 0 ? '+ ' : ''}
                  {outOfScopeCount} outside your team
                </span>
              )}
            </>
          )}
        </div>
        <button type="button" className="secondary" onClick={openPanel}>
          {assigned.length === 0 ? 'Assign' : 'Change'}
        </button>
      </div>
    )
  }

  return (
    <div className="milestone-assign-panel">
      <div className="assign-panel-header">
        <span className="assign-panel-title">Who works on this milestone</span>
        <span className="assign-count-chip">{selectedIds.size} selected</span>
      </div>
      {outOfScopeCount > 0 && (
        <p className="kpi-meta">
          {outOfScopeCount} other assignee{outOfScopeCount === 1 ? '' : 's'} outside your team aren&rsquo;t shown here and
          won&rsquo;t be affected by this save.
        </p>
      )}
      {employees.length === 0 ? (
        <p className="kpi-meta">No employees to assign yet.</p>
      ) : (
        <>
          <EmployeeAssignChecklist
            employees={employees}
            selectedIds={selectedIds}
            onToggle={toggle}
            onSelectAll={(ids) => setSelectedIds((prev) => new Set([...prev, ...ids]))}
            onClearAll={() => setSelectedIds(new Set())}
          />
          <p className="kpi-meta">
            Dates are per person for the whole KPI: they apply to anyone newly added here, and to people already on the
            KPI only if you change them.
          </p>
          <AssignDateRange
            startDate={startDate}
            endDate={endDate}
            onStartDateChange={(v) => {
              setStartDate(v)
              setDatesTouched(true)
            }}
            onEndDateChange={(v) => {
              setEndDate(v)
              setDatesTouched(true)
            }}
            disabled={saving}
          />
        </>
      )}
      <div className="milestone-controls-row">
        <button type="button" onClick={handleSave} disabled={saving || employees.length === 0}>
          {saving ? 'Saving...' : 'Save'}
        </button>
        <button type="button" className="secondary" onClick={() => setOpen(false)} disabled={saving}>
          Cancel
        </button>
      </div>
      {error && <p className="error">{error}</p>}
    </div>
  )
}
