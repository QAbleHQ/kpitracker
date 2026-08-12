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

async function loadEmployeeKpis(employeeId) {
  const result = await pool.query(
    `SELECT k.id, k.name, k.description,
            to_char(k.start_date, 'YYYY-MM-DD') AS start_date, to_char(k.end_date, 'YYYY-MM-DD') AS end_date,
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

  let assignments = []
  if (employeeIds.length > 0) {
    const assignmentsResult = await pool.query(
      'SELECT user_id, status, progress_percent FROM kpi_assignments WHERE user_id = ANY($1)',
      [employeeIds],
    )
    assignments = assignmentsResult.rows
  }

  const employees = employeesResult.rows.map((employee) => {
    const employeeAssignments = assignments.filter((a) => a.user_id === employee.id)
    const avgProgress = employeeAssignments.length
      ? Math.round(employeeAssignments.reduce((sum, a) => sum + a.progress_percent, 0) / employeeAssignments.length)
      : 0
    return { ...employee, kpiCount: employeeAssignments.length, avgProgress }
  })

  return leadersResult.rows.map((leader) => ({
    ...leader,
    employees: employees.filter((e) => e.leader_id === leader.id),
  }))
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
    return <LeaderOverview user={user} {...overview} />
  }

  if (user.role === 'employee') {
    const kpis = await loadEmployeeKpis(user.id)
    return <EmployeeView user={user} kpis={kpis} />
  }

  const leaders = await loadManagerData(user.id)
  return <ManagerView user={user} leaders={leaders} />
}
