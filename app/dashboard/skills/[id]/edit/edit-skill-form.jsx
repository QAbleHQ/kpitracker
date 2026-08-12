'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

export default function EditSkillForm({ skill }) {
  const router = useRouter()
  const [name, setName] = useState(skill.name)
  const [type, setType] = useState(skill.type)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const res = await fetch(`/api/skills/${skill.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, type }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to save')
      router.push(`/dashboard/skills?toast=${encodeURIComponent('Skill updated successfully')}`)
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
        <h1>Edit skill</h1>
      </div>
      <div className="card">
        <form className="assign-form" onSubmit={handleSubmit}>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} required />
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="soft">Soft skill</option>
            <option value="hard">Hard skill</option>
          </select>
          <div className="kpi-controls" style={{ gridColumn: 'span 2' }}>
            <button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save'}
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
