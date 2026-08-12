import Link from 'next/link'

const STATUS_LABEL = {
  not_started: 'Not started',
  in_progress: 'In progress',
  done: 'Done',
}

export default function AssignedToMeView({ kpis }) {
  return (
    <div>
      <div className="content-header">
        <h1>Assigned to Me</h1>
        <p className="kpi-meta">KPIs your manager has assigned to you</p>
      </div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>From</th>
              <th>Your progress</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {kpis.map((kpi) => (
              <tr key={kpi.id}>
                <td>{kpi.name}</td>
                <td>{kpi.created_by_name || kpi.created_by_email}</td>
                <td>
                  <span className={`badge ${kpi.status}`}>
                    {STATUS_LABEL[kpi.status]} · {kpi.progress_percent}%
                  </span>
                </td>
                <td className="actions-cell">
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
                <td colSpan={4}>No KPIs have been assigned to you yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
