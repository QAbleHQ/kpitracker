import { NextResponse } from 'next/server'
import { pool } from '../../../lib/db.js'
import { withAuth } from '../../../lib/withAuth.js'

const SKILL_SELECT = `SELECT s.id, s.name, s.type, s.user_id, s.created_by, s.created_at,
  u.name AS employee_name, u.email AS employee_email
  FROM skills s
  LEFT JOIN users u ON u.id = s.user_id`

const VALID_TYPES = ['soft', 'hard']

export const GET = withAuth(async (req, ctx, actor) => {
  let result
  if (actor.role === 'admin' || actor.role === 'manager') {
    result = await pool.query(`${SKILL_SELECT} ORDER BY s.created_at DESC`)
  } else {
    result = await pool.query(`${SKILL_SELECT} WHERE s.created_by = $1 ORDER BY s.created_at DESC`, [actor.sub])
  }
  return NextResponse.json({ skills: result.rows })
})

export const POST = withAuth(
  async (req, ctx, actor) => {
    const { name, type } = await req.json()
    if (!name) {
      return NextResponse.json({ error: 'name is required' }, { status: 400 })
    }
    if (!VALID_TYPES.includes(type)) {
      return NextResponse.json({ error: 'type must be soft or hard' }, { status: 400 })
    }

    const result = await pool.query(
      `INSERT INTO skills (name, type, created_by) VALUES ($1, $2, $3) RETURNING *`,
      [name, type, actor.sub],
    )

    return NextResponse.json({ skill: result.rows[0] }, { status: 201 })
  },
  { roles: ['leader', 'admin'] },
)
