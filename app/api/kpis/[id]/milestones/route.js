import { NextResponse } from 'next/server'
import { pool } from '../../../../../lib/db.js'
import { withAuth } from '../../../../../lib/withAuth.js'
import { copyMilestoneTemplatesToAssignment } from '../../../../../lib/milestones.js'
import { logActivity } from '../../../../../lib/activity.js'

async function canManageKpi(kpiId, actor) {
  if (actor.role === 'admin') return true
  const result = await pool.query('SELECT id FROM kpis WHERE id = $1 AND created_by = $2', [kpiId, actor.sub])
  return Boolean(result.rows[0])
}

export const POST = withAuth(
  async (req, { params }, actor) => {
    const kpiId = Number(params.id)
    if (!(await canManageKpi(kpiId, actor))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    const { title } = await req.json()
    if (!title) {
      return NextResponse.json({ error: 'title is required' }, { status: 400 })
    }

    const result = await pool.query('INSERT INTO milestones (kpi_id, title) VALUES ($1, $2) RETURNING *', [
      kpiId,
      title,
    ])

    const assigneesResult = await pool.query('SELECT user_id FROM kpi_assignments WHERE kpi_id = $1', [kpiId])
    for (const { user_id } of assigneesResult.rows) {
      await copyMilestoneTemplatesToAssignment(kpiId, user_id)
      await logActivity({ userId: user_id, action: 'milestone_added', description: `New milestone "${title}" added`, kpiId })
    }

    return NextResponse.json({ milestone: result.rows[0] }, { status: 201 })
  },
  { roles: ['leader', 'manager', 'admin'] },
)
