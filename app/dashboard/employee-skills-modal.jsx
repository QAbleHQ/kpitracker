'use client'

import { useState, useEffect, useCallback } from 'react'
import EmployeeSkillPicker from './employee-skill-picker.jsx'
import StarRating from './star-rating.jsx'

function AddSkillForm({ employeeId, existingNames, onAdded }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleAdd(name, rating) {
    setSaving(true)
    setError('')
    try {
      const res = await fetch(`/api/employees/${employeeId}/skills`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, rating }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to add skill')
      onAdded(data.skill)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <EmployeeSkillPicker existingNames={existingNames} onAdd={handleAdd} disabled={saving} />
      {error && <p className="error">{error}</p>}
    </div>
  )
}

function EmployeeSkillsModal({ employeeId, employeeName, canManage, onClose }) {
  const [skills, setSkills] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [removingId, setRemovingId] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`/api/employees/${employeeId}/skills`)
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to load skills')
      setSkills(data.skills)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [employeeId])

  useEffect(() => {
    load()
  }, [load])

  async function handleRemove(skillId) {
    setRemovingId(skillId)
    try {
      const res = await fetch(`/api/employees/${employeeId}/skills/${skillId}`, { method: 'DELETE' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to remove skill')
      setSkills((prev) => prev.filter((s) => s.id !== skillId))
    } catch (err) {
      setError(err.message)
    } finally {
      setRemovingId(null)
    }
  }

  async function handleRate(skillId, rating) {
    // Optimistic -- feels instant when clicking a star, and we roll back on failure.
    const previous = skills
    setSkills((prev) => prev.map((s) => (s.id === skillId ? { ...s, rating } : s)))
    try {
      const res = await fetch(`/api/employees/${employeeId}/skills/${skillId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating }),
      })
      if (!res.ok) throw new Error('Failed to update rating')
    } catch (err) {
      setSkills(previous)
      setError(err.message)
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{employeeName}&rsquo;s Skills</h3>
          <button type="button" className="modal-close-icon" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        {loading ? (
          <p className="kpi-meta">Loading...</p>
        ) : skills.length === 0 ? (
          <p className="kpi-meta">No skills added yet.</p>
        ) : (
          <div className="skill-chip-list">
            {skills.map((s) => (
              <span className="skill-chip" key={s.id}>
                {s.name}
                <StarRating
                  value={s.rating}
                  onChange={canManage ? (rating) => handleRate(s.id, rating) : undefined}
                  size="sm"
                />
                {canManage && (
                  <button
                    type="button"
                    className="skill-chip-remove"
                    onClick={() => handleRemove(s.id)}
                    disabled={removingId === s.id}
                    aria-label={`Remove ${s.name}`}
                  >
                    ×
                  </button>
                )}
              </span>
            ))}
          </div>
        )}
        {error && <p className="error">{error}</p>}
        {canManage && (
          <AddSkillForm
            employeeId={employeeId}
            existingNames={skills.map((s) => s.name)}
            onAdded={(skill) => setSkills((prev) => [...prev, skill].sort((a, b) => a.name.localeCompare(b.name)))}
          />
        )}
        <div className="modal-footer">
          <button type="button" className="secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

// Self-contained trigger + modal, dropped into an employee row.
export default function EmployeeSkillsButton({ employeeId, employeeName, canManage = true }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="secondary" onClick={() => setOpen(true)}>
        Skills
      </button>
      {open && (
        <EmployeeSkillsModal
          employeeId={employeeId}
          employeeName={employeeName}
          canManage={canManage}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  )
}
