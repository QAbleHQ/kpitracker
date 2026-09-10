import { NextResponse } from 'next/server'
import { pool } from '../../../../lib/db.js'
import { withAuth } from '../../../../lib/withAuth.js'
import { recomputeAssignmentProgress } from '../../../../lib/milestones.js'
import { logActivity } from '../../../../lib/activity.js'
import { postSystemComment } from '../../../../lib/comments.js'
import { isAssignmentLocked } from '../../../../lib/kpiLock.js'

async function loadMilestoneWithAccess(milestoneId, actor) {
  const result = await pool.query(
    `SELECT m.*, k.created_by FROM milestones m
     JOIN kpis k ON k.id = m.kpi_id
     WHERE m.id = $1`,
    [milestoneId],
  )
  const milestone = result.rows[0]
  if (!milestone) return { milestone: null, canEditTitle: false, canEditProgress: false }

  if (actor.role === 'admin') {
    return { milestone, canEditTitle: true, canEditProgress: milestone.user_id != null }
  }
  if ((actor.role === 'leader' || actor.role === 'manager') && milestone.created_by === actor.sub) {
    // The KPI's creator adjusting an employee's milestone is an oversight action, not the
    // assignee touching their own progress -- the end-date lock doesn't apply here.
    return { milestone, canEditTitle: true, canEditProgress: milestone.user_id != null }
  }
  if (milestone.user_id === actor.sub) {
    const locked = await isAssignmentLocked(milestone.kpi_id, actor.sub)
    return { milestone, canEditTitle: false, canEditProgress: !locked }
  }
  return { milestone: null, canEditTitle: false, canEditProgress: false }
}

export const PATCH = withAuth(
  async (req, { params }, actor) => {
    const milestoneId = Number(params.id)
    const { milestone, canEditTitle, canEditProgress } = await loadMilestoneWithAccess(milestoneId, actor)
    if (!milestone) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    const { title, progressPercent } = await req.json()

    const nextTitle = canEditTitle && typeof title === 'string' && title.trim() ? title : milestone.title

    let nextProgress = milestone.progress_percent
    if (progressPercent !== undefined) {
      if (!canEditProgress) {
        const message =
          milestone.user_id === actor.sub
            ? "This KPI's timeline has ended -- you can no longer update your progress."
            : 'This milestone has no progress to track'
        return NextResponse.json({ error: message }, { status: 400 })
      }
      const percent = Number(progressPercent)
      if (!Number.isInteger(percent) || percent < 0 || percent > 100) {
        return NextResponse.json({ error: 'progressPercent must be an integer between 0 and 100' }, { status: 400 })
      }
      nextProgress = percent
    }

    const result = await pool.query(
      'UPDATE milestones SET title = $1, progress_percent = $2, updated_at = now() WHERE id = $3 RETURNING *',
      [nextTitle, nextProgress, milestoneId],
    )

    // Renaming a template propagates the title to every employee's instance copy of it.
    if (milestone.user_id == null && nextTitle !== milestone.title) {
      await pool.query('UPDATE milestones SET title = $1, updated_at = now() WHERE source_milestone_id = $2', [
        nextTitle,
        milestoneId,
      ])
    }

    if (milestone.user_id != null) {
      await recomputeAssignmentProgress(milestone.kpi_id, milestone.user_id)
      if (progressPercent !== undefined) {
        const description = `Updated milestone "${nextTitle}" to ${nextProgress}%`
        await logActivity({ userId: milestone.user_id, action: 'milestone_update', description, kpiId: milestone.kpi_id })
        await postSystemComment({
          kpiId: milestone.kpi_id,
          subjectUserId: milestone.user_id,
          authorId: actor.sub,
          body: description,
        })
      }
    }

    return NextResponse.json({ milestone: result.rows[0] })
  },
  { roles: ['leader', 'manager', 'employee', 'admin'] },
)

export const DELETE = withAuth(
  async (req, { params }, actor) => {
    const milestoneId = Number(params.id)
    const { milestone, canEditTitle } = await loadMilestoneWithAccess(milestoneId, actor)
    if (!milestone || !canEditTitle) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    if (milestone.user_id == null) {
      const instancesResult = await pool.query('SELECT DISTINCT user_id FROM milestones WHERE source_milestone_id = $1', [
        milestoneId,
      ])
      await pool.query('DELETE FROM milestones WHERE source_milestone_id = $1', [milestoneId])
      await pool.query('DELETE FROM milestones WHERE id = $1', [milestoneId])
      for (const { user_id } of instancesResult.rows) {
        await recomputeAssignmentProgress(milestone.kpi_id, user_id)
        await logActivity({
          userId: user_id,
          action: 'milestone_removed',
          description: `Milestone "${milestone.title}" removed`,
          kpiId: milestone.kpi_id,
        })
      }
    } else {
      await pool.query('DELETE FROM milestones WHERE id = $1', [milestoneId])
      await recomputeAssignmentProgress(milestone.kpi_id, milestone.user_id)
      await logActivity({
        userId: milestone.user_id,
        action: 'milestone_removed',
        description: `Milestone "${milestone.title}" removed`,
        kpiId: milestone.kpi_id,
      })
    }

    return NextResponse.json({ message: 'Deleted' })
  },
  { roles: ['leader', 'manager', 'admin'] },
)
