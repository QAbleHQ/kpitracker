const STATUS_LABEL = {
  not_started: 'Not started',
  in_progress: 'In progress',
  done: 'Done',
}

// An assignment whose end date has passed without reaching 100% is "Incomplete" -- shown in red
// everywhere an assigned KPI's status appears. Done always wins, even when finished late.
export function isIncomplete(status, endDate) {
  if (!endDate || status === 'done') return false
  return endDate < new Date().toISOString().slice(0, 10)
}

export default function AssignmentStatusBadge({ status, endDate, suffix = '' }) {
  if (isIncomplete(status, endDate)) {
    return <span className="badge incomplete">Incomplete{suffix}</span>
  }
  return (
    <span className={`badge ${status}`}>
      {STATUS_LABEL[status]}
      {suffix}
    </span>
  )
}
