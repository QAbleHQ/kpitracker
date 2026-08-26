'use client'

import { useState, useMemo, useEffect } from 'react'
import Link from 'next/link'
import { RadialProgress } from '../animated-progress.jsx'

const STATUS_LABEL = {
  not_started: 'Not started',
  in_progress: 'In progress',
  done: 'Done',
}

const TYPE_GROUPS = [
  { key: 'general', label: 'KPIs', match: (kpiType) => kpiType == null },
  { key: 'soft', label: 'Soft KPI Skill', match: (kpiType) => kpiType === 'soft' },
  { key: 'hard', label: 'Hard KPI Skill', match: (kpiType) => kpiType === 'hard' },
]

const NO_LEADER_KEY = '__none__'

function groupByLeaderThenEmployee(rows) {
  const groups = new Map()

  for (const row of rows) {
    // Employees group under their leader. Leaders themselves have no leader_id, so when a
    // leader is the assignee (they were assigned a KPI directly), group under their manager
    // instead of dumping them in a vague "no leader" bucket.
    const isLeaderAssignee = row.leader_id == null && row.manager_id != null
    const groupKey = row.leader_id ?? (isLeaderAssignee ? `mgr-${row.manager_id}` : NO_LEADER_KEY)
    const groupName = row.leader_name || row.manager_name || row.manager_email || 'No leader or manager assigned'
    const personId = row.leader_id ?? (isLeaderAssignee ? row.manager_id : null)

    if (!groups.has(groupKey)) {
      groups.set(groupKey, {
        key: groupKey,
        name: groupName,
        personId,
        isManagerGroup: row.leader_id == null && isLeaderAssignee,
        employees: new Map(),
      })
    }
    const group = groups.get(groupKey)

    if (!group.employees.has(row.employee_id)) {
      group.employees.set(row.employee_id, {
        id: row.employee_id,
        name: row.employee_name || row.employee_email,
        rows: [],
      })
    }
    group.employees.get(row.employee_id).rows.push(row)
  }

  return Array.from(groups.values())
    .map((group) => ({ ...group, employees: Array.from(group.employees.values()) }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

function avgOf(rows) {
  return rows.length ? Math.round(rows.reduce((sum, r) => sum + r.progress_percent, 0) / rows.length) : 0
}

function formatTime(iso) {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function ActivityButton({ userId, name, onOpen }) {
  if (!userId) return null
  return (
    <button
      type="button"
      className="secondary activity-button"
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        onOpen({ id: userId, name })
      }}
    >
      Activity
    </button>
  )
}

function ActivityModal({ userId, name, onClose }) {
  const [activity, setActivity] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    setLoading(true)
    setError('')
    fetch(`/api/activity?userId=${userId}`)
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!ok) throw new Error(data.error || 'Failed to load activity')
        setActivity(data.activity)
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [userId])

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{name}&rsquo;s Activity</h3>
          <button type="button" className="modal-close-icon" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        {loading ? (
          <p className="kpi-meta">Loading...</p>
        ) : error ? (
          <p className="error">{error}</p>
        ) : activity.length === 0 ? (
          <p className="kpi-meta">No activity yet.</p>
        ) : (
          <ul className="activity-list">
            {activity.map((a) => (
              <li key={a.id} className="activity-item">
                <span className={`activity-dot activity-dot-${a.action}`} />
                <div className="activity-item-body">
                  <div className="activity-item-desc">
                    {a.description}
                    {a.kpiName && <span className="kpi-meta"> &middot; {a.kpiName}</span>}
                  </div>
                  <div className="activity-item-time">{formatTime(a.createdAt)}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="modal-footer">
          <button type="button" className="secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

function EmployeeTypeTable({ typeGroup, rows, employeeId }) {
  if (rows.length === 0) return null
  return (
    <div className="assignment-type-block">
      <span className={`module-badge module-badge-${typeGroup.key}`}>{typeGroup.label}</span>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Status</th>
              <th>Progress</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.kpi_id}>
                <td>{row.kpi_name}</td>
                <td>
                  <span className={`badge ${row.status}`}>{STATUS_LABEL[row.status]}</span>
                </td>
                <td>{row.progress_percent}%</td>
                <td>
                  <Link href={`/dashboard/kpis/${row.kpi_id}/employees/${employeeId}`}>
                    <button type="button" className="secondary">
                      View
                    </button>
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default function AssignmentsView({ rows, totalKpis }) {
  const [search, setSearch] = useState('')
  const [activityTarget, setActivityTarget] = useState(null)

  const assignedKpiIds = new Set(rows.map((r) => r.kpi_id))
  const totalEmployees = useMemo(() => new Set(rows.map((r) => r.employee_id)).size, [rows])
  const overallAvgProgress = useMemo(() => avgOf(rows), [rows])
  const allGroups = useMemo(() => groupByLeaderThenEmployee(rows), [rows])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return rows
    return rows.filter(
      (row) =>
        (row.employee_name || '').toLowerCase().includes(q) ||
        row.employee_email.toLowerCase().includes(q) ||
        row.kpi_name.toLowerCase().includes(q) ||
        (row.leader_name || '').toLowerCase().includes(q) ||
        (row.manager_name || '').toLowerCase().includes(q),
    )
  }, [rows, search])

  const groups = useMemo(() => groupByLeaderThenEmployee(filtered), [filtered])
  // Collapsed by default; auto-expand while actively searching so matches are visible without
  // an extra click, and fold back once the search is cleared.
  const hasSearch = search.trim().length > 0

  return (
    <div>
      <div className="content-header">
        <h1>Assignments</h1>
      </div>

      <div className="stat-grid">
        <div className="stat-tile">
          <span className="stat-value">{allGroups.length}</span>
          <span className="stat-label">Leaders</span>
        </div>
        <div className="stat-tile">
          <span className="stat-value">{totalEmployees}</span>
          <span className="stat-label">Employees</span>
        </div>
        <div className="stat-tile">
          <span className="stat-value">
            {assignedKpiIds.size}/{totalKpis}
          </span>
          <span className="stat-label">KPIs assigned</span>
        </div>
        <div className="stat-tile stat-tile-radial">
          <RadialProgress value={overallAvgProgress} size={56} strokeWidth={5} />
          <span className="stat-label">Overall progress</span>
        </div>
      </div>

      <div className="table-toolbar assignments-toolbar">
        <input
          type="search"
          placeholder="Search by leader, employee, or KPI name"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <span className="kpi-meta">
          {filtered.length} assignment{filtered.length === 1 ? '' : 's'}
        </span>
      </div>

      {groups.map((group) => {
        const assignmentCount = group.employees.reduce((sum, e) => sum + e.rows.length, 0)
        const avgProgress = assignmentCount
          ? Math.round(
              group.employees.reduce((sum, e) => sum + e.rows.reduce((s, r) => s + r.progress_percent, 0), 0) /
                assignmentCount,
            )
          : 0

        return (
          <details className="card leader-card collapsible" key={group.key} open={hasSearch}>
            <summary>
              <div className="leader-card-header">
                <div>
                  <span className="name-tag name-tag-leader">{group.name}</span>
                  {group.isManagerGroup && <span className="kpi-meta"> (Manager)</span>}
                  <ActivityButton userId={group.personId} name={group.name} onOpen={setActivityTarget} />
                  <p className="kpi-meta">
                    {group.employees.length} employee{group.employees.length === 1 ? '' : 's'} &middot;{' '}
                    {assignmentCount} assignment{assignmentCount === 1 ? '' : 's'}
                  </p>
                </div>
                <RadialProgress value={avgProgress} size={56} strokeWidth={5} />
              </div>
            </summary>
            {group.employees.map((employee) => (
              <details className="kpi-row collapsible" key={employee.id} open={hasSearch}>
                <summary>
                  <span className="name-tag name-tag-employee">{employee.name}</span>
                  <ActivityButton userId={employee.id} name={employee.name} onOpen={setActivityTarget} />
                </summary>
                {TYPE_GROUPS.map((typeGroup) => (
                  <EmployeeTypeTable
                    key={typeGroup.key}
                    typeGroup={typeGroup}
                    employeeId={employee.id}
                    rows={employee.rows.filter((row) => typeGroup.match(row.kpi_type))}
                  />
                ))}
              </details>
            ))}
          </details>
        )
      })}
      {groups.length === 0 && <p>No assignments found.</p>}

      {activityTarget && (
        <ActivityModal
          userId={activityTarget.id}
          name={activityTarget.name}
          onClose={() => setActivityTarget(null)}
        />
      )}
    </div>
  )
}
