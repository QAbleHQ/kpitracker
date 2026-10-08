import { NextResponse } from 'next/server'
import { pool } from '../../../../../lib/db.js'
import { withAuth } from '../../../../../lib/withAuth.js'
import { getAssignableUsers } from '../../../../../lib/assignableUsers.js'
import { recomputeAssignmentProgress } from '../../../../../lib/milestones.js'
import { logActivity } from '../../../../../lib/activity.js'

// Same reach as assigning the KPI itself: its creator, a leader on their manager's KPI, anyone
// already assigned to it, or an admin. Only the KPI's own template milestones (user_id IS NULL).
async function loadTemplate(milestoneId, actor) {
  const result = await pool.query(
    `SELECT m.id, m.kpi_id, m.title FROM milestones m
     JOIN kpis k ON k.id = m.kpi_id
     WHERE m.id = $1 AND m.user_id IS NULL AND k.kpi_type IS NULL
       AND ($2 = 'admin' OR k.created_by = $3 OR k.created_by = $4
            OR EXISTS (SELECT 1 FROM kpi_assignments ka WHERE ka.kpi_id = k.id AND ka.user_id = $3))`,
    [milestoneId, actor.role, actor.sub, actor.role === 'leader' ? actor.manager_id : null],
  )
  return result.rows[0]
}

async function currentState(template) {
  const milestoneAssignees = await pool.query(
    `SELECT u.id, u.name, u.email FROM milestones m JOIN users u ON u.id = m.user_id
     WHERE m.source_milestone_id = $1
       AND EXISTS (SELECT 1 FROM kpi_assignments ka WHERE ka.kpi_id = m.kpi_id AND ka.user_id = m.user_id)
     ORDER BY u.name`,
    [template.id],
  )
  const kpiAssignees = await pool.query(
    `SELECT u.id, u.name, u.email,
            to_char(ka.start_date, 'YYYY-MM-DD') AS start_date, to_char(ka.end_date, 'YYYY-MM-DD') AS end_date
     FROM kpi_assignments ka JOIN users u ON u.id = ka.user_id
     WHERE ka.kpi_id = $1 ORDER BY u.name`,
    [template.kpi_id],
  )
  return { milestoneAssignees: milestoneAssignees.rows, kpiAssignees: kpiAssignees.rows }
}

// Sets who holds THIS milestone, within the actor's own assignable reach. Everyone else -- people
// outside that reach, and every other milestone's assignees -- is left untouched. Being given a
// milestone also puts the person on the KPI (with the dates below if they weren't already on it);
// losing their last milestone takes them off the KPI again.
export const PATCH = withAuth(
  async (req, { params }, actor) => {
    const milestoneId = Number(params.id)
    const template = await loadTemplate(milestoneId, actor)
    if (!template) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    const { userIds, startDate, endDate, updateExistingDates } = await req.json()
    const ids = Array.isArray(userIds) ? [...new Set(userIds.map(Number))] : []

    const scopeSet = new Set((await getAssignableUsers(actor)).map((u) => u.id))
    if (!ids.every((id) => scopeSet.has(id))) {
      return NextResponse.json({ error: 'One or more assignees not found' }, { status: 400 })
    }

    // Only real assignees hold a milestone -- a leftover copy from someone who's no longer on the
    // KPI is ignored here (and cleared below if they're ever added back).
    const holdersResult = await pool.query(
      `SELECT m.user_id FROM milestones m
       WHERE m.source_milestone_id = $1 AND m.user_id IS NOT NULL
         AND EXISTS (SELECT 1 FROM kpi_assignments ka WHERE ka.kpi_id = m.kpi_id AND ka.user_id = m.user_id)`,
      [milestoneId],
    )
    const holderSet = new Set(holdersResult.rows.map((r) => r.user_id))
    const selected = new Set(ids)
    const toAdd = ids.filter((id) => !holderSet.has(id))
    const toRemove = [...holderSet].filter((id) => scopeSet.has(id) && !selected.has(id))
    const kept = ids.filter((id) => holderSet.has(id))

    for (const userId of toAdd) {
      const inserted = await pool.query(
        `INSERT INTO kpi_assignments (kpi_id, user_id, start_date, end_date) VALUES ($1, $2, $3, $4)
         ON CONFLICT DO NOTHING RETURNING kpi_id`,
        [template.kpi_id, userId, startDate || null, endDate || null],
      )
      if (inserted.rows.length > 0) {
        // Newly on the KPI: any milestone copies they still have are leftovers, not assignments.
        await pool.query('DELETE FROM milestones WHERE kpi_id = $1 AND user_id = $2', [template.kpi_id, userId])
        await logActivity({ userId, action: 'assigned', description: 'Assigned to this KPI', kpiId: template.kpi_id })
      }
      await pool.query(
        `INSERT INTO milestones (kpi_id, title, progress_percent, user_id, source_milestone_id) VALUES ($1, $2, 0, $3, $4)`,
        [template.kpi_id, template.title, userId, milestoneId],
      )
      await recomputeAssignmentProgress(template.kpi_id, userId)
      await logActivity({
        userId,
        action: 'milestone_added',
        description: `Milestone "${template.title}" assigned to you`,
        kpiId: template.kpi_id,
      })
    }

    // Dates are per person for the whole KPI, shared by all their milestones -- so people already
    // on it keep theirs unless the actor edited the dates in this save.
    if (updateExistingDates && kept.length > 0) {
      await pool.query(
        'UPDATE kpi_assignments SET start_date = $3, end_date = $4 WHERE kpi_id = $1 AND user_id = ANY($2)',
        [template.kpi_id, kept, startDate || null, endDate || null],
      )
    }

    if (toRemove.length > 0) {
      await pool.query('DELETE FROM milestones WHERE source_milestone_id = $1 AND user_id = ANY($2)', [
        milestoneId,
        toRemove,
      ])
      for (const userId of toRemove) {
        await logActivity({
          userId,
          action: 'milestone_removed',
          description: `Milestone "${template.title}" removed`,
          kpiId: template.kpi_id,
        })
        const remaining = await pool.query('SELECT 1 FROM milestones WHERE kpi_id = $1 AND user_id = $2 LIMIT 1', [
          template.kpi_id,
          userId,
        ])
        if (remaining.rows.length === 0) {
          await pool.query('DELETE FROM kpi_assignments WHERE kpi_id = $1 AND user_id = $2', [template.kpi_id, userId])
          await logActivity({ userId, action: 'unassigned', description: 'Removed from this KPI', kpiId: template.kpi_id })
        } else {
          await recomputeAssignmentProgress(template.kpi_id, userId)
        }
      }
    }

    return NextResponse.json(await currentState(template))
  },
  { roles: ['leader', 'manager', 'admin'] },
)
