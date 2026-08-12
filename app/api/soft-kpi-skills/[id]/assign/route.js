import { NextResponse } from 'next/server'
import { pool } from '../../../../../lib/db.js'
import { withAuth } from '../../../../../lib/withAuth.js'
import { copyMilestoneTemplatesToAssignment } from '../../../../../lib/milestones.js'

export const PATCH = withAuth(
  async (req, { params }, actor) => {
    const id = Number(params.id)
    const itemResult =
      actor.role === 'admin'
        ? await pool.query("SELECT id FROM kpis WHERE id = $1 AND kpi_type = 'soft'", [id])
        : await pool.query(
            `SELECT id FROM kpis WHERE id = $1 AND kpi_type = 'soft'
             AND (created_by = $2 OR EXISTS (SELECT 1 FROM kpi_assignments WHERE kpi_id = $1 AND user_id = $2))`,
            [id, actor.sub],
          )
    if (!itemResult.rows[0]) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    const { employeeIds } = await req.json()
    const ids = Array.isArray(employeeIds) ? [...new Set(employeeIds.map(Number))] : []

    if (ids.length > 0) {
      const targetResult =
        actor.role === 'admin'
          ? await pool.query("SELECT id FROM users WHERE id = ANY($1) AND role IN ('employee', 'leader')", [ids])
          : actor.role === 'manager'
            ? await pool.query(
                `SELECT id FROM users WHERE id = ANY($1) AND (
                   (role = 'leader' AND manager_id = $2)
                   OR (role = 'employee' AND leader_id IN (SELECT id FROM users WHERE role = 'leader' AND manager_id = $2))
                 )`,
                [ids, actor.sub],
              )
            : await pool.query("SELECT id FROM users WHERE id = ANY($1) AND role = 'employee' AND created_by = $2", [
                ids,
                actor.sub,
              ])
      if (targetResult.rows.length !== ids.length) {
        return NextResponse.json({ error: 'One or more assignees not found' }, { status: 400 })
      }
    }

    await pool.query('DELETE FROM kpi_assignments WHERE kpi_id = $1', [id])
    for (const employeeId of ids) {
      await pool.query('INSERT INTO kpi_assignments (kpi_id, user_id) VALUES ($1, $2)', [id, employeeId])
      await copyMilestoneTemplatesToAssignment(id, employeeId)
    }

    const assignees = await pool.query(
      `SELECT u.id, u.name, u.email FROM kpi_assignments ka JOIN users u ON u.id = ka.user_id
       WHERE ka.kpi_id = $1 ORDER BY u.name`,
      [id],
    )

    return NextResponse.json({ assignees: assignees.rows })
  },
  { roles: ['leader', 'manager', 'admin'] },
)
