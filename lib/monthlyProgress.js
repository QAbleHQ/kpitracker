import { pool } from './db.js'

// The page always shows this whole window, one column per month (Jan 2027 -> Dec 2027). Months
// that haven't happened yet stay empty and fill in as time passes; nothing before the start is
// ever shown or counted.
const TRACKING_START = '2027-01'
const TRACKING_END = '2027-12'

const monthLabel = (key) => {
  const [y, m] = key.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })
}

function addMonths(key, n) {
  const [y, m] = key.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + n, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

function monthRange(from, to) {
  const out = []
  for (let k = from; k <= to; k = addMonths(k, 1)) out.push(k)
  return out
}

const mean = (values) => (values.length ? Math.round(values.reduce((s, v) => s + v, 0) / values.length) : null)

// Progress on each assignment at the end of every month, built from progress_history (one row per
// change, written by a DB trigger). A month with no change carries the previous value forward; a
// month before the assignment's first row is null (no data -- history only exists from when
// tracking started). `delta` is the change since the previous month's end, null when either end is
// unknown. Rollups average only the people/KPIs that have data, so they never count a blank as 0%.
function monthlySeries(lastByMonth, months, currentMonth) {
  // Whatever the assignment had reached before the window opens is where it starts from, so an
  // untouched KPI still shows its progress in Jan instead of a blank.
  let carried = null
  let carriedKey = ''
  for (const [key, value] of lastByMonth) {
    if (key < months[0] && key > carriedKey) {
      carried = value
      carriedKey = key
    }
  }
  const prior = carried
  const values = []
  for (const key of months) {
    if (key > currentMonth) {
      values.push(null) // a month that hasn't happened yet has no progress to show
      continue
    }
    if (lastByMonth.has(key)) carried = lastByMonth.get(key)
    values.push(carried)
  }
  return values.map((pct, i) => {
    const before = i === 0 ? prior : values[i - 1]
    return { pct, delta: pct != null && before != null ? pct - before : null }
  })
}

function rollup(seriesList, monthCount) {
  return Array.from({ length: monthCount }, (_, i) => {
    const pcts = seriesList.map((s) => s[i].pct).filter((p) => p != null)
    const deltas = seriesList.map((s) => s[i].delta).filter((d) => d != null)
    return { pct: mean(pcts), delta: deltas.length ? mean(deltas) : null, count: pcts.length }
  })
}

// Scope follows the rest of the app: a leader sees their own employees, a manager sees their
// leaders and those leaders' employees, an admin sees every leader.
export async function loadMonthlyProgress(user) {
  const leadersResult =
    user.role === 'leader'
      ? await pool.query("SELECT id, name, email FROM users WHERE id = $1 AND role = 'leader'", [user.id])
      : user.role === 'manager'
        ? await pool.query(
            "SELECT id, name, email FROM users WHERE role = 'leader' AND manager_id = $1 ORDER BY name",
            [user.id],
          )
        : await pool.query("SELECT id, name, email FROM users WHERE role = 'leader' ORDER BY name")
  const leaderIds = leadersResult.rows.map((l) => l.id)

  const employeesResult = await pool.query(
    "SELECT id, name, email, project, leader_id FROM users WHERE role = 'employee' AND leader_id = ANY($1) ORDER BY name",
    [leaderIds],
  )
  const employeeIds = employeesResult.rows.map((e) => e.id)

  const assignmentsResult = await pool.query(
    `SELECT ka.user_id, ka.kpi_id, ka.progress_percent, k.name AS kpi_name, k.kpi_type,
            to_char(ka.start_date, 'YYYY-MM-DD') AS start_date, to_char(ka.end_date, 'YYYY-MM-DD') AS end_date
     FROM kpi_assignments ka
     JOIN kpis k ON k.id = ka.kpi_id
     WHERE ka.user_id = ANY($1)
     ORDER BY k.name`,
    [employeeIds],
  )

  const historyResult = await pool.query(
    `SELECT kpi_id, user_id, progress_percent, to_char(recorded_at, 'YYYY-MM') AS month
     FROM progress_history
     WHERE user_id = ANY($1)
     ORDER BY recorded_at, id`,
    [employeeIds],
  )
  const currentMonth = (await pool.query("SELECT to_char(now(), 'YYYY-MM') AS month")).rows[0].month

  // Last recorded value per assignment per month (rows are ordered, so later rows overwrite).
  const lastByAssignment = new Map()
  for (const row of historyResult.rows) {
    const key = `${row.kpi_id}:${row.user_id}`
    if (!lastByAssignment.has(key)) lastByAssignment.set(key, new Map())
    lastByAssignment.get(key).set(row.month, row.progress_percent)
  }

  const monthKeys = monthRange(TRACKING_START, TRACKING_END)
  const months = monthKeys.map((key) => ({
    key,
    label: monthLabel(key),
    isCurrent: key === currentMonth,
    isFuture: key > currentMonth,
  }))

  const employees = employeesResult.rows.map((employee) => {
    const kpis = assignmentsResult.rows
      .filter((a) => a.user_id === employee.id)
      .map((a) => ({
        kpiId: a.kpi_id,
        name: a.kpi_name,
        kpiType: a.kpi_type,
        startDate: a.start_date,
        endDate: a.end_date,
        months: monthlySeries(lastByAssignment.get(`${a.kpi_id}:${a.user_id}`) || new Map(), monthKeys, currentMonth),
      }))
    return { ...employee, kpis, months: rollup(kpis.map((k) => k.months), monthKeys.length) }
  })

  const leaders = leadersResult.rows.map((leader) => {
    const team = employees.filter((e) => e.leader_id === leader.id)
    const allKpiSeries = team.flatMap((e) => e.kpis.map((k) => k.months))
    return { ...leader, employees: team, months: rollup(allKpiSeries, monthKeys.length) }
  })

  const allSeries = employees.flatMap((e) => e.kpis.map((k) => k.months))
  const overall = rollup(allSeries, monthKeys.length)

  return {
    months,
    leaders,
    overall,
    kpiCount: allSeries.length,
    employeeCount: employees.length,
    leaderCount: leaders.length,
    rangeLabel: `${monthLabel(TRACKING_START)} to ${monthLabel(TRACKING_END)}`,
  }
}
