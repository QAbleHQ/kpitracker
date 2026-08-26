import { NextResponse } from 'next/server'
import { pool } from '../../../lib/db.js'
import { withAuth } from '../../../lib/withAuth.js'

const KPI_SELECT = `SELECT k.id, k.skill_id, k.name, k.description,
  to_char(k.start_date, 'YYYY-MM-DD') AS start_date, to_char(k.end_date, 'YYYY-MM-DD') AS end_date,
  k.status, k.progress_percent, k.notes, k.created_by, k.created_at, k.updated_at,
  s.name AS skill_name, s.type AS skill_type,
  COALESCE(
    (SELECT json_agg(json_build_object('id', u.id, 'name', u.name, 'email', u.email) ORDER BY u.name)
     FROM kpi_assignments ka JOIN users u ON u.id = ka.user_id WHERE ka.kpi_id = k.id),
    '[]'
  ) AS assignees
  FROM kpis k
  LEFT JOIN skills s ON s.id = k.skill_id`

export const GET = withAuth(async (req, ctx, actor) => {
  let result
  if (actor.role === 'employee') {
    result = await pool.query(
      `${KPI_SELECT} WHERE k.id IN (SELECT kpi_id FROM kpi_assignments WHERE user_id = $1) ORDER BY k.created_at`,
      [actor.sub],
    )
  } else if (actor.role === 'admin') {
    result = await pool.query(`${KPI_SELECT} WHERE k.kpi_type IS NULL ORDER BY k.created_at`)
  } else if (actor.role === 'manager') {
    // A manager sees their own KPIs plus any their own leaders created -- never another
    // manager's team's KPIs.
    result = await pool.query(
      `${KPI_SELECT} WHERE k.kpi_type IS NULL
       AND (k.created_by = $1 OR k.created_by IN (SELECT id FROM users WHERE role = 'leader' AND manager_id = $1))
       ORDER BY k.created_at`,
      [actor.sub],
    )
  } else {
    result = await pool.query(`${KPI_SELECT} WHERE k.created_by = $1 AND k.kpi_type IS NULL ORDER BY k.created_at DESC`, [
      actor.sub,
    ])
  }
  return NextResponse.json({ kpis: result.rows })
})

function isValidDate(value) {
  return typeof value === 'string' && value !== '' && !Number.isNaN(new Date(value).getTime())
}

export const POST = withAuth(
  async (req, ctx, actor) => {
    const { name, description, startDate, endDate } = await req.json()
    if (!name) {
      return NextResponse.json({ error: 'name is required' }, { status: 400 })
    }
    if (!isValidDate(startDate) || !isValidDate(endDate)) {
      return NextResponse.json({ error: 'Start date and end date are required' }, { status: 400 })
    }

    const result = await pool.query(
      `INSERT INTO kpis (name, description, start_date, end_date, created_by)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [name, description ?? null, startDate ?? null, endDate ?? null, actor.sub],
    )

    return NextResponse.json({ kpi: result.rows[0] }, { status: 201 })
  },
  { roles: ['leader', 'manager', 'admin'] },
)
