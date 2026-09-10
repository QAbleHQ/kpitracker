import { NextResponse } from 'next/server'
import { pool } from '../../../../../lib/db.js'
import { withAuth } from '../../../../../lib/withAuth.js'
import { canAccessEmployeeSkills, canManageEmployeeSkills } from '../../../../../lib/employeeSkills.js'
import { logActivity } from '../../../../../lib/activity.js'

export const GET = withAuth(
  async (req, { params }, actor) => {
    const employeeId = Number(params.id)
    if (!(await canAccessEmployeeSkills(actor, employeeId))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    const result = await pool.query(
      'SELECT id, name, rating, created_at FROM employee_skills WHERE user_id = $1 ORDER BY name',
      [employeeId],
    )
    return NextResponse.json({ skills: result.rows })
  },
  { roles: ['employee', 'leader', 'manager', 'admin'] },
)

export const POST = withAuth(
  async (req, { params }, actor) => {
    const employeeId = Number(params.id)
    const { name, rating } = await req.json()
    const trimmed = typeof name === 'string' ? name.trim() : ''
    const stars = Number.isInteger(Number(rating)) ? Number(rating) : 3
    const clampedStars = Math.min(5, Math.max(1, stars))

    if (!trimmed) {
      return NextResponse.json({ error: 'Skill name is required' }, { status: 400 })
    }
    if (!(await canManageEmployeeSkills(actor, employeeId))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    const employeeResult = await pool.query("SELECT id FROM users WHERE id = $1 AND role IN ('employee', 'leader')", [
      employeeId,
    ])
    if (!employeeResult.rows[0]) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    const inserted = await pool.query(
      `INSERT INTO employee_skills (user_id, name, added_by, rating) VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, name) DO NOTHING
       RETURNING id, name, rating, created_at`,
      [employeeId, trimmed, actor.sub, clampedStars],
    )
    if (!inserted.rows[0]) {
      return NextResponse.json({ error: 'That skill is already on this employee’s list' }, { status: 409 })
    }

    await logActivity({
      userId: employeeId,
      action: 'skill_added',
      description: `Skill added: ${trimmed} (${clampedStars}★)`,
    })

    return NextResponse.json({ skill: inserted.rows[0] }, { status: 201 })
  },
  { roles: ['leader', 'manager', 'admin'] },
)
