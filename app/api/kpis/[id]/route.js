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

function isValidDate(value) {
  return typeof value === 'string' && value !== '' && !Number.isNaN(new Date(value).getTime())
}

export const PATCH = withAuth(
  async (req, { params }, actor) => {
    const kpiId = Number(params.id)
    const kpi = await loadKpi(kpiId, actor)
    if (!kpi) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    const { name, description, startDate, endDate } = await req.json()
    if (!name) {
      return NextResponse.json({ error: 'name is required' }, { status: 400 })
    }
    if (!isValidDate(startDate) || !isValidDate(endDate)) {
      return NextResponse.json({ error: 'Start date and end date are required' }, { status: 400 })
    }

    const result = await pool.query(
      `UPDATE kpis SET name = $1, description = $2, start_date = $3, end_date = $4, updated_at = now()
       WHERE id = $5 RETURNING *`,
      [name, description ?? null, startDate ?? null, endDate ?? null, kpiId],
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
