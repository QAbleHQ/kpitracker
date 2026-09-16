import { NextResponse } from 'next/server'
import { pool } from '../../../../lib/db.js'
import { verifyPasswordHash, isLoginLocked, recordFailedLogin, resetFailedLogins } from '../../../../lib/password.js'
import { signSession, SESSION_COOKIE, isSecureCookie } from '../../../../lib/auth.js'
import { logActivity } from '../../../../lib/activity.js'

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export async function POST(req) {
  try {
    const { email, password } = await req.json()
    if (!isValidEmail(email) || typeof password !== 'string' || !password) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 })
    }
    const normalizedEmail = email.trim().toLowerCase()

    const userResult = await pool.query(
      'SELECT id, role, password_hash, failed_login_attempts, login_locked_until FROM users WHERE email = $1',
      [normalizedEmail],
    )
    const user = userResult.rows[0]

    // Same generic message whether the account doesn't exist or the password is wrong, so this
    // can't be used to enumerate accounts. A missing password_hash (never set one) gets its own
    // message since that's a genuinely different, self-service-fixable situation, not a guess.
    if (!user) {
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 400 })
    }
    if (!user.password_hash) {
      return NextResponse.json(
        { error: "This account hasn't set up a password yet -- log in with a one-time code instead." },
        { status: 400 },
      )
    }
    if (isLoginLocked(user)) {
      return NextResponse.json({ error: 'Too many failed attempts, try again later' }, { status: 429 })
    }

    const isMatch = await verifyPasswordHash(password, user.password_hash)
    if (!isMatch) {
      await recordFailedLogin(user.id, user.failed_login_attempts)
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 400 })
    }

    await resetFailedLogins(user.id)
    await logActivity({ userId: user.id, action: 'login', description: 'Logged in with password' })

    const token = await signSession({ sub: user.id, email: normalizedEmail, role: user.role })

    const res = NextResponse.json({ user: { id: user.id, email: normalizedEmail, role: user.role } })
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isSecureCookie(req),
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    })
    return res
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
