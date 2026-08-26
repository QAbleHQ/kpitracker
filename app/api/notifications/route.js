import { NextResponse } from 'next/server'
import { pool } from '../../../lib/db.js'
import { withAuth } from '../../../lib/withAuth.js'

export const GET = withAuth(async (req, ctx, actor) => {
  const result = await pool.query(
    `SELECT n.id, n.kpi_id, n.subject_user_id, n.read_at, n.created_at,
            k.name AS kpi_name,
            a.id AS actor_id, a.name AS actor_name, a.email AS actor_email, a.role AS actor_role,
            c.body AS comment_body
     FROM notifications n
     JOIN users a ON a.id = n.actor_id
     JOIN kpis k ON k.id = n.kpi_id
     JOIN kpi_comments c ON c.id = n.comment_id
     WHERE n.recipient_id = $1
     ORDER BY n.created_at DESC
     LIMIT 30`,
    [actor.sub],
  )

  const countResult = await pool.query(
    'SELECT COUNT(*) FROM notifications WHERE recipient_id = $1 AND read_at IS NULL',
    [actor.sub],
  )

  const notifications = result.rows.map((row) => ({
    id: row.id,
    kpiId: row.kpi_id,
    kpiName: row.kpi_name,
    subjectUserId: row.subject_user_id,
    commentBody: row.comment_body,
    readAt: row.read_at,
    createdAt: row.created_at,
    actor: { id: row.actor_id, name: row.actor_name, email: row.actor_email, role: row.actor_role },
  }))

  return NextResponse.json({ notifications, unreadCount: Number(countResult.rows[0].count) })
})
