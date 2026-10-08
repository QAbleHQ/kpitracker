'use client'

import { useState, useCallback, useEffect, useMemo } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import Toast from '../toast.jsx'
import AssigneeCountBadge from '../assignee-count-badge.jsx'
import { AnimatedBar } from '../animated-progress.jsx'

function ProgressCell({ kpi }) {
  if (kpi.assignees.length === 0) return <span className="kpi-meta">—</span>
  return (
    <div className="table-progress-cell">
      <AnimatedBar value={kpi.avgProgress} className="table-progress-bar" />
      <span className="table-progress-value">{kpi.avgProgress}%</span>
    </div>
  )
}

function KpiRow({ kpi, onDeleted }) {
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

  // A KPI that anyone is assigned to can't be deleted -- unassign everyone first (Edit > Assign).
  // The API enforces the same rule; this just explains why the button is off.
  const assigned = kpi.assignees.length + kpi.hiddenAssigneeCount > 0

  return (
    <tr>
      <td className="name-cell">{kpi.name}</td>
      <td>
        <AssigneeCountBadge assignees={kpi.assignees} hiddenCount={kpi.hiddenAssigneeCount} />
      </td>
      <td>
        <span className="description-cell" title={kpi.description || ''}>
          {kpi.description || '—'}
        </span>
      </td>
      <td>
        <ProgressCell kpi={kpi} />
      </td>
      <td className="actions-cell">
        <Link href={`/dashboard/kpis/${kpi.id}`}>
          <button type="button" className="secondary">
            View
          </button>
        </Link>
        <Link href={`/dashboard/kpis/${kpi.id}/edit`}>
          <button type="button" className="secondary">
            Edit
          </button>
        </Link>
        <button
          className="secondary"
          onClick={handleDelete}
          disabled={deleting || assigned}
          title={assigned ? 'Assigned KPIs can’t be deleted — remove all assignees first' : undefined}
        >
          {deleting ? 'Deleting...' : 'Delete'}
        </button>
        {error && <p className="error">{error}</p>}
      </td>
    </tr>
  )
}

export default function KpisView({ kpis }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [toast, setToast] = useState(null)
  const [search, setSearch] = useState('')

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

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Assigned to</th>
              <th>Description</th>
              <th>Progress</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredKpis.map((kpi) => (
              <KpiRow key={kpi.id} kpi={kpi} onDeleted={handleDeleted} />
            ))}
            {filteredKpis.length === 0 && (
              <tr>
                <td colSpan={5}>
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
      <Toast toast={toast} onDone={dismissToast} />
    </div>
  )
}
