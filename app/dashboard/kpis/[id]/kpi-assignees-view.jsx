import Link from 'next/link'
import BackButton from '../../back-button.jsx'
import { AnimatedBar, RadialProgress } from '../../animated-progress.jsx'
import { formatDate } from '../../../../lib/date.js'

const STATUS_LABEL = {
  not_started: 'Not started',
  in_progress: 'In progress',
  done: 'Done',
}

export default function KpiAssigneesView({ kpi, assignees, hiddenCount = 0, backHref }) {
  const todayStr = new Date().toISOString().slice(0, 10)
  const avgProgress = assignees.length
    ? Math.round(assignees.reduce((sum, a) => sum + a.progress_percent, 0) / assignees.length)
    : 0

  return (
    <div>
      <div className="content-header">
        <div>
          <BackButton href={backHref} />
          <h1>{kpi.name}</h1>
        </div>
      </div>

      {kpi.description && (
        <div className="card">
          <p className="kpi-meta">{kpi.description}</p>
        </div>
      )}

      {assignees.length > 0 && (
        <div className="card detail-stat-row">
          <RadialProgress value={avgProgress} size={56} strokeWidth={5} />
          <div>
            <div className="stat-value">{assignees.length}</div>
            <span className="stat-label">
              assignee{assignees.length === 1 ? '' : 's'} &middot; {avgProgress}% avg progress
            </span>
          </div>
        </div>
      )}

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Employee</th>
              <th>Timeline</th>
              <th>Status</th>
              <th>Progress</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {assignees.map((a) => {
              const ended = Boolean(a.end_date) && a.end_date < todayStr
              return (
                <tr key={a.id}>
                  <td className="name-cell">{a.name || a.email}</td>
                  <td>
                    {a.start_date || a.end_date ? (
                      <span className="kpi-meta">
                        {formatDate(a.start_date) || '–'} → {formatDate(a.end_date) || '–'}
                      </span>
                    ) : (
                      <span className="kpi-meta">—</span>
                    )}
                  </td>
                  <td>
                    {ended && a.status !== 'done' ? (
                      <span className="badge ended">Ended</span>
                    ) : (
                      <span className={`badge ${a.status}`}>{STATUS_LABEL[a.status]}</span>
                    )}
                  </td>
                  <td>
                    <div className="table-progress-cell">
                      <AnimatedBar value={a.progress_percent} className="table-progress-bar" />
                      <span className="table-progress-value">{a.progress_percent}%</span>
                    </div>
                  </td>
                  <td>
                    <Link href={`/dashboard/kpis/${kpi.id}/employees/${a.id}`}>
                      <button type="button" className="secondary">
                        View
                      </button>
                    </Link>
                  </td>
                </tr>
              )
            })}
            {assignees.length === 0 && (
              <tr>
                <td colSpan={5}>{hiddenCount > 0 ? 'Nobody from your team is assigned.' : 'Unassigned.'}</td>
              </tr>
            )}
            {hiddenCount > 0 && (
              <tr>
                <td colSpan={5}>
                  <span className="kpi-meta">
                    {assignees.length > 0 ? '+ ' : ''}
                    {hiddenCount} assigned outside your team
                  </span>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
