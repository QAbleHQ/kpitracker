import { NextResponse } from 'next/server'
import { pool } from '../../../../../lib/db.js'
import { withAuth } from '../../../../../lib/withAuth.js'
import { logActivity } from '../../../../../lib/activity.js'

const VALID_STATUSES = ['not_started', 'in_progress', 'done']

export const PATCH = withAuth(
  async (req, { params }, actor) => {
    const kpiId = Number(params.id)
    const { status, progressPercent, notes, employeeId } = await req.json()

    if (!VALID_STATUSES.includes(status)) {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 })
    }
    const percent = Number(progressPercent)
    if (!Number.isInteger(percent) || percent < 0 || percent > 100) {
      return NextResponse.json({ error: 'progressPercent must be an integer between 0 and 100' }, { status: 400 })
    }

    const targetUserId = actor.role === 'admin' ? Number(employeeId) : actor.sub
    if (!targetUserId || Number.isNaN(targetUserId)) {
      return NextResponse.json({ error: 'employeeId is required' }, { status: 400 })
    }

    const result = await pool.query(
      `UPDATE kpi_assignments SET status = $1, progress_percent = $2, notes = $3
       WHERE kpi_id = $4 AND user_id = $5 RETURNING *`,
      [status, percent, notes ?? null, kpiId, targetUserId],
    )

    if (!result.rows[0]) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    await logActivity({
      userId: targetUserId,
      action: 'progress_update',
      description: `Updated progress to ${percent}% (${status.replace('_', ' ')})`,
      kpiId,
    })

    return NextResponse.json({ assignment: result.rows[0] })
  },
  { roles: ['employee', 'leader', 'manager', 'admin'] },
)
