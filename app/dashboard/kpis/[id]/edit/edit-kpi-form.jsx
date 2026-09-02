'use client'

import { useState } from 'react'
import { useRouter } from '../../../../route-progress.jsx'
import Link from 'next/link'
import MilestonesManager from '../../milestones-manager.jsx'
import SkillNameField from '../../../skill-name-field.jsx'
import { KPI_NAME_OPTIONS } from '../../../kpi-options.js'
import { KPI_MEASURE_OPTIONS } from '../../../kpi-measure-options.js'

export default function EditKpiForm({ kpi, milestones }) {
  const router = useRouter()
  const [name, setName] = useState(kpi.name)
  const [description, setDescription] = useState(kpi.description ?? '')
  const [startDate, setStartDate] = useState(kpi.start_date ?? '')
  const [endDate, setEndDate] = useState(kpi.end_date ?? '')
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
          startDate: startDate || null,
          endDate: endDate || null,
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
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} required />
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
      <MilestonesManager kpiId={kpi.id} milestones={milestones} />
    </div>
  )
}
