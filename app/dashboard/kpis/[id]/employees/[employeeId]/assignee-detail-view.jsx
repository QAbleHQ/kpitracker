'use client'

import Link from 'next/link'
import CommentsThread from '../../../../comments-thread.jsx'

const STATUS_LABEL = {
  not_started: 'Not started',
  in_progress: 'In progress',
  done: 'Done',
}

export default function AssigneeDetailView({ kpi, assignment, milestones, currentUserId }) {
  const hasMilestones = milestones.length > 0

  return (
    <div>
      <div className="content-header">
        <div>
          <Link href={`/dashboard/kpis/${kpi.id}`} className="kpi-meta">
            ← Back
          </Link>
          <h1>{kpi.name}</h1>
          <p className="kpi-meta">{assignment.name || assignment.email}</p>
        </div>
      </div>

      <div className="card">
        {kpi.description && <p className="kpi-meta">{kpi.description}</p>}
        {(kpi.start_date || kpi.end_date) && (
          <p className="kpi-meta">
            {kpi.start_date ? kpi.start_date.slice(0, 10) : '–'} → {kpi.end_date ? kpi.end_date.slice(0, 10) : '–'}
          </p>
        )}

        <h4 className="kpi-comments-heading">Progress</h4>
        {hasMilestones ? (
          <div className="milestone-list">
            {milestones.map((m) => (
              <div key={m.id} className="milestone-item">
                <div className="milestone-title-row">
                  <span className="milestone-title">{m.title}</span>
                  <span className="kpi-meta">{m.progress_percent}%</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <>
            <div className="progress-bar">
              <div className="progress-bar-fill" style={{ width: `${assignment.progress_percent}%` }} />
            </div>
            <span className={`badge ${assignment.status}`}>
              {STATUS_LABEL[assignment.status]} · {assignment.progress_percent}%
            </span>
          </>
        )}
        {assignment.notes && <p className="kpi-meta">Notes: {assignment.notes}</p>}
      </div>

      <div className="card">
        <h4 className="kpi-comments-heading">Comments</h4>
        <CommentsThread kpiId={kpi.id} subjectUserId={assignment.id} currentUserId={currentUserId} />
      </div>
    </div>
  )
}
