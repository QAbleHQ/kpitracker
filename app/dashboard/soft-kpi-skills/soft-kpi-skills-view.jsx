'use client'

import { useState, useCallback, useEffect, useMemo } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import Toast from '../toast.jsx'
import AssigneeCountBadge from '../assignee-count-badge.jsx'
import AssignDateRange from '../assign-date-range.jsx'
import { AnimatedBar } from '../animated-progress.jsx'
import { formatDate } from '../../../lib/date.js'

const MAX_BULK_ITEMS = 5
const MAX_BULK_EMPLOYEES = 10

function BulkAssignModal({ items, employees, onClose, onSaved }) {
  const [selectedIds, setSelectedIds] = useState(new Set())
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const itemIds = items.map((k) => k.id)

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
      const res = await fetch('/api/soft-kpi-skills/bulk-assign', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kpiIds: itemIds,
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

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>
            Bulk assign <span className="modal-header-count">{itemIds.length} items</span>
          </h3>
          <button type="button" className="modal-close-icon" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <p className="kpi-meta">
          Select up to {MAX_BULK_EMPLOYEES} employees ({selectedIds.size}/{MAX_BULK_EMPLOYEES} selected):
        </p>
        {employees.length === 0 ? (
          <p className="kpi-meta">No employees to assign yet.</p>
        ) : (
          <>
            <div className="assign-checklist">
              {employees.map((e) => {
                const assignedCount = items.filter((k) => k.assignees.some((a) => a.id === e.id)).length
                const fullyAssigned = itemIds.length > 0 && assignedCount === itemIds.length
                const checked = selectedIds.has(e.id)
                const disabled = fullyAssigned || (!checked && selectedIds.size >= MAX_BULK_EMPLOYEES)
                return (
                  <label key={e.id} className="assign-checkbox-row">
                    <input type="checkbox" checked={checked} disabled={disabled} onChange={() => toggle(e.id)} />
                    <span>{e.name || e.email}</span>
                    {fullyAssigned ? (
                      <span className="kpi-meta"> · already assigned</span>
                    ) : assignedCount > 0 ? (
                      <span className="kpi-meta">
                        {' '}
                        · already on {assignedCount}/{itemIds.length}
                      </span>
                    ) : null}
                  </label>
                )
              })}
            </div>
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
            {saving ? 'Assigning...' : 'Assign'}
          </button>
        </div>
      </div>
    </div>
  )
}

// A start/end date already on an assignee is used to prefill the range for this action, so
// re-saving without touching the dates doesn't silently clear them.
function existingDate(assignees, field) {
  const withDate = assignees.find((a) => a[field])
  return withDate ? withDate[field] : ''
}

function AssignControls({ item, employees, onDone }) {
  const router = useRouter()
  // This item can already be assigned to people outside this viewer's own reach -- a leader
  // opening this panel for one their manager also assigned to other leaders, say. Only
  // pre-select (and therefore only ever touch) assignees that also appear in `employees`;
  // anyone else is left alone by this panel entirely, not silently dropped on save.
  const employeeIdSet = useMemo(() => new Set(employees.map((e) => e.id)), [employees])
  const [selectedIds, setSelectedIds] = useState(
    () => new Set(item.assignees.filter((a) => employeeIdSet.has(a.id)).map((a) => a.id)),
  )
  const outOfScopeCount =
    item.hiddenAssigneeCount + item.assignees.length - item.assignees.filter((a) => employeeIdSet.has(a.id)).length
  const [startDate, setStartDate] = useState(existingDate(item.assignees, 'start_date'))
  const [endDate, setEndDate] = useState(existingDate(item.assignees, 'end_date'))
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
      const res = await fetch(`/api/soft-kpi-skills/${item.id}/assign`, {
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
      <div className="assign-multi">
        <p className="kpi-meta">No employees to assign yet.</p>
        <button className="secondary" onClick={onDone}>
          Close
        </button>
      </div>
    )
  }

  return (
    <div className="assign-multi">
      <p className="kpi-meta">Select everyone this applies to:</p>
      {outOfScopeCount > 0 && (
        <p className="kpi-meta">
          {outOfScopeCount} other assignee{outOfScopeCount === 1 ? '' : 's'} outside your team aren&rsquo;t shown
          here and won&rsquo;t be affected by this save.
        </p>
      )}
      <div className="assign-checklist">
        {employees.map((e) => (
          <label key={e.id} className="assign-checkbox-row">
            <input type="checkbox" checked={selectedIds.has(e.id)} onChange={() => toggle(e.id)} />
            <span>{e.name || e.email}</span>
          </label>
        ))}
      </div>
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

function ProgressCell({ item }) {
  if (item.assignees.length === 0) return <span className="kpi-meta">—</span>
  return (
    <div className="table-progress-cell">
      <AnimatedBar value={item.avgProgress} className="table-progress-bar" />
      <span className="table-progress-value">{item.avgProgress}%</span>
    </div>
  )
}

function SoftKpiSkillRow({ item, employees, onDeleted, checked, onToggle, checkboxDisabled }) {
  const [assigning, setAssigning] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  async function handleDelete() {
    if (!confirm(`Delete "${item.name}"?`)) return
    setDeleting(true)
    setError('')
    try {
      const res = await fetch(`/api/soft-kpi-skills/${item.id}`, { method: 'DELETE' })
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
          <AssignControls item={item} employees={employees} onDone={() => setAssigning(false)} />
        </td>
      </tr>
    )
  }

  return (
    <tr>
      <td>
        <input type="checkbox" checked={checked} disabled={checkboxDisabled} onChange={onToggle} />
      </td>
      <td className="name-cell">{item.name}</td>
      <td>
        <AssigneeCountBadge assignees={item.assignees} hiddenCount={item.hiddenAssigneeCount} />
      </td>
      <td>
        <span className="description-cell" title={item.description || ''}>
          {item.description || '—'}
        </span>
      </td>
      <td>{formatDate(item.start_date) || '—'}</td>
      <td>{formatDate(item.end_date) || '—'}</td>
      <td>
        <ProgressCell item={item} />
      </td>
      <td className="actions-cell">
        <Link href={`/dashboard/kpis/${item.id}`}>
          <button type="button" className="secondary">
            View
          </button>
        </Link>
        <button className="secondary" onClick={() => setAssigning(true)}>
          Assign
        </button>
        <Link href={`/dashboard/soft-kpi-skills/${item.id}/edit`}>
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

export default function SoftKpiSkillsView({ items, employees }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [toast, setToast] = useState(null)
  const [search, setSearch] = useState('')
  const [selectedItemIds, setSelectedItemIds] = useState(new Set())
  const [bulkModalOpen, setBulkModalOpen] = useState(false)

  useEffect(() => {
    const message = searchParams.get('toast')
    if (message) {
      setToast({ message, type: searchParams.get('toastType') || 'success' })
      router.replace('/dashboard/soft-kpi-skills', { scroll: false })
    }
  }, [searchParams, router])

  const dismissToast = useCallback(() => setToast(null), [])

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return items
    return items.filter(
      (item) => item.name.toLowerCase().includes(q) || (item.description || '').toLowerCase().includes(q),
    )
  }, [items, search])

  function handleDeleted() {
    setToast({ message: 'Deleted successfully', type: 'success' })
    router.refresh()
  }

  function toggleItemSelection(id) {
    setSelectedItemIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else if (next.size < MAX_BULK_ITEMS) {
        next.add(id)
      }
      return next
    })
  }

  function handleBulkAssigned(data) {
    setBulkModalOpen(false)
    setSelectedItemIds(new Set())
    setToast({
      message: `Assigned ${data.kpiCount} item${data.kpiCount === 1 ? '' : 's'} to ${data.employeeCount} employee${data.employeeCount === 1 ? '' : 's'}`,
      type: 'success',
    })
    router.refresh()
  }

  return (
    <div>
      <div className="content-header">
        <h1>Soft KPI Skill</h1>
        <Link href="/dashboard/soft-kpi-skills/new" className="btn-link">
          <button type="button">+ Create</button>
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
          {filteredItems.length} item{filteredItems.length === 1 ? '' : 's'}
        </span>
      </div>

      {selectedItemIds.size > 0 && (
        <div className="table-toolbar bulk-toolbar">
          <p className="kpi-meta">
            {selectedItemIds.size}/{MAX_BULK_ITEMS} items selected
          </p>
          <div className="kpi-controls">
            <button type="button" onClick={() => setBulkModalOpen(true)}>
              Bulk assign ({selectedItemIds.size})
            </button>
            <button type="button" className="secondary" onClick={() => setSelectedItemIds(new Set())}>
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
            {filteredItems.map((item) => (
              <SoftKpiSkillRow
                key={item.id}
                item={item}
                employees={employees}
                onDeleted={handleDeleted}
                checked={selectedItemIds.has(item.id)}
                onToggle={() => toggleItemSelection(item.id)}
                checkboxDisabled={!selectedItemIds.has(item.id) && selectedItemIds.size >= MAX_BULK_ITEMS}
              />
            ))}
            {filteredItems.length === 0 && (
              <tr>
                <td colSpan={8}>
                  <div className="table-empty-state">
                    {search ? (
                      <p className="kpi-meta">No items match &ldquo;{search}&rdquo;.</p>
                    ) : (
                      <>
                        <p className="kpi-meta">Nothing yet.</p>
                        <Link href="/dashboard/soft-kpi-skills/new">
                          <button type="button">+ Create</button>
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
          items={items.filter((item) => selectedItemIds.has(item.id))}
          employees={employees}
          onClose={() => setBulkModalOpen(false)}
          onSaved={handleBulkAssigned}
        />
      )}
      <Toast toast={toast} onDone={dismissToast} />
    </div>
  )
}
