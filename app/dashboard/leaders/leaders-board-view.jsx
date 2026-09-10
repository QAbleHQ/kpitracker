'use client'

import Link from 'next/link'
import { RadialProgress } from '../animated-progress.jsx'
import StarRating from '../star-rating.jsx'
import EmployeeSkillsButton from '../employee-skills-modal.jsx'

const STATUS_LABEL = {
  not_started: 'Not started',
  in_progress: 'In progress',
  done: 'Done',
}

const MODULE_LABELS = { general: 'KPIs', soft: 'Soft KPI Skill', hard: 'Hard KPI Skill' }

function ModuleBadges({ modules }) {
  const active = Object.entries(modules).filter(([, m]) => m.count > 0)
  if (active.length === 0) {
    return <p className="kpi-meta">No KPIs assigned directly</p>
  }
  return (
    <div className="module-badges">
      {active.map(([key, m]) => (
        <span key={key} className={`module-badge module-badge-${key}`}>
          {MODULE_LABELS[key]} &middot; {m.avg}% ({m.count})
        </span>
      ))}
    </div>
  )
}

function LeaderCard({ leader }) {
  const todayStr = new Date().toISOString().slice(0, 10)
  return (
    <div className="card leader-card">
      <div className="leader-card-header">
        <div>
          <h3>
            <span className="name-tag name-tag-leader">{leader.name || leader.email}</span>
          </h3>
          <p className="kpi-meta">
            {leader.email} &middot; {leader.employeeCount} employee{leader.employeeCount === 1 ? '' : 's'}
            {leader.project ? ` · ${leader.project}` : ''}
          </p>
          <ModuleBadges modules={leader.modules} />
        </div>
        <RadialProgress value={leader.avgProgress} size={64} strokeWidth={6} />
      </div>

      {leader.kpis.length > 0 && (
        <div className="admin-table-wrap" style={{ marginTop: 12 }}>
          <table className="admin-table">
            <thead>
              <tr>
                <th>KPI</th>
                <th>Status</th>
                <th>Progress</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {leader.kpis.map((kpi) => {
                const ended = Boolean(kpi.endDate) && kpi.endDate < todayStr
                return (
                  <tr key={kpi.id}>
                    <td className="name-cell">{kpi.name}</td>
                    <td>
                      {ended && kpi.status !== 'done' ? (
                        <span className="badge ended">Ended</span>
                      ) : (
                        <span className={`badge ${kpi.status}`}>{STATUS_LABEL[kpi.status]}</span>
                      )}
                    </td>
                    <td>{kpi.progressPercent}%</td>
                    <td>
                      <Link href={`/dashboard/kpis/${kpi.id}/employees/${leader.id}`}>
                        <button type="button" className="secondary">
                          View
                        </button>
                      </Link>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="leader-own-progress">
        <div className="assign-panel-header">
          <span className="assign-panel-title">Skillset</span>
          <EmployeeSkillsButton employeeId={leader.id} employeeName={leader.name || leader.email} />
        </div>
        {leader.skills.length === 0 ? (
          <p className="kpi-meta">No skills added yet.</p>
        ) : (
          <div className="skills-readonly-list">
            {leader.skills.map((s) => (
              <span className="skill-chip" key={s.id}>
                {s.name}
                <StarRating value={s.rating} size="sm" />
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default function LeadersBoardView({ leaders }) {
  return (
    <div>
      <div className="content-header">
        <h1>Leaders</h1>
        <p className="kpi-meta">Each leader&rsquo;s own KPI progress and skillset.</p>
      </div>

      {leaders.map((leader) => (
        <LeaderCard key={leader.id} leader={leader} />
      ))}
      {leaders.length === 0 && (
        <div className="card table-empty-state">
          <p className="kpi-meta">No leaders yet.</p>
        </div>
      )}
    </div>
  )
}
