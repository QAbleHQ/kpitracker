import { redirect } from 'next/navigation'
import { getSession } from '../../lib/session.js'
import { pool } from '../../lib/db.js'
import LeaderOverview from './leader-overview.jsx'
import EmployeeView from './employee-view.jsx'
import ManagerView from './manager-view.jsx'

async function loadLeaderOverview(leaderId) {
  const employeeCountResult = await pool.query('SELECT COUNT(*) FROM users WHERE leader_id = $1', [leaderId])
  const employeeCount = Number(employeeCountResult.rows[0].count)

  const byTypeResult = await pool.query(
    `SELECT k.kpi_type, COUNT(DISTINCT k.id) AS kpi_count, COUNT(*) AS assignment_count,
            COALESCE(SUM(ka.progress_percent), 0) AS total_progress
     FROM kpi_assignments ka
     JOIN users u ON u.id = ka.user_id
     JOIN kpis k ON k.id = ka.kpi_id
     WHERE u.leader_id = $1
     GROUP BY k.kpi_type`,
    [leaderId],
  )

  const stats = { general: { count: 0, avg: 0 }, soft: { count: 0, avg: 0 }, hard: { count: 0, avg: 0 } }
  let totalKpis = 0

  for (const row of byTypeResult.rows) {
    const key = row.kpi_type === 'soft' ? 'soft' : row.kpi_type === 'hard' ? 'hard' : 'general'
    const kpiCount = Number(row.kpi_count)
    const assignmentCount = Number(row.assignment_count)
    const sum = Number(row.total_progress)
    stats[key] = { count: kpiCount, avg: assignmentCount > 0 ? Math.round(sum / assignmentCount) : 0 }
    totalKpis += kpiCount
  }

  // Overall progress = simple average of the three module averages (KPIs, Soft, Hard),
  // not weighted by how many KPIs each module has.
  const moduleAverages = [stats.general, stats.soft, stats.hard].filter((m) => m.count > 0).map((m) => m.avg)
  const overallAvgProgress = moduleAverages.length
    ? Math.round(moduleAverages.reduce((sum, avg) => sum + avg, 0) / moduleAverages.length)
    : 0

  return { employeeCount, totalKpis, overallAvgProgress, kpiProgress: stats.general, softProgress: stats.soft, hardProgress: stats.hard }
}

// scopeSql/params restrict which employees count -- 'true'/[] for org-wide (admin), a leader_id
// match for leaders, or a subquery over leaders reporting to a manager. An employee with both a
// 4-star and a 5-star skill lands in both groups, but only carrying the skills that earned each tier.
async function loadSkilledEmployees(scopeSql, params) {
  const result = await pool.query(
    `SELECT u.id, u.name, u.email, es.name AS skill_name, es.rating
     FROM employee_skills es
     JOIN users u ON u.id = es.user_id
     WHERE es.rating >= 4 AND u.role = 'employee' AND ${scopeSql}
     ORDER BY es.rating DESC, u.name, es.name`,
    params,
  )

  const byEmployee = new Map()
  for (const row of result.rows) {
    if (!byEmployee.has(row.id)) {
      byEmployee.set(row.id, { id: row.id, name: row.name, email: row.email, fourStarSkills: [], fiveStarSkills: [] })
    }
    const entry = byEmployee.get(row.id)
    if (row.rating === 5) entry.fiveStarSkills.push(row.skill_name)
    else entry.fourStarSkills.push(row.skill_name)
  }

  const all = Array.from(byEmployee.values())
  return {
    fourStar: all.filter((e) => e.fourStarSkills.length > 0),
    fiveStar: all.filter((e) => e.fiveStarSkills.length > 0),
  }
}

async function loadEmployeeKpis(employeeId) {
  const result = await pool.query(
    `SELECT k.id, k.name, k.description, k.kpi_type,
            to_char(ka.start_date, 'YYYY-MM-DD') AS start_date, to_char(ka.end_date, 'YYYY-MM-DD') AS end_date,
            ka.status, ka.progress_percent, ka.notes,
            s.name AS skill_name, s.type AS skill_type
     FROM kpis k
     JOIN kpi_assignments ka ON ka.kpi_id = k.id AND ka.user_id = $1
     LEFT JOIN skills s ON s.id = k.skill_id
     ORDER BY k.id`,
    [employeeId],
  )
  const kpis = result.rows
  const kpiIds = kpis.map((k) => k.id)

  let milestones = []
  if (kpiIds.length > 0) {
    const milestonesResult = await pool.query(
      'SELECT id, kpi_id, title, progress_percent FROM milestones WHERE kpi_id = ANY($1) AND user_id = $2 ORDER BY id',
      [kpiIds, employeeId],
    )
    milestones = milestonesResult.rows
  }

  return kpis.map((kpi) => ({ ...kpi, milestones: milestones.filter((m) => m.kpi_id === kpi.id) }))
}

