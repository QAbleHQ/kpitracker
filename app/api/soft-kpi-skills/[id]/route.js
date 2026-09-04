import { NextResponse } from 'next/server'
import { pool } from '../../../../lib/db.js'
import { withAuth } from '../../../../lib/withAuth.js'

async function loadSoftKpiSkill(id, actor) {
  const result =
    actor.role === 'admin'
      ? await pool.query("SELECT * FROM kpis WHERE id = $1 AND kpi_type = 'soft'", [id])
      : await pool.query("SELECT * FROM kpis WHERE id = $1 AND created_by = $2 AND kpi_type = 'soft'", [
          id,
          actor.sub,
        ])
  return result.rows[0]
}

export const PATCH = withAuth(
  async (req, { params }, actor) => {
    const id = Number(params.id)
    const item = await loadSoftKpiSkill(id, actor)
    if (!item) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    const { name, description } = await req.json()
    if (!name) {
      return NextResponse.json({ error: 'name is required' }, { status: 400 })
    }

    // start_date/end_date left untouched -- they now live on each assignment, not here.
    const result = await pool.query(
      `UPDATE kpis SET name = $1, description = $2, updated_at = now()
       WHERE id = $3 RETURNING *`,
      [name, description ?? null, id],
    )
    return NextResponse.json({ softKpiSkill: result.rows[0] })
  },
  { roles: ['leader', 'manager', 'admin'] },
)

export const DELETE = withAuth(
  async (req, { params }, actor) => {
    const id = Number(params.id)
    const item = await loadSoftKpiSkill(id, actor)
    if (!item) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    await pool.query('DELETE FROM kpis WHERE id = $1', [id])
    return NextResponse.json({ message: 'Deleted' })
  },
  { roles: ['leader', 'manager', 'admin'] },
)
