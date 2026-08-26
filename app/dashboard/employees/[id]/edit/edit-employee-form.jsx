'use client'

import { useState } from 'react'
import { useRouter } from '../../../../route-progress.jsx'
import Link from 'next/link'

export default function EditEmployeeForm({ employee, leaders, managers }) {
  const router = useRouter()
  const [name, setName] = useState(employee.name || '')
  const [email, setEmail] = useState(employee.email)
  const [role, setRole] = useState(employee.role)
  const [leaderId, setLeaderId] = useState(employee.leader_id ?? '')
  const [managerId, setManagerId] = useState(employee.manager_id ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function handleRoleChange(newRole) {
    setRole(newRole)
    if (newRole === 'leader' || newRole === 'manager') {
      setLeaderId('')
    }
    if (newRole === 'manager') {
      setManagerId('')
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const res = await fetch(`/api/employees/${employee.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          role,
          leaderId: leaderId || null,
          managerId: managerId || null,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to save')
      router.push(`/dashboard/employees?toast=${encodeURIComponent('Employee updated successfully')}`)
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
        <h1>Edit employee</h1>
      </div>
      <div className="card">
        <form className="assign-form" onSubmit={handleSubmit}>
          <input type="text" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} required />
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <select value={role} onChange={(e) => handleRoleChange(e.target.value)}>
            <option value="employee">Role: Employee</option>
            <option value="leader">Role: Leader</option>
            <option value="manager">Role: Manager</option>
          </select>
          {role !== 'leader' && role !== 'manager' && (
            <select value={leaderId} onChange={(e) => setLeaderId(e.target.value)}>
              <option value="">No leader assigned</option>
              {leaders.map((l) => (
                <option key={l.id} value={l.id}>
                  Team Leader: {l.name || l.email}
                </option>
              ))}
            </select>
          )}
          {role !== 'manager' && (
            <select value={managerId} onChange={(e) => setManagerId(e.target.value)}>
              <option value="">No manager assigned</option>
              {managers.map((m) => (
                <option key={m.id} value={m.id}>
                  Manager: {m.name || m.email}
                </option>
              ))}
            </select>
          )}
          <div className="kpi-controls" style={{ gridColumn: 'span 2' }}>
            <button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save'}
            </button>
            <Link href="/dashboard/employees">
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
