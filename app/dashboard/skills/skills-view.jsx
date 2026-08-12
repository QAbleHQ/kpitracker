'use client'

import { useState, useMemo, useCallback, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import Toast from '../toast.jsx'

const TYPE_LABEL = {
  soft: 'Soft skill',
  hard: 'Hard skill',
}

const PAGE_SIZE = 10

function AssignControls({ skill, employees, onDone }) {
  const router = useRouter()
  const [employeeId, setEmployeeId] = useState(skill.user_id ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleSave() {
    setSaving(true)
    setError('')
    try {
      const res = await fetch(`/api/skills/${skill.id}/assign`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employeeId: employeeId || null }),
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

  return (
    <div className="actions-cell">
      <select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
        <option value="">Unassigned</option>
        {employees.map((e) => (
          <option key={e.id} value={e.id}>
            {e.name || e.email}
          </option>
        ))}
      </select>
      <button onClick={handleSave} disabled={saving}>
        {saving ? 'Saving...' : 'Save'}
      </button>
      <button className="secondary" onClick={onDone}>
        Cancel
      </button>
      {error && <p className="error">{error}</p>}
    </div>
  )
}

function SkillRow({ skill, employees, onDeleted }) {
  const [assigning, setAssigning] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  async function handleDelete() {
    if (!confirm(`Delete skill "${skill.name}"?`)) return
    setDeleting(true)
    setError('')
    try {
      const res = await fetch(`/api/skills/${skill.id}`, { method: 'DELETE' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to delete')
      onDeleted()
    } catch (err) {
      setError(err.message)
      setDeleting(false)
    }
  }

  return (
    <tr>
      <td>{skill.name}</td>
      <td>{TYPE_LABEL[skill.type]}</td>
      <td>{skill.employee_name || skill.employee_email || 'Unassigned'}</td>
      <td className="actions-cell">
        {assigning ? (
          <AssignControls skill={skill} employees={employees} onDone={() => setAssigning(false)} />
        ) : (
          <>
            <button className="secondary" onClick={() => setAssigning(true)}>
              Assign
            </button>
            <Link href={`/dashboard/skills/${skill.id}/edit`}>
              <button type="button" className="secondary">
                Edit
              </button>
            </Link>
            <button className="secondary" onClick={handleDelete} disabled={deleting}>
              {deleting ? 'Deleting...' : 'Delete'}
            </button>
          </>
        )}
        {error && <p className="error">{error}</p>}
      </td>
    </tr>
  )
}

export default function SkillsView({ skills, employees }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [toast, setToast] = useState(null)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  useEffect(() => {
    const message = searchParams.get('toast')
    if (message) {
      setToast({ message, type: searchParams.get('toastType') || 'success' })
      router.replace('/dashboard/skills', { scroll: false })
    }
  }, [searchParams, router])

  const dismissToast = useCallback(() => setToast(null), [])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return skills
    return skills.filter((s) => s.name.toLowerCase().includes(q))
  }, [skills, search])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  function handleSearchChange(value) {
    setSearch(value)
    setPage(1)
  }

  function handleDeleted() {
    setToast({ message: 'Skill deleted successfully', type: 'success' })
    router.refresh()
  }

  return (
    <div>
      <div className="content-header">
        <h1>Skills</h1>
        <Link href="/dashboard/skills/new" className="btn-link">
          <button type="button">+ Add skill</button>
        </Link>
      </div>
      <div className="table-toolbar">
        <input
          type="search"
          placeholder="Search skills"
          value={search}
          onChange={(e) => handleSearchChange(e.target.value)}
        />
        <span className="kpi-meta">
          {filtered.length} skill{filtered.length === 1 ? '' : 's'}
        </span>
      </div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Type</th>
              <th>Employee</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {pageItems.map((skill) => (
              <SkillRow key={skill.id} skill={skill} employees={employees} onDeleted={handleDeleted} />
            ))}
            {pageItems.length === 0 && (
              <tr>
                <td colSpan={4}>No skills found.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {totalPages > 1 && (
        <div className="pagination">
          <button className="secondary" onClick={() => setPage((p) => p - 1)} disabled={currentPage <= 1}>
            Previous
          </button>
          <span>
            Page {currentPage} of {totalPages}
          </span>
          <button className="secondary" onClick={() => setPage((p) => p + 1)} disabled={currentPage >= totalPages}>
            Next
          </button>
        </div>
      )}
      <Toast toast={toast} onDone={dismissToast} />
    </div>
  )
}
