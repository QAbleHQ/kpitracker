'use client'

import CommentsThread from '../../../../comments-thread.jsx'
import BackButton from '../../../../back-button.jsx'
import { AnimatedBar } from '../../../../animated-progress.jsx'
import { formatDate } from '../../../../../../lib/date.js'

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
          <BackButton href={`/dashboard/kpis/${kpi.id}`} />
          <div className="detail-title-row">
            <h1>{kpi.name}</h1>
            <span className="name-tag name-tag-employee">{assignment.name || assignment.email}</span>
          </div>
        </div>
      </div>

      <div className="card">
        {kpi.description && <p className="kpi-meta">{kpi.description}</p>}
        {(kpi.start_date || kpi.end_date) && (
          <p className="kpi-meta">
            {formatDate(kpi.start_date) || '–'} → {formatDate(kpi.end_date) || '–'}
          </p>
        )}

        <h4 className="kpi-comments-heading">Progress</h4>
        {hasMilestones ? (
          <div className="milestone-list">
            {milestones.map((m) => (
              <div key={m.id} className="milestone-item">
                <div className="milestone-title-row">
                  <span className="milestone-title">{m.title}</span>
                  {m.progress_percent >= 100 ? (
                    <span className="milestone-done">✓ Done</span>
                  ) : (
                    <span className="kpi-meta">{m.progress_percent}%</span>
                  )}
                </div>
                <AnimatedBar value={m.progress_percent} />
              </div>
            ))}
          </div>
        ) : (
          <>
            <AnimatedBar value={assignment.progress_percent} />
            <div className="detail-progress-header">
              <span className={`badge ${assignment.status}`}>{STATUS_LABEL[assignment.status]}</span>
              <span className="table-progress-value">{assignment.progress_percent}%</span>
            </div>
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
