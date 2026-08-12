import { NextResponse } from 'next/server'
import { pool } from '../../../../../lib/db.js'
import { withAuth } from '../../../../../lib/withAuth.js'

export const POST = withAuth(
  async (req, { params }, actor) => {
    const employeeId = Number(params.id)
    const { name, type } = await req.json()

    if (!name || !['soft', 'hard'].includes(type)) {
      return NextResponse.json({ error: 'name and type (soft|hard) are required' }, { status: 400 })
    }

    const employeeResult = await pool.query('SELECT id, created_by FROM users WHERE id = $1', [employeeId])
    const employee = employeeResult.rows[0]
    if (!employee || (actor.role !== 'admin' && employee.created_by !== actor.sub)) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    const result = await pool.query('INSERT INTO skills (user_id, name, type) VALUES ($1, $2, $3) RETURNING id, name, type', [
      employeeId,
      name,
      type,
    ])

    return NextResponse.json({ skill: result.rows[0] }, { status: 201 })
  },
  { roles: ['leader', 'admin'] },
)
