import { NextResponse } from 'next/server'
import { pool } from '../../../../lib/db.js'
import { withAuth } from '../../../../lib/withAuth.js'
import { isValidPassword, hashPassword, verifyPasswordHash, MIN_PASSWORD_LENGTH } from '../../../../lib/password.js'
import { logActivity } from '../../../../lib/activity.js'

// No `roles` restriction -- every role (admin/manager/leader/employee) manages their own
// password the same way.
export const PATCH = withAuth(async (req, ctx, actor) => {
  const { currentPassword, newPassword } = await req.json()

  if (!isValidPassword(newPassword)) {
    return NextResponse.json(
      { error: `New password must be at least ${MIN_PASSWORD_LENGTH} characters` },
      { status: 400 },
    )
  }

  const result = await pool.query('SELECT password_hash FROM users WHERE id = $1', [actor.sub])
  const existingHash = result.rows[0]?.password_hash

  // A password already set requires the current one to change it; a user setting one for the
  // first time (existingHash is null) has nothing to confirm against.
  if (existingHash) {
    if (typeof currentPassword !== 'string' || !currentPassword) {
      return NextResponse.json({ error: 'Current password is required' }, { status: 400 })
    }
    const isMatch = await verifyPasswordHash(currentPassword, existingHash)
    if (!isMatch) {
      return NextResponse.json({ error: 'Current password is incorrect' }, { status: 400 })
    }
  }

  const newHash = await hashPassword(newPassword)
  await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [newHash, actor.sub])

  await logActivity({
    userId: actor.sub,
    action: 'password_set',
    description: existingHash ? 'Changed their password' : 'Set a password',
  })

  return NextResponse.json({ message: 'Password updated' })
})
