'use client'

import { useState } from 'react'
import { useRouter } from '../../../../route-progress.jsx'
import Link from 'next/link'
import MilestonesManager from '../../milestones-manager.jsx'
import SkillNameField from '../../../skill-name-field.jsx'
import { KPI_NAME_OPTIONS } from '../../../kpi-options.js'
import { KPI_MEASURE_OPTIONS } from '../../../kpi-measure-options.js'

export default function EditKpiForm({ kpi, milestones, assignees, milestoneAssignees, employees, canEdit }) {
  const assignment = { employees, byMilestone: milestoneAssignees, kpiAssignees: assignees }
  const router = useRouter()
  const [name, setName] = useState(kpi.name)
  const [description, setDescription] = useState(kpi.description ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const res = await fetch(`/api/kpis/${kpi.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          description: description || null,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to save')
      router.push(`/dashboard/kpis?toast=${encodeURIComponent('KPI updated successfully')}`)
      router.refresh()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  // Someone who can assign this KPI but didn't create it (a leader on their manager's KPI) sees
  // it read-only: the milestones, each with its own assign control for their team.
  if (!canEdit) {
    return (
      <div>
        <div className="content-header">
          <h1>{kpi.name}</h1>
          <Link href="/dashboard/kpis">
            <button type="button" className="secondary">
              Back
            </button>
          </Link>
        </div>
        {kpi.description && (
          <div className="card">
            <p className="kpi-meta">{kpi.description}</p>
          </div>
        )}
        <MilestonesManager kpiId={kpi.id} milestones={milestones} readOnly assignment={assignment} />
      </div>
    )
  }

  return (
    <div>
      <div className="content-header">
        <h1>Edit KPI</h1>
      </div>
      <div className="card">
        <form className="assign-form" onSubmit={handleSubmit}>
          <SkillNameField
            options={KPI_NAME_OPTIONS}
            value={name}
            onChange={setName}
            disabled={saving}
            placeholder="KPI name"
            selectPlaceholder="Select a KPI..."
          />
          <SkillNameField
            options={KPI_MEASURE_OPTIONS}
            value={description}
            onChange={setDescription}
            disabled={saving}
            required={false}
            placeholder="KPI - What it measures"
            selectPlaceholder="Select what this KPI measures..."
          />
          <div className="kpi-controls" style={{ gridColumn: 'span 2' }}>
            <button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save'}
            </button>
            <Link href="/dashboard/kpis">
              <button type="button" className="secondary">
                Cancel
              </button>
            </Link>
          </div>
          {error && <p className="error">{error}</p>}
        </form>
      </div>
      <MilestonesManager kpiId={kpi.id} milestones={milestones} assignment={assignment} />
    </div>
  )
}
