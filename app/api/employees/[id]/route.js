import { NextResponse } from 'next/server'
import { pool } from '../../../../lib/db.js'
import { withAuth } from '../../../../lib/withAuth.js'

const EMPLOYEE_COLUMNS = 'id, email, name, role, project, leader_id, manager_id, created_by'
const VALID_ROLES = ['manager', 'leader', 'employee']

async function loadEmployee(employeeId, actor) {
  let result
  if (actor.role === 'admin') {
    result = await pool.query(`SELECT ${EMPLOYEE_COLUMNS} FROM users WHERE id = $1`, [employeeId])
  } else if (actor.role === 'manager') {
    result = await pool.query(
      `SELECT ${EMPLOYEE_COLUMNS} FROM users
       WHERE id = $1 AND (
         (role = 'leader' AND manager_id = $2)
         OR (role = 'employee' AND leader_id IN (SELECT id FROM users WHERE role = 'leader' AND manager_id = $2))
       )`,
      [employeeId, actor.sub],
    )
  } else {
    result = await pool.query(`SELECT ${EMPLOYEE_COLUMNS} FROM users WHERE id = $1 AND created_by = $2`, [
      employeeId,
      actor.sub,
    ])
  }
  return result.rows[0]
}

async function resolveSupervisor(id, expectedRole) {
  if (!id) return null
  const result = await pool.query('SELECT id FROM users WHERE id = $1 AND role = $2', [id, expectedRole])
  if (!result.rows[0]) {
    throw new Error(`${expectedRole} not found`)
  }
  return id
}

export const GET = withAuth(
  async (req, { params }, actor) => {
    const employee = await loadEmployee(Number(params.id), actor)
    if (!employee) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }
    return NextResponse.json({ employee })
  },
  { roles: ['leader', 'manager', 'admin'] },
)

export const PATCH = withAuth(
  async (req, { params }, actor) => {
    const employeeId = Number(params.id)
    const employee = await loadEmployee(employeeId, actor)
    if (!employee) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    const { name, email, project, role, leaderId, managerId } = await req.json()
    if (typeof email !== 'string' || !email.includes('@')) {
      return NextResponse.json({ error: 'Valid email is required' }, { status: 400 })
    }
    const normalizedEmail = email.trim().toLowerCase()

    const existing = await pool.query('SELECT id FROM users WHERE email = $1 AND id != $2', [
      normalizedEmail,
      employeeId,
    ])
    if (existing.rows[0]) {
      return NextResponse.json({ error: 'Email is already registered' }, { status: 409 })
    }

    const resolvedRole = VALID_ROLES.includes(role) ? role : employee.role

    let resolvedLeaderId
    let resolvedManagerId
    try {
      resolvedLeaderId = await resolveSupervisor(leaderId, 'leader')
      resolvedManagerId = await resolveSupervisor(managerId, 'manager')
    } catch (err) {
      return NextResponse.json({ error: err.message }, { status: 400 })
    }

    const resolvedProject = project !== undefined ? project || null : employee.project

    const result = await pool.query(
      `UPDATE users SET name = $1, email = $2, role = $3, project = $4, leader_id = $5, manager_id = $6, updated_at = now()
       WHERE id = $7 RETURNING ${EMPLOYEE_COLUMNS}`,
      [name ?? null, normalizedEmail, resolvedRole, resolvedProject, resolvedLeaderId, resolvedManagerId, employeeId],
    )
    return NextResponse.json({ employee: result.rows[0] })
  },
  { roles: ['leader', 'manager', 'admin'] },
)

export const DELETE = withAuth(
  async (req, { params }, actor) => {
    const employeeId = Number(params.id)
    const employee = await loadEmployee(employeeId, actor)
    if (!employee) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    // kpis.created_by has no delete rule, so a person who created KPIs can't be removed outright
    // (it used to surface as a bare 500). Those KPIs usually have other people's progress on them,
    // so they're handed to whoever is doing the removal instead of being deleted with the account;
    // everything else tied to the person cascades as before. Done in one transaction.
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const moved = await client.query('UPDATE kpis SET created_by = $1 WHERE created_by = $2', [
        actor.sub,
        employeeId,
      ])
      await client.query('DELETE FROM users WHERE id = $1', [employeeId])
      await client.query('COMMIT')
      return NextResponse.json({ message: 'Deleted', kpisReassigned: moved.rowCount })
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {})
      console.error(err)
      return NextResponse.json({ error: 'Could not remove this person' }, { status: 500 })
    } finally {
      client.release()
    }
  },
  { roles: ['leader', 'manager', 'admin'] },
)
