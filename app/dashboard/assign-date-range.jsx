'use client'

// Optional start/end date for an assign action. Dates now live on the assignment itself (each
// employee's timeline for a KPI can differ), not on the KPI/Soft/Hard KPI Skill record.
export default function AssignDateRange({ startDate, endDate, onStartDateChange, onEndDateChange, disabled }) {
  return (
    <div className="assign-date-range">
      <label className="kpi-control-field">
        <span className="kpi-control-label">Start date</span>
        <input
          type="date"
          value={startDate}
          onChange={(e) => onStartDateChange(e.target.value)}
          disabled={disabled}
        />
      </label>
      <label className="kpi-control-field">
        <span className="kpi-control-label">End date</span>
        <input type="date" value={endDate} onChange={(e) => onEndDateChange(e.target.value)} disabled={disabled} />
      </label>
    </div>
  )
}
