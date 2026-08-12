import { NextResponse } from 'next/server'
import { pool } from '../../../../lib/db.js'
import { withAuth } from '../../../../lib/withAuth.js'

const VALID_TYPES = ['soft', 'hard']

async function loadSkill(skillId, actor) {
  const result =
    actor.role === 'admin'
      ? await pool.query('SELECT * FROM skills WHERE id = $1', [skillId])
      : await pool.query('SELECT * FROM skills WHERE id = $1 AND created_by = $2', [skillId, actor.sub])
  return result.rows[0]
}

export const PATCH = withAuth(
  async (req, { params }, actor) => {
    const skillId = Number(params.id)
    const skill = await loadSkill(skillId, actor)
    if (!skill) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    const { name, type } = await req.json()
    if (!name) {
      return NextResponse.json({ error: 'name is required' }, { status: 400 })
    }
    if (!VALID_TYPES.includes(type)) {
      return NextResponse.json({ error: 'type must be soft or hard' }, { status: 400 })
    }

    const result = await pool.query('UPDATE skills SET name = $1, type = $2 WHERE id = $3 RETURNING *', [
      name,
      type,
      skillId,
    ])
    return NextResponse.json({ skill: result.rows[0] })
  },
  { roles: ['leader', 'admin'] },
)

export const DELETE = withAuth(
  async (req, { params }, actor) => {
    const skillId = Number(params.id)
    const skill = await loadSkill(skillId, actor)
    if (!skill) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    await pool.query('DELETE FROM skills WHERE id = $1', [skillId])
    return NextResponse.json({ message: 'Deleted' })
  },
  { roles: ['leader', 'admin'] },
)
