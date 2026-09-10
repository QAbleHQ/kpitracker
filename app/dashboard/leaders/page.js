import { redirect } from 'next/navigation'
import { getSession } from '../../../lib/session.js'
import { pool } from '../../../lib/db.js'
import { summarizeAssignments } from '../../../lib/kpiSummary.js'
import LeadersBoardView from './leaders-board-view.jsx'

export default async function LeadersBoardPage() {
  const session = await getSession()
  if (!session) redirect('/login')

  const userResult = await pool.query('SELECT id, role FROM users WHERE id = $1', [session.sub])
  const user = userResult.rows[0]
  if (!user) redirect('/login')
  if (!['manager', 'admin'].includes(user.role)) redirect('/dashboard')

  const isAdmin = user.role === 'admin'

  // Admin sees every leader in the org; a manager sees only their own leaders -- same scoping
  // rule used everywhere else a manager looks at "their" leaders.
  const leadersResult = isAdmin
    ? await pool.query("SELECT id, name, email, project FROM users WHERE role = 'leader' ORDER BY name")
    : await pool.query(
        "SELECT id, name, email, project FROM users WHERE role = 'leader' AND manager_id = $1 ORDER BY name",
        [user.id],
      )
  const leaderIds = leadersResult.rows.map((l) => l.id)

  let assignments = []
  let skills = []
  let employeeCounts = new Map()
  if (leaderIds.length > 0) {
    const assignmentsResult = await pool.query(
      `SELECT ka.user_id, ka.kpi_id, ka.status, ka.progress_percent, to_char(ka.end_date, 'YYYY-MM-DD') AS end_date,
              k.kpi_type, k.name AS kpi_name
       FROM kpi_assignments ka
       JOIN kpis k ON k.id = ka.kpi_id
       WHERE ka.user_id = ANY($1)
       ORDER BY k.name`,
      [leaderIds],
    )
    assignments = assignmentsResult.rows

    const skillsResult = await pool.query(
      'SELECT user_id, id, name, rating FROM employee_skills WHERE user_id = ANY($1) ORDER BY name',
      [leaderIds],
    )
    skills = skillsResult.rows

    const employeeCountResult = await pool.query(
      'SELECT leader_id, COUNT(*) FROM users WHERE role = \'employee\' AND leader_id = ANY($1) GROUP BY leader_id',
      [leaderIds],
    )
    employeeCounts = new Map(employeeCountResult.rows.map((r) => [r.leader_id, Number(r.count)]))
  }

  const leaders = leadersResult.rows.map((leader) => {
    const ownAssignments = assignments.filter((a) => a.user_id === leader.id)
    return {
      ...leader,
      employeeCount: employeeCounts.get(leader.id) || 0,
      kpis: ownAssignments.map((a) => ({
        id: a.kpi_id,
        name: a.kpi_name,
        kpiType: a.kpi_type,
        status: a.status,
        progressPercent: a.progress_percent,
        endDate: a.end_date,
      })),
      ...summarizeAssignments(ownAssignments),
      skills: skills.filter((s) => s.user_id === leader.id),
    }
  })

  return <LeadersBoardView leaders={leaders} />
}
