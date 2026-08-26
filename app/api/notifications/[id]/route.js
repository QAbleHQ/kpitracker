import { NextResponse } from 'next/server'
import { pool } from '../../../../lib/db.js'
import { withAuth } from '../../../../lib/withAuth.js'

export const PATCH = withAuth(async (req, { params }, actor) => {
  const id = Number(params.id)
  const result = await pool.query(
    'UPDATE notifications SET read_at = now() WHERE id = $1 AND recipient_id = $2 AND read_at IS NULL RETURNING id',
    [id, actor.sub],
  )
  if (!result.rows[0]) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  return NextResponse.json({ message: 'Marked as read' })
})
