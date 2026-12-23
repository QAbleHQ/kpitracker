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

const displayName = (person) => (person ? person.name || person.email : null)

function timeline(currentMonth) {
  const monthKeys = monthRange(TRACKING_START, TRACKING_END)
  const months = monthKeys.map((key) => ({
    key,
    label: monthLabel(key),
    isCurrent: key === currentMonth,
    isFuture: key > currentMonth,
  }))
  return { monthKeys, months, rangeLabel: `${monthLabel(TRACKING_START)} to ${monthLabel(TRACKING_END)}` }
}

// The given people's KPIs with their month series. Only rows belonging to `userIds` are ever read.
async function loadKpis(userIds) {
  const assignmentsResult = await pool.query(
    `SELECT ka.user_id, ka.kpi_id, ka.progress_percent, k.name AS kpi_name, k.kpi_type,
            to_char(ka.start_date, 'YYYY-MM-DD') AS start_date, to_char(ka.end_date, 'YYYY-MM-DD') AS end_date
     FROM kpi_assignments ka
     JOIN kpis k ON k.id = ka.kpi_id
     WHERE ka.user_id = ANY($1)
     ORDER BY k.name`,
    [userIds],
  )

  const historyResult = await pool.query(
    `SELECT kpi_id, user_id, progress_percent, to_char(recorded_at, 'YYYY-MM') AS month
     FROM progress_history
     WHERE user_id = ANY($1)
     ORDER BY recorded_at, id`,
    [userIds],
  )
  const currentMonth = (await pool.query("SELECT to_char(now(), 'YYYY-MM') AS month")).rows[0].month

  // Last recorded value per assignment per month (rows are ordered, so later rows overwrite).
  const lastByAssignment = new Map()
  for (const row of historyResult.rows) {
    const key = `${row.kpi_id}:${row.user_id}`
    if (!lastByAssignment.has(key)) lastByAssignment.set(key, new Map())
    lastByAssignment.get(key).set(row.month, row.progress_percent)
  }

  const { monthKeys, months, rangeLabel } = timeline(currentMonth)

  // One person's KPIs plus their average across them.
  const forUser = (userId) => {
    const kpis = assignmentsResult.rows
      .filter((a) => a.user_id === userId)
      .map((a) => ({
        kpiId: a.kpi_id,
        name: a.kpi_name,
        kpiType: a.kpi_type,
        startDate: a.start_date,
        endDate: a.end_date,
        months: monthlySeries(lastByAssignment.get(`${a.kpi_id}:${a.user_id}`) || new Map(), monthKeys, currentMonth),
      }))
    return { kpis, months: rollup(kpis.map((k) => k.months), monthKeys.length) }
  }

  return { forUser, months, rangeLabel, monthCount: monthKeys.length }
}

// An employee sees their own progress and nothing else: the only names that leave the server are
// their leader's and manager's -- no teammates, and no team average that would reveal them.
export async function loadOwnMonthlyProgress(user) {
  const leader = (
    await pool.query("SELECT id, name, email, manager_id FROM users WHERE id = $1 AND role = 'leader'", [user.leader_id])
  ).rows[0]
  const manager = (
    await pool.query('SELECT name, email FROM users WHERE id = $1', [leader?.manager_id ?? user.manager_id])
  ).rows[0]

  const { forUser, months, rangeLabel } = await loadKpis([user.id])
  const self = forUser(user.id)

  return {
    months,
    rangeLabel,
    self,
    leaderName: displayName(leader),
    managerName: displayName(manager),
    overall: self.months,
    kpiCount: self.kpis.length,
  }
}

// Scope follows the rest of the app: a leader sees themselves and their own employees, a manager
// sees their leaders and those leaders' employees, an admin sees every leader. Any other role gets
// nothing from here (employees use loadOwnMonthlyProgress).
export async function loadMonthlyProgress(user) {
  const columns = 'SELECT id, name, email, manager_id FROM users'
  const leaderRows =
    user.role === 'leader'
      ? (await pool.query(`${columns} WHERE id = $1 AND role = 'leader'`, [user.id])).rows
      : user.role === 'manager'
        ? (await pool.query(`${columns} WHERE role = 'leader' AND manager_id = $1 ORDER BY name`, [user.id])).rows
        : user.role === 'admin'
          ? (await pool.query(`${columns} WHERE role = 'leader' ORDER BY name`)).rows
          : []
  const leaderIds = leaderRows.map((l) => l.id)

  const employeeRows = (
    await pool.query(
      "SELECT id, name, email, project, leader_id FROM users WHERE role = 'employee' AND leader_id = ANY($1) ORDER BY name",
      [leaderIds],
    )
  ).rows

  const managerIds = user.role === 'manager' ? [user.id] : leaderRows.map((l) => l.manager_id).filter(Boolean)
  const managerRows = (await pool.query('SELECT id, name, email FROM users WHERE id = ANY($1)', [managerIds])).rows
  const managerNameById = new Map(managerRows.map((m) => [m.id, displayName(m)]))

  const { forUser, months, rangeLabel, monthCount } = await loadKpis([...leaderIds, ...employeeRows.map((e) => e.id)])

  const employees = employeeRows.map((employee) => ({ ...employee, ...forUser(employee.id) }))

  const leaders = leaderRows.map((leader) => {
    const team = employees.filter((e) => e.leader_id === leader.id)
    const teamSeries = team.flatMap((e) => e.kpis.map((k) => k.months))
    // `months` is the team's average; the leader's own KPIs are kept apart in `own`.
    return {
      ...leader,
      managerName: managerNameById.get(leader.manager_id) || null,
      own: forUser(leader.id),
      employees: team,
      months: rollup(teamSeries, monthCount),
    }
  })

  const allSeries = leaders.flatMap((l) => [l.own, ...l.employees].flatMap((p) => p.kpis.map((k) => k.months)))

  return {
    months,
    rangeLabel,
    leaders,
    managerName:
      user.role === 'manager' ? managerNameById.get(user.id) || null : user.role === 'leader' ? leaders[0]?.managerName || null : null,
    overall: rollup(allSeries, monthCount),
    kpiCount: allSeries.length,
    employeeCount: employees.length,
    leaderCount: leaders.length,
  }
}
