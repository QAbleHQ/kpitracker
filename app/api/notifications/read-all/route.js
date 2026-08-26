import { NextResponse } from 'next/server'
import { pool } from '../../../../lib/db.js'
import { withAuth } from '../../../../lib/withAuth.js'

export const POST = withAuth(async (req, ctx, actor) => {
  await pool.query('UPDATE notifications SET read_at = now() WHERE recipient_id = $1 AND read_at IS NULL', [
    actor.sub,
  ])
  return NextResponse.json({ message: 'All marked as read' })
})
