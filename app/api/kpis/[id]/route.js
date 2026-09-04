import { NextResponse } from 'next/server'
import { pool } from '../../../../lib/db.js'
import { withAuth } from '../../../../lib/withAuth.js'

async function loadKpi(kpiId, actor) {
  const result =
    actor.role === 'admin'
      ? await pool.query('SELECT * FROM kpis WHERE id = $1 AND kpi_type IS NULL', [kpiId])
      : await pool.query('SELECT * FROM kpis WHERE id = $1 AND created_by = $2 AND kpi_type IS NULL', [
          kpiId,
          actor.sub,
        ])
  return result.rows[0]
}

export const PATCH = withAuth(
  async (req, { params }, actor) => {
    const kpiId = Number(params.id)
    const kpi = await loadKpi(kpiId, actor)
    if (!kpi) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    const { name, description } = await req.json()
    if (!name) {
      return NextResponse.json({ error: 'name is required' }, { status: 400 })
    }

    // start_date/end_date are left untouched here -- they now live on each assignment, not the
    // KPI record (older KPIs may still carry a value from before this change).
    const result = await pool.query(
      `UPDATE kpis SET name = $1, description = $2, updated_at = now()
       WHERE id = $3 RETURNING *`,
      [name, description ?? null, kpiId],
    )
    return NextResponse.json({ kpi: result.rows[0] })
  },
  { roles: ['leader', 'manager', 'admin'] },
)

export const DELETE = withAuth(
  async (req, { params }, actor) => {
    const kpiId = Number(params.id)
    const kpi = await loadKpi(kpiId, actor)
    if (!kpi) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    await pool.query('DELETE FROM kpis WHERE id = $1', [kpiId])
    return NextResponse.json({ message: 'Deleted' })
  },
  { roles: ['leader', 'manager', 'admin'] },
)
