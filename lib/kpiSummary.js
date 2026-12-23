// Same "average of module averages" convention used everywhere progress gets rolled up --
// per-employee, per-leader, org-wide, and (for the Leaders board) per-leader's own KPIs -- so
// the numbers read consistently at every level.
export function summarizeAssignments(assignmentRows) {
  const buckets = { general: [], soft: [], hard: [] }
  for (const row of assignmentRows) {
    const key = row.kpi_type === 'soft' ? 'soft' : row.kpi_type === 'hard' ? 'hard' : 'general'
    buckets[key].push(row)
  }
  const avg = (rows) =>
    rows.length ? Math.round(rows.reduce((sum, r) => sum + r.progress_percent, 0) / rows.length) : 0

  const modules = {
    general: { count: new Set(buckets.general.map((r) => r.kpi_id)).size, avg: avg(buckets.general) },
    soft: { count: new Set(buckets.soft.map((r) => r.kpi_id)).size, avg: avg(buckets.soft) },
    hard: { count: new Set(buckets.hard.map((r) => r.kpi_id)).size, avg: avg(buckets.hard) },
  }
  const moduleAverages = Object.values(modules)
    .filter((m) => m.count > 0)
    .map((m) => m.avg)
  const avgProgress = moduleAverages.length
    ? Math.round(moduleAverages.reduce((sum, v) => sum + v, 0) / moduleAverages.length)
    : 0
  const kpiCount = new Set(assignmentRows.map((r) => r.kpi_id)).size

  // Counted per assignment (a person's assignment of a KPI). Rows carry `incomplete` when the
  // query computed "end date passed and not done" -- the same rule as the red Incomplete badge.
  const completedCount = assignmentRows.filter((r) => r.status === 'done').length
  const incompleteCount = assignmentRows.filter((r) => r.incomplete).length

  return { modules, avgProgress, kpiCount, completedCount, incompleteCount }
}
