import { NextResponse } from 'next/server'
import { pool } from '../../../../../lib/db.js'
import { withAuth } from '../../../../../lib/withAuth.js'
import { logActivity } from '../../../../../lib/activity.js'
import { postSystemComment } from '../../../../../lib/comments.js'
import { isAssignmentLocked } from '../../../../../lib/kpiLock.js'

export const PATCH = withAuth(
  async (req, { params }, actor) => {
    const kpiId = Number(params.id)
    const { progressPercent, notes, employeeId } = await req.json()

    const percent = Number(progressPercent)
    if (!Number.isInteger(percent) || percent < 0 || percent > 100) {
      return NextResponse.json({ error: 'progressPercent must be an integer between 0 and 100' }, { status: 400 })
    }
    // Status is always derived from progress, never chosen independently -- the same rule
    // milestone-based KPIs already use in recomputeAssignmentProgress -- so no one can mark a
    // KPI "done" without actually reaching 100%.
    const status = percent >= 100 ? 'done' : percent > 0 ? 'in_progress' : 'not_started'

    const targetUserId = actor.role === 'admin' ? Number(employeeId) : actor.sub
    if (!targetUserId || Number.isNaN(targetUserId)) {
      return NextResponse.json({ error: 'employeeId is required' }, { status: 400 })
    }

    if (actor.role !== 'admin' && (await isAssignmentLocked(kpiId, targetUserId))) {
      return NextResponse.json(
        { error: "This KPI's timeline has ended -- you can no longer update your progress." },
        { status: 403 },
      )
    }

    const result = await pool.query(
      `UPDATE kpi_assignments SET status = $1, progress_percent = $2, notes = $3
       WHERE kpi_id = $4 AND user_id = $5 RETURNING *`,
      [status, percent, notes ?? null, kpiId, targetUserId],
    )

    if (!result.rows[0]) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    const description = `Updated progress to ${percent}% (${status.replace('_', ' ')})`
    await logActivity({ userId: targetUserId, action: 'progress_update', description, kpiId })
    await postSystemComment({ kpiId, subjectUserId: targetUserId, authorId: actor.sub, body: description })

    return NextResponse.json({ assignment: result.rows[0] })
  },
  { roles: ['employee', 'leader', 'manager', 'admin'] },
)
