'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

export default function NewSkillForm() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [type, setType] = useState('soft')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const res = await fetch('/api/skills', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, type }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to add skill')
      router.push(`/dashboard/skills?toast=${encodeURIComponent('Skill added successfully')}`)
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
        <h1>Add skill</h1>
      </div>
      <div className="card">
        <form className="assign-form" onSubmit={handleSubmit}>
          <input
            type="text"
            placeholder="e.g. Client communication"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="soft">Soft skill</option>
            <option value="hard">Hard skill</option>
          </select>
          <div className="kpi-controls" style={{ gridColumn: 'span 2' }}>
            <button type="submit" disabled={saving}>
              {saving ? 'Adding...' : 'Add skill'}
            </button>
            <Link href="/dashboard/skills">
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
