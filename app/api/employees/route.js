import { NextResponse } from 'next/server'
import { pool } from '../../../lib/db.js'
import { withAuth } from '../../../lib/withAuth.js'

const EMPLOYEE_COLUMNS = 'id, email, name, role, project, leader_id, manager_id, created_by'
const VALID_ROLES = ['manager', 'leader', 'employee']

export const GET = withAuth(
  async (req, ctx, actor) => {
    let result
    if (actor.role === 'admin') {
      result = await pool.query(`SELECT ${EMPLOYEE_COLUMNS} FROM users WHERE role != 'admin' ORDER BY name`)
    } else if (actor.role === 'manager') {
      result = await pool.query(
        `SELECT ${EMPLOYEE_COLUMNS} FROM users
         WHERE (role = 'leader' AND manager_id = $1)
            OR (role = 'employee' AND leader_id IN (SELECT id FROM users WHERE role = 'leader' AND manager_id = $1))
         ORDER BY role, name`,
        [actor.sub],
      )
    } else {
      result = await pool.query(`SELECT ${EMPLOYEE_COLUMNS} FROM users WHERE created_by = $1 ORDER BY name`, [
        actor.sub,
      ])
    }
    return NextResponse.json({ employees: result.rows })
  },
  { roles: ['leader', 'manager', 'admin'] },
)

async function resolveSupervisor(id, expectedRole) {
  if (!id) return null
  const result = await pool.query('SELECT id FROM users WHERE id = $1 AND role = $2', [id, expectedRole])
  if (!result.rows[0]) {
    throw new Error(`${expectedRole} not found`)
  }
  return id
}

export const POST = withAuth(
  async (req, ctx, actor) => {
    const { email, name, project, role, leaderId, managerId } = await req.json()
    if (typeof email !== 'string' || !email.includes('@')) {
      return NextResponse.json({ error: 'Valid email is required' }, { status: 400 })
    }
    const resolvedRole = VALID_ROLES.includes(role) ? role : 'employee'

    const normalizedEmail = email.trim().toLowerCase()
    // A user row can already exist here because someone requested an OTP (self-signup stub:
    // email only, default role, no created_by/leader/manager) before ever being invited. Only
    // block the invite if the email was already claimed by a real invite (created_by set).
    const existing = await pool.query('SELECT id, created_by FROM users WHERE email = $1', [normalizedEmail])
    if (existing.rows[0] && existing.rows[0].created_by !== null) {
      return NextResponse.json({ error: 'Email is already registered' }, { status: 409 })
    }

    let resolvedLeaderId
    let resolvedManagerId
    try {
      resolvedLeaderId = await resolveSupervisor(leaderId, 'leader')
      resolvedManagerId = await resolveSupervisor(managerId, 'manager')
    } catch (err) {
      return NextResponse.json({ error: err.message }, { status: 400 })
    }

    const result = await pool.query(
      `INSERT INTO users (email, name, role, project, leader_id, manager_id, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (email) DO UPDATE SET
         name = EXCLUDED.name,
         role = EXCLUDED.role,
         project = EXCLUDED.project,
         leader_id = EXCLUDED.leader_id,
         manager_id = EXCLUDED.manager_id,
         created_by = EXCLUDED.created_by
       WHERE users.created_by IS NULL
       RETURNING ${EMPLOYEE_COLUMNS}, (xmax = 0) AS inserted`,
      [normalizedEmail, name ?? null, resolvedRole, project ?? null, resolvedLeaderId, resolvedManagerId, actor.sub],
    )

    // Someone else's invite (or another concurrent request) claimed this stub between our
    // check above and this write — race-safe re-check instead of trusting the earlier SELECT.
    if (!result.rows[0]) {
      return NextResponse.json({ error: 'Email is already registered' }, { status: 409 })
    }

    const { inserted, ...employee } = result.rows[0]
    return NextResponse.json({ employee }, { status: inserted ? 201 : 200 })
  },
  { roles: ['leader', 'manager', 'admin'] },
)
