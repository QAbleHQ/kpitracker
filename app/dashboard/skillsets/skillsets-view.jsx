'use client'

import { useState, useMemo } from 'react'
import StarRating from '../star-rating.jsx'

export default function SkillsetsView({ employees }) {
  const [search, setSearch] = useState('')
  const [activeSkills, setActiveSkills] = useState([])
  const [minRating, setMinRating] = useState(0)

  const allSkills = useMemo(() => {
    const names = new Set()
    employees.forEach((e) => e.skills.forEach((s) => names.add(s.name)))
    return Array.from(names).sort((a, b) => a.localeCompare(b))
  }, [employees])

  const totalTags = useMemo(() => employees.reduce((sum, e) => sum + e.skills.length, 0), [employees])

  function toggleSkill(name) {
    setActiveSkills((prev) => (prev.includes(name) ? prev.filter((s) => s !== name) : [...prev, name]))
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return employees.filter((e) => {
      // When both a skill filter and a minimum rating are active, the rating has to apply to
      // one of the selected skills specifically -- not just any skill the person happens to have.
      const relevantSkills = activeSkills.length > 0 ? e.skills.filter((s) => activeSkills.includes(s.name)) : e.skills
      if (activeSkills.length > 0 && relevantSkills.length === 0) return false
      if (minRating > 0 && !relevantSkills.some((s) => s.rating >= minRating)) return false
      if (!q) return true
      const skillNames = e.skills.map((s) => s.name)
      return (
        (e.name || '').toLowerCase().includes(q) ||
        e.email.toLowerCase().includes(q) ||
        (e.project || '').toLowerCase().includes(q) ||
        skillNames.some((s) => s.toLowerCase().includes(q))
      )
    })
  }, [employees, search, activeSkills, minRating])

  return (
    <div>
      <div className="content-header">
        <h1>Skillsets</h1>
        <p className="kpi-meta">Every employee&rsquo;s and leader&rsquo;s skills, visible to everyone in the org.</p>
      </div>

      <div className="stat-grid">
        <div className="stat-tile">
          <span className="stat-value">{employees.length}</span>
          <span className="stat-label">People</span>
        </div>
        <div className="stat-tile">
          <span className="stat-value">{allSkills.length}</span>
          <span className="stat-label">Distinct skills</span>
        </div>
        <div className="stat-tile">
          <span className="stat-value">{totalTags}</span>
          <span className="stat-label">Skill tags assigned</span>
        </div>
      </div>

      <div className="table-toolbar">
        <input
          type="search"
          placeholder="Search by name, email, project, or skill"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <span className="kpi-meta">
          {filtered.length} {filtered.length === 1 ? 'person' : 'people'}
        </span>
      </div>

      {allSkills.length > 0 && (
        <div className="skillset-filter-row">
          <span className="kpi-meta">Filter by skill:</span>
          {allSkills.map((name) => {
            const active = activeSkills.includes(name)
            return (
              <button
                type="button"
                key={name}
                className={`tag-picker-option ${active ? 'active' : ''}`}
                onClick={() => toggleSkill(name)}
              >
                {name}
              </button>
            )
          })}
          {activeSkills.length > 0 && (
            <button type="button" className="skillset-clear-filters" onClick={() => setActiveSkills([])}>
              Clear
            </button>
          )}
        </div>
      )}

      {allSkills.length > 0 && (
        <div className="skillset-filter-row">
          <span className="kpi-meta">Minimum rating:</span>
          <StarRating value={minRating} onChange={(n) => setMinRating(n === minRating ? 0 : n)} size="lg" />
          {minRating > 0 && (
            <button type="button" className="skillset-clear-filters" onClick={() => setMinRating(0)}>
              Clear
            </button>
          )}
        </div>
      )}

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Role</th>
              <th>Team Leader</th>
              <th>Manager</th>
              <th>Project</th>
              <th>Skills</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((e) => (
              <tr key={e.id}>
                <td className="name-cell">
                  <div>{e.name || '—'}</div>
                  <span className="kpi-meta">{e.email}</span>
                </td>
                <td>
                  <span className={`name-tag name-tag-${e.role}`}>{e.role === 'leader' ? 'Leader' : 'Employee'}</span>
                </td>
                <td>{e.leader_name || e.leader_email || '—'}</td>
                <td>{e.manager_name || e.manager_email || '—'}</td>
                <td>{e.project || '—'}</td>
                <td>
                  {e.skills.length === 0 ? (
                    <span className="kpi-meta">No skills yet</span>
                  ) : (
                    <div className="skills-readonly-list">
                      {e.skills.map((s) => (
                        <span
                          className={`skill-chip ${activeSkills.includes(s.name) ? 'skill-chip-highlight' : ''}`}
                          key={s.id}
                        >
                          {s.name}
                          <StarRating value={s.rating} size="sm" />
                        </span>
                      ))}
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6}>
                  <div className="table-empty-state">
                    <p className="kpi-meta">No one matches your filters.</p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
