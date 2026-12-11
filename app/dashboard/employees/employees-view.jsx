'use client'

import { useState, useMemo, useCallback, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import Toast from '../toast.jsx'
import EmployeeSkillsButton from '../employee-skills-modal.jsx'

const ROLE_LABEL = {
  employee: 'Employee',
  leader: 'Leader',
  manager: 'Manager',
}

const PAGE_SIZE = 10

function supervisorName(id, list) {
  const match = list.find((s) => s.id === id)
  return match ? match.name || match.email : '—'
}

function EmployeeRow({ employee, leaders, managers, onDeleted }) {
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  async function handleDelete() {
    if (!confirm(`Remove ${employee.name || employee.email}? This deletes their account, skills, and assignments. KPIs they created are kept and move to you.`)) return
    setDeleting(true)
    setError('')
    try {
      const res = await fetch(`/api/employees/${employee.id}`, { method: 'DELETE' })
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
      <td>{employee.name || '—'}</td>
      <td>{employee.email}</td>
      <td>{ROLE_LABEL[employee.role] || employee.role}</td>
      <td>{supervisorName(employee.leader_id, leaders)}</td>
      <td>{supervisorName(employee.manager_id, managers)}</td>
      <td className="actions-cell">
        {(employee.role === 'employee' || employee.role === 'leader') && (
          <EmployeeSkillsButton employeeId={employee.id} employeeName={employee.name || employee.email} />
        )}
        <Link href={`/dashboard/employees/${employee.id}/edit`}>
          <button type="button" className="secondary">
            Edit
          </button>
        </Link>
        <button className="secondary" onClick={handleDelete} disabled={deleting}>
          {deleting ? 'Removing...' : 'Remove'}
        </button>
        {error && <p className="error">{error}</p>}
      </td>
    </tr>
  )
}

export default function EmployeesView({ employees, leaders, managers }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [toast, setToast] = useState(null)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  useEffect(() => {
    const message = searchParams.get('toast')
    if (message) {
      setToast({ message, type: searchParams.get('toastType') || 'success' })
      router.replace('/dashboard/employees', { scroll: false })
    }
  }, [searchParams, router])

  const dismissToast = useCallback(() => setToast(null), [])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return employees
    return employees.filter(
      (e) => (e.name || '').toLowerCase().includes(q) || e.email.toLowerCase().includes(q),
    )
  }, [employees, search])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  function handleSearchChange(value) {
    setSearch(value)
    setPage(1)
  }

  function handleDeleted() {
    setToast({ message: 'Employee deleted successfully', type: 'success' })
    router.refresh()
  }

  return (
    <div>
      <div className="content-header">
        <h1>Employees</h1>
        <Link href="/dashboard/employees/new" className="btn-link">
          <button type="button">+ Add employee</button>
        </Link>
      </div>
      <div className="table-toolbar">
        <input
          type="search"
          placeholder="Search by name or email"
          value={search}
          onChange={(e) => handleSearchChange(e.target.value)}
        />
        <span className="kpi-meta">
          {filtered.length} employee{filtered.length === 1 ? '' : 's'}
        </span>
      </div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Team Leader</th>
              <th>Manager</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {pageItems.map((employee) => (
              <EmployeeRow
                key={employee.id}
                employee={employee}
                leaders={leaders}
                managers={managers}
                onDeleted={handleDeleted}
              />
            ))}
            {pageItems.length === 0 && (
              <tr>
                <td colSpan={6}>No employees found.</td>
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
