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

// Anyone who can see a KPI in their list can delete it -- but only while nobody is assigned to it,
// for every role including admin. Scope mirrors the KPIs list: admin sees all; a leader sees their
// own plus their manager's; a manager sees their own.
export const DELETE = withAuth(
  async (req, { params }, actor) => {
    const kpiId = Number(params.id)
    const visible =
      actor.role === 'admin'
        ? await pool.query('SELECT id FROM kpis WHERE id = $1 AND kpi_type IS NULL', [kpiId])
        : await pool.query(
            'SELECT id FROM kpis WHERE id = $1 AND kpi_type IS NULL AND (created_by = $2 OR created_by = $3)',
            [kpiId, actor.sub, actor.role === 'leader' ? actor.manager_id : null],
          )
    if (!visible.rows[0]) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    // Check and delete in one statement so an assignment made in between can't slip past.
    const deleted = await pool.query(
      `DELETE FROM kpis WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM kpi_assignments WHERE kpi_id = $1) RETURNING id`,
      [kpiId],
    )
    if (!deleted.rows[0]) {
      const count = await pool.query('SELECT COUNT(*)::int AS count FROM kpi_assignments WHERE kpi_id = $1', [kpiId])
      const n = count.rows[0].count
      return NextResponse.json(
        { error: `This KPI is assigned to ${n} ${n === 1 ? 'person' : 'people'}. Remove all assignees before deleting it.` },
        { status: 409 },
      )
    }
    return NextResponse.json({ message: 'Deleted' })
  },
  { roles: ['leader', 'manager', 'admin'] },
)
