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
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [normalizedEmail])
    if (existing.rows[0]) {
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
       RETURNING ${EMPLOYEE_COLUMNS}`,
      [normalizedEmail, name ?? null, resolvedRole, project ?? null, resolvedLeaderId, resolvedManagerId, actor.sub],
    )

    return NextResponse.json({ employee: result.rows[0] }, { status: 201 })
  },
  { roles: ['leader', 'manager', 'admin'] },
)
