import { NextResponse } from 'next/server'
import { pool } from '../../../../../lib/db.js'
import { withAuth } from '../../../../../lib/withAuth.js'

export const PATCH = withAuth(
  async (req, { params }, actor) => {
    const skillId = Number(params.id)
    const skillResult =
      actor.role === 'admin'
        ? await pool.query('SELECT id FROM skills WHERE id = $1', [skillId])
        : await pool.query('SELECT id FROM skills WHERE id = $1 AND created_by = $2', [skillId, actor.sub])
    if (!skillResult.rows[0]) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    const { employeeId } = await req.json()

    if (employeeId) {
      const employeeResult =
        actor.role === 'admin'
          ? await pool.query("SELECT id FROM users WHERE id = $1 AND role = 'employee'", [employeeId])
          : await pool.query("SELECT id FROM users WHERE id = $1 AND role = 'employee' AND created_by = $2", [
              employeeId,
              actor.sub,
            ])
      if (!employeeResult.rows[0]) {
        return NextResponse.json({ error: 'Employee not found' }, { status: 400 })
      }
    }

    const result = await pool.query('UPDATE skills SET user_id = $1 WHERE id = $2 RETURNING *', [
      employeeId ?? null,
      skillId,
    ])
    return NextResponse.json({ skill: result.rows[0] })
  },
  { roles: ['leader', 'admin'] },
)
