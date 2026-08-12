import { NextResponse } from 'next/server'
import { pool } from '../../../../../lib/db.js'
import { withAuth } from '../../../../../lib/withAuth.js'

const SELECT_COMMENT = `SELECT c.id, c.body, c.created_at,
  u.id AS author_id, u.name AS author_name, u.email AS author_email, u.role AS author_role
  FROM kpi_comments c JOIN users u ON u.id = c.user_id`

function toComment(row) {
  return {
    id: row.id,
    body: row.body,
    createdAt: row.created_at,
    author: { id: row.author_id, name: row.author_name, email: row.author_email, role: row.author_role },
  }
}

async function resolveSubjectUserId(kpiId, actor, requestedSubjectUserId) {
  const subjectUserId = requestedSubjectUserId ? Number(requestedSubjectUserId) : actor.sub
  if (!subjectUserId || Number.isNaN(subjectUserId)) return null

  if (subjectUserId !== actor.sub) {
    // Viewing someone else's thread requires oversight of this KPI (its creator, or admin/manager).
    const kpiResult = await pool.query('SELECT created_by FROM kpis WHERE id = $1', [kpiId])
    const kpi = kpiResult.rows[0]
    if (!kpi) return null
    const isOwner = kpi.created_by === actor.sub
    const isPrivileged = actor.role === 'admin' || actor.role === 'manager' || isOwner
    if (!isPrivileged) return null
  }

  const assignResult = await pool.query('SELECT 1 FROM kpi_assignments WHERE kpi_id = $1 AND user_id = $2', [
    kpiId,
    subjectUserId,
  ])
  return assignResult.rows.length > 0 ? subjectUserId : null
}

export const GET = withAuth(async (req, { params }, actor) => {
  const kpiId = Number(params.id)
  const requestedSubjectUserId = req.nextUrl.searchParams.get('employeeId')
  const subjectUserId = await resolveSubjectUserId(kpiId, actor, requestedSubjectUserId)
  if (!subjectUserId) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const result = await pool.query(
    `${SELECT_COMMENT} WHERE c.kpi_id = $1 AND c.subject_user_id = $2 ORDER BY c.created_at ASC`,
    [kpiId, subjectUserId],
  )
  return NextResponse.json({ comments: result.rows.map(toComment) })
})

export const POST = withAuth(async (req, { params }, actor) => {
  const kpiId = Number(params.id)
  const { body, employeeId } = await req.json()
  const subjectUserId = await resolveSubjectUserId(kpiId, actor, employeeId)
  if (!subjectUserId) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  if (typeof body !== 'string' || body.trim() === '') {
    return NextResponse.json({ error: 'Comment cannot be empty' }, { status: 400 })
  }

  const inserted = await pool.query(
    'INSERT INTO kpi_comments (kpi_id, user_id, subject_user_id, body) VALUES ($1, $2, $3, $4) RETURNING id',
    [kpiId, actor.sub, subjectUserId, body.trim()],
  )

  const result = await pool.query(`${SELECT_COMMENT} WHERE c.id = $1`, [inserted.rows[0].id])
  return NextResponse.json({ comment: toComment(result.rows[0]) }, { status: 201 })
})
