'use client'

import { useMemo, useState } from 'react'
import EmployeeAssignChecklist from '../employee-assign-checklist.jsx'
import AssignDateRange from '../assign-date-range.jsx'

// A start/end date already on an assignee prefills the range, so re-saving without touching the
// dates doesn't silently clear them (the in-scope assignee list is replaced on save).
function existingDate(assignees, field) {
  const withDate = assignees.find((a) => a[field])
  return withDate ? withDate[field] : ''
}

export default function KpiAssignSection({ kpiId, assignees: initialAssignees, employees, onAssigneesChange }) {
  const [assignees, setAssignees] = useState(initialAssignees)
  // A KPI can already be assigned to people outside this viewer's own reach. Only pre-select
  // (and therefore only ever touch) assignees that also appear in `employees`; anyone else is
  // left alone by a save, not silently dropped.
  const employeeIdSet = useMemo(() => new Set(employees.map((e) => e.id)), [employees])
  const [selectedIds, setSelectedIds] = useState(
    () => new Set(initialAssignees.filter((a) => employeeIdSet.has(a.id)).map((a) => a.id)),
  )
  const [startDate, setStartDate] = useState(existingDate(initialAssignees, 'start_date'))
  const [endDate, setEndDate] = useState(existingDate(initialAssignees, 'end_date'))
  const [datesTouched, setDatesTouched] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  const outOfScopeCount = assignees.filter((a) => !employeeIdSet.has(a.id)).length

  function toggle(id) {
    setSaved(false)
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
    setSaving(true)
    setError('')
    setSaved(false)
    try {
      const res = await fetch(`/api/kpis/${kpiId}/assign`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employeeIds: Array.from(selectedIds),
          startDate: startDate || null,
          endDate: endDate || null,
          updateExistingDates: datesTouched,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to assign')
      setAssignees(data.assignees)
      onAssigneesChange?.(data.assignees)
      setSaved(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="milestone-assign-section">
      <div className="assign-panel-header">
        <h4 className="kpi-comments-heading">Assign the whole KPI</h4>
        <span className="assign-count-chip">{selectedIds.size} selected</span>
      </div>
      {employees.length === 0 ? (
        <p className="kpi-meta">No employees to assign yet.</p>
      ) : (
        <>
          <p className="kpi-meta">
            This KPI has no milestones yet, so assign it to people as a whole -- each tracks one overall progress. Add
            milestones above instead to assign work milestone by milestone, to specific people.
          </p>
          {outOfScopeCount > 0 && (
            <p className="kpi-meta">
              {outOfScopeCount} other assignee{outOfScopeCount === 1 ? '' : 's'} outside your team aren&rsquo;t shown
              here and won&rsquo;t be affected by this save.
            </p>
          )}
          <EmployeeAssignChecklist
            employees={employees}
            selectedIds={selectedIds}
            onToggle={toggle}
            onSelectAll={(ids) => {
              setSaved(false)
              setSelectedIds((prev) => new Set([...prev, ...ids]))
            }}
            onClearAll={() => {
              setSaved(false)
              setSelectedIds(new Set())
            }}
          />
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
          <div className="kpi-controls">
            <button type="button" onClick={handleSave} disabled={saving}>
              {saving ? 'Saving...' : 'Save assignments'}
            </button>
            {saved && <span className="success-text">Assignments saved.</span>}
          </div>
        </>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  )
}
