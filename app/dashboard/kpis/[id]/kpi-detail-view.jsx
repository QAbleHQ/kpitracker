'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import CommentsThread from '../../comments-thread.jsx'
import BackButton from '../../back-button.jsx'
import { AnimatedBar } from '../../animated-progress.jsx'
import { formatDate } from '../../../../lib/date.js'

const STATUS_LABEL = {
  not_started: 'Not started',
  in_progress: 'In progress',
  done: 'Done',
}

function MilestoneItem({ milestone }) {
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

  return (
    <div className="milestone-item">
      <div className="milestone-title-row">
        <span className="milestone-title">{milestone.title}</span>
        {milestone.progress_percent >= 100 && <span className="milestone-done">✓ Done</span>}
      </div>
      <div className="milestone-controls-row">
        <input
          type="range"
          min="0"
          max="100"
          value={progressPercent}
          onChange={(e) => setProgressPercent(Number(e.target.value))}
        />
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
      {error && <p className="error">{error}</p>}
    </div>
  )
}

function ManualProgressControls({ kpi }) {
  const router = useRouter()
  const [status, setStatus] = useState(kpi.status)
  const [progressPercent, setProgressPercent] = useState(kpi.progress_percent)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleSave() {
    setSaving(true)
    setError('')
    try {
      const res = await fetch(`/api/kpis/${kpi.id}/progress`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, progressPercent: Number(progressPercent), notes: kpi.notes ?? null }),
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
    <div className="kpi-controls">
      <select value={status} onChange={(e) => setStatus(e.target.value)}>
        <option value="not_started">Not started</option>
        <option value="in_progress">In progress</option>
        <option value="done">Done</option>
      </select>
      <input
        type="number"
        min="0"
        max="100"
        value={progressPercent}
        onChange={(e) => setProgressPercent(e.target.value)}
        style={{ width: 70 }}
      />
      <span>%</span>
      <button onClick={handleSave} disabled={saving}>
        {saving ? 'Saving...' : 'Save'}
      </button>
      {error && <p className="error">{error}</p>}
    </div>
  )
}

export default function KpiDetailView({ kpi, milestones, currentUser, backHref }) {
  const hasMilestones = milestones.length > 0

  return (
    <div>
      <div className="content-header">
        <div>
          <BackButton href={backHref} />
          <div className="detail-title-row">
            <h1>{kpi.name}</h1>
            <span className={`badge ${kpi.status}`}>{STATUS_LABEL[kpi.status]}</span>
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

        <h4 className="kpi-comments-heading">Progress</h4>
        {!hasMilestones && <AnimatedBar value={kpi.progress_percent} />}
        {hasMilestones ? (
          <div className="milestone-list">
            {milestones.map((m) => (
              <MilestoneItem key={m.id} milestone={m} />
            ))}
          </div>
        ) : (
          <ManualProgressControls kpi={kpi} />
        )}
      </div>

      <div className="card">
        <h4 className="kpi-comments-heading">Comments</h4>
        <CommentsThread kpiId={kpi.id} subjectUserId={currentUser.id} currentUserId={currentUser.id} />
      </div>
    </div>
  )
}
