'use client'

import { useState, useMemo } from 'react'
import Link from 'next/link'
import { RadialProgress } from '../animated-progress.jsx'
import { ActivityButton, ActivityModal } from '../activity-modal.jsx'
import { formatDate } from '../../../lib/date.js'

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

function EmployeeTypeTable({ typeGroup, rows, employeeId }) {
  if (rows.length === 0) return null
  const todayStr = new Date().toISOString().slice(0, 10)
  return (
    <div className="assignment-type-block">
      <span className={`module-badge module-badge-${typeGroup.key}`}>{typeGroup.label}</span>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>End Date</th>
              <th>Status</th>
              <th>Progress</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const ended = Boolean(row.end_date) && row.end_date < todayStr
              return (
                <tr key={row.kpi_id}>
                  <td>{row.kpi_name}</td>
                  <td>
                    <span className="kpi-meta">{formatDate(row.end_date) || '—'}</span>
                  </td>
                  <td>
                    {ended && row.status !== 'done' ? (
                      <span className="badge ended">Ended</span>
                    ) : (
                      <span className={`badge ${row.status}`}>{STATUS_LABEL[row.status]}</span>
                    )}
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
              )
            })}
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
