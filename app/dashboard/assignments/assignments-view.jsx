'use client'

import { useState, useMemo } from 'react'
import Link from 'next/link'

const STATUS_LABEL = {
  not_started: 'Not started',
  in_progress: 'In progress',
  done: 'Done',
}

const PAGE_SIZE = 10

export default function AssignmentsView({ rows, totalKpis }) {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  const assignedKpiIds = new Set(rows.map((r) => r.kpi_id))

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return rows
    return rows.filter(
      (row) =>
        (row.employee_name || '').toLowerCase().includes(q) ||
        row.employee_email.toLowerCase().includes(q) ||
        row.kpi_name.toLowerCase().includes(q),
    )
  }, [rows, search])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  function handleSearchChange(value) {
    setSearch(value)
    setPage(1)
  }

  return (
    <div>
      <div className="content-header">
        <h1>Assignments</h1>
        <p className="kpi-meta">
          {assignedKpiIds.size} of {totalKpis} KPIs assigned
        </p>
      </div>
      <div className="table-toolbar">
        <input
          type="search"
          placeholder="Search by employee or KPI name"
          value={search}
          onChange={(e) => handleSearchChange(e.target.value)}
        />
        <span className="kpi-meta">
          {filtered.length} assignment{filtered.length === 1 ? '' : 's'}
        </span>
      </div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Employee</th>
              <th>KPI</th>
              <th>Status</th>
              <th>Progress</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {pageItems.map((row) => (
              <tr key={`${row.kpi_id}-${row.employee_id}`}>
                <td>{row.employee_name || row.employee_email}</td>
                <td>{row.kpi_name}</td>
                <td>
                  <span className={`badge ${row.status}`}>{STATUS_LABEL[row.status]}</span>
                </td>
                <td>{row.progress_percent}%</td>
                <td>
                  <Link href={`/dashboard/kpis/${row.kpi_id}/employees/${row.employee_id}`}>
                    <button type="button" className="secondary">
                      View
                    </button>
                  </Link>
                </td>
              </tr>
            ))}
            {pageItems.length === 0 && (
              <tr>
                <td colSpan={5}>No assignments found.</td>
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
    </div>
  )
}
