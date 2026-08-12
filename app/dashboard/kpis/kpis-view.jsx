'use client'

import { useState, useCallback, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import Toast from '../toast.jsx'
import AssigneeCountBadge from '../assignee-count-badge.jsx'

const MAX_BULK_KPIS = 5
const MAX_BULK_EMPLOYEES = 10

function BulkAssignModal({ kpis, employees, onClose, onSaved }) {
  const [selectedIds, setSelectedIds] = useState(new Set())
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
        body: JSON.stringify({ kpiIds, employeeIds: Array.from(selectedIds) }),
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
            Bulk assign <span className="modal-header-count">{kpiIds.length} KPIs</span>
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
          <div className="assign-checklist">
            {employees.map((e) => {
              const assignedCount = kpis.filter((k) => k.assignees.some((a) => a.id === e.id)).length
              const fullyAssigned = kpiIds.length > 0 && assignedCount === kpiIds.length
              const checked = selectedIds.has(e.id)
              const disabled = fullyAssigned || (!checked && selectedIds.size >= MAX_BULK_EMPLOYEES)
              return (
                <label key={e.id} className="assign-checkbox-row">
                  <input type="checkbox" checked={checked} disabled={disabled} onChange={() => toggle(e.id)} />
                  <span>{e.name || e.email}</span>
                  {e.role === 'leader' && <span className="kpi-meta"> (Leader)</span>}
                  {fullyAssigned ? (
                    <span className="kpi-meta"> · already assigned</span>
                  ) : assignedCount > 0 ? (
                    <span className="kpi-meta">
                      {' '}
                      · already on {assignedCount}/{kpiIds.length}
                    </span>
                  ) : null}
                </label>
              )
            })}
          </div>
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

function AssignControls({ kpi, employees, onDone }) {
  const router = useRouter()
  const [selectedIds, setSelectedIds] = useState(new Set(kpi.assignees.map((a) => a.id)))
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
        body: JSON.stringify({ employeeIds: Array.from(selectedIds) }),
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
      <p className="kpi-meta">Select everyone this KPI applies to:</p>
      <div className="assign-checklist">
        {employees.map((e) => (
          <label key={e.id} className="assign-checkbox-row">
            <input type="checkbox" checked={selectedIds.has(e.id)} onChange={() => toggle(e.id)} />
            <span>{e.name || e.email}</span>
            {e.role === 'leader' && <span className="kpi-meta"> (Leader)</span>}
          </label>
        ))}
      </div>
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
      <td>{kpi.name}</td>
      <td>
        <AssigneeCountBadge assignees={kpi.assignees} />
      </td>
      <td>{kpi.description || '—'}</td>
      <td>{kpi.start_date ? kpi.start_date.slice(0, 10) : '—'}</td>
      <td>{kpi.end_date ? kpi.end_date.slice(0, 10) : '—'}</td>
      <td>{kpi.assignees.length > 0 ? <span className="badge">avg {kpi.avgProgress}%</span> : '—'}</td>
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
      {selectedKpiIds.size > 0 && (
        <div className="table-toolbar">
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
            {kpis.map((kpi) => (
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
            {kpis.length === 0 && (
              <tr>
                <td colSpan={8}>No KPIs yet.</td>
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
