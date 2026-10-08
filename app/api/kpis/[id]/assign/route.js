import { NextResponse } from 'next/server'
import { pool } from '../../../../../lib/db.js'
import { withAuth } from '../../../../../lib/withAuth.js'
import { logActivity } from '../../../../../lib/activity.js'

export const PATCH = withAuth(
  async (req, { params }, actor) => {
    const kpiId = Number(params.id)
    const kpiResult =
      actor.role === 'admin'
        ? await pool.query('SELECT id FROM kpis WHERE id = $1 AND kpi_type IS NULL', [kpiId])
        : await pool.query(
            // A leader may also act on a KPI their own manager created (manager_id is null,
            // and thus never matches, for anyone who isn't a leader).
            `SELECT id FROM kpis WHERE id = $1 AND kpi_type IS NULL
             AND (created_by = $2 OR created_by = $3 OR EXISTS (SELECT 1 FROM kpi_assignments WHERE kpi_id = $1 AND user_id = $2))`,
            [kpiId, actor.sub, actor.role === 'leader' ? actor.manager_id : null],
          )
    if (!kpiResult.rows[0]) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    const { employeeIds, startDate, endDate, updateExistingDates } = await req.json()
    const ids = Array.isArray(employeeIds) ? [...new Set(employeeIds.map(Number))] : []

    // The actor's full assignable universe -- not just the submitted ids -- so the save below
    // can be scoped to it. A KPI can carry assignees outside this actor's own reach (e.g. a
    // leader viewing a KPI their manager also assigned directly to other leaders); this actor
    // must never see, submit, or delete those, even by omission.
    const scopeResult =
      actor.role === 'admin'
        ? await pool.query("SELECT id FROM users WHERE role IN ('employee', 'leader')")
        : actor.role === 'manager'
          ? await pool.query("SELECT id FROM users WHERE role = 'leader' AND manager_id = $1", [actor.sub])
          : await pool.query(
              // A leader can only assign to their own direct-report employees -- never
              // another leader, even a peer under the same manager.
              `SELECT id FROM users WHERE role = 'employee' AND leader_id = $1`,
              [actor.sub],
            )
    const scopeIds = scopeResult.rows.map((r) => r.id)
    const scopeSet = new Set(scopeIds)

    if (!ids.every((id) => scopeSet.has(id))) {
      return NextResponse.json({ error: 'One or more assignees not found' }, { status: 400 })
    }

    const existingResult = await pool.query('SELECT user_id FROM kpi_assignments WHERE kpi_id = $1', [kpiId])
    const existingSet = new Set(existingResult.rows.map((r) => r.user_id))
    const selected = new Set(ids)
    const toAdd = ids.filter((id) => !existingSet.has(id))
    const kept = ids.filter((id) => existingSet.has(id))
    const toRemove = [...existingSet].filter((id) => scopeSet.has(id) && !selected.has(id))

    // Add and remove only the difference -- never delete and re-create everyone, which would wipe
    // the progress/notes/assessment of people who stay on the KPI. Milestones aren't handed out
    // here either: they're assigned one at a time, per milestone.
    if (toRemove.length > 0) {
      await pool.query('DELETE FROM milestones WHERE kpi_id = $1 AND user_id = ANY($2)', [kpiId, toRemove])
      await pool.query('DELETE FROM kpi_assignments WHERE kpi_id = $1 AND user_id = ANY($2)', [kpiId, toRemove])
      for (const employeeId of toRemove) {
        await logActivity({ userId: employeeId, action: 'unassigned', description: 'Removed from this KPI', kpiId })
      }
    }
    for (const employeeId of toAdd) {
      // Newly on the KPI: milestone copies left from an earlier assignment aren't theirs any more.
      await pool.query('DELETE FROM milestones WHERE kpi_id = $1 AND user_id = $2', [kpiId, employeeId])
      await pool.query('INSERT INTO kpi_assignments (kpi_id, user_id, start_date, end_date) VALUES ($1, $2, $3, $4)', [
        kpiId,
        employeeId,
        startDate || null,
        endDate || null,
      ])
      await logActivity({ userId: employeeId, action: 'assigned', description: 'Assigned to this KPI', kpiId })
    }
    if (updateExistingDates && kept.length > 0) {
      await pool.query('UPDATE kpi_assignments SET start_date = $3, end_date = $4 WHERE kpi_id = $1 AND user_id = ANY($2)', [
        kpiId,
        kept,
        startDate || null,
        endDate || null,
      ])
    }

    const assignees = await pool.query(
      `SELECT u.id, u.name, u.email,
              to_char(ka.start_date, 'YYYY-MM-DD') AS start_date, to_char(ka.end_date, 'YYYY-MM-DD') AS end_date
       FROM kpi_assignments ka JOIN users u ON u.id = ka.user_id
       WHERE ka.kpi_id = $1 ORDER BY u.name`,
      [kpiId],
    )

    return NextResponse.json({ assignees: assignees.rows })
  },
  { roles: ['leader', 'manager', 'admin'] },
)
