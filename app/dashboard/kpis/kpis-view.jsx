'use client'

import { useState, useCallback, useEffect, useMemo } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import Toast from '../toast.jsx'
import AssigneeCountBadge from '../assignee-count-badge.jsx'
import EmployeeAssignChecklist from '../employee-assign-checklist.jsx'
import AssignDateRange from '../assign-date-range.jsx'
import { AnimatedBar } from '../animated-progress.jsx'
import { formatDate } from '../../../lib/date.js'

const MAX_BULK_KPIS = 5
const MAX_BULK_EMPLOYEES = 10

function BulkAssignModal({ kpis, employees, onClose, onSaved }) {
  const [selectedIds, setSelectedIds] = useState(new Set())
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const kpiIds = kpis.map((k) => k.id)

  function toggle(id) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else if (next.size < MAX_BULK_EMPLOYEES) {
        next.add(id)
      }
      return next
    })
  }

  async function handleSave() {
    if (selectedIds.size === 0) {
      setError('Select at least one employee')
      return
    }
    setSaving(true)
    setError('')
    try {
      const res = await fetch('/api/kpis/bulk-assign', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kpiIds,
          employeeIds: Array.from(selectedIds),
          startDate: startDate || null,
          endDate: endDate || null,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to assign')
      onSaved(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  function isFullyAssigned(e) {
    const assignedCount = kpis.filter((k) => k.assignees.some((a) => a.id === e.id)).length
    return kpiIds.length > 0 && assignedCount === kpiIds.length
  }

  function hintFor(e) {
    const assignedCount = kpis.filter((k) => k.assignees.some((a) => a.id === e.id)).length
    if (isFullyAssigned(e)) return 'already assigned'
    if (assignedCount > 0) return `already on ${assignedCount}/${kpiIds.length}`
    return null
  }

  function isDisabled(e) {
    return isFullyAssigned(e) || (!selectedIds.has(e.id) && selectedIds.size >= MAX_BULK_EMPLOYEES)
  }

  function selectAll(ids) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      for (const id of ids) {
        if (next.size >= MAX_BULK_EMPLOYEES) break
        next.add(id)
      }
      return next
    })
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>
            Bulk assign <span className="modal-header-count">{kpiIds.length} KPIs</span>
          </h3>
          <button type="button" className="modal-close-icon" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <p className="kpi-meta assign-limit-note">
          Select up to {MAX_BULK_EMPLOYEES} employees
          <span className="assign-count-chip">
            {selectedIds.size}/{MAX_BULK_EMPLOYEES}
          </span>
        </p>
        {employees.length === 0 ? (
          <p className="kpi-meta">No employees to assign yet.</p>
        ) : (
          <>
            <EmployeeAssignChecklist
              employees={employees}
              selectedIds={selectedIds}
              onToggle={toggle}
              getHint={hintFor}
              getDisabled={isDisabled}
              onSelectAll={selectAll}
              onClearAll={() => setSelectedIds(new Set())}
            />
            <AssignDateRange
              startDate={startDate}
              endDate={endDate}
              onStartDateChange={setStartDate}
              onEndDateChange={setEndDate}
              disabled={saving}
            />
          </>
        )}
        {error && <p className="error">{error}</p>}
        <div className="modal-footer">
          <button type="button" className="secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="button" onClick={handleSave} disabled={saving || employees.length === 0}>
            {saving ? 'Assigning...' : `Assign${selectedIds.size ? ` (${selectedIds.size})` : ''}`}
          </button>
        </div>
      </div>
    </div>
  )
}

// A start/end date already on an assignee is used to prefill the range for this action, so
// re-saving without touching the dates doesn't silently clear them (the whole assignment list
// is replaced on save, since this panel is a full checklist of who applies, not an add/remove).
function existingDate(assignees, field) {
  const withDate = assignees.find((a) => a[field])
  return withDate ? withDate[field] : ''
}

