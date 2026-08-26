import { NextResponse } from 'next/server'
import { pool } from '../../../lib/db.js'
import { withAuth } from '../../../lib/withAuth.js'
import { canViewActivity } from '../../../lib/activity.js'

export const GET = withAuth(async (req, ctx, actor) => {
  const userId = Number(req.nextUrl.searchParams.get('userId'))
  if (!userId || Number.isNaN(userId)) {
    return NextResponse.json({ error: 'userId is required' }, { status: 400 })
  }

  if (!(await canViewActivity(actor.sub, userId))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const result = await pool.query(
    `SELECT a.id, a.action, a.description, a.created_at, k.name AS kpi_name
     FROM activity_log a
     LEFT JOIN kpis k ON k.id = a.kpi_id
     WHERE a.user_id = $1
     ORDER BY a.created_at DESC
     LIMIT 100`,
    [userId],
  )

  const activity = result.rows.map((row) => ({
    id: row.id,
    action: row.action,
    description: row.description,
    kpiName: row.kpi_name,
    createdAt: row.created_at,
  }))

  return NextResponse.json({ activity })
})
