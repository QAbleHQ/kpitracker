import { NextResponse } from 'next/server'
import { getSession } from './session.js'
import { pool } from './db.js'

const MUTATING_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE'])

function isSameOrigin(req) {
  const origin = req.headers.get('origin')
  if (!origin) return true
  return origin === req.nextUrl.origin
}

export function withAuth(handler, { roles } = {}) {
  return async (req, ctx) => {
    if (MUTATING_METHODS.has(req.method) && !isSameOrigin(req)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const result = await pool.query('SELECT id, email, role, manager_id FROM users WHERE id = $1', [session.sub])
    const user = result.rows[0]
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (roles && user.role !== 'admin' && !roles.includes(user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    return handler(req, ctx, { ...user, sub: user.id })
  }
}
