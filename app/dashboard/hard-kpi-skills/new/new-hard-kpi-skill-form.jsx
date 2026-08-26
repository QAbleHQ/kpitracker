'use client'

import { useState } from 'react'
import { useRouter } from '../../../route-progress.jsx'
import Link from 'next/link'
import MilestonesManager from '../../kpis/milestones-manager.jsx'
import SkillNameField from '../../skill-name-field.jsx'
import { HARD_SKILL_OPTIONS } from '../../skill-options.js'

export default function NewHardKpiSkillForm() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [createdItem, setCreatedItem] = useState(null)

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const res = await fetch('/api/hard-kpi-skills', {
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
      if (!res.ok) throw new Error(data.error || 'Failed to create')
      setCreatedItem(data.hardKpiSkill)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  function handleFinish() {
    router.push(`/dashboard/hard-kpi-skills?toast=${encodeURIComponent('Created successfully')}`)
    router.refresh()
  }

  if (createdItem) {
    return (
      <div>
        <div className="content-header">
          <h1>{createdItem.name}</h1>
        </div>
        <p className="kpi-meta">Created. Add milestones below, or finish now.</p>
        <MilestonesManager kpiId={createdItem.id} milestones={[]} refreshOnChange={false} />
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
        <h1>Create Hard KPI Skill</h1>
      </div>
      <div className="card">
        <form className="assign-form" onSubmit={handleSubmit}>
          <SkillNameField options={HARD_SKILL_OPTIONS} value={name} onChange={setName} disabled={saving} />
          <input
            type="text"
            placeholder="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} required />
          <div className="kpi-controls" style={{ gridColumn: 'span 2' }}>
            <button type="submit" disabled={saving}>
              {saving ? 'Creating...' : 'Create'}
            </button>
            <Link href="/dashboard/hard-kpi-skills">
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
