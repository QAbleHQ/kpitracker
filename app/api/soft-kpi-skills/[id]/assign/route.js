import { NextResponse } from 'next/server'
import { pool } from '../../../../../lib/db.js'
import { withAuth } from '../../../../../lib/withAuth.js'
import { copyMilestoneTemplatesToAssignment } from '../../../../../lib/milestones.js'
import { logActivity } from '../../../../../lib/activity.js'

export const PATCH = withAuth(
  async (req, { params }, actor) => {
    const id = Number(params.id)
    const itemResult =
      actor.role === 'admin'
        ? await pool.query("SELECT id FROM kpis WHERE id = $1 AND kpi_type = 'soft'", [id])
        : await pool.query(
            // A leader may also act on an item their own manager created (manager_id is null,
            // and thus never matches, for anyone who isn't a leader).
            `SELECT id FROM kpis WHERE id = $1 AND kpi_type = 'soft'
             AND (created_by = $2 OR created_by = $3 OR EXISTS (SELECT 1 FROM kpi_assignments WHERE kpi_id = $1 AND user_id = $2))`,
            [id, actor.sub, actor.role === 'leader' ? actor.manager_id : null],
          )
    if (!itemResult.rows[0]) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    const { employeeIds, startDate, endDate } = await req.json()
    const ids = Array.isArray(employeeIds) ? [...new Set(employeeIds.map(Number))] : []

    // The actor's full assignable universe -- not just the submitted ids -- so the save below
    // can be scoped to it. This item can carry assignees outside this actor's own reach (e.g. a
    // leader viewing one their manager also assigned directly to other leaders); this actor
    // must never see, submit, or delete those, even by omission.
    const scopeResult =
      actor.role === 'admin'
        ? await pool.query("SELECT id FROM users WHERE role IN ('employee', 'leader')")
        : actor.role === 'manager'
          ? await pool.query(
              `SELECT id FROM users WHERE
                 (role = 'leader' AND manager_id = $1)
                 OR (role = 'employee' AND leader_id IN (SELECT id FROM users WHERE role = 'leader' AND manager_id = $1))`,
              [actor.sub],
            )
          : await pool.query(
              // A leader can only assign to their own direct-report employees -- never
              // another leader, even a peer under the same manager.
              `SELECT id FROM users WHERE role = 'employee' AND leader_id = $1`,
              [actor.sub],
            )
    const scopeIds = scopeResult.rows.map((r) => r.id)
    const scopeSet = new Set(scopeIds)

    if (!ids.every((eid) => scopeSet.has(eid))) {
      return NextResponse.json({ error: 'One or more assignees not found' }, { status: 400 })
    }

    const existingResult = await pool.query('SELECT user_id FROM kpi_assignments WHERE kpi_id = $1', [id])
    const existingIds = new Set(existingResult.rows.map((r) => r.user_id).filter((eid) => scopeSet.has(eid)))

    // Scoped to the actor's own assignable universe -- an existing assignee outside it (a
    // manager-assigned peer leader, say) is left completely untouched by this save.
    await pool.query('DELETE FROM kpi_assignments WHERE kpi_id = $1 AND user_id = ANY($2)', [id, scopeIds])
    for (const employeeId of ids) {
      await pool.query(
        'INSERT INTO kpi_assignments (kpi_id, user_id, start_date, end_date) VALUES ($1, $2, $3, $4)',
        [id, employeeId, startDate || null, endDate || null],
      )
      await copyMilestoneTemplatesToAssignment(id, employeeId)
      if (!existingIds.has(employeeId)) {
        await logActivity({
          userId: employeeId,
          action: 'assigned',
          description: 'Assigned to this Soft KPI Skill',
          kpiId: id,
        })
      }
    }
    const keptIds = new Set(ids)
    for (const employeeId of existingIds) {
      if (!keptIds.has(employeeId)) {
        await logActivity({
          userId: employeeId,
          action: 'unassigned',
          description: 'Removed from this Soft KPI Skill',
          kpiId: id,
        })
      }
    }

    const assignees = await pool.query(
      `SELECT u.id, u.name, u.email,
              to_char(ka.start_date, 'YYYY-MM-DD') AS start_date, to_char(ka.end_date, 'YYYY-MM-DD') AS end_date
       FROM kpi_assignments ka JOIN users u ON u.id = ka.user_id
       WHERE ka.kpi_id = $1 ORDER BY u.name`,
      [id],
    )

    return NextResponse.json({ assignees: assignees.rows })
  },
  { roles: ['leader', 'manager', 'admin'] },
)
