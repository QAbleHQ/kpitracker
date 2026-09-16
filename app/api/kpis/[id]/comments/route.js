import { NextResponse } from 'next/server'
import { pool } from '../../../../../lib/db.js'
import { withAuth } from '../../../../../lib/withAuth.js'
import { canTag } from '../../../../../lib/notifications.js'
import { logActivity } from '../../../../../lib/activity.js'
import { isAssignmentLocked } from '../../../../../lib/kpiLock.js'

const SELECT_COMMENT = `SELECT c.id, c.body, c.created_at, c.is_system,
  u.id AS author_id, u.name AS author_name, u.email AS author_email, u.role AS author_role,
  COALESCE(
    (SELECT json_agg(json_build_object('id', tu.id, 'name', tu.name, 'email', tu.email) ORDER BY tu.name)
     FROM notifications n JOIN users tu ON tu.id = n.recipient_id WHERE n.comment_id = c.id),
    '[]'
  ) AS tagged_users
  FROM kpi_comments c JOIN users u ON u.id = c.user_id`

function toComment(row) {
  return {
    id: row.id,
    body: row.body,
    createdAt: row.created_at,
    isSystem: row.is_system,
    author: { id: row.author_id, name: row.author_name, email: row.author_email, role: row.author_role },
    taggedUsers: row.tagged_users,
  }
}

async function resolveSubjectUserId(kpiId, actor, requestedSubjectUserId) {
  const subjectUserId = requestedSubjectUserId ? Number(requestedSubjectUserId) : actor.sub
  if (!subjectUserId || Number.isNaN(subjectUserId)) return null

  if (subjectUserId !== actor.sub) {
    // Viewing someone else's thread requires oversight of this KPI: its creator, admin/manager,
    // or (for a leader) the subject being one of their own direct reports on a shared KPI they
    // didn't personally create.
    const kpiResult = await pool.query('SELECT created_by FROM kpis WHERE id = $1', [kpiId])
    const kpi = kpiResult.rows[0]
    if (!kpi) return null
    const isOwner = kpi.created_by === actor.sub
    let isPrivileged = actor.role === 'admin' || isOwner
    if (!isPrivileged && actor.role === 'manager') {
      // A manager only has oversight of subjects in their own hierarchy -- never another
      // manager's team just because they're "a manager".
      const scopeResult = await pool.query(
        `SELECT 1 FROM users WHERE id = $1 AND (
           (role = 'leader' AND manager_id = $2)
           OR (role = 'employee' AND leader_id IN (SELECT id FROM users WHERE role = 'leader' AND manager_id = $2))
         )`,
        [subjectUserId, actor.sub],
      )
      isPrivileged = scopeResult.rows.length > 0
    }
    if (!isPrivileged && actor.role === 'leader') {
      const subjectResult = await pool.query('SELECT leader_id FROM users WHERE id = $1', [subjectUserId])
      isPrivileged = subjectResult.rows[0]?.leader_id === actor.sub
    }
    if (!isPrivileged) return null
  }

  const assignResult = await pool.query('SELECT 1 FROM kpi_assignments WHERE kpi_id = $1 AND user_id = $2', [
    kpiId,
    subjectUserId,
  ])
  return assignResult.rows.length > 0 ? subjectUserId : null
}

function resolveTrack(value) {
  return value === 'review' ? 'review' : 'self'
}

export const GET = withAuth(async (req, { params }, actor) => {
  const kpiId = Number(params.id)
  const requestedSubjectUserId = req.nextUrl.searchParams.get('employeeId')
  const track = resolveTrack(req.nextUrl.searchParams.get('track'))
  const subjectUserId = await resolveSubjectUserId(kpiId, actor, requestedSubjectUserId)
  if (!subjectUserId) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const result = await pool.query(
    `${SELECT_COMMENT} WHERE c.kpi_id = $1 AND c.subject_user_id = $2 AND c.track = $3 ORDER BY c.created_at ASC`,
    [kpiId, subjectUserId, track],
  )
  return NextResponse.json({ comments: result.rows.map(toComment) })
})

export const POST = withAuth(async (req, { params }, actor) => {
  const kpiId = Number(params.id)
  const { body, employeeId, taggedUserIds, track: requestedTrack } = await req.json()
  const track = resolveTrack(requestedTrack)
  const subjectUserId = await resolveSubjectUserId(kpiId, actor, employeeId)
  if (!subjectUserId) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  // The assessment thread is the reviewer's -- the person being assessed can read it but not
  // post into it (they can still comment on their own self-progress thread).
  if (track === 'review' && actor.sub === subjectUserId) {
    return NextResponse.json({ error: 'You can only view this thread' }, { status: 403 })
  }

  // Once the assignment's end date has passed, the subject loses their own voice in the
  // self-progress thread too -- their reviewer (and anyone else with oversight) can still post
  // there, only the person whose timeline ended cannot.
  if (track === 'self' && actor.sub === subjectUserId && actor.role !== 'admin' && (await isAssignmentLocked(kpiId, subjectUserId))) {
    return NextResponse.json(
      { error: "This KPI's timeline has ended -- you can no longer comment here." },
      { status: 403 },
    )
  }

  if (typeof body !== 'string' || body.trim() === '') {
    return NextResponse.json({ error: 'Comment cannot be empty' }, { status: 400 })
  }

  // De-dupe and drop anything falsy before checking permission, so a stale/tampered id can't
  // sneak through.
  const requestedTagIds = Array.isArray(taggedUserIds)
    ? [...new Set(taggedUserIds.map(Number).filter((id) => Number.isInteger(id)))]
    : []

  for (const targetId of requestedTagIds) {
    if (!(await canTag(actor.sub, targetId, subjectUserId))) {
      return NextResponse.json({ error: 'You can only tag people in your reporting line' }, { status: 400 })
    }
  }

  const inserted = await pool.query(
    'INSERT INTO kpi_comments (kpi_id, user_id, subject_user_id, body, track) VALUES ($1, $2, $3, $4, $5) RETURNING id',
    [kpiId, actor.sub, subjectUserId, body.trim(), track],
  )
  const commentId = inserted.rows[0].id

  await logActivity({ userId: actor.sub, action: 'comment', description: 'Added a comment', kpiId })

  for (const targetId of requestedTagIds) {
    await pool.query(
      `INSERT INTO notifications (recipient_id, actor_id, comment_id, kpi_id, subject_user_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [targetId, actor.sub, commentId, kpiId, subjectUserId],
    )
  }

  const result = await pool.query(`${SELECT_COMMENT} WHERE c.id = $1`, [commentId])
  return NextResponse.json({ comment: toComment(result.rows[0]) }, { status: 201 })
})
