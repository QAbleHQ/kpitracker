import Link from 'next/link'

const STATUS_LABEL = {
  not_started: 'Not started',
  in_progress: 'In progress',
  done: 'Done',
}

export default function KpiAssigneesView({ kpi, assignees, backHref }) {
  return (
    <div>
      <div className="content-header">
        <div>
          <Link href={backHref} className="kpi-meta">
            ← Back
          </Link>
          <h1>{kpi.name}</h1>
        </div>
      </div>

      <div className="card">
        {kpi.description && <p className="kpi-meta">{kpi.description}</p>}
        {(kpi.start_date || kpi.end_date) && (
          <p className="kpi-meta">
            {kpi.start_date ? kpi.start_date.slice(0, 10) : '–'} → {kpi.end_date ? kpi.end_date.slice(0, 10) : '–'}
          </p>
        )}
      </div>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Employee</th>
              <th>Status</th>
              <th>Progress</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {assignees.map((a) => (
              <tr key={a.id}>
                <td>{a.name || a.email}</td>
                <td>
                  <span className={`badge ${a.status}`}>{STATUS_LABEL[a.status]}</span>
                </td>
                <td>{a.progress_percent}%</td>
                <td>
                  <Link href={`/dashboard/kpis/${kpi.id}/employees/${a.id}`}>
                    <button type="button" className="secondary">
                      View
                    </button>
                  </Link>
                </td>
              </tr>
            ))}
            {assignees.length === 0 && (
              <tr>
                <td colSpan={4}>Unassigned.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
