import { NextResponse } from 'next/server'
import { pool } from '../../../../../../lib/db.js'
import { withAuth } from '../../../../../../lib/withAuth.js'
import { canManageEmployeeSkills } from '../../../../../../lib/employeeSkills.js'
import { logActivity } from '../../../../../../lib/activity.js'

export const PATCH = withAuth(
  async (req, { params }, actor) => {
    const employeeId = Number(params.id)
    const skillId = Number(params.skillId)
    const { rating } = await req.json()
    const stars = Number(rating)

    if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
      return NextResponse.json({ error: 'rating must be an integer between 1 and 5' }, { status: 400 })
    }
    if (!(await canManageEmployeeSkills(actor, employeeId))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    const result = await pool.query(
      'UPDATE employee_skills SET rating = $1 WHERE id = $2 AND user_id = $3 RETURNING id, name, rating, created_at',
      [stars, skillId, employeeId],
    )
    if (!result.rows[0]) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    await logActivity({
      userId: employeeId,
      action: 'skill_rated',
      description: `Skill "${result.rows[0].name}" rated ${stars}★`,
    })

    return NextResponse.json({ skill: result.rows[0] })
  },
  { roles: ['leader', 'manager', 'admin'] },
)

export const DELETE = withAuth(
  async (req, { params }, actor) => {
    const employeeId = Number(params.id)
    const skillId = Number(params.skillId)

    if (!(await canManageEmployeeSkills(actor, employeeId))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    const result = await pool.query(
      'DELETE FROM employee_skills WHERE id = $1 AND user_id = $2 RETURNING name',
      [skillId, employeeId],
    )
    if (!result.rows[0]) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    await logActivity({
      userId: employeeId,
      action: 'skill_removed',
      description: `Skill removed: ${result.rows[0].name}`,
    })

    return NextResponse.json({ message: 'Deleted' })
  },
  { roles: ['leader', 'manager', 'admin'] },
)
