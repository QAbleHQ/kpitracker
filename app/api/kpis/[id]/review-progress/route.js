import { NextResponse } from 'next/server'
import { pool } from '../../../../../lib/db.js'
import { withAuth } from '../../../../../lib/withAuth.js'
import { logActivity } from '../../../../../lib/activity.js'
import { postSystemComment } from '../../../../../lib/comments.js'
import { canUpdateReviewerTrack } from '../../../../../lib/reviewer.js'

export const PATCH = withAuth(
  async (req, { params }, actor) => {
    const kpiId = Number(params.id)
    const { employeeId, progressPercent, notes } = await req.json()

    const targetUserId = Number(employeeId)
    if (!targetUserId || Number.isNaN(targetUserId)) {
      return NextResponse.json({ error: 'employeeId is required' }, { status: 400 })
    }

    const percent = Number(progressPercent)
    if (!Number.isInteger(percent) || percent < 0 || percent > 100) {
      return NextResponse.json({ error: 'progressPercent must be an integer between 0 and 100' }, { status: 400 })
    }

    if (!(await canUpdateReviewerTrack(actor, targetUserId))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    // Same rule as the assignee's own track: status always follows progress.
    const status = percent >= 100 ? 'done' : percent > 0 ? 'in_progress' : 'not_started'

    const result = await pool.query(
      `UPDATE kpi_assignments SET reviewer_status = $1, reviewer_progress_percent = $2, reviewer_notes = $3
       WHERE kpi_id = $4 AND user_id = $5 RETURNING *`,
      [status, percent, notes ?? null, kpiId, targetUserId],
    )

    if (!result.rows[0]) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    const description = `Assessed progress at ${percent}% (${status.replace('_', ' ')})`
    await logActivity({ userId: actor.sub, action: 'review_update', description, kpiId })
    await postSystemComment({ kpiId, subjectUserId: targetUserId, authorId: actor.sub, body: description, track: 'review' })

    return NextResponse.json({ assignment: result.rows[0] })
  },
  { roles: ['leader', 'manager', 'admin'] },
)