// Same "average of module averages" convention as loadLeaderOverview, applied per-employee,
// per-leader, and across the whole org, so the numbers read consistently at every level.
function summarizeAssignments(assignmentRows) {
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

  return { modules, avgProgress, kpiCount }
}

async function loadManagerData(managerId) {
  const leadersResult = await pool.query(
    "SELECT id, email, name FROM users WHERE role = 'leader' AND manager_id = $1 ORDER BY name",
    [managerId],
  )
  const employeesResult = await pool.query(
    `SELECT id, email, name, project, leader_id FROM users
     WHERE role = 'employee' AND leader_id IN (SELECT id FROM users WHERE role = 'leader' AND manager_id = $1)
     ORDER BY name`,
    [managerId],
  )
  const employeeIds = employeesResult.rows.map((e) => e.id)
  const leaderIds = leadersResult.rows.map((l) => l.id)

  // A leader can be assigned a KPI directly by their manager, not just have employees assigned
  // to them -- their own progress on that has to be fetched here too, or it's invisible on this
  // dashboard entirely (never in their card's stats, never in the org-wide totals).
  let assignments = []
  if (employeeIds.length > 0 || leaderIds.length > 0) {
    const assignmentsResult = await pool.query(
      `SELECT ka.user_id, ka.kpi_id, ka.status, ka.progress_percent, k.kpi_type
       FROM kpi_assignments ka
       JOIN kpis k ON k.id = ka.kpi_id
       WHERE ka.user_id = ANY($1)`,
      [[...employeeIds, ...leaderIds]],
    )
    assignments = assignmentsResult.rows
  }

  const employees = employeesResult.rows.map((employee) => {
    const employeeAssignments = assignments.filter((a) => a.user_id === employee.id)
    return { ...employee, ...summarizeAssignments(employeeAssignments) }
  })

  const leaders = leadersResult.rows.map((leader) => {
    const leaderEmployees = employees.filter((e) => e.leader_id === leader.id)
    const leaderAssignments = assignments.filter((a) => leaderEmployees.some((e) => e.id === a.user_id))
    const ownAssignments = assignments.filter((a) => a.user_id === leader.id)
    return {
      ...leader,
      employees: leaderEmployees,
      employeeCount: leaderEmployees.length,
      ...summarizeAssignments(leaderAssignments),
      ownKpis: summarizeAssignments(ownAssignments),
    }
  })

  const totals = {
    leaderCount: leaders.length,
    employeeCount: employees.length,
    ...summarizeAssignments(assignments),
  }

  const leaderNameById = new Map(leadersResult.rows.map((l) => [l.id, l.name || l.email]))
  // Stable sort (ties keep the original name-ascending order from the query above) descending
  // by avg progress, capped to the top 10.
  const topEmployees = [...employees]
    .sort((a, b) => b.avgProgress - a.avgProgress)
    .slice(0, 10)
    .map((employee) => ({ ...employee, leaderName: leaderNameById.get(employee.leader_id) || 'Unassigned' }))

  return { leaders, totals, topEmployees }
}

export default async function DashboardPage() {
  const session = await getSession()
  if (!session) {
    redirect('/login')
  }

  const userResult = await pool.query('SELECT id, email, name, role FROM users WHERE id = $1', [session.sub])
  const user = userResult.rows[0]
  if (!user) {
    redirect('/login')
  }

  if (user.role === 'leader') {
    const overview = await loadLeaderOverview(user.id)
    const skilledEmployees = await loadSkilledEmployees('u.leader_id = $1', [user.id])
    return <LeaderOverview user={user} {...overview} skilledEmployees={skilledEmployees} />
  }

  if (user.role === 'employee') {
    const kpis = await loadEmployeeKpis(user.id)
    const skillsResult = await pool.query(
      'SELECT id, name, rating FROM employee_skills WHERE user_id = $1 ORDER BY name',
      [user.id],
    )
    return <EmployeeView user={user} kpis={kpis} skills={skillsResult.rows} />
  }

  const { leaders, totals, topEmployees } = await loadManagerData(user.id)
  const skilledEmployees =
    user.role === 'admin'
      ? await loadSkilledEmployees('true', [])
      : await loadSkilledEmployees(
          "u.leader_id IN (SELECT id FROM users WHERE role = 'leader' AND manager_id = $1)",
          [user.id],
        )
  return (
    <ManagerView user={user} leaders={leaders} totals={totals} topEmployees={topEmployees} skilledEmployees={skilledEmployees} />
  )
}
