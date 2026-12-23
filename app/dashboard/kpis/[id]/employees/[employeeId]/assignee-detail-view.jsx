'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import CommentsThread from '../../../../comments-thread.jsx'
import BackButton from '../../../../back-button.jsx'
import { AnimatedBar, RadialProgress } from '../../../../animated-progress.jsx'
import { formatDate } from '../../../../../../lib/date.js'
import AssignmentStatusBadge from '../../../../assignment-status-badge.jsx'

const STATUS_LABEL = {
  not_started: 'Not started',
  in_progress: 'In progress',
  done: 'Done',
}

// Status always follows progress -- same rule the server enforces everywhere else -- so the
// reviewer can't mark something "done" without actually setting it to 100%.
function deriveStatus(percent) {
  return percent >= 100 ? 'done' : percent > 0 ? 'in_progress' : 'not_started'
}

function reviewerLabel(role) {
  if (role === 'employee') return "Leader's Assessment"
  if (role === 'leader') return "Manager's Assessment"
  return 'Reviewer Assessment'
}

function ReviewProgressForm({ kpiId, employeeId, assignment }) {
  const router = useRouter()
  const [progressPercent, setProgressPercent] = useState(assignment.reviewer_progress_percent)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const percent = Number(progressPercent) || 0
  const liveStatus = deriveStatus(percent)
  const dirty = percent !== assignment.reviewer_progress_percent

  async function handleSave() {
    setSaving(true)
    setError('')
    try {
      const res = await fetch(`/api/kpis/${kpiId}/review-progress`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employeeId, progressPercent: percent, notes: assignment.reviewer_notes ?? null }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to save')
      router.refresh()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <div className="detail-stat-row">
        <RadialProgress value={percent} size={56} strokeWidth={5} />
        <div>
          <div className="stat-value">{percent}%</div>
          <span className={`badge ${liveStatus}`}>{STATUS_LABEL[liveStatus]}</span>
        </div>
      </div>
      <div className="kpi-progress-form">
        <label className="kpi-control-field">
          <span className="kpi-control-label">Your assessment</span>
          <div className="kpi-progress-input">
            <input
              type="number"
              min="0"
              max="100"
              value={progressPercent}
              onChange={(e) => setProgressPercent(e.target.value)}
            />
            <span>%</span>
          </div>
        </label>
        <button onClick={handleSave} disabled={saving || !dirty}>
          {saving ? 'Saving...' : 'Save'}
        </button>
      </div>
      {error && <p className="error">{error}</p>}
      <p className="kpi-meta kpi-status-hint">Status updates automatically once progress reaches 100%.</p>
    </div>
  )
}

export default function AssigneeDetailView({ kpi, assignment, milestones, currentUserId, canEditReview }) {
  const hasMilestones = milestones.length > 0
  const todayStr = new Date().toISOString().slice(0, 10)
  const locked = Boolean(kpi.end_date) && kpi.end_date < todayStr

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

        <h4 className="kpi-comments-heading">{assignment.name || assignment.email}&rsquo;s Progress</h4>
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
              <AssignmentStatusBadge status={assignment.status} endDate={kpi.end_date} />
              <span className="table-progress-value">{assignment.progress_percent}%</span>
            </div>
          </>
        )}
        {assignment.notes && <p className="kpi-meta">Notes: {assignment.notes}</p>}
        {locked && (
          <p className="kpi-meta">
            This KPI&rsquo;s timeline ended on {formatDate(kpi.end_date)} — {assignment.name || assignment.email} can
            no longer update their progress or comment here.
          </p>
        )}
      </div>

      <div className="card">
        <h4 className="kpi-comments-heading">Self-progress Comments</h4>
        <CommentsThread kpiId={kpi.id} subjectUserId={assignment.id} currentUserId={currentUserId} track="self" />
      </div>

      <div className="card assessment-card">
        <div className="assessment-heading">
          <span className="assessment-icon" aria-hidden="true">
            ★
          </span>
          <h4 className="kpi-comments-heading">{reviewerLabel(assignment.role)}</h4>
        </div>
        {canEditReview ? (
          <ReviewProgressForm kpiId={kpi.id} employeeId={assignment.id} assignment={assignment} />
        ) : (
          <div className="detail-stat-row">
            <RadialProgress value={assignment.reviewer_progress_percent} size={56} strokeWidth={5} />
            <div>
              <div className="stat-value">{assignment.reviewer_progress_percent}%</div>
              <span className={`badge ${assignment.reviewer_status}`}>{STATUS_LABEL[assignment.reviewer_status]}</span>
            </div>
          </div>
        )}
        {assignment.reviewer_notes && <p className="kpi-meta">Notes: {assignment.reviewer_notes}</p>}
      </div>

      <div className="card assessment-card">
        <div className="assessment-heading">
          <span className="assessment-icon" aria-hidden="true">
            ★
          </span>
          <h4 className="kpi-comments-heading">Assessment Comments</h4>
        </div>
        <CommentsThread kpiId={kpi.id} subjectUserId={assignment.id} currentUserId={currentUserId} track="review" />
      </div>
    </div>
  )
}
