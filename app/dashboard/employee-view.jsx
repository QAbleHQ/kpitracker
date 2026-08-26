'use client'

import Link from 'next/link'
import { formatDate } from '../../lib/date.js'

const STATUS_LABEL = {
  not_started: 'Not started',
  in_progress: 'In progress',
  done: 'Done',
}

export default function EmployeeView({ user, kpis }) {
  return (
    <div>
      <div className="content-header">
        <h1>My KPIs</h1>
        <p className="kpi-meta">{user.email}</p>
      </div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Description</th>
              <th>Start Date</th>
              <th>End Date</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {kpis.map((kpi) => (
              <tr key={kpi.id}>
                <td>{kpi.name}</td>
                <td>{kpi.description || '—'}</td>
                <td>{formatDate(kpi.start_date) || '—'}</td>
                <td>{formatDate(kpi.end_date) || '—'}</td>
                <td>
                  <span className={`badge ${kpi.status}`}>
                    {STATUS_LABEL[kpi.status]} · {kpi.progress_percent}%
                  </span>
                </td>
                <td>
                  <Link href={`/dashboard/kpis/${kpi.id}`}>
                    <button type="button" className="secondary">
                      View
                    </button>
                  </Link>
                </td>
              </tr>
            ))}
            {kpis.length === 0 && (
              <tr>
                <td colSpan={6}>No KPIs assigned yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
