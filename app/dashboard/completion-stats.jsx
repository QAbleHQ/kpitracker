// Completed = assignments at 100% (Done). Incomplete = end date passed without reaching 100%
// (the red Incomplete badge). Both count assignments, i.e. one person on one KPI.
export function CompletionTiles({ completed, incomplete }) {
  return (
    <>
      <div className="stat-tile stat-tile-completed">
        <span className="stat-value">{completed}</span>
        <span className="stat-label">Completed</span>
      </div>
      <div className="stat-tile stat-tile-incomplete">
        <span className="stat-value">{incomplete}</span>
        <span className="stat-label">Incomplete</span>
      </div>
    </>
  )
}

export function CompletionChips({ completed, incomplete }) {
  return (
    <div className="completion-chips">
      <span className="badge done">{completed} completed</span>
      <span className={incomplete > 0 ? 'badge incomplete' : 'badge'}>{incomplete} incomplete</span>
    </div>
  )
}
