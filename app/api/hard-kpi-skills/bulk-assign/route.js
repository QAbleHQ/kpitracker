import { NextResponse } from 'next/server'
import { pool } from '../../../../lib/db.js'
import { withAuth } from '../../../../lib/withAuth.js'
import { copyMilestoneTemplatesToAssignment } from '../../../../lib/milestones.js'
import { logActivity } from '../../../../lib/activity.js'

const MAX_ITEMS = 5
const MAX_EMPLOYEES = 10

export const PATCH = withAuth(
  async (req, ctx, actor) => {
    const { kpiIds, employeeIds, startDate, endDate } = await req.json()
    const kIds = Array.isArray(kpiIds) ? [...new Set(kpiIds.map(Number))] : []
    const eIds = Array.isArray(employeeIds) ? [...new Set(employeeIds.map(Number))] : []

    if (kIds.length === 0 || eIds.length === 0) {
      return NextResponse.json({ error: 'Select at least one item and one employee' }, { status: 400 })
    }
    if (kIds.length > MAX_ITEMS) {
      return NextResponse.json({ error: `You can select up to ${MAX_ITEMS} items` }, { status: 400 })
    }
    if (eIds.length > MAX_EMPLOYEES) {
      return NextResponse.json({ error: `You can select up to ${MAX_EMPLOYEES} employees` }, { status: 400 })
    }

    const itemResult =
      actor.role === 'admin'
        ? await pool.query("SELECT id FROM kpis WHERE id = ANY($1) AND kpi_type = 'hard'", [kIds])
        : await pool.query(
            // A leader may also act on an item their own manager created (manager_id is null,
            // and thus never matches, for anyone who isn't a leader).
            `SELECT id FROM kpis WHERE id = ANY($1) AND kpi_type = 'hard'
             AND (created_by = $2 OR created_by = $3 OR id IN (SELECT kpi_id FROM kpi_assignments WHERE user_id = $2))`,
            [kIds, actor.sub, actor.role === 'leader' ? actor.manager_id : null],
          )
    if (itemResult.rows.length !== kIds.length) {
      return NextResponse.json({ error: 'One or more items not found' }, { status: 400 })
    }

    const targetResult =
      actor.role === 'admin'
        ? await pool.query("SELECT id FROM users WHERE id = ANY($1) AND role IN ('employee', 'leader')", [eIds])
        : actor.role === 'manager'
          ? await pool.query(
              `SELECT id FROM users WHERE id = ANY($1) AND (
                 (role = 'leader' AND manager_id = $2)
                 OR (role = 'employee' AND leader_id IN (SELECT id FROM users WHERE role = 'leader' AND manager_id = $2))
               )`,
              [eIds, actor.sub],
            )
          : await pool.query(
              // A leader can only assign to their own direct-report employees -- never
              // another leader, even a peer under the same manager.
              `SELECT id FROM users WHERE id = ANY($1) AND role = 'employee' AND leader_id = $2`,
              [eIds, actor.sub],
            )
    if (targetResult.rows.length !== eIds.length) {
      return NextResponse.json({ error: 'One or more assignees not found' }, { status: 400 })
    }

    for (const kpiId of kIds) {
      for (const employeeId of eIds) {
        const insertResult = await pool.query(
          `INSERT INTO kpi_assignments (kpi_id, user_id, start_date, end_date) VALUES ($1, $2, $3, $4)
           ON CONFLICT DO NOTHING RETURNING kpi_id`,
          [kpiId, employeeId, startDate || null, endDate || null],
        )
        await copyMilestoneTemplatesToAssignment(kpiId, employeeId)
        if (insertResult.rows.length > 0) {
          await logActivity({
            userId: employeeId,
            action: 'assigned',
            description: 'Assigned to this Hard KPI Skill',
            kpiId,
          })
        }
      }
    }

    return NextResponse.json({ message: 'Assigned', kpiCount: kIds.length, employeeCount: eIds.length })
  },
  { roles: ['leader', 'manager', 'admin'] },
)
