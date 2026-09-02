'use client'

import { useState } from 'react'
import { useRouter } from '../../../route-progress.jsx'
import Link from 'next/link'
import MilestonesManager from '../milestones-manager.jsx'
import SkillNameField from '../../skill-name-field.jsx'
import { KPI_NAME_OPTIONS } from '../../kpi-options.js'
import { KPI_MEASURE_OPTIONS } from '../../kpi-measure-options.js'

export default function NewKpiForm() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [createdKpi, setCreatedKpi] = useState(null)

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const res = await fetch('/api/kpis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          description: description || null,
          startDate: startDate || null,
          endDate: endDate || null,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to create KPI')
      setCreatedKpi(data.kpi)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  function handleFinish() {
    router.push(`/dashboard/kpis?toast=${encodeURIComponent('KPI created successfully')}`)
    router.refresh()
  }

  if (createdKpi) {
    return (
      <div>
        <div className="content-header">
          <h1>{createdKpi.name}</h1>
        </div>
        <p className="kpi-meta">KPI created. Add milestones below, or finish now.</p>
        <MilestonesManager kpiId={createdKpi.id} milestones={[]} refreshOnChange={false} />
        <div className="kpi-controls" style={{ marginTop: 16 }}>
          <button type="button" onClick={handleFinish}>
            Finish
          </button>
        </div>
      </div>
    )
  }

  return (
    <div>
      <div className="content-header">
        <h1>Create KPI</h1>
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
              {saving ? 'Creating...' : 'Create KPI'}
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
    </div>
  )
}
