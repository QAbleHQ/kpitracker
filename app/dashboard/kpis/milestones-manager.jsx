'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

function MilestoneItem({ milestone, onSaved, onDeleted }) {
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(milestone.title)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  async function handleSave() {
    setSaving(true)
    setError('')
    try {
      const res = await fetch(`/api/milestones/${milestone.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to save')
      setTitle(data.milestone.title)
      setEditing(false)
      onSaved(data.milestone)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  function handleCancel() {
    setTitle(milestone.title)
    setError('')
    setEditing(false)
  }

  async function handleDelete() {
    if (!confirm(`Delete milestone "${title}"?`)) return
    setDeleting(true)
    setError('')
    try {
      const res = await fetch(`/api/milestones/${milestone.id}`, { method: 'DELETE' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to delete')
      onDeleted(milestone.id)
    } catch (err) {
      setError(err.message)
      setDeleting(false)
    }
  }

  if (editing) {
    return (
      <div className="milestone-item">
        <textarea value={title} onChange={(e) => setTitle(e.target.value)} rows={2} autoFocus />
        <div className="milestone-controls-row">
          <button onClick={handleSave} disabled={saving || !title.trim()}>
            {saving ? 'Saving...' : 'Save'}
          </button>
          <button className="secondary" onClick={handleCancel} disabled={saving}>
            Cancel
          </button>
        </div>
        {error && <p className="error">{error}</p>}
      </div>
    )
  }

  return (
    <div className="milestone-item">
      <div className="milestone-title-row">
        <span className="milestone-title">{title}</span>
        <div className="milestone-actions">
          <button className="secondary" onClick={() => setEditing(true)}>
            Edit
          </button>
          <button className="secondary" onClick={handleDelete} disabled={deleting}>
            {deleting ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>
      {error && <p className="error">{error}</p>}
    </div>
  )
}

function AddMilestoneForm({ kpiId, onAdded }) {
  const [title, setTitle] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const res = await fetch(`/api/kpis/${kpiId}/milestones`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to add milestone')
      setTitle('')
      onAdded(data.milestone)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="add-milestone-box">
      <form onSubmit={handleSubmit}>
        <input
          type="text"
          placeholder="e.g. Clean commit history"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
        <button type="submit" disabled={saving}>
          {saving ? 'Adding...' : '+ Add milestone'}
        </button>
      </form>
      {error && <p className="error">{error}</p>}
    </div>
  )
}

export default function MilestonesManager({ kpiId, milestones, refreshOnChange = true }) {
  const router = useRouter()
  const [localMilestones, setLocalMilestones] = useState(milestones)

  function handleAdded(milestone) {
    setLocalMilestones((prev) => [...prev, milestone])
    if (refreshOnChange) router.refresh()
  }

  function handleSaved(updatedMilestone) {
    setLocalMilestones((prev) => prev.map((m) => (m.id === updatedMilestone.id ? updatedMilestone : m)))
    if (refreshOnChange) router.refresh()
  }

  function handleDeleted(milestoneId) {
    setLocalMilestones((prev) => prev.filter((m) => m.id !== milestoneId))
    if (refreshOnChange) router.refresh()
  }

  return (
    <div className="card">
      <h3>Milestones</h3>
      {localMilestones.length === 0 ? (
        <p className="milestones-empty">No milestones yet. Break this KPI down into smaller, trackable steps.</p>
      ) : (
        <div className="milestone-list">
          {localMilestones.map((m) => (
            <MilestoneItem key={m.id} milestone={m} onSaved={handleSaved} onDeleted={handleDeleted} />
          ))}
        </div>
      )}
      <AddMilestoneForm kpiId={kpiId} onAdded={handleAdded} />
    </div>
  )
}
