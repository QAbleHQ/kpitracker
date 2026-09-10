import { redirect } from 'next/navigation'
import { getSession } from '../../../lib/session.js'
import { pool } from '../../../lib/db.js'
import SoftKpiSkillsView from './soft-kpi-skills-view.jsx'

export default async function SoftKpiSkillsPage() {
  const session = await getSession()
  if (!session) redirect('/login')

  const userResult = await pool.query('SELECT id, role, manager_id FROM users WHERE id = $1', [session.sub])
  const user = userResult.rows[0]
  if (!user) redirect('/login')
  if (!['leader', 'manager', 'admin'].includes(user.role)) redirect('/dashboard')

  const isAdmin = user.role === 'admin'

  const itemsResult = isAdmin
    ? await pool.query(
        `SELECT k.id, k.name, k.description,
                to_char(k.start_date, 'YYYY-MM-DD') AS start_date, to_char(k.end_date, 'YYYY-MM-DD') AS end_date,
                k.status, k.progress_percent, k.notes, k.created_by, k.created_at, k.updated_at
         FROM kpis k
         WHERE k.kpi_type = 'soft'
         ORDER BY k.created_at DESC`,
      )
    : user.role === 'leader'
      ? await pool.query(
          // A leader sees their own items plus every item their manager created, so they can
          // assign the manager's items down to their own employees too.
          `SELECT k.id, k.name, k.description,
                  to_char(k.start_date, 'YYYY-MM-DD') AS start_date, to_char(k.end_date, 'YYYY-MM-DD') AS end_date,
                  k.status, k.progress_percent, k.notes, k.created_by, k.created_at, k.updated_at
           FROM kpis k
           WHERE (k.created_by = $1 OR k.created_by = $2) AND k.kpi_type = 'soft' ORDER BY k.created_at DESC`,
          [user.id, user.manager_id],
        )
      : await pool.query(
          `SELECT k.id, k.name, k.description,
                  to_char(k.start_date, 'YYYY-MM-DD') AS start_date, to_char(k.end_date, 'YYYY-MM-DD') AS end_date,
                  k.status, k.progress_percent, k.notes, k.created_by, k.created_at, k.updated_at
           FROM kpis k
           WHERE k.created_by = $1 AND k.kpi_type = 'soft' ORDER BY k.created_at DESC`,
          [user.id],
        )

  const itemIds = itemsResult.rows.map((k) => k.id)
  let milestones = []
  let assignments = []
  if (itemIds.length > 0) {
    const milestonesResult = await pool.query(
      'SELECT id, kpi_id, title, progress_percent FROM milestones WHERE kpi_id = ANY($1) AND user_id IS NULL ORDER BY id',
      [itemIds],
    )
    milestones = milestonesResult.rows

    const assignmentsResult = await pool.query(
      `SELECT ka.kpi_id, ka.status, ka.progress_percent, u.id, u.name, u.email,
              to_char(ka.start_date, 'YYYY-MM-DD') AS start_date, to_char(ka.end_date, 'YYYY-MM-DD') AS end_date
       FROM kpi_assignments ka
       JOIN users u ON u.id = ka.user_id
       WHERE ka.kpi_id = ANY($1) ORDER BY u.name`,
      [itemIds],
    )
    assignments = assignmentsResult.rows
  }
  const items = itemsResult.rows.map((item) => {
    const itemAssignments = assignments.filter((a) => a.kpi_id === item.id)
    const avgProgress = itemAssignments.length
      ? Math.round(itemAssignments.reduce((sum, a) => sum + a.progress_percent, 0) / itemAssignments.length)
      : 0
    return {
      ...item,
      milestones: milestones.filter((m) => m.kpi_id === item.id),
      assignees: itemAssignments.map((a) => ({
        id: a.id,
        name: a.name,
        email: a.email,
        start_date: a.start_date,
        end_date: a.end_date,
      })),
      avgProgress,
    }
  })

  const employeesResult = isAdmin
    ? await pool.query("SELECT id, name, email, role FROM users WHERE role IN ('employee', 'leader') ORDER BY role, name")
    : user.role === 'manager'
      ? await pool.query(
          `SELECT id, name, email, role FROM users
           WHERE (role = 'leader' AND manager_id = $1)
              OR (role = 'employee' AND leader_id IN (SELECT id FROM users WHERE role = 'leader' AND manager_id = $1))
           ORDER BY role, name`,
          [user.id],
        )
      : await pool.query(
          // A leader's own reports, plus peer leaders under the SAME manager (mirrors the
          // Employees list rule) -- not every leader in the org, and not other managers' leaders.
          `SELECT id, name, email, role FROM users
           WHERE (role = 'employee' AND leader_id = $1)
              OR (role = 'leader' AND id != $1 AND manager_id = $2 AND manager_id IS NOT NULL)
           ORDER BY role, name`,
          [user.id, user.manager_id],
        )

  return <SoftKpiSkillsView items={items} employees={employeesResult.rows} />
}
