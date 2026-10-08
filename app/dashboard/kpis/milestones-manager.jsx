'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import MilestoneAssign from './milestone-assign.jsx'
import KpiAssignSection from './kpi-assign-section.jsx'

function MilestoneItem({ milestone, onSaved, onDeleted, readOnly, children }) {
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
        {!readOnly && (
          <div className="milestone-actions">
            <button className="secondary" onClick={() => setEditing(true)}>
              Edit
            </button>
            <button className="secondary" onClick={handleDelete} disabled={deleting}>
              {deleting ? 'Deleting...' : 'Delete'}
            </button>
          </div>
        )}
      </div>
      {children}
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

// `assignment` ({ employees, byMilestone, kpiAssignees }) turns on milestone-wise assigning for a
// KPI: every milestone gets its own "who works on this" control, and nothing is handed to people
// who weren't picked. A KPI with no milestones yet is assigned as a whole instead (one overall
// progress). `readOnly` shows the milestones without edit/add/delete, for someone who may assign a
// KPI but doesn't own it.
export default function MilestonesManager({ kpiId, milestones, refreshOnChange = true, readOnly = false, assignment }) {
  const router = useRouter()
  const [localMilestones, setLocalMilestones] = useState(milestones)
  const [byMilestone, setByMilestone] = useState(assignment?.byMilestone ?? {})
  const [kpiAssignees, setKpiAssignees] = useState(assignment?.kpiAssignees ?? [])
  const [justAddedId, setJustAddedId] = useState(null)
  const [orphanError, setOrphanError] = useState('')

  function handleAdded(milestone) {
    setLocalMilestones((prev) => [...prev, milestone])
    // Straight to "who works on this?" -- a new milestone is assigned to nobody until picked.
    if (assignment) setJustAddedId(milestone.id)
    if (refreshOnChange) router.refresh()
  }

  function handleSaved(updatedMilestone) {
    setLocalMilestones((prev) => prev.map((m) => (m.id === updatedMilestone.id ? updatedMilestone : m)))
    if (refreshOnChange) router.refresh()
  }

  function handleDeleted(milestoneId) {
    setLocalMilestones((prev) => prev.filter((m) => m.id !== milestoneId))
    setByMilestone((prev) => {
      const next = { ...prev }
      delete next[milestoneId]
      return next
    })
    if (refreshOnChange) router.refresh()
  }

  function handleAssigned(milestoneId, data) {
    setByMilestone((prev) => ({ ...prev, [milestoneId]: data.milestoneAssignees }))
    setKpiAssignees(data.kpiAssignees)
  }

  const employeeIdSet = new Set((assignment?.employees ?? []).map((e) => e.id))
  const heldIds = new Set(Object.values(byMilestone).flat().map((u) => u.id))
  // On the KPI but holding no milestone (assigned as a whole before it had milestones, or after
  // the milestones they held were deleted) -- they track one manual progress.
  const orphans = kpiAssignees.filter((a) => !heldIds.has(a.id) && employeeIdSet.has(a.id))

  async function removeOrphan(userId) {
    setOrphanError('')
    try {
      const res = await fetch(`/api/kpis/${kpiId}/assign`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employeeIds: kpiAssignees.filter((a) => employeeIdSet.has(a.id) && a.id !== userId).map((a) => a.id),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to remove')
      setKpiAssignees(data.assignees)
    } catch (err) {
      setOrphanError(err.message)
    }
  }

  return (
    <div className="card">
      <h3>Milestones</h3>
      {assignment && localMilestones.length > 0 && (
        <p className="kpi-meta">Assign each milestone to the people who should work on it.</p>
      )}
      {localMilestones.length === 0 ? (
        <p className="milestones-empty">
          {readOnly ? 'No milestones on this KPI.' : 'No milestones yet. Break this KPI down into smaller, trackable steps.'}
        </p>
      ) : (
        <div className="milestone-list">
          {localMilestones.map((m) => (
            <MilestoneItem
              key={m.id}
              milestone={m}
              onSaved={handleSaved}
              onDeleted={handleDeleted}
              readOnly={readOnly}
            >
              {assignment && (
                <MilestoneAssign
                  milestone={m}
                  employees={assignment.employees}
                  assigned={byMilestone[m.id] ?? []}
                  kpiAssignees={kpiAssignees}
                  onSaved={(data) => handleAssigned(m.id, data)}
                  defaultOpen={m.id === justAddedId}
                />
              )}
            </MilestoneItem>
          ))}
        </div>
      )}
      {!readOnly && <AddMilestoneForm kpiId={kpiId} onAdded={handleAdded} />}
      {assignment && localMilestones.length === 0 && (
        <KpiAssignSection
          kpiId={kpiId}
          assignees={kpiAssignees}
          employees={assignment.employees}
          onAssigneesChange={setKpiAssignees}
        />
      )}
      {assignment && localMilestones.length > 0 && orphans.length > 0 && (
        <div className="milestone-assign-section">
          <h4 className="kpi-comments-heading">On this KPI without a milestone</h4>
          <p className="kpi-meta">
            These people were assigned the whole KPI, not a milestone, so they track one overall progress. Assign them a
            milestone above, or remove them.
          </p>
          <div className="milestone-assignees">
            {orphans.map((u) => (
              <span className="milestone-assignee-chip" key={u.id}>
                {u.name || u.email}
                <button type="button" className="chip-remove" onClick={() => removeOrphan(u.id)} aria-label="Remove">
                  ×
                </button>
              </span>
            ))}
          </div>
          {orphanError && <p className="error">{orphanError}</p>}
        </div>
      )}
    </div>
  )
}
