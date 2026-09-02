'use client'

import { useState } from 'react'
import { useRouter } from '../../../route-progress.jsx'
import Link from 'next/link'
import EmployeeSkillPicker from '../../employee-skill-picker.jsx'
import StarRating from '../../star-rating.jsx'

export default function NewEmployeeForm({ leaders, managers, currentLeaderId }) {
  const router = useRouter()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('employee')
  const [leaderId, setLeaderId] = useState(currentLeaderId)
  const [managerId, setManagerId] = useState('')
  const [skills, setSkills] = useState([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function addSkill(skillName, rating) {
    setSkills((prev) => (prev.some((s) => s.name === skillName) ? prev : [...prev, { name: skillName, rating }]))
  }

  function removeSkill(skillName) {
    setSkills((prev) => prev.filter((s) => s.name !== skillName))
  }

  function rateSkill(skillName, rating) {
    setSkills((prev) => prev.map((s) => (s.name === skillName ? { ...s, rating } : s)))
  }

  function handleRoleChange(newRole) {
    setRole(newRole)
    if (newRole === 'leader' || newRole === 'manager') {
      setLeaderId('')
    }
    if (newRole === 'manager') {
      setManagerId('')
    }
    // Skill tags only apply to employees -- drop any picked before switching the role away.
    if (newRole !== 'employee') {
      setSkills([])
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const res = await fetch('/api/employees', {
        method: 'POST',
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
      if (!res.ok) throw new Error(data.error || 'Failed to add employee')

      // Best-effort: the employee is already created at this point, so a failed skill tag
      // shouldn't block navigation -- it can always be added afterward from the Employees page.
      // Still surface it though, rather than silently pretending every skill saved.
      let failedSkillCount = 0
      if (role === 'employee' && skills.length > 0) {
        const results = await Promise.allSettled(
          skills.map((skill) =>
            fetch(`/api/employees/${data.employee.id}/skills`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ name: skill.name, rating: skill.rating }),
            }).then((res) => {
              if (!res.ok) throw new Error('failed')
            }),
          ),
        )
        failedSkillCount = results.filter((r) => r.status === 'rejected').length
      }

      const toastMessage =
        failedSkillCount > 0
          ? `Employee added, but ${failedSkillCount} skill${failedSkillCount === 1 ? '' : 's'} couldn't be saved -- add ${failedSkillCount === 1 ? 'it' : 'them'} from the Employees page`
          : 'Employee added successfully'
      const toastType = failedSkillCount > 0 ? 'warning' : 'success'
      router.push(
        `/dashboard/employees?toast=${encodeURIComponent(toastMessage)}&toastType=${toastType}`,
      )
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
        <h1>Add employee</h1>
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
          {role === 'employee' && (
            <div style={{ gridColumn: 'span 2' }}>
              <span className="kpi-control-label">Skills (optional)</span>
              {skills.length > 0 && (
                <div className="skill-chip-list" style={{ marginTop: 8 }}>
                  {skills.map((skill) => (
                    <span className="skill-chip" key={skill.name}>
                      {skill.name}
                      <StarRating
                        value={skill.rating}
                        onChange={saving ? undefined : (rating) => rateSkill(skill.name, rating)}
                        size="sm"
                      />
                      <button
                        type="button"
                        className="skill-chip-remove"
                        onClick={() => removeSkill(skill.name)}
                        disabled={saving}
                        aria-label={`Remove ${skill.name}`}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <div style={{ marginTop: 8 }}>
                <EmployeeSkillPicker
                  existingNames={skills.map((s) => s.name)}
                  onAdd={addSkill}
                  disabled={saving}
                />
              </div>
            </div>
          )}
          <div className="kpi-controls" style={{ gridColumn: 'span 2' }}>
            <button type="submit" disabled={saving}>
              {saving ? 'Adding...' : 'Add employee'}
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
