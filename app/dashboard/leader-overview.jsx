import { RadialProgress, CountUp } from './animated-progress.jsx'
import SkilledEmployees from './skilled-employees.jsx'
import { CompletionTiles, CompletionChips } from './completion-stats.jsx'

const MODULES = [
  { key: 'general', label: 'KPIs' },
  { key: 'soft', label: 'Soft KPI Skill' },
  { key: 'hard', label: 'Hard KPI Skill' },
]

export default function LeaderOverview({
  user,
  employeeCount,
  totalKpis,
  overallAvgProgress,
  kpiProgress,
  softProgress,
  hardProgress,
  skilledEmployees,
  completion,
}) {
  const moduleStats = { general: kpiProgress, soft: softProgress, hard: hardProgress }

  return (
    <div>
      <div className="content-header">
        <h1>Overview</h1>
        <p className="kpi-meta">{user.email}</p>
      </div>

      <div className="overview-hero card fade-in-up">
        <RadialProgress value={overallAvgProgress} size={128} strokeWidth={10} />
        <div className="overview-hero-stats">
          <div className="overview-hero-stat">
            <span className="stat-value">
              <CountUp value={employeeCount} />
            </span>
            <span className="stat-label">Employees</span>
          </div>
          <div className="overview-hero-stat">
            <span className="stat-value">
              <CountUp value={totalKpis} />
            </span>
            <span className="stat-label">Total KPIs</span>
          </div>
          <div className="overview-hero-stat">
            <span className="stat-value">
              <CountUp value={overallAvgProgress} suffix="%" />
            </span>
            <span className="stat-label">Overall progress</span>
          </div>
        </div>
      </div>

      <h3 className="section-heading">Completed &amp; incomplete</h3>
      <div className="stat-grid">
        <CompletionTiles completed={completion.completed} incomplete={completion.incomplete} />
      </div>
      {completion.byEmployee.length > 0 && (
        <div className="card completion-card">
          {completion.byEmployee.map((employee) => (
            <div className="completion-row" key={employee.id}>
              <span className="name-tag name-tag-employee">{employee.name}</span>
              <CompletionChips completed={employee.completed} incomplete={employee.incomplete} />
            </div>
          ))}
        </div>
      )}

      <h3 className="section-heading">Progress by module</h3>
      <div className="overview-module-grid">
        {MODULES.map((module, index) => {
          const stat = moduleStats[module.key]
          return (
            <div
              className="card overview-module-card fade-in-up"
              key={module.key}
              style={{ animationDelay: `${index * 90}ms` }}
            >
              <span className={`module-badge module-badge-${module.key}`}>{module.label}</span>
              <RadialProgress value={stat.avg} size={84} strokeWidth={7} />
              <span className="stat-label">
                {stat.count} KPI{stat.count === 1 ? '' : 's'}
              </span>
            </div>
          )
        })}
      </div>

      <SkilledEmployees fourStar={skilledEmployees?.fourStar} fiveStar={skilledEmployees?.fiveStar} />
    </div>
  )
}
