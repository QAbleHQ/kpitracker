export default function ManagerView({ user, leaders }) {
  return (
    <div>
      <div className="content-header">
        <h1>Org overview</h1>
        <p className="kpi-meta">{user.email}</p>
      </div>
      {leaders.map((leader) => (
        <div className="card" key={leader.id}>
          <h3>{leader.name || leader.email}</h3>
          {leader.employees.map((employee) => (
            <div className="kpi-row" key={employee.id}>
              <div className="kpi-title">{employee.name || employee.email}</div>
              <div className="kpi-meta">
                {employee.project || 'No project'} · {employee.kpiCount} KPIs
              </div>
              <div className="progress-bar">
                <div className="progress-bar-fill" style={{ width: `${employee.avgProgress}%` }} />
              </div>
              <span className="badge">{employee.avgProgress}% avg progress</span>
            </div>
          ))}
          {leader.employees.length === 0 && <p className="kpi-meta">No employees yet.</p>}
        </div>
      ))}
      {leaders.length === 0 && <p>No leaders yet.</p>}
    </div>
  )
}
