'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import CommentsThread from '../../comments-thread.jsx'
import BackButton from '../../back-button.jsx'
import { AnimatedBar, RadialProgress } from '../../animated-progress.jsx'
import { formatDate } from '../../../../lib/date.js'
import AssignmentStatusBadge from '../../assignment-status-badge.jsx'

const STATUS_LABEL = {
  not_started: 'Not started',
  in_progress: 'In progress',
  done: 'Done',
}

const MODULE_LABEL = { soft: 'Soft KPI Skill', hard: 'Hard KPI Skill' }

function reviewerLabel(role) {
  if (role === 'employee') return "Leader's Assessment"
  if (role === 'leader') return "Manager's Assessment"
  return 'Reviewer Assessment'
}

// Status always follows progress -- the same rule the server enforces and milestones already
// use -- so it's never possible to mark something "done" without actually reaching 100%.
function deriveStatus(percent) {
  return percent >= 100 ? 'done' : percent > 0 ? 'in_progress' : 'not_started'
}

function MilestoneItem({ milestone, locked }) {
  const router = useRouter()
  const [progressPercent, setProgressPercent] = useState(milestone.progress_percent)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const dirty = Number(progressPercent) !== milestone.progress_percent

  async function handleSave() {
    setSaving(true)
    setError('')
    try {
      const res = await fetch(`/api/milestones/${milestone.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ progressPercent: Number(progressPercent) }),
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

  const trackFill = progressPercent >= 100 ? 'var(--success), #22c55e' : 'var(--accent), var(--accent-2)'
  const sliderStyle = {
    background: `linear-gradient(to right, ${trackFill} ${progressPercent}%, var(--line-soft) ${progressPercent}%)`,
  }

  return (
    <div className="milestone-item">
      <div className="milestone-title-row">
        <span className="milestone-title">{milestone.title}</span>
        {progressPercent >= 100 ? (
          <span className="milestone-done">✓ Done</span>
        ) : (
          <span className="kpi-meta">{progressPercent}%</span>
        )}
      </div>
      {locked ? (
        <>
          <AnimatedBar value={progressPercent} />
          <p className="kpi-meta">This KPI&rsquo;s timeline has ended — no further updates.</p>
        </>
      ) : (
        <div className="milestone-controls-row">
          <input
            type="range"
            min="0"
            max="100"
            value={progressPercent}
            style={sliderStyle}
            onChange={(e) => setProgressPercent(Number(e.target.value))}
          />
          <div className="milestone-controls-group">
            <input
              type="number"
              min="0"
              max="100"
              value={progressPercent}
              onChange={(e) => setProgressPercent(Number(e.target.value))}
            />
            <button onClick={handleSave} disabled={saving || !dirty}>
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  )
}

function ManualProgressControls({ kpi, progressPercent, setProgressPercent, locked }) {
  const router = useRouter()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const percent = Number(progressPercent) || 0
  const liveStatus = deriveStatus(percent)
  const dirty = percent !== kpi.progress_percent

  async function handleSave() {
    setSaving(true)
    setError('')
    try {
      const res = await fetch(`/api/kpis/${kpi.id}/progress`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ progressPercent: percent, notes: kpi.notes ?? null }),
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

  if (locked) {
    return (
      <div>
        <AnimatedBar value={percent} />
        <div className="kpi-progress-form">
          <label className="kpi-control-field">
            <span className="kpi-control-label">Progress</span>
            <span className="stat-value">{percent}%</span>
          </label>
          <label className="kpi-control-field">
            <span className="kpi-control-label">Status</span>
            <span className={`badge ${liveStatus}`}>{STATUS_LABEL[liveStatus]}</span>
          </label>
        </div>
        <p className="kpi-meta kpi-status-hint">
          This KPI&rsquo;s timeline ended on {formatDate(kpi.end_date)} — you can no longer update your progress.
        </p>
      </div>
    )
  }

  return (
    <div>
      <AnimatedBar value={percent} />
      <div className="kpi-progress-form">
        <label className="kpi-control-field">
          <span className="kpi-control-label">Progress</span>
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
        <label className="kpi-control-field">
          <span className="kpi-control-label">Status</span>
          <span className={`badge ${liveStatus}`}>{STATUS_LABEL[liveStatus]}</span>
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

export default function KpiDetailView({ kpi, milestones, currentUser, backHref }) {
  const hasMilestones = milestones.length > 0
  const doneMilestones = milestones.filter((m) => m.progress_percent >= 100).length
  const hasReviewer = currentUser.role === 'employee' || currentUser.role === 'leader'

  // Admins bypass the lock everywhere else in the app, so they do here too. Comparing date
  // strings directly (both 'YYYY-MM-DD') avoids timezone edge cases from constructing Dates.
  const todayStr = new Date().toISOString().slice(0, 10)
  const locked = currentUser.role !== 'admin' && Boolean(kpi.end_date) && kpi.end_date < todayStr

  // Owned here (not inside ManualProgressControls) so the title badge and the summary card
  // above the form reflect the same live, not-yet-saved value as you edit -- not the stale
  // last-saved one, which used to show a different status than the form right below it.
  const [progressPercent, setProgressPercent] = useState(kpi.progress_percent)
  const livePercent = Number(progressPercent) || 0
  const liveStatus = deriveStatus(livePercent)
  const displayPercent = hasMilestones ? kpi.progress_percent : livePercent
  const displayStatus = hasMilestones ? kpi.status : liveStatus

  return (
    <div>
      <div className="content-header">
        <div>
          <BackButton href={backHref} />
          <div className="detail-title-row">
            <h1>{kpi.name}</h1>
            <AssignmentStatusBadge status={displayStatus} endDate={kpi.end_date} />
            {MODULE_LABEL[kpi.kpi_type] && (
              <span className={`module-badge module-badge-${kpi.kpi_type}`}>{MODULE_LABEL[kpi.kpi_type]}</span>
            )}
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
        {kpi.skill_name && (
          <p className="kpi-meta">
            {kpi.skill_type === 'soft' ? 'Soft skill' : 'Hard skill'}: {kpi.skill_name}
          </p>
        )}
      </div>

      <div className="card detail-stat-row">
        <RadialProgress value={displayPercent} size={56} strokeWidth={5} />
        <div>
          <div className="stat-value">{displayPercent}%</div>
          <span className="stat-label">
            {hasMilestones ? `${doneMilestones}/${milestones.length} milestones done` : STATUS_LABEL[displayStatus]}
          </span>
        </div>
      </div>

      <div className="card">
        <h4 className="kpi-comments-heading">Your Progress</h4>
        {hasMilestones ? (
          <div className="milestone-list">
            {milestones.map((m) => (
              <MilestoneItem key={m.id} milestone={m} locked={locked} />
            ))}
          </div>
        ) : (
          <ManualProgressControls
            kpi={kpi}
            progressPercent={progressPercent}
            setProgressPercent={setProgressPercent}
            locked={locked}
          />
        )}
      </div>

      <div className="card">
        <h4 className="kpi-comments-heading">Self-progress Comments</h4>
        {locked && (
          <p className="kpi-meta">This KPI&rsquo;s timeline has ended — you can no longer post here.</p>
        )}
        <CommentsThread
          kpiId={kpi.id}
          subjectUserId={currentUser.id}
          currentUserId={currentUser.id}
          track="self"
          readOnly={locked}
        />
      </div>

      {hasReviewer && (
        <>
          <div className="card assessment-card">
            <div className="assessment-heading">
              <span className="assessment-icon" aria-hidden="true">
                ★
              </span>
              <h4 className="kpi-comments-heading">{reviewerLabel(currentUser.role)}</h4>
            </div>
            <div className="detail-stat-row">
              <RadialProgress value={kpi.reviewer_progress_percent ?? 0} size={56} strokeWidth={5} />
              <div>
                <div className="stat-value">{kpi.reviewer_progress_percent ?? 0}%</div>
                <span className={`badge ${kpi.reviewer_status || 'not_started'}`}>
                  {STATUS_LABEL[kpi.reviewer_status || 'not_started']}
                </span>
              </div>
            </div>
            {kpi.reviewer_notes && <p className="kpi-meta">Notes: {kpi.reviewer_notes}</p>}
          </div>

          <div className="card assessment-card">
            <div className="assessment-heading">
              <span className="assessment-icon" aria-hidden="true">
                ★
              </span>
              <h4 className="kpi-comments-heading">Assessment Comments</h4>
            </div>
            <CommentsThread
              kpiId={kpi.id}
              subjectUserId={currentUser.id}
              currentUserId={currentUser.id}
              track="review"
              readOnly
            />
          </div>
        </>
      )}
    </div>
  )
}
