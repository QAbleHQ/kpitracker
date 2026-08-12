export default function LeaderOverview({
  user,
  employeeCount,
  totalKpis,
  overallAvgProgress,
  kpiProgress,
  softProgress,
  hardProgress,
}) {
  return (
    <div>
      <div className="content-header">
        <h1>Overview</h1>
        <p className="kpi-meta">{user.email}</p>
      </div>
      <div className="stat-grid">
        <div className="stat-tile">
          <span className="stat-value">{employeeCount}</span>
          <span className="stat-label">Employees</span>
        </div>
        <div className="stat-tile">
          <span className="stat-value">{totalKpis}</span>
          <span className="stat-label">Total KPIs</span>
        </div>
        <div className="stat-tile">
          <span className="stat-value">{overallAvgProgress}%</span>
          <span className="stat-label">Overall progress</span>
        </div>
      </div>

      <h3 className="section-heading">Progress by module</h3>
      <div className="stat-grid">
        <div className="stat-tile">
          <span className="stat-value">{kpiProgress.avg}%</span>
          <span className="stat-label">KPIs ({kpiProgress.count})</span>
        </div>
        <div className="stat-tile">
          <span className="stat-value">{softProgress.avg}%</span>
          <span className="stat-label">Soft KPI Skill ({softProgress.count})</span>
        </div>
        <div className="stat-tile">
          <span className="stat-value">{hardProgress.avg}%</span>
          <span className="stat-label">Hard KPI Skill ({hardProgress.count})</span>
        </div>
      </div>
    </div>
  )
}
