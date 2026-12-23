import { AnimatedBar, RadialProgress } from './animated-progress.jsx'
import SkilledEmployees from './skilled-employees.jsx'
import { CompletionTiles, CompletionChips } from './completion-stats.jsx'

const MODULE_LABELS = { general: 'KPIs', soft: 'Soft KPI Skill', hard: 'Hard KPI Skill' }

function ModuleBadges({ modules }) {
  const active = Object.entries(modules).filter(([, m]) => m.count > 0)
  if (active.length === 0) {
    return <p className="kpi-meta">No KPIs assigned</p>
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

function TopEmployees({ employees, month }) {
  return (
    <div className="card top-employees-card">
      <h3>Top 10 Employees &middot; {month}</h3>
      <p className="kpi-meta">Average progress on assignments ending this month. Resets on the 1st.</p>
      {employees.length === 0 && <p className="kpi-meta">No assignments end this month.</p>}
      <div className="leaderboard">
        {employees.map((employee, index) => (
          <div className="leaderboard-row" key={employee.id}>
            <span className={`leaderboard-rank${index < 3 ? ` leaderboard-rank-${index + 1}` : ''}`}>
              {index + 1}
            </span>
            <div className="leaderboard-info">
              <div className="kpi-title">{employee.name || employee.email}</div>
              <div className="kpi-meta">
                {employee.leaderName}
                {employee.project ? <> &middot; {employee.project}</> : null}
              </div>
            </div>
            <div className="leaderboard-progress">
              <AnimatedBar value={employee.avgProgress} />
              <span className="leaderboard-percent">{employee.avgProgress}%</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function ManagerView({ user, leaders, totals, topEmployees, topEmployeesMonth, skilledEmployees }) {
  return (
    <div>
      <div className="content-header">
        <h1>Dashboard</h1>
        <p className="kpi-meta">{user.email}</p>
      </div>

      <div className="stat-grid">
        <div className="stat-tile">
          <span className="stat-value">{totals.leaderCount}</span>
          <span className="stat-label">Leaders</span>
        </div>
        <div className="stat-tile">
          <span className="stat-value">{totals.employeeCount}</span>
          <span className="stat-label">Employees</span>
        </div>
        <div className="stat-tile">
          <span className="stat-value">{totals.modules.general.count}</span>
          <span className="stat-label">KPIs</span>
        </div>
        <div className="stat-tile">
          <span className="stat-value">{totals.modules.soft.count}</span>
          <span className="stat-label">Soft KPI Skill</span>
        </div>
        <div className="stat-tile">
          <span className="stat-value">{totals.modules.hard.count}</span>
          <span className="stat-label">Hard KPI Skill</span>
        </div>
        <CompletionTiles completed={totals.completedCount} incomplete={totals.incompleteCount} />
        <div className="stat-tile stat-tile-radial">
          <RadialProgress value={totals.avgProgress} size={56} strokeWidth={5} />
          <span className="stat-label">Overall progress</span>
        </div>
      </div>

      <TopEmployees employees={topEmployees} month={topEmployeesMonth} />

      <SkilledEmployees fourStar={skilledEmployees?.fourStar} fiveStar={skilledEmployees?.fiveStar} />

      <h3 className="section-heading">By leader</h3>

      {leaders.map((leader) => (
        <div className="card leader-card" key={leader.id}>
          <div className="leader-card-header">
            <div>
              <h3>
                <span className="name-tag name-tag-leader">{leader.name || leader.email}</span>
              </h3>
              <p className="kpi-meta">
                {leader.employeeCount} employee{leader.employeeCount === 1 ? '' : 's'} &middot; {leader.kpiCount} KPI
                {leader.kpiCount === 1 ? '' : 's'}
              </p>
              <ModuleBadges modules={leader.modules} />
              <CompletionChips completed={leader.completedCount} incomplete={leader.incompleteCount} />
              {leader.ownKpis.kpiCount > 0 && (
                <div className="leader-own-progress">
                  <span className="kpi-meta">
                    Assigned to {leader.name || leader.email} directly &middot; {leader.ownKpis.avgProgress}% (
                    {leader.ownKpis.kpiCount} KPI{leader.ownKpis.kpiCount === 1 ? '' : 's'})
                  </span>
                  <ModuleBadges modules={leader.ownKpis.modules} />
                </div>
              )}
            </div>
            <RadialProgress value={leader.avgProgress} size={64} strokeWidth={6} />
          </div>

          {leader.employees.map((employee) => (
            <div className="kpi-row" key={employee.id}>
              <div className="kpi-title">
                <span className="name-tag name-tag-employee">{employee.name || employee.email}</span>
              </div>
              <div className="kpi-meta">
                {employee.project || 'No project'} &middot; {employee.kpiCount} KPI
                {employee.kpiCount === 1 ? '' : 's'}
              </div>
              <AnimatedBar value={employee.avgProgress} />
              <div className="kpi-controls">
                <span className="badge">{employee.avgProgress}% avg progress</span>
              </div>
              <ModuleBadges modules={employee.modules} />
              <CompletionChips completed={employee.completedCount} incomplete={employee.incompleteCount} />
            </div>
          ))}
          {leader.employees.length === 0 && <p className="kpi-meta">No employees yet.</p>}
        </div>
      ))}
      {leaders.length === 0 && <p>No leaders yet.</p>}
    </div>
  )
}