function AssignControls({ kpi, employees, onDone }) {
  const router = useRouter()
  // This KPI can already be assigned to people outside this viewer's own reach -- a leader
  // opening this panel for a KPI their manager also assigned to other leaders, say. Only
  // pre-select (and therefore only ever touch) assignees that also appear in `employees`;
  // anyone else is left alone by this panel entirely, not silently dropped on save.
  const employeeIdSet = useMemo(() => new Set(employees.map((e) => e.id)), [employees])
  const [selectedIds, setSelectedIds] = useState(
    () => new Set(kpi.assignees.filter((a) => employeeIdSet.has(a.id)).map((a) => a.id)),
  )
  const outOfScopeCount = kpi.assignees.length - kpi.assignees.filter((a) => employeeIdSet.has(a.id)).length
  const [startDate, setStartDate] = useState(existingDate(kpi.assignees, 'start_date'))
  const [endDate, setEndDate] = useState(existingDate(kpi.assignees, 'end_date'))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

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
    setSaving(true)
    setError('')
    try {
      const res = await fetch(`/api/kpis/${kpi.id}/assign`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employeeIds: Array.from(selectedIds),
          startDate: startDate || null,
          endDate: endDate || null,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to assign')
      router.refresh()
      onDone()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  if (employees.length === 0) {
    return (
      <div className="assign-panel">
        <p className="kpi-meta">No employees to assign yet.</p>
        <button className="secondary" onClick={onDone}>
          Close
        </button>
      </div>
    )
  }

  return (
    <div className="assign-panel">
      <div className="assign-panel-header">
        <span className="assign-panel-title">Select everyone this KPI applies to</span>
        <span className="assign-count-chip">{selectedIds.size} selected</span>
      </div>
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
        onSelectAll={(ids) => setSelectedIds((prev) => new Set([...prev, ...ids]))}
        onClearAll={() => setSelectedIds(new Set())}
      />
      <AssignDateRange
        startDate={startDate}
        endDate={endDate}
        onStartDateChange={setStartDate}
        onEndDateChange={setEndDate}
        disabled={saving}
      />
      <div className="kpi-controls">
        <button onClick={handleSave} disabled={saving}>
          {saving ? 'Saving...' : 'Save'}
        </button>
        <button className="secondary" onClick={onDone}>
          Cancel
        </button>
      </div>
      {error && <p className="error">{error}</p>}
    </div>
  )
}

function ProgressCell({ kpi }) {
  if (kpi.assignees.length === 0) return <span className="kpi-meta">—</span>
  return (
    <div className="table-progress-cell">
      <AnimatedBar value={kpi.avgProgress} className="table-progress-bar" />
      <span className="table-progress-value">{kpi.avgProgress}%</span>
    </div>
  )
}

function KpiRow({ kpi, employees, onDeleted, checked, onToggle, checkboxDisabled }) {
  const [assigning, setAssigning] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  async function handleDelete() {
    if (!confirm(`Delete KPI "${kpi.name}"?`)) return
    setDeleting(true)
    setError('')
    try {
      const res = await fetch(`/api/kpis/${kpi.id}`, { method: 'DELETE' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to delete')
      onDeleted()
    } catch (err) {
      setError(err.message)
      setDeleting(false)
    }
  }

  if (assigning) {
    return (
      <tr>
        <td colSpan={8}>
          <AssignControls kpi={kpi} employees={employees} onDone={() => setAssigning(false)} />
        </td>
      </tr>
    )
  }

  return (
    <tr>
      <td>
        <input type="checkbox" checked={checked} disabled={checkboxDisabled} onChange={onToggle} />
      </td>
      <td className="name-cell">{kpi.name}</td>
      <td>
        <AssigneeCountBadge assignees={kpi.assignees} />
      </td>
      <td>
        <span className="description-cell" title={kpi.description || ''}>
          {kpi.description || '—'}
        </span>
      </td>
      <td>{formatDate(kpi.start_date) || '—'}</td>
      <td>{formatDate(kpi.end_date) || '—'}</td>
      <td>
        <ProgressCell kpi={kpi} />
      </td>
      <td className="actions-cell">
        <Link href={`/dashboard/kpis/${kpi.id}`}>
          <button type="button" className="secondary">
            View
          </button>
        </Link>
        <button className="secondary" onClick={() => setAssigning(true)}>
          Assign
        </button>
        <Link href={`/dashboard/kpis/${kpi.id}/edit`}>
          <button type="button" className="secondary">
            Edit
          </button>
        </Link>
        <button className="secondary" onClick={handleDelete} disabled={deleting}>
          {deleting ? 'Deleting...' : 'Delete'}
        </button>
        {error && <p className="error">{error}</p>}
      </td>
    </tr>
  )
}

export default function KpisView({ kpis, employees }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [toast, setToast] = useState(null)
  const [search, setSearch] = useState('')
  const [selectedKpiIds, setSelectedKpiIds] = useState(new Set())
  const [bulkModalOpen, setBulkModalOpen] = useState(false)

  useEffect(() => {
    const message = searchParams.get('toast')
    if (message) {
      setToast({ message, type: searchParams.get('toastType') || 'success' })
      router.replace('/dashboard/kpis', { scroll: false })
    }
  }, [searchParams, router])

  const dismissToast = useCallback(() => setToast(null), [])

  const filteredKpis = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return kpis
    return kpis.filter(
      (kpi) => kpi.name.toLowerCase().includes(q) || (kpi.description || '').toLowerCase().includes(q),
    )
  }, [kpis, search])

  function handleDeleted() {
    setToast({ message: 'KPI deleted successfully', type: 'success' })
    router.refresh()
  }

  function toggleKpiSelection(id) {
    setSelectedKpiIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else if (next.size < MAX_BULK_KPIS) {
        next.add(id)
      }
      return next
    })
  }

  function handleBulkAssigned(data) {
    setBulkModalOpen(false)
    setSelectedKpiIds(new Set())
    setToast({
      message: `Assigned ${data.kpiCount} KPI${data.kpiCount === 1 ? '' : 's'} to ${data.employeeCount} employee${data.employeeCount === 1 ? '' : 's'}`,
      type: 'success',
    })
    router.refresh()
  }

  return (
    <div>
      <div className="content-header">
        <h1>KPIs</h1>
        <Link href="/dashboard/kpis/new" className="btn-link">
          <button type="button">+ Create KPI</button>
        </Link>
      </div>

      <div className="table-toolbar">
        <input
          type="search"
          placeholder="Search by name or description"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <span className="kpi-meta">
          {filteredKpis.length} KPI{filteredKpis.length === 1 ? '' : 's'}
        </span>
      </div>

      {selectedKpiIds.size > 0 && (
        <div className="table-toolbar bulk-toolbar">
          <p className="kpi-meta">
            {selectedKpiIds.size}/{MAX_BULK_KPIS} KPIs selected
          </p>
          <div className="kpi-controls">
            <button type="button" onClick={() => setBulkModalOpen(true)}>
              Bulk assign ({selectedKpiIds.size})
            </button>
            <button type="button" className="secondary" onClick={() => setSelectedKpiIds(new Set())}>
              Clear selection
            </button>
          </div>
        </div>
      )}
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th></th>
              <th>Name</th>
              <th>Assigned to</th>
              <th>Description</th>
              <th>Start Date</th>
              <th>End Date</th>
              <th>Progress</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredKpis.map((kpi) => (
              <KpiRow
                key={kpi.id}
                kpi={kpi}
                employees={employees}
                onDeleted={handleDeleted}
                checked={selectedKpiIds.has(kpi.id)}
                onToggle={() => toggleKpiSelection(kpi.id)}
                checkboxDisabled={!selectedKpiIds.has(kpi.id) && selectedKpiIds.size >= MAX_BULK_KPIS}
              />
            ))}
            {filteredKpis.length === 0 && (
              <tr>
                <td colSpan={8}>
                  <div className="table-empty-state">
                    {search ? (
                      <p className="kpi-meta">No KPIs match &ldquo;{search}&rdquo;.</p>
                    ) : (
                      <>
                        <p className="kpi-meta">No KPIs yet.</p>
                        <Link href="/dashboard/kpis/new">
                          <button type="button">+ Create KPI</button>
                        </Link>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {bulkModalOpen && (
        <BulkAssignModal
          kpis={kpis.filter((k) => selectedKpiIds.has(k.id))}
          employees={employees}
          onClose={() => setBulkModalOpen(false)}
          onSaved={handleBulkAssigned}
        />
      )}
      <Toast toast={toast} onDone={dismissToast} />
    </div>
  )
}
