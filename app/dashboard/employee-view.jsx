'use client'

import Link from 'next/link'
import { AnimatedBar, RadialProgress } from './animated-progress.jsx'
import StarRating from './star-rating.jsx'
import { formatDate } from '../../lib/date.js'

const STATUS_LABEL = {
  not_started: 'Not started',
  in_progress: 'In progress',
  done: 'Done',
}

const TYPE_GROUPS = [
  { key: 'general', label: 'KPIs', match: (kpiType) => kpiType == null },
  { key: 'soft', label: 'Soft KPI Skill', match: (kpiType) => kpiType === 'soft' },
  { key: 'hard', label: 'Hard KPI Skill', match: (kpiType) => kpiType === 'hard' },
]

function avgOf(kpis) {
  return kpis.length ? Math.round(kpis.reduce((sum, k) => sum + k.progress_percent, 0) / kpis.length) : 0
}

function KpiTypeTable({ typeGroup, kpis }) {
  if (kpis.length === 0) return null
  return (
    <div className="assignment-type-block">
      <span className={`module-badge module-badge-${typeGroup.key}`}>{typeGroup.label}</span>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Description</th>
              <th>Timeline</th>
              <th>Status</th>
              <th>Progress</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {kpis.map((kpi) => (
              <tr key={kpi.id}>
                <td className="name-cell">{kpi.name}</td>
                <td>
                  <span className="description-cell" title={kpi.description || ''}>
                    {kpi.description || '—'}
                  </span>
                </td>
                <td>
                  {kpi.start_date || kpi.end_date
                    ? `${formatDate(kpi.start_date) || '–'} → ${formatDate(kpi.end_date) || '–'}`
                    : '—'}
                </td>
                <td>
                  <span className={`badge ${kpi.status}`}>{STATUS_LABEL[kpi.status]}</span>
                </td>
                <td>
                  <div className="table-progress-cell">
                    <AnimatedBar value={kpi.progress_percent} className="table-progress-bar" />
                    <span className="table-progress-value">{kpi.progress_percent}%</span>
                  </div>
                </td>
                <td>
                  <Link href={`/dashboard/kpis/${kpi.id}`}>
                    <button type="button" className="secondary">
                      View
                    </button>
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default function EmployeeView({ user, kpis, skills = [] }) {
  const overallAvgProgress = avgOf(kpis)
  const doneCount = kpis.filter((k) => k.status === 'done').length

  return (
    <div>
      <div className="content-header">
        <h1>My KPIs</h1>
        <p className="kpi-meta">{user.email}</p>
      </div>

      <div className="card">
        <h4 className="kpi-comments-heading">My Skills</h4>
        {skills.length === 0 ? (
          <p className="kpi-meta">No skills added yet. Your leader or manager can add these.</p>
        ) : (
          <div className="skills-readonly-list">
            {skills.map((s) => (
              <span className="skill-chip" key={s.id}>
                {s.name}
                <StarRating value={s.rating} size="sm" />
              </span>
            ))}
          </div>
        )}
      </div>

      {kpis.length > 0 && (
        <>
          <div className="card detail-stat-row">
            <RadialProgress value={overallAvgProgress} size={56} strokeWidth={5} />
            <div>
              <div className="stat-value">{kpis.length}</div>
              <span className="stat-label">
                assigned &middot; {overallAvgProgress}% avg progress &middot; {doneCount} done
              </span>
            </div>
          </div>

          {TYPE_GROUPS.map((typeGroup) => (
            <KpiTypeTable
              key={typeGroup.key}
              typeGroup={typeGroup}
              kpis={kpis.filter((k) => typeGroup.match(k.kpi_type))}
            />
          ))}
        </>
      )}

      {kpis.length === 0 && (
        <div className="card table-empty-state">
          <p className="kpi-meta">No KPIs assigned yet.</p>
        </div>
      )}
    </div>
  )
}
